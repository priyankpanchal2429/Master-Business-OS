import React, { createContext, useContext, useEffect, useState } from 'react';
import { type User, login as apiLogin, logout as apiLogout, getMe } from './auth.service';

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
                    console.error('Auth Init Failed', error);
                    logout();
                }
            }
            setIsLoading(false);
        };
        initAuth();
    }, []); // Run once on mount

    const login = async (email: string, pass: string) => {
        setIsLoading(true);
        try {
            const { data } = await apiLogin(email, pass);
            localStorage.setItem('token', data.token);
            setToken(data.token);
            setUser(data.user);
        } catch (error) {
            throw error;
        } finally {
            setIsLoading(false);
        }
    };

    const logout = () => {
        apiLogout(); // Fire and forget
        localStorage.removeItem('token');
        setToken(null);
        setUser(null);
        window.location.href = '/login';
    };

    return (
        <AuthContext.Provider
            value={{
                user,
                token,
                isAuthenticated: !!user,
                isLoading,
                login,
                logout,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};
