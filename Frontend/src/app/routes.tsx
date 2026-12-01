import React, { Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { MainLayout } from './layouts/MainLayout';
import { ProtectedRoute } from '../components/ProtectedRoute';

// Loading spinner for lazy loaded components
const PageLoader = () => (
    <div className="min-h-screen bg-bg-app dark:bg-dark-bg flex items-center justify-center transition-colors">
        <div className="flex flex-col items-center gap-3">
            <div className="w-10 h-10 border-2 border-slate-300 dark:border-dark-border border-t-slate-900 dark:border-t-white rounded-full animate-spin"></div>
            <span className="text-slate-500 dark:text-dark-muted text-xs font-bold uppercase tracking-wider">Loading...</span>
        </div>
    </div>
);

import Login from '../features/auth/Login';
import { lazyWithRetry } from '../utils/lazyWithRetry';

// Lazy load other pages with resilient retry & auto-recovery against chunk load errors
const Signup = lazyWithRetry(() => import('../features/auth/Signup').then(m => ({ default: m.Signup })));
const ForgotPassword = lazyWithRetry(() => import('../features/auth/ForgotPassword').then(m => ({ default: m.ForgotPassword })));
const ResetPassword = lazyWithRetry(() => import('../features/auth/ResetPassword').then(m => ({ default: m.ResetPassword })));

const Dashboard = lazyWithRetry(() => import('../features/dashboard/Dashboard').then(m => ({ default: m.Dashboard })));
const Vendors = lazyWithRetry(() => import('../features/vendors/Vendors').then(m => ({ default: m.Vendors })));
const EmployeeList = lazyWithRetry(() => import('../features/employees/EmployeeList').then(m => ({ default: m.EmployeeList })));
const Payroll = lazyWithRetry(() => import('../features/payroll/Payroll').then(m => ({ default: m.Payroll })));
const Inventory = lazyWithRetry(() => import('../features/inventory/Inventory').then(m => ({ default: m.Inventory })));
const QuickOrderMobile = lazyWithRetry(() => import('../features/inventory/QuickOrderMobile').then(m => ({ default: m.QuickOrderMobile })));
const Reports = lazyWithRetry(() => import('../features/reports/Reports').then(m => ({ default: m.Reports })));
const Payslip = lazyWithRetry(() => import('../features/payroll/Payslip').then(m => ({ default: m.Payslip })));
const UtilityHub = lazyWithRetry(() => import('../features/utility/UtilityHub').then(m => ({ default: m.UtilityHub })));
const StickerStudioPage = lazyWithRetry(() => import('../features/utility/StickerStudioPage').then(m => ({ default: m.StickerStudioPage })));
const PriceListStudio = lazyWithRetry(() => import('../features/utility/PriceListStudio').then(m => ({ default: m.PriceListStudio })));
const Settings = lazyWithRetry(() => import('../features/settings/Settings').then(m => ({ default: m.Settings })));
const MachinesHub = lazyWithRetry(() => import('../features/machines/MachinesHub').then(m => ({ default: m.MachinesHub })));
const CustomerPartsHub = lazyWithRetry(() => import('../features/customer-parts/CustomerPartsHub').then(m => ({ default: m.CustomerPartsHub })));
const QuotationPage = lazyWithRetry(() => import('../features/quotation/QuotationPage').then(m => ({ default: m.QuotationPage })));
const AiAuditor = lazyWithRetry(() => import('../features/ai-auditor/AiAuditor').then(m => ({ default: m.AiAuditor })));

export const AppRoutes: React.FC = () => {
    return (
        <Suspense fallback={<PageLoader />}>
            <Routes>
                <Route path="/login" element={<Login />} />
                <Route path="/signup" element={<Signup />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/reset-password" element={<ResetPassword />} />

                {/* Protected Area */}
                <Route element={<ProtectedRoute />}>
                    <Route path="/quick-order" element={<QuickOrderMobile />} />
                    <Route path="/re-quote" element={<QuotationPage standaloneMobile />} />
                    <Route element={<MainLayout />}>
                        <Route path="/" element={<Navigate to="/dashboard" replace />} />
                        <Route path="/dashboard" element={<Dashboard />} />
                        <Route path="/daily-cash" element={<Navigate to="/dashboard" replace />} />

                        {/* Admin Routes */}
                        <Route path="/employees" element={<EmployeeList />} />
                        <Route path="/payroll" element={<Payroll />} />
                        <Route path="/inventory" element={<Inventory />} />
                        <Route path="/vendors" element={<Vendors />} />
                        <Route path="/reports" element={<Reports />} />
                        <Route path="/utility-hub" element={<UtilityHub />} />
                        <Route path="/sticker-studio" element={<StickerStudioPage />} />
                        <Route path="/price-list" element={<PriceListStudio />} />
                        <Route path="/machines" element={<MachinesHub />} />
                        <Route path="/quotation" element={<QuotationPage />} />
                        <Route path="/customer-parts" element={<CustomerPartsHub />} />
                        <Route path="/ai-auditor" element={<AiAuditor />} />
                        <Route path="/settings" element={<Settings />} />

                        {/* Staff Routes */}
                        <Route path="/my-payslip" element={<Payslip />} />
                    </Route>
                </Route>

                {/* Fallback */}
                <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
        </Suspense>
    );
};
