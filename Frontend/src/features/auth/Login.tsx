import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { Icons } from '../../components/Icons';
import useAuth from './useAuth'; // Hybrid import

export const Login: React.FC = () => {
    const { login } = useAuth(); // Stashed Logic
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [sessionExpired, setSessionExpired] = useState(false);
    const emailRef = useRef<HTMLInputElement>(null);

    // UX Rule: Focus on mount and check for session expiration
    useEffect(() => {
        emailRef.current?.focus();
        if (searchParams.get('session') === 'expired') {
            setSessionExpired(true);
        }
    }, [searchParams]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError(null);

        try {
            await login(email, password); // Stashed Logic
            navigate('/dashboard');
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
        } catch (err: any) {
            setError(err.response?.data?.error || err.response?.data?.message || 'Login failed. Please check your credentials.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 w-full max-w-md p-8">
                <div className="text-center mb-8">
                    <div className="inline-flex p-3 bg-blue-50 rounded-full text-blue-600 mb-4">
                        <Icons.Logo />
                    </div>
                    <h1 className="text-2xl font-bold text-gray-900">Master Business OS</h1>
                    <p className="text-gray-500 mt-2">Sign in to your workspace</p>
                </div>

                {sessionExpired && (
                    <div className="bg-yellow-50 text-yellow-800 p-3 rounded text-sm mb-6 flex items-center gap-2">
                        <Icons.Alert /> Your session has expired. Please log in again.
                    </div>
                )}

                {error && (
                    <div className="bg-red-50 text-red-700 p-3 rounded text-sm mb-6 flex items-center gap-2">
                        <Icons.Alert /> {error}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-6">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Email Address</label>
                        <input
                            ref={emailRef}
                            type="email"
                            required
                            className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-sm"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="name@company.com"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
                        <input
                            type="password"
                            required
                            className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-sm"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="••••••••"
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full flex justify-center py-3 px-4 border border-transparent rounded-xl shadow-lg shadow-blue-200 text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-all transform hover:scale-[1.02]"
                    >
                        {loading ? 'Signing in...' : 'Sign In'}
                    </button>
                </form>

                <div className="mt-6 space-y-4">
                    <div className="text-center">
                        <Link to="/forgot-password" className="text-sm font-medium text-blue-600 hover:text-blue-500">Forgot password?</Link>
                    </div>
                    <div className="relative">
                        <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-gray-200"></div></div>
                        <div className="relative flex justify-center text-sm"><span className="px-2 bg-white text-gray-500">Or</span></div>
                    </div>
                    <div className="text-center text-sm">
                        <span className="text-gray-500">Don't have an account? </span>
                        <Link to="/signup" className="font-bold text-blue-600 hover:text-blue-500">Sign up</Link>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Login;
