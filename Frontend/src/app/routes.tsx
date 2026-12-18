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
import { LAZY_ROUTE_COMPONENTS } from './routeLoaders';

const {
    Signup,
    ForgotPassword,
    ResetPassword,
    Dashboard,
    Vendors,
    EmployeeList,
    Payroll,
    Inventory,
    QuickOrderMobile,
    FloorOrderPwaTestPage,
    Reports,
    Payslip,
    UtilityHub,
    StickerStudioPage,
    PriceListStudio,
    Settings,
    MachinesHub,
    CustomerPartsHub,
    QuotationPage,
    AiAuditor,
} = LAZY_ROUTE_COMPONENTS;

export const AppRoutes: React.FC = () => {
    return (
        <Suspense fallback={<PageLoader />}>
            <Routes>
                <Route path="/login" element={<Login />} />
                <Route path="/signup" element={<Signup />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route path="/pwa-test" element={<FloorOrderPwaTestPage />} />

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
