import React from 'react';
import { lazyWithRetry } from '../utils/lazyWithRetry';

export type RouteModuleLoader = () => Promise<{ default: React.ComponentType<any> }>;

/**
 * Single source of truth for dynamic route imports, shared between
 * AppRoutes lazy definitions and navbar hover/focus chunk preloading.
 */
export const ROUTE_LOADERS = {
    '/signup': () => import('../features/auth/Signup').then(m => ({ default: m.Signup })),
    '/forgot-password': () => import('../features/auth/ForgotPassword').then(m => ({ default: m.ForgotPassword })),
    '/reset-password': () => import('../features/auth/ResetPassword').then(m => ({ default: m.ResetPassword })),
    '/dashboard': () => import('../features/dashboard/Dashboard').then(m => ({ default: m.Dashboard })),
    '/vendors': () => import('../features/vendors/Vendors').then(m => ({ default: m.Vendors })),
    '/employees': () => import('../features/employees/EmployeeList').then(m => ({ default: m.EmployeeList })),
    '/payroll': () => import('../features/payroll/Payroll').then(m => ({ default: m.Payroll })),
    '/inventory': () => import('../features/inventory/Inventory').then(m => ({ default: m.Inventory })),
    '/quick-order': () => import('../features/inventory/QuickOrderMobile').then(m => ({ default: m.QuickOrderMobile })),
    '/pwa-test': () => import('../features/inventory/FloorOrderPwaTestPage').then(m => ({ default: m.FloorOrderPwaTestPage })),
    '/reports': () => import('../features/reports/Reports').then(m => ({ default: m.Reports })),
    '/my-payslip': () => import('../features/payroll/Payslip').then(m => ({ default: m.Payslip })),
    '/utility-hub': () => import('../features/utility/UtilityHub').then(m => ({ default: m.UtilityHub })),
    '/sticker-studio': () => import('../features/utility/StickerStudioPage').then(m => ({ default: m.StickerStudioPage })),
    '/price-list': () => import('../features/utility/PriceListStudio').then(m => ({ default: m.PriceListStudio })),
    '/settings': () => import('../features/settings/Settings').then(m => ({ default: m.Settings })),
    '/machines': () => import('../features/machines/MachinesHub').then(m => ({ default: m.MachinesHub })),
    '/customer-parts': () => import('../features/customer-parts/CustomerPartsHub').then(m => ({ default: m.CustomerPartsHub })),
    '/quotation': () => import('../features/quotation/QuotationPage').then(m => ({ default: m.QuotationPage })),
    '/ai-auditor': () => import('../features/ai-auditor/AiAuditor').then(m => ({ default: m.AiAuditor })),
} as const satisfies Record<string, RouteModuleLoader>;

export type PreloadableRoutePath = keyof typeof ROUTE_LOADERS;

export const LAZY_ROUTE_COMPONENTS = {
    Signup: lazyWithRetry(ROUTE_LOADERS['/signup']),
    ForgotPassword: lazyWithRetry(ROUTE_LOADERS['/forgot-password']),
    ResetPassword: lazyWithRetry(ROUTE_LOADERS['/reset-password']),
    Dashboard: lazyWithRetry(ROUTE_LOADERS['/dashboard']),
    Vendors: lazyWithRetry(ROUTE_LOADERS['/vendors']),
    EmployeeList: lazyWithRetry(ROUTE_LOADERS['/employees']),
    Payroll: lazyWithRetry(ROUTE_LOADERS['/payroll']),
    Inventory: lazyWithRetry(ROUTE_LOADERS['/inventory']),
    QuickOrderMobile: lazyWithRetry(ROUTE_LOADERS['/quick-order']),
    FloorOrderPwaTestPage: lazyWithRetry(ROUTE_LOADERS['/pwa-test']),
    Reports: lazyWithRetry(ROUTE_LOADERS['/reports']),
    Payslip: lazyWithRetry(ROUTE_LOADERS['/my-payslip']),
    UtilityHub: lazyWithRetry(ROUTE_LOADERS['/utility-hub']),
    StickerStudioPage: lazyWithRetry(ROUTE_LOADERS['/sticker-studio']),
    PriceListStudio: lazyWithRetry(ROUTE_LOADERS['/price-list']),
    Settings: lazyWithRetry(ROUTE_LOADERS['/settings']),
    MachinesHub: lazyWithRetry(ROUTE_LOADERS['/machines']),
    CustomerPartsHub: lazyWithRetry(ROUTE_LOADERS['/customer-parts']),
    QuotationPage: lazyWithRetry(ROUTE_LOADERS['/quotation']),
    AiAuditor: lazyWithRetry(ROUTE_LOADERS['/ai-auditor']),
};

const preloadedPaths = new Set<string>();

/**
 * Speculatively warms the JS chunk for a navigation route on hover/focus/touch.
 * Clears its in-flight guard on failure so real click retries normally.
 */
export function preloadRoute(path: string, loaderMap: Record<string, RouteModuleLoader> = ROUTE_LOADERS): void {
    const cleanPath = path.split('?')[0];
    const loader = loaderMap[cleanPath];
    if (!loader || preloadedPaths.has(cleanPath)) return;

    preloadedPaths.add(cleanPath);
    loader().catch(() => {
        preloadedPaths.delete(cleanPath);
    });
}

/** Resets speculative preload tracking (primarily for unit tests). */
export function resetPreloadedRoutes(): void {
    preloadedPaths.clear();
}
