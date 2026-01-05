import React from 'react';
<<<<<<< Updated upstream
import { Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { MainLayout } from './layouts/MainLayout';
import { Dashboard } from '../features/dashboard/Dashboard';
import { EmployeeList } from '../features/employees/EmployeeList';
import { Inventory } from '../features/inventory/Inventory';
import { Vendors } from '../features/vendors/Vendors';
import { Payroll } from '../features/payroll/Payroll';
import { Reports } from '../features/reports/Reports';
import { Settings } from '../features/settings/Settings';
import { Login } from '../features/auth/Login';

const ProtectedRoute = () => {
    const token = localStorage.getItem('token');
    return token ? <Outlet /> : <Navigate to="/login" replace />;
};
=======
import { Routes, Route, Navigate } from 'react-router-dom';
import { MainLayout } from './layouts/MainLayout';
import { ProtectedRoute } from '../components/ProtectedRoute';
import Login from '../features/auth/Login';

// Features
import { EmployeeList } from '../features/employees/EmployeeList';
import { PayrollRuns } from '../features/payroll/PayrollRuns';
import { InventoryItems } from '../features/inventory/InventoryItems';
import { ReportsDashboard } from '../features/reports/ReportsDashboard';
import { Payslip } from '../features/payroll/Payslip';
>>>>>>> Stashed changes

export const AppRoutes: React.FC = () => {
    return (
        <Routes>
            <Route path="/login" element={<Login />} />

<<<<<<< Updated upstream
            <Route element={<ProtectedRoute />}>
                <Route path="/" element={<MainLayout />}>
                    <Route index element={<Navigate to="/dashboard" replace />} />
                    <Route path="dashboard" element={<Dashboard />} />
                    <Route path="employees" element={<EmployeeList />} />
                    <Route path="inventory" element={<Inventory />} />
                    <Route path="vendors" element={<Vendors />} />
                    <Route path="payroll" element={<Payroll />} />
                    <Route path="reports" element={<Reports />} />
                    <Route path="settings" element={<Settings />} />
                </Route>
            </Route>
        </Routes>
    );
};

=======
            {/* Protected Area */}
            <Route element={<ProtectedRoute />}>
                <Route element={<MainLayout />}>
                    <Route path="/" element={<div className="text-2xl font-bold">Welcome to MasterOS</div>} />

                    {/* Admin Routes */}
                    <Route path="/employees" element={<EmployeeList />} />
                    <Route path="/payroll" element={<PayrollRuns />} />
                    <Route path="/inventory" element={<InventoryItems />} />
                    <Route path="/reports" element={<ReportsDashboard />} />

                    {/* Staff Routes */}
                    <Route path="/my-payslip" element={<Payslip />} />
                </Route>
            </Route>

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
    );
};
>>>>>>> Stashed changes
