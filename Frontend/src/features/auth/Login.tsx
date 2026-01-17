import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { Icons } from '../../components/Icons';
import useAuth from './useAuth';
import loginIllustration from '../../assets/login-illustration-v2.png';
import { LoginMascot } from './LoginMascot';

export const Login: React.FC = () => {
    const { login } = useAuth();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [sessionExpired, setSessionExpired] = useState(false);
    const [isPasswordFocused, setIsPasswordFocused] = useState(false);
    const emailRef = useRef<HTMLInputElement>(null);
    const formContainerRef = useRef<HTMLDivElement>(null);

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
            await login(email, password);
            navigate('/dashboard');
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
        } catch (err: any) {
            setError(err.response?.data?.error || err.response?.data?.message || 'Login failed. Please check your credentials.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-white">
            {/* Left Section - Illustration (Now First) */}
            <div className="hidden lg:flex relative bg-blue-600 items-center justify-center p-12 overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-br from-blue-600 to-blue-800 opacity-90"></div>
                {/* Decorative circles */}
                <div className="absolute top-0 right-0 -mr-20 -mt-20 w-80 h-80 rounded-full bg-blue-500 opacity-20 blur-3xl"></div>
                <div className="absolute bottom-0 left-0 -ml-20 -mb-20 w-80 h-80 rounded-full bg-purple-500 opacity-20 blur-3xl"></div>

                <div className="relative z-10 w-full max-w-lg">
                    <img
                        src={loginIllustration}
                        alt="Workspace Collaboration"
                        className="w-full h-auto drop-shadow-2xl animate-float"
                    />
                    <div className="mt-12 text-center text-white">
                        <h2 className="text-3xl font-bold mb-4">Let's Build Together</h2>
                        <p className="text-blue-100 text-lg opacity-90">
                            Streamline your business operations with our comprehensive management dashboard.
                        </p>
                    </div>
                </div>
            </div>

            {/* Right Section - Login Form (Now Second) */}
            <div className="flex flex-col justify-center px-4 sm:px-12 lg:px-20 xl:px-32 py-12 relative">
                {/* Logo Area */}
                <div className="flex items-center justify-center gap-3 mb-10">
                    <div className="p-2 bg-blue-600 rounded-lg text-white">
                        <Icons.Logo className="w-6 h-6" />
                    </div>
                    <span className="text-xl font-bold text-gray-900 tracking-tight">Master Business OS</span>
                </div>

                <div className="w-full max-w-md mx-auto" ref={formContainerRef}>
                    {/* Interactive Mascot */}
                    <LoginMascot
                        isPasswordFocused={isPasswordFocused}
                        hasError={!!error}
                        containerRef={formContainerRef}
                    />

                    <h1 className="text-3xl font-bold text-gray-900 mb-2 text-center">Welcome back!</h1>
                    <p className="text-gray-500 mb-8 text-center">How would you like to Sign in?</p>

                    {/* Session/Error Messages */}
                    {sessionExpired && (
                        <div className="bg-yellow-50 text-yellow-800 p-3 rounded-xl text-sm mb-6 flex items-center gap-2 border border-yellow-100">
                            <Icons.Alert className="w-4 h-4" /> Your session has expired. Please log in again.
                        </div>
                    )}

                    {error && (
                        <div className="bg-red-50 text-red-700 p-3 rounded-xl text-sm mb-6 flex items-center gap-2 border border-red-100">
                            <Icons.Alert className="w-4 h-4" /> {error}
                        </div>
                    )}

                    {/* Magic Link Button (Mock) */}
                    <button className="w-full py-4 px-4 mb-10 bg-[#eff6ff] text-blue-600 rounded-xl text-sm font-semibold hover:bg-blue-50 transition-colors border border-transparent flex items-center justify-center gap-2">
                        <Icons.Mail className="w-4 h-4" />
                        Send me a link to login
                    </button>

                    <form onSubmit={handleSubmit} className="space-y-6">
                        <div className="space-y-1.5">
                            <label className="block text-sm font-semibold text-gray-700">Email</label>
                            <div className="relative">
                                <input
                                    ref={emailRef}
                                    type="email"
                                    required
                                    className="w-full pl-4 pr-10 py-3.5 bg-white border border-gray-200 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all shadow-sm"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder="Enter your email"
                                />
                                {/* Optional: Add icon if needed, but simplistic input for now */}
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <label className="block text-sm font-semibold text-gray-700">Password</label>
                            <input
                                type="password"
                                required
                                className="w-full px-4 py-3.5 bg-white border border-gray-200 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all shadow-sm"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                onFocus={() => setIsPasswordFocused(true)}
                                onBlur={() => setIsPasswordFocused(false)}
                                placeholder="Enter your password"
                            />
                        </div>

                        <div className="flex items-center justify-between pt-2">
                            <label className="flex items-center gap-2 cursor-pointer select-none">
                                <input type="checkbox" className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500" />
                                <span className="text-sm text-gray-500 font-medium">Remember me</span>
                            </label>
                            <Link to="/forgot-password" className="text-sm font-semibold text-blue-600 hover:text-blue-700">Forgot your password?</Link>
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full py-4 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-bold shadow-lg shadow-blue-500/30 transition-all transform hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-70 disabled:hover:translate-y-0"
                        >
                            {loading ? 'Signing in...' : 'LOGIN'}
                        </button>
                    </form>

                    <div className="mt-10 relative">
                        <div className="absolute inset-0 flex items-center">
                            <div className="w-full border-t border-gray-100"></div>
                        </div>
                        <div className="relative flex justify-center text-sm">
                            <span className="px-4 bg-white text-gray-400 font-medium">OR</span>
                        </div>
                    </div>

                    <button className="w-full mt-8 py-4 px-4 bg-white border border-gray-200 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-50 hover:border-gray-300 transition-all flex items-center justify-center gap-3">
                        <svg className="w-5 h-5" viewBox="0 0 24 24">
                            <path
                                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                                fill="#4285F4"
                            />
                            <path
                                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                                fill="#34A853"
                            />
                            <path
                                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.21-1.19-2.63z"
                                fill="#FBBC05"
                            />
                            <path
                                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                                fill="#EA4335"
                            />
                        </svg>
                        Sign in with Google
                    </button>

                    <div className="mt-12 text-center text-xs text-gray-400">
                        <a href="#" className="underline hover:text-gray-500">Privacy Policy</a>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Login;
