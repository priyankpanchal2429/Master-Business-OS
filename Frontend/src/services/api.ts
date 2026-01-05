<<<<<<< Updated upstream
const API_BASE = import.meta.env.VITE_API_BASE_URL || 'https://master-business-os.onrender.com';

export const api = {
    get: async (path: string) => {
        const res = await fetch(`${API_BASE}${path}`);
        if (!res.ok) throw new Error(`GET ${path} failed`);
        return res.json();
    },
    post: async (path: string, data: any) => {
        const res = await fetch(`${API_BASE}${path}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        return { ok: res.ok, data: await res.json() };
    },
    put: async (path: string, data: any) => {
        const res = await fetch(`${API_BASE}${path}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        return { ok: res.ok, data: await res.json() };
    }
};
=======
import axios from 'axios';

// Strict Mode: Load from env or default to 5001
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001/api';

const api = axios.create({
    baseURL: API_URL,
    headers: {
        'Content-Type': 'application/json',
    },
});

// Request Interceptor: Attach Token
api.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem('token');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => Promise.reject(error)
);

// Response Interceptor: Handle 401 (Logout)
api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response && error.response.status === 401) {
            // Logic: If 401, token is invalid. Clear and redirect.
            // NOTE: We do NOT have refresh tokens in this phase per STRICT scope.
            localStorage.removeItem('token');
            if (window.location.pathname !== '/login') {
                window.location.href = '/login';
            }
        }
        return Promise.reject(error);
    }
);

export default api;
>>>>>>> Stashed changes
