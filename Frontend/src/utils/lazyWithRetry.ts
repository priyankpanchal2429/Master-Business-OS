import React from 'react';

const RELOAD_KEY = 'app_chunk_reload_timestamp';
const RELOAD_COOLDOWN_MS = 15000;

/**
 * Safely triggers a single page reload to pull fresh chunk manifests after a deployment.
 * Enforces a strict 15-second cooldown via a unified sessionStorage key to prevent
 * multiple simultaneous reload triggers (e.g. from vite:preloadError + lazyWithRetry).
 */
export function triggerChunkReload(source: string): boolean {
    if (typeof window === 'undefined') return false;

    try {
        const lastReload = sessionStorage.getItem(RELOAD_KEY);
        const now = Date.now();

        if (!lastReload || now - parseInt(lastReload, 10) > RELOAD_COOLDOWN_MS) {
            console.warn(`[MasterOS] Triggering reload from ${source} to fetch latest application assets...`);
            sessionStorage.setItem(RELOAD_KEY, now.toString());
            window.location.reload();
            return true;
        } else {
            console.warn(`[MasterOS] Suppressed duplicate reload from ${source} (cooldown active: ${now - parseInt(lastReload, 10)}ms ago)`);
        }
    } catch {
        // In case sessionStorage is blocked/disabled
    }

    return false;
}

/**
 * Checks whether an error is caused by a missing or failed dynamic module/chunk import.
 * This typically happens when a new version of the app has been deployed and the user's
 * current session attempts to fetch an outdated, non-existent chunk hash, or when
 * a momentary network hiccup interrupts chunk downloading.
 */
export function isChunkLoadError(error: any): boolean {
    if (!error) return false;
    const message = (typeof error === 'string' ? error : error?.message || '').toLowerCase();
    const name = (error?.name || '').toLowerCase();

    return (
        name === 'chunkloaderror' ||
        message.includes('failed to fetch dynamically imported module') ||
        message.includes('error loading dynamically imported module') ||
        message.includes('importing a module script failed') ||
        message.includes('loading chunk') ||
        message.includes('dynamically imported module')
    );
}

interface LazyWithRetryOptions {
    retries?: number;
    delay?: number;
}

/**
 * Loads a dynamic module factory with retry and stale-chunk reload protection.
 * Extracted as a clean helper so both lazyWithRetry and tests can await it directly.
 */
export function loadModuleWithRetry<T>(
    factory: () => Promise<T>,
    options: LazyWithRetryOptions = {}
): Promise<T> {
    const { retries = 2, delay = 400 } = options;

    return new Promise<T>((resolve, reject) => {
        const attempt = (remainingRetries: number) => {
            factory()
                .then(resolve)
                .catch((error) => {
                    if (remainingRetries > 0) {
                        setTimeout(() => {
                            attempt(remainingRetries - 1);
                        }, delay);
                        return;
                    }

                    // Check if this failure is due to a stale chunk from a deployment
                    if (isChunkLoadError(error) && triggerChunkReload('lazyWithRetry')) {
                        // Never leave React Suspense hanging indefinitely if browser aborts/delays reload
                        setTimeout(() => reject(error), 1500);
                        return;
                    }

                    console.error('[MasterOS] Failed to dynamically load module after retries:', error);
                    reject(error);
                });
        };

        attempt(retries);
    });
}

/**
 * Resilient lazy loader for React components.
 * Retries failed dynamic imports and handles stale chunk errors after deployments
 * by cleanly refreshing the page once (with unified loop protection).
 */
export function lazyWithRetry<T extends React.ComponentType<any>>(
    factory: () => Promise<{ default: T }>,
    options: LazyWithRetryOptions = {}
): React.LazyExoticComponent<T> {
    return React.lazy(() => loadModuleWithRetry(factory, options));
}

/**
 * Registers global listeners for Vite chunk preload errors.
 * Vite fires 'vite:preloadError' whenever an asset chunk fails to preload.
 */
export function registerVitePreloadErrorHandler(): void {
    if (typeof window === 'undefined') return;

    window.addEventListener('vite:preloadError', (event) => {
        // Prevent default unhandled error popup
        event.preventDefault();
        triggerChunkReload('vite:preloadError');
    });
}
