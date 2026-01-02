import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { MainLayout } from './layouts/MainLayout';
import { Dashboard } from '../features/dashboard/Dashboard';
import { EmployeeList } from '../features/employees/EmployeeList';
import { Inventory } from '../features/inventory/Inventory';
import { Payroll } from '../features/payroll/Payroll';
import { Reports } from '../features/reports/Reports';

export const AppRoutes: React.FC = () => {
    return (
        <Routes>
            {/* Redirect /login to dashboard since auth is disabled */}
            <Route path="/login" element={<Navigate to="/dashboard" replace />} />

            <Route path="/" element={<MainLayout />}>
                <Route index element={<Navigate to="/dashboard" replace />} />
                <Route path="dashboard" element={<Dashboard />} />
                <Route path="employees" element={<EmployeeList />} />
                <Route path="inventory" element={<Inventory />} />
                <Route path="payroll" element={<Payroll />} />
                <Route path="reports" element={<Reports />} />
            </Route>
        </Routes>
    );
};

