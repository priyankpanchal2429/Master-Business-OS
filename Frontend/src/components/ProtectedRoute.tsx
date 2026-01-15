import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import useAuth from '../features/auth/useAuth';

interface Props {
    allowedRoles?: string[];
}

export const ProtectedRoute: React.FC<Props> = ({ allowedRoles }) => {
    const { isAuthenticated, isLoading, user } = useAuth();

    if (isLoading) {
        if (isLoading) {
            return (
                <div className="flex items-center justify-center min-h-screen bg-gray-50">
                    <div className="text-center">
                        <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                        <p className="text-gray-500 font-medium">Loading System...</p>
                    </div>
                </div>
            );
        }
    }

    // 1. Not Authenticated (No Token) -> Redirect to Login
    if (!isAuthenticated) {
        return <Navigate to="/login" replace />;
    }

    // 2. Authenticated but User Data Parsing Failed needed for Role Warning?
    // If we have token (isAuthenticated) but no user, we are in a 'partial' state (likely network error on init).
    // Instead of redirecting to login (Auto-Logout), show a 'Network Retry' screen.
    if (!user) {
        return (
            <div className="flex flex-col items-center justify-center min-h-screen bg-gray-50 p-6 text-center">
                <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-4">
                    <svg className="w-8 h-8 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                </div>
                <h2 className="text-xl font-bold text-gray-900 mb-2">Connection Issues</h2>
                <p className="text-gray-500 max-w-md mb-6">
                    We verified your session, but couldn't load your profile details due to a network error. You are still logged in.
                </p>
                <button
                    onClick={() => window.location.reload()}
                    className="bg-blue-600 text-white px-6 py-2 rounded-lg font-bold hover:bg-blue-700 transition-colors"
                >
                    Retry Connection
                </button>
            </div>
        );
    }

    // 3. RBAC Check (Only if we have User)
    if (allowedRoles && !allowedRoles.includes(user.role)) {
        return (
            <div className="flex flex-col items-center justify-center min-h-screen bg-gray-50 p-6 text-center">
                <h1 className="text-4xl font-black text-gray-900 mb-2">403</h1>
                <p className="text-xl font-bold text-gray-800 mb-2">Access Denied</p>
                <p className="text-gray-500">You do not have permission to access this resource.</p>
            </div>
        );
    }

    return <Outlet />;
};

// export default ProtectedRoute;
