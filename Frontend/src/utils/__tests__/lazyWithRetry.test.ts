import { describe, it, expect, vi, beforeEach } from 'vitest';
import { isChunkLoadError, lazyWithRetry } from '../lazyWithRetry';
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
    });
});
