import { describe, it, expect, vi, beforeEach } from 'vitest';
import { isChunkLoadError, lazyWithRetry, loadModuleWithRetry, triggerChunkReload } from '../lazyWithRetry';
import React from 'react';

describe('lazyWithRetry utility', () => {
    const mockStorage: Record<string, string> = {};

    beforeEach(() => {
        vi.clearAllMocks();
        for (const key in mockStorage) {
            delete mockStorage[key];
        }
        (globalThis as any).sessionStorage = {
            getItem: (key: string) => mockStorage[key] ?? null,
            setItem: (key: string, value: string) => {
                mockStorage[key] = value;
            },
            removeItem: (key: string) => {
                delete mockStorage[key];
            },
            clear: () => {
                for (const key in mockStorage) {
                    delete mockStorage[key];
                }
            }
        };

        // Mock window.location.reload
        delete (globalThis as any).window;
        (globalThis as any).window = {
            location: {
                reload: vi.fn()
            }
        };
    });

    describe('isChunkLoadError', () => {
        it('identifies TypeError for dynamically imported module', () => {
            const err = new TypeError('Failed to fetch dynamically imported module: https://domain.com/assets/Payroll.js');
            expect(isChunkLoadError(err)).toBe(true);
        });

        it('identifies ChunkLoadError', () => {
            const err = new Error('Loading chunk 4 failed.');
            err.name = 'ChunkLoadError';
            expect(isChunkLoadError(err)).toBe(true);
        });

        it('identifies module script failures', () => {
            const err = new Error('error loading dynamically imported module');
            expect(isChunkLoadError(err)).toBe(true);
        });

        it('returns false for unrelated errors', () => {
            const err = new Error('Cannot read properties of undefined');
            expect(isChunkLoadError(err)).toBe(false);
            expect(isChunkLoadError(null)).toBe(false);
            expect(isChunkLoadError(undefined)).toBe(false);
        });
    });

    describe('triggerChunkReload coordination', () => {
        it('triggers reload on initial invocation and suppresses immediate second invocation', () => {
            const reloadSpy = window.location.reload as any;

            // First call (e.g. from vite:preloadError)
            const firstResult = triggerChunkReload('vite:preloadError');
            expect(firstResult).toBe(true);
            expect(reloadSpy).toHaveBeenCalledTimes(1);

            // Second call 5ms later (e.g. from lazyWithRetry)
            const secondResult = triggerChunkReload('lazyWithRetry');
            expect(secondResult).toBe(false);
            // Reload MUST NOT be called a second time
            expect(reloadSpy).toHaveBeenCalledTimes(1);
        });

        it('allows reload again after the cooldown period has elapsed', () => {
            const reloadSpy = window.location.reload as any;

            triggerChunkReload('initial');
            expect(reloadSpy).toHaveBeenCalledTimes(1);

            // Fast forward time past 15-second cooldown
            const pastTimestamp = Date.now() - 20000;
            mockStorage['app_chunk_reload_timestamp'] = pastTimestamp.toString();

            const subsequentResult = triggerChunkReload('subsequent');
            expect(subsequentResult).toBe(true);
            expect(reloadSpy).toHaveBeenCalledTimes(2);
        });
    });

    describe('lazyWithRetry component factory', () => {
        it('returns a React lazy component that resolves on success', async () => {
            const DummyComponent: React.FC = () => null;
            const factory = vi.fn().mockResolvedValue({ default: DummyComponent });

            const LazyComp = lazyWithRetry(factory);
            expect(LazyComp).toBeDefined();
            expect(typeof LazyComp).toBe('object');
        });

        it('retries when dynamic import fails transiently', async () => {
            const DummyComponent: React.FC = () => null;
            let callCount = 0;
            const factory = vi.fn().mockImplementation(() => {
                callCount++;
                if (callCount === 1) {
                    return Promise.reject(new Error('Network glitch'));
                }
                return Promise.resolve({ default: DummyComponent });
            });

            const LazyComp = lazyWithRetry(factory, { retries: 2, delay: 10 });
            expect(LazyComp).toBeDefined();
        });

        it('does not leave Suspense hanging permanently when chunk reload fails to unload page', async () => {
            vi.useFakeTimers();
            try {
                const chunkError = new Error('Failed to fetch dynamically imported module: /assets/Payroll.js');
                const factory = vi.fn().mockRejectedValue(chunkError);

                const resultPromise = loadModuleWithRetry(factory, { retries: 0, delay: 10 }).catch(
                    (e) => e
                );

                await vi.advanceTimersByTimeAsync(1600);
                const caught = await resultPromise;

                expect((window.location.reload as any)).toHaveBeenCalledTimes(1);
                expect(caught).toBe(chunkError);
            } finally {
                vi.useRealTimers();
            }
        });
    });
});
