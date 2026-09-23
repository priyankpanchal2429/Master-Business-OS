import React, { Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { MainLayout } from './layouts/MainLayout';
import { ProtectedRoute } from '../components/ProtectedRoute';

// Loading spinner for lazy loaded components
const PageLoader = () => (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
            <div className="w-12 h-12 border-4 border-blue-500/30 border-t-blue-500 rounded-full animate-spin"></div>
            <span className="text-slate-400 text-sm font-medium">Loading...</span>
        </div>
    </div>
);

// Lazy load all pages for better performance
const Login = React.lazy(() => import('../features/auth/Login'));
const Signup = React.lazy(() => import('../features/auth/Signup').then(m => ({ default: m.Signup })));
const ForgotPassword = React.lazy(() => import('../features/auth/ForgotPassword').then(m => ({ default: m.ForgotPassword })));
const ResetPassword = React.lazy(() => import('../features/auth/ResetPassword').then(m => ({ default: m.ResetPassword })));

const Dashboard = React.lazy(() => import('../features/dashboard/Dashboard').then(m => ({ default: m.Dashboard })));
const DailyCashPage = React.lazy(() => import('../features/daily-cash/DailyCashPage').then(m => ({ default: m.DailyCashPage })));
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
                        <Route path="/daily-cash" element={<DailyCashPage />} />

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
