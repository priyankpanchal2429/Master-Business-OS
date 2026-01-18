import { Routes, Route, Navigate } from 'react-router-dom';
import { MainLayout } from './layouts/MainLayout';
import { ProtectedRoute } from '../components/ProtectedRoute';
import Login from '../features/auth/Login';

// Features
import { Dashboard } from '../features/dashboard/Dashboard';
import { Vendors } from '../features/vendors/Vendors';
import { EmployeeList } from '../features/employees/EmployeeList';
import { Payroll } from '../features/payroll/Payroll';
import { Inventory } from '../features/inventory/Inventory'; // Using my version
import { ReportsDashboard } from '../features/reports/ReportsDashboard';
import { Payslip } from '../features/payroll/Payslip';
import { UtilityHub } from '../features/utility/UtilityHub';
import { Settings } from '../features/settings/Settings';

import { Signup } from '../features/auth/Signup';
import { ForgotPassword } from '../features/auth/ForgotPassword';
import { ResetPassword } from '../features/auth/ResetPassword';

export const AppRoutes: React.FC = () => {
    return (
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

                    {/* Admin Routes */}
                    <Route path="/employees" element={<EmployeeList />} />
                    <Route path="/payroll" element={<Payroll />} />
                    <Route path="/inventory" element={<Inventory />} />
                    <Route path="/vendors" element={<Vendors />} />
                    <Route path="/reports" element={<ReportsDashboard />} />
                    <Route path="/utility-hub" element={<UtilityHub />} />
                    <Route path="/settings" element={<Settings />} />

                    {/* Staff Routes */}
                    <Route path="/my-payslip" element={<Payslip />} />
                </Route>
            </Route>

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
    );
};
