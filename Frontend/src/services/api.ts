import axios from 'axios';

/**
 * ROBUST API CLIENT
 * - Works in both localhost and production
 * - No proxy dependency
 * - Explicit error handling
 */

// Determine API URL based on environment
const getApiBaseUrl = (): string => {
    // Production: Use environment variable (MUST be set in Vercel/hosting)
    if (import.meta.env.VITE_API_BASE_URL) {
        return import.meta.env.VITE_API_BASE_URL;
    }

    // Development: Dynamic URL based on current hostname (supports LAN access)
    if (import.meta.env.DEV) {
        if (typeof window !== 'undefined') {
            return `http://${window.location.hostname}:5001/api`;
        }
        return 'http://localhost:5001/api';
    }

    // Fallback for production without env var (will likely fail, but provides clear error)
    return 'https://master-business-os.onrender.com/api';
};

const API_URL = getApiBaseUrl();

// CRITICAL: Validate configuration on load
if (typeof window !== 'undefined') {
    const isProduction = !window.location.hostname.includes('localhost') &&
        !window.location.hostname.includes('127.0.0.1') &&
        !window.location.hostname.match(/^192\.168\.|^10\.|^172\./);

    if (isProduction && API_URL.includes('localhost')) {
        console.error(`
╔══════════════════════════════════════════════════════════════╗
║  CONFIGURATION ERROR                                          ║
╠══════════════════════════════════════════════════════════════╣
║  Frontend: ${window.location.hostname}
║  API URL:  ${API_URL}
║                                                              ║
║  You are in PRODUCTION but API points to LOCALHOST!         ║
║  Set VITE_API_BASE_URL in your hosting environment.         ║
╚══════════════════════════════════════════════════════════════╝
        `);
    }
}

// Create axios instance with robust defaults
const api = axios.create({
    baseURL: API_URL,
    timeout: 60000, // 60 second default timeout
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

// Shared refresh token promise mutex to prevent concurrent duplicate /auth/refresh calls
let activeRefreshTokenPromise: Promise<string | null> | null = null;

async function requestNewToken(): Promise<string | null> {
    const refreshToken = localStorage.getItem('refreshToken');
    if (!refreshToken) return null;

    try {
        const refreshResponse = await fetch(`${API_URL}/auth/refresh`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ refreshToken })
        });

        if (refreshResponse.ok) {
            const data = await refreshResponse.json();
            if (data.success && data.data?.token) {
                const newToken = data.data.token;
                localStorage.setItem('token', newToken);
                api.defaults.headers.common['Authorization'] = `Bearer ${newToken}`;
                return newToken;
            }
        }
        return null;
    } catch (err) {
        console.error('Token refresh network error:', err);
        return null;
    }
}

function getRefreshTokenPromise(): Promise<string | null> {
    if (!activeRefreshTokenPromise) {
        activeRefreshTokenPromise = requestNewToken().finally(() => {
            activeRefreshTokenPromise = null;
        });
    }
    return activeRefreshTokenPromise;
}

// Response Interceptor: Handle errors with refresh token logic
api.interceptors.response.use(
    (response) => response,
    async (error) => {
        const originalRequest = error.config;

        // Handle network errors (no response received)
        if (!error.response) {
            const errorMessage = error.code === 'ECONNABORTED'
                ? 'Request timed out. Please check your connection.'
                : 'Network error: Server unreachable. Please check if backend is running.';

            console.error('Network Error:', {
                message: error.message,
                code: error.code,
                url: originalRequest?.url,
                baseURL: API_URL
            });

            return Promise.reject(new Error(errorMessage));
        }

        // Check if the request is to an auth endpoint
        const requestUrl = originalRequest?.url || '';
        const isAuthEndpoint =
            requestUrl.includes('/auth/login') ||
            requestUrl.includes('/auth/refresh') ||
            requestUrl.includes('/auth/signup') ||
            requestUrl.includes('/auth/forgot-password') ||
            requestUrl.includes('/auth/reset-password');

        // Handle 401: Token expired - try refresh with shared mutex to prevent parallel duplicate calls
        if (error.response.status === 401 && !originalRequest._retry && !isAuthEndpoint) {
            originalRequest._retry = true;

            try {
                const newToken = await getRefreshTokenPromise();

                if (newToken) {
                    originalRequest.headers['Authorization'] = `Bearer ${newToken}`;
                    return api(originalRequest);
                }

                // Refresh failed or no refresh token - clear credentials
                console.warn('Session expired. Logging out...');
                localStorage.removeItem('token');
                localStorage.removeItem('refreshToken');
                localStorage.removeItem('user');

                // Prevent infinite reload loops if already on an auth screen
                const isAuthPage = typeof window !== 'undefined' && (
                    window.location.pathname.startsWith('/login') ||
                    window.location.pathname.startsWith('/signup') ||
                    window.location.pathname.startsWith('/forgot-password') ||
                    window.location.pathname.startsWith('/reset-password')
                );

                if (!isAuthPage && typeof window !== 'undefined') {
                    window.location.href = '/login?session=expired';
                }
                return Promise.reject(new Error('Session expired. Please log in again.'));
            } catch (refreshError) {
                console.error('Token refresh failed:', refreshError);
                // Force logout on refresh failure
                localStorage.removeItem('token');
                localStorage.removeItem('refreshToken');
                localStorage.removeItem('user');

                const isAuthPage = typeof window !== 'undefined' && (
                    window.location.pathname.startsWith('/login') ||
                    window.location.pathname.startsWith('/signup') ||
                    window.location.pathname.startsWith('/forgot-password') ||
                    window.location.pathname.startsWith('/reset-password')
                );

                if (!isAuthPage && typeof window !== 'undefined') {
                    window.location.href = '/login?session=expired';
                }
                return Promise.reject(new Error('Session expired. Please log in again.'));
            }
        }


        // Handle other HTTP errors
        const status = error.response.status;
        const serverMessage = error.response.data?.error || error.response.data?.message;

        let errorMessage = serverMessage || 'An unexpected error occurred';

        // Preserve server messages for 403 to show exact authorization issues (e.g., "Forbidden: Role STAFF is not authorized")
        if (status === 403 && !serverMessage) errorMessage = 'Access denied. You do not have permission.';
        if (status === 404 && !serverMessage) errorMessage = `Resource not found: ${originalRequest.url}`;
        if (status >= 500 && !serverMessage) errorMessage = 'Server error. Please try again later.';

        error.message = errorMessage;
        return Promise.reject(error);
    }
);

export default api;
