import axios from 'axios';

// Strict Mode: Load from env or default to dynamic backend URL (Support LAN/Network Access)
const getDynamicBaseUrl = () => {
    if (typeof window === 'undefined') return '/api'; // Fallback for SSG/SSR
    return `http://${window.location.hostname}:5001/api`;
};

const API_URL = import.meta.env.DEV ? getDynamicBaseUrl() : (import.meta.env.VITE_API_BASE_URL || '/api');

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
                // STRICT MODE: Manual Sign-Out ONLY.
                // Do NOT auto-logout on 401. Just alert the user.
                console.warn('Session potentially expired (401), but keeping user on page.');
                // We rely on the user to click "Sign Out" if they are truly stuck.
                // const message = error.response.data?.error || 'Session Expired';
                // alert(`Authentication Error: ${message}. If issues persist, please Sign Out manually.`);
            } else {
                // HARD FAILURE HANDLING: Alert user on other errors
                // Debounce alert to prevent spam loops
                const now = Date.now();
                const lastAlert = parseInt(localStorage.getItem('last_api_alert') || '0');
                if (now - lastAlert > 2000) {
                    const message = error.response.data?.error || error.message || 'Unknown API Error';
                    alert(`API Error (${error.response.status}): ${message}`);
                    localStorage.setItem('last_api_alert', now.toString());
                }
            }
        } else if (error.request) {
            // Network Errors (Request made but no response)
            const now = Date.now();
            const lastAlert = parseInt(localStorage.getItem('last_network_alert') || '0');
            if (now - lastAlert > 5000) {
                alert(`Network Error: Server Unreachable or Connection Failed.\nDetails: ${error.message}`);
                localStorage.setItem('last_network_alert', now.toString());
            }
        } else {
            // Something happened in setting up the request
            console.error('API Setup Error:', error.message);
        }
        return Promise.reject(error);
    }
);

export default api;
