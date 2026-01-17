import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { Icons } from '../../components/Icons';
import useAuth from './useAuth';
import loginIllustration from '../../assets/login-illustration-v5.png'; // New purple illustration

export const Login: React.FC = () => {
    const { login } = useAuth();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [sessionExpired, setSessionExpired] = useState(false);
    const [rememberMe, setRememberMe] = useState(false);
    const emailRef = useRef<HTMLInputElement>(null);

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
        <div className="min-h-screen w-full bg-[#5b21b6] flex items-center justify-center p-4 sm:p-6 lg:p-8 font-['Inter']">
            {/* Main Card Container */}
            <div className="w-full max-w-6xl bg-white rounded-[2rem] shadow-2xl overflow-hidden flex flex-col lg:flex-row min-h-[650px]">

                {/* Left Side - Illustration (Purple Theme) */}
                <div className="hidden lg:flex w-full lg:w-1/2 bg-[#f3f0ff] items-center justify-center p-12 relative overflow-hidden">
                    {/* Abstract Background Shapes */}
                    <div className="absolute top-10 left-10 w-20 h-20 bg-purple-200 rounded-full blur-2xl opacity-50"></div>
                    <div className="absolute bottom-10 right-10 w-32 h-32 bg-indigo-200 rounded-full blur-3xl opacity-50"></div>

                    <img
                        src={loginIllustration}
                        alt="Team Collaboration"
                        className="w-full h-auto max-w-md object-contain z-10 relative drop-shadow-xl animate-float"
                    />
                </div>

                {/* Right Side - Login Form */}
                <div className="w-full lg:w-1/2 bg-white p-8 lg:p-16 flex flex-col justify-center">

                    <div className="w-full max-w-md mx-auto">
                        {/* Header */}
                        <div className="mb-10 text-center lg:text-left">
                            <h1 className="text-4xl font-bold text-gray-900 mb-2">Hello,</h1>
                            <h1 className="text-4xl font-bold text-gray-900">Welcome back</h1>
                        </div>

                        {/* Error Messages */}
                        {sessionExpired && (
                            <div className="bg-yellow-50 text-yellow-800 p-4 rounded-xl text-sm mb-6 flex items-center gap-2 border border-yellow-100">
                                <Icons.Alert className="w-5 h-5 flex-shrink-0" />
                                <span>Your session has expired. Please log in again.</span>
                            </div>
                        )}

                        {error && (
                            <div className="bg-red-50 text-red-700 p-4 rounded-xl text-sm mb-6 flex items-center gap-2 border border-red-100 animate-shake">
                                <Icons.Alert className="w-5 h-5 flex-shrink-0" />
                                <span>{error}</span>
                            </div>
                        )}

                        {/* Form */}
                        <form onSubmit={handleSubmit} className="space-y-6">
                            <div className="space-y-6">
                                <div>
                                    <input
                                        ref={emailRef}
                                        type="email"
                                        required
                                        className="w-full px-0 py-3 bg-transparent border-b-2 border-gray-100 text-gray-900 placeholder-gray-400 focus:outline-none focus:border-purple-600 transition-colors text-base"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        placeholder="Username or email"
                                    />
                                </div>

                                <div>
                                    <input
                                        type="password"
                                        required
                                        className="w-full px-0 py-3 bg-transparent border-b-2 border-gray-100 text-gray-900 placeholder-gray-400 focus:outline-none focus:border-purple-600 transition-colors text-base"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        placeholder="Password"
                                    />
                                </div>
                            </div>

                            <div className="flex items-center justify-between pt-2">
                                <label className="flex items-center cursor-pointer group">
                                    <div className="relative">
                                        <input
                                            type="checkbox"
                                            className="sr-only"
                                            checked={rememberMe}
                                            onChange={(e) => setRememberMe(e.target.checked)}
                                        />
                                        <div className={`w-5 h-5 border-2 rounded ${rememberMe ? 'bg-purple-600 border-purple-600' : 'border-gray-300 group-hover:border-purple-400'} flex items-center justify-center transition-colors`}>
                                            {rememberMe && <Icons.Check className="w-3 h-3 text-white" />}
                                        </div>
                                    </div>
                                    <span className="ml-2 text-sm text-gray-500 group-hover:text-purple-600 transition-colors">Remember me</span>
                                </label>
                                <Link to="/forgot-password" className="text-sm font-medium text-purple-600 hover:text-purple-800 transition-colors">
                                    Forgot password?
                                </Link>
                            </div>

                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full py-4 px-6 bg-[#5b4eff] hover:bg-[#4a3ecc] text-white rounded-lg text-base font-semibold shadow-xl shadow-purple-200 transition-all transform hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-70 disabled:hover:translate-y-0 flex justify-center items-center gap-2"
                            >
                                {loading ? 'Signing in...' : 'Login'}
                            </button>
                        </form>

                        {/* Footer Link */}
                        <div className="mt-8 text-center">
                            <span className="text-gray-500 text-sm">Don't have an account? </span>
                            <Link to="/signup" className="text-purple-600 font-bold text-sm hover:underline">
                                Click here
                            </Link>
                        </div>

                        {/* App Store Badges (Placeholders matching design) */}
                        <div className="mt-12 flex justify-center gap-4">
                            <button className="flex items-center gap-3 bg-black text-white px-4 py-2 rounded-lg hover:bg-gray-800 transition-colors">
                                <svg viewBox="0 0 24 24" className="w-6 h-6 fill-current">
                                    <path d="M17.6 15.6c-.6 1.1-1.4 2.1-2.4 3.1-.9 1-1.7 1.2-2.3 1.2s-1.5-.4-2.4-.8c-.9-.4-2.2-.4-3-.1-.9.4-1.5.8-2.4.8-.9 0-1.8-.4-2.7-1.4C1 16.9-1 10.9 2.5 8.6c1.1-1.5 2.5-2.2 4-2.2 1.1 0 2.2.5 2.8.9.6.4 1.5.4 2.2 0 .8-.5 2.1-1.1 3.5-1 1 .1 2.3.4 3.3 1.1-2.9 1.7-2.3 6.1.6 7.2zM12 6.5c-.1 1.6-1.5 3.3-3.2 3.3-.3 0-.6 0-.8-.1.1-1.7 1.6-3.4 3-3.4.4.1.7.1 1 .2z" />
                                </svg>
                                <div className="text-left leading-tight">
                                    <div className="text-[0.6rem]">Download on the</div>
                                    <div className="text-sm font-bold">App Store</div>
                                </div>
                            </button>
                            <button className="flex items-center gap-3 bg-black text-white px-4 py-2 rounded-lg hover:bg-gray-800 transition-colors">
                                <svg viewBox="0 0 24 24" className="w-6 h-6 fill-current">
                                    <path d="M4.5 2.8l-.5.4v17.6l.5.4 9.1-9-9.1-9.4zm10.7 9.4l4.9 4.9-1.8 2.2-12.2-6.9 9.1-0.2zm0-2.8l-9.1-0.2 12.2-6.9 1.8 2.2-4.9 4.9zm5.9 1.4c.5.3.5.7 0 1l-2.4 1.4-2.7-2.7 2.7-2.7 2.4 3z" />
                                </svg>
                                <div className="text-left leading-tight">
                                    <div className="text-[0.6rem]">GET IT ON</div>
                                    <div className="text-sm font-bold">Google Play</div>
                                </div>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Login;
