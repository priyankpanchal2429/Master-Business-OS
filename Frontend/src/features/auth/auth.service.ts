import api from '../../services/api';

export interface User {
    id: string;
    email: string;
    role: 'OWNER' | 'ADMIN' | 'STAFF';
    first_name: string;
}

export interface AuthResponse {
    success: boolean;
    data: {
        token: string;
        refreshToken: string;
        user: User;
    };
}

export const login = async (email: string, password: string): Promise<AuthResponse> => {
    const response = await api.post<AuthResponse>('/auth/login', { email, password });
    return response.data;
};

export const signup = async (data: { name: string; email: string; password: string }): Promise<AuthResponse> => {
    const response = await api.post<AuthResponse>('/auth/signup', data);
    return response.data;
};

export const forgotPassword = async (email: string): Promise<{ success: boolean; message: string }> => {
    const response = await api.post('/auth/forgot-password', { email });
    return response.data;
};

export const resetPassword = async (token: string, newPassword: string): Promise<{ success: boolean }> => {
    const response = await api.post('/auth/reset-password', { token, newPassword });
    return response.data;
};

// Refresh Token Call
export const refreshToken = async (refreshToken: string): Promise<AuthResponse> => {
    const response = await api.post<AuthResponse>('/auth/refresh', { refreshToken });
    return response.data;
};

export const logout = async (): Promise<void> => {
    await api.post('/auth/logout');
};

export const getMe = async (): Promise<{ success: boolean; user: User }> => {
    const response = await api.get('/auth/me');
    return response.data;
};
