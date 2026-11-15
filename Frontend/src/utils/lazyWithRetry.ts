import React from 'react';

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
 * Resilient lazy loader for React components.
 * Retries failed dynamic imports and handles stale chunk errors after deployments
 * by cleanly refreshing the page once (with loop protection).
 */
export function lazyWithRetry<T extends React.ComponentType<any>>(
    factory: () => Promise<{ default: T }>,
    options: LazyWithRetryOptions = {}
): React.LazyExoticComponent<T> {
    const { retries = 2, delay = 800 } = options;

    return React.lazy(() =>
        new Promise<{ default: T }>((resolve, reject) => {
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
                        if (isChunkLoadError(error) && typeof window !== 'undefined') {
                            const lastReload = sessionStorage.getItem('chunk_load_last_reload');
                            const now = Date.now();
                            // Only auto-reload if we haven't reloaded in the last 15 seconds to prevent loops
                            if (!lastReload || now - parseInt(lastReload, 10) > 15000) {
                                console.warn('[MasterOS] Detected stale chunk load error. Refreshing to load latest application assets...');
                                sessionStorage.setItem('chunk_load_last_reload', now.toString());
                                window.location.reload();
                                return;
                            }
                        }

                        console.error('[MasterOS] Failed to dynamically load module after retries:', error);
                        reject(error);
                    });
            };

            attempt(retries);
        })
    );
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

        const lastReload = sessionStorage.getItem('vite_preload_last_reload');
        const now = Date.now();
        if (!lastReload || now - parseInt(lastReload, 10) > 15000) {
            console.warn('[MasterOS] Vite chunk preload error detected. Reloading application...');
            sessionStorage.setItem('vite_preload_last_reload', now.toString());
            window.location.reload();
        }
    });
}
