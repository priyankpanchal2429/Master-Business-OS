import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import useAuth from '../features/auth/useAuth';
import { buildLoginRedirectUrl } from '../features/auth/authRedirect';

export const ProtectedRoute: React.FC = () => {
    const { isAuthenticated, isLoading } = useAuth();
    const location = useLocation();

    if (isLoading) {
        return (
            <div className="flex items-center justify-center min-h-screen bg-bg-app dark:bg-dark-bg transition-colors">
                <div className="flex flex-col items-center gap-3">
                    <div className="w-10 h-10 border-2 border-slate-300 dark:border-dark-border border-t-slate-900 dark:border-t-white rounded-full animate-spin"></div>
                    <span className="text-slate-500 dark:text-dark-muted text-xs font-bold uppercase tracking-wider">Verifying Session...</span>
                </div>
            </div>
        );
    }

    // STRICT: specific check for unauthenticated users
    if (!isAuthenticated) {
        const loginUrl = buildLoginRedirectUrl(`${location.pathname}${location.search}`, false);
        return <Navigate to={loginUrl} state={{ from: location }} replace />;
    }

    return <Outlet />;
};

// export default ProtectedRoute;
