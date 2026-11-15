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
    // SWR: Do not block initial UI render if cached credentials already exist in localStorage
    const [isLoading, setIsLoading] = useState<boolean>(() => {
        if (typeof window === 'undefined') return false;
        const hasToken = !!localStorage.getItem('token');
        const hasUser = !!localStorage.getItem('user');
        // Only block initial render if a token exists but user data has not yet been loaded
        return hasToken && !hasUser;
    });

    const logout = () => {
        // Explicit Manual Cleanup
        setToken(null);
        setRefreshToken(null);
        setUser(null);
        localStorage.removeItem('token');
        localStorage.removeItem('refreshToken');
        localStorage.removeItem('user');
        sessionStorage.clear();

        delete api.defaults.headers.common['Authorization'];

        // Force hard redirect to clear memory states only if not already on /login
        if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) {
            window.location.href = '/login';
        }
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
                // Check if error is strictly auth failure (401 / 403)
                const status = (error as any)?.response?.status;
                const errorMessage = error instanceof Error ? error.message : String(error);
                if (status === 401 || status === 403 || errorMessage.includes('401') || errorMessage.includes('403')) {
                    console.warn('Auth token invalid/expired. Forcing logout.');
                    logout();
                    return;
                } else {
                    console.warn('Network or server error during auth check, keeping local session active:', errorMessage);
                }
            } finally {
                setIsLoading(false);
            }
        };
        initAuth();
         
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
