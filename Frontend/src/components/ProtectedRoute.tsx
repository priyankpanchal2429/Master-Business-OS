import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import useAuth from '../features/auth/useAuth';

export const ProtectedRoute: React.FC = () => {
    const { isAuthenticated, isLoading } = useAuth();

    if (isLoading) {
        return (
            <div className="flex items-center justify-center min-h-screen bg-[#0f172a]">
                <div className="flex flex-col items-center gap-4">
                    <div className="w-12 h-12 border-4 border-blue-500/30 border-t-blue-500 rounded-full animate-spin"></div>
                    <span className="text-slate-400 text-sm font-medium">Verifying Session...</span>
                </div>
            </div>
        );
    }

    // STRICT: specific check for unauthenticated users
    if (!isAuthenticated) {
        return <Navigate to="/login" replace />;
    }

    return <Outlet />;
};

// export default ProtectedRoute;
