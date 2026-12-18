import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
    preloadRoute,
    resetPreloadedRoutes,
    ROUTE_LOADERS,
    type RouteModuleLoader,
} from '../routeLoaders';

describe('routeLoaders & navbar chunk preloading', () => {
    beforeEach(() => {
        resetPreloadedRoutes();
    });

    it('registers loaders for every main top-navbar route', () => {
        const expectedNavPaths = [
            '/dashboard',
            '/employees',
            '/payroll',
            '/inventory',
            '/machines',
            '/quotation',
            '/customer-parts',
            '/vendors',
            '/reports',
            '/utility-hub',
            '/ai-auditor',
            '/settings',
        ] as const;

        for (const path of expectedNavPaths) {
            expect(typeof ROUTE_LOADERS[path]).toBe('function');
        }
    });

    it('registers loaders for mobile Floor Order and PWA test routes', () => {
        expect(typeof ROUTE_LOADERS['/quick-order']).toBe('function');
        expect(typeof ROUTE_LOADERS['/pwa-test']).toBe('function');
    });

    it('preloads each route once, strips query params, and retries after failure', async () => {
        const Dummy: React.FC = () => null;
        let shouldFail = true;
        const loader = vi.fn(async () => {
            if (shouldFail) {
                throw new Error('Temporary network error');
            }
            return { default: Dummy };
        });

        const loaders: Record<string, RouteModuleLoader> = {
            '/inventory': loader,
        };

        // First call fails -> guard should clear so next interaction can retry
        preloadRoute('/inventory?tab=floor_orders', loaders);
        await Promise.resolve();
        await Promise.resolve();
        expect(loader).toHaveBeenCalledTimes(1);

        // Retry succeeds and caches guard so subsequent hovers do not re-fetch
        shouldFail = false;
        preloadRoute('/inventory', loaders);
        preloadRoute('/inventory', loaders);
        await Promise.resolve();
        expect(loader).toHaveBeenCalledTimes(2);
    });
});
