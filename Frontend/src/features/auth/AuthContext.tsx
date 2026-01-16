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

    // Load User on Mount (Background Refresh)
    useEffect(() => {
        const initAuth = async () => {
            if (token) {
                try {
                    // Try to fetch latest profile (Sync)
                    const { user: refreshedUser } = await getMe();
                    setUser(refreshedUser);
                    localStorage.setItem('user', JSON.stringify(refreshedUser)); // Update cache
                } catch (error) {
                    // If 401, token is invalid/expired - force logout
                    const errorMessage = error instanceof Error ? error.message : String(error);
                    if (errorMessage.includes('Not authorized') || errorMessage.includes('Session expired')) {
                        console.error('Auth Init: Token invalid or expired. Forcing logout.');
                        logout();
                        return;
                    }
                    // For other errors (network, etc.), keep cached session
                    console.error('Auth Init Warning: Failed to sync user profile. Using cached session.', error);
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

    const logout = () => {
        // Explicit Manual Cleanup
        setToken(null);
        setRefreshToken(null);
        setUser(null);
        localStorage.removeItem('token');
        localStorage.removeItem('refreshToken');
        localStorage.removeItem('user'); // Clear specific items

        window.location.href = '/login';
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
