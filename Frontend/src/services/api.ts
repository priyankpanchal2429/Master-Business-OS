import axios from 'axios';

// Strict Mode: Load from env or default to 5001
const API_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5001/api';

// CRITICAL CONFIG CHECK: Alert if running on Vercel/Production but trying to hit Localhost
if (typeof window !== 'undefined' &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1' &&
    API_URL.includes('localhost')) {
    alert(`CONFIGURATION ERROR: Your frontend is on Production (${window.location.hostname}) but is trying to connect to LOCALHOST (${API_URL}). \n\nPlease go to Vercel > Settings > Environment Variables and set VITE_API_BASE_URL to your actual backend URL.`);
}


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
        if (error.response) {
            if (error.response.status === 401) {
                // Logic: If 401, token is invalid. Clear and redirect.
                localStorage.removeItem('token');
                if (window.location.pathname !== '/login') {
                    window.location.href = '/login';
                }
            } else {
                // HARD FAILURE HANDLING: Alert user on other errors
                const message = error.response.data?.error || error.message || 'Unknown API Error';
                alert(`API Error (${error.response.status}): ${message}`);
            }
        } else {
            alert(`Network Error: ${error.message}`);
        }
        return Promise.reject(error);
    }
);

export default api;
