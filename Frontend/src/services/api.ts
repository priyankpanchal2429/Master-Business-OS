import axios from 'axios';

// Strict Mode: Load from env or default to 5001
const API_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5001/api';
// const API_URL = 'https://master-business-os.onrender.com/api'; // Correct Render URL provided by user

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
