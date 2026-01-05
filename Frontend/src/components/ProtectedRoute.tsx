import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import useAuth from '../features/auth/useAuth';

interface Props {
    allowedRoles?: string[];
}

export const ProtectedRoute: React.FC<Props> = ({ allowedRoles }) => {
    const { isAuthenticated, isLoading, user } = useAuth();

    if (isLoading) {
        return <div>Loading System...</div>;
    }

    if (!isAuthenticated || !user) {
        return <Navigate to="/login" replace />;
    }

    if (allowedRoles && !allowedRoles.includes(user.role)) {
        return (
            <div style={{ padding: '20px', color: 'red' }}>
                <h1>403 Forbidden</h1>
                <p>You do not have permission to access this resource.</p>
            </div>
        );
    }

    return <Outlet />;
};

// export default ProtectedRoute;
