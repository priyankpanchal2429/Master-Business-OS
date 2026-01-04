import React from 'react';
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

export const AppRoutes: React.FC = () => {
    return (
        <Routes>
            <Route path="/login" element={<Login />} />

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

