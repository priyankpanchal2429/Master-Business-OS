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

// Lazy load other pages for better performance
const Signup = React.lazy(() => import('../features/auth/Signup').then(m => ({ default: m.Signup })));
const ForgotPassword = React.lazy(() => import('../features/auth/ForgotPassword').then(m => ({ default: m.ForgotPassword })));
const ResetPassword = React.lazy(() => import('../features/auth/ResetPassword').then(m => ({ default: m.ResetPassword })));

const Dashboard = React.lazy(() => import('../features/dashboard/Dashboard').then(m => ({ default: m.Dashboard })));
const Vendors = React.lazy(() => import('../features/vendors/Vendors').then(m => ({ default: m.Vendors })));
const EmployeeList = React.lazy(() => import('../features/employees/EmployeeList').then(m => ({ default: m.EmployeeList })));
const Payroll = React.lazy(() => import('../features/payroll/Payroll').then(m => ({ default: m.Payroll })));
const Inventory = React.lazy(() => import('../features/inventory/Inventory').then(m => ({ default: m.Inventory })));
const Reports = React.lazy(() => import('../features/reports/Reports').then(m => ({ default: m.Reports })));
const Payslip = React.lazy(() => import('../features/payroll/Payslip').then(m => ({ default: m.Payslip })));
const UtilityHub = React.lazy(() => import('../features/utility/UtilityHub').then(m => ({ default: m.UtilityHub })));
const StickerStudioPage = React.lazy(() => import('../features/utility/StickerStudioPage').then(m => ({ default: m.StickerStudioPage })));
const PriceListStudio = React.lazy(() => import('../features/utility/PriceListStudio').then(m => ({ default: m.PriceListStudio })));
const Settings = React.lazy(() => import('../features/settings/Settings').then(m => ({ default: m.Settings })));
const MachinesHub = React.lazy(() => import('../features/machines/MachinesHub').then(m => ({ default: m.MachinesHub })));
const CustomerPartsHub = React.lazy(() => import('../features/customer-parts/CustomerPartsHub').then(m => ({ default: m.CustomerPartsHub })));
const AiAuditor = React.lazy(() => import('../features/ai-auditor/AiAuditor').then(m => ({ default: m.AiAuditor })));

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
