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
    const [user, setUser] = useState<User | null>(null);
    const [token, setToken] = useState<string | null>(localStorage.getItem('token'));
    const [isLoading, setIsLoading] = useState<boolean>(true);

    // Load User on Mount
    useEffect(() => {
        const initAuth = async () => {
            if (token) {
                try {
                    const { user } = await getMe();
                    setUser(user);
                } catch (error) {
                    console.error('Auth Init Warning: Failed to fetch user profile, but keeping session active.', error);
                    // STRICT MODE: Do NOT clear token on network/server error.
                    // Keep the user "logged in" (isAuthenticated = true via token) so they can retry.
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
            delete api.defaults.headers.common['Authorization'];
        }
    }, [token]);

    const login = async (email: string, pass: string) => {
        setIsLoading(true);
        try {
            const { data } = await apiLogin(email, pass);

            // Immediate Sync: Prevent race condition where Navigate runs before Effect
            localStorage.setItem('token', data.token);
            api.defaults.headers.common['Authorization'] = `Bearer ${data.token}`;

            setToken(data.token);
            setUser(data.user);
        } finally {
            setIsLoading(false);
        }
    };

    const logout = () => {
        // apiLogout(); // Server is stateless (JWT), no need to call backend. 
        // Calling it causes a race condition with window.location.href (Network Error).

        setToken(null);
        setUser(null);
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
