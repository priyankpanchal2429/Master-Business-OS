import React, { createContext, useContext, useEffect, useState } from 'react';
import { type User, login as apiLogin, getMe } from './auth.service';
import api from '../../services/api';

interface AuthContextType {
    user: User | null;
    token: string | null;
    isAuthenticated: boolean;
    isLoading: boolean;
    login: (email: string, pass: string) => Promise<void>;
    logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    // 1. Initialize State from LocalStorage (Robust Persistence)
    const [user, setUser] = useState<User | null>(() => {
        try {
            const savedUser = localStorage.getItem('user');
            return savedUser ? JSON.parse(savedUser) : null;
        } catch {
            return null;
        }
    });
    const [token, setToken] = useState<string | null>(localStorage.getItem('token'));
    // New: Refresh Token State
    const [refreshToken, setRefreshToken] = useState<string | null>(localStorage.getItem('refreshToken'));
    const [isLoading, setIsLoading] = useState<boolean>(true);

    const logout = () => {
        // Explicit Manual Cleanup
        setToken(null);
        setRefreshToken(null);
        setUser(null);
        localStorage.clear(); // Clear EVERYTHING to be safe
        sessionStorage.clear();

        delete api.defaults.headers.common['Authorization'];

        // Force hard redirect to clear memory states
        window.location.href = '/login';
    };


    // Load User on Mount (Background Refresh)
    useEffect(() => {
        const initAuth = async () => {
            // STRICT: If no token exists, stop immediate loading and ensure we are logged out
            if (!token) {
                setIsLoading(false);
                return;
            }

            try {
                // Try to fetch latest profile (Sync)
                const { user: refreshedUser } = await getMe();
                setUser(refreshedUser);
                localStorage.setItem('user', JSON.stringify(refreshedUser)); // Update cache
            } catch (error) {
                // If ANY error occurs during initial auth check that implies invalidity, logout immediately
                console.error('Auth Init: Failed to validate session.', error);

                // Only keep session if it's strictly a network connectivity error (not 401/403)
                const errorMessage = error instanceof Error ? error.message : String(error);
                if (errorMessage.includes('Network error') && !errorMessage.includes('401')) {
                    console.warn('Network error during auth check, keeping offline session.');
                } else {
                    // For 401, 403, or other application errors, Force Logout
                    logout();
                    return;
                }
            }
            setIsLoading(false);
        };
        initAuth();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []); // Run once on mount

    // Sync token with localStorage and API headers
    useEffect(() => {
        if (token) {
            localStorage.setItem('token', token);
            api.defaults.headers.common['Authorization'] = `Bearer ${token}`; // Set global header
        } else {
            localStorage.removeItem('token');
            // Do NOT remove 'user' here to avoid flickers, handle in logout explicitly
            delete api.defaults.headers.common['Authorization'];
        }
    }, [token]);

    // Sync refresh token
    useEffect(() => {
        if (refreshToken) {
            localStorage.setItem('refreshToken', refreshToken);
        } else {
            localStorage.removeItem('refreshToken');
        }
    }, [refreshToken]);

    const login = async (email: string, pass: string) => {
        setIsLoading(true);
        try {
            const { data } = await apiLogin(email, pass);

            // Immediate Sync: Prevent race condition where Navigate runs before Effect
            localStorage.setItem('token', data.token);
            localStorage.setItem('refreshToken', data.refreshToken); // PERSIST REFRESH TOKEN
            localStorage.setItem('user', JSON.stringify(data.user)); // PERSIST USER
            api.defaults.headers.common['Authorization'] = `Bearer ${data.token}`;

            setToken(data.token);
            setRefreshToken(data.refreshToken); // SET STATE
            setUser(data.user);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <AuthContext.Provider
            value={{
                user,
                token,
                isAuthenticated: !!token,
                isLoading,
                login,
                logout,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};
