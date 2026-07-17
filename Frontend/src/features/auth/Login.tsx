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
    const [registeredMsg, setRegisteredMsg] = useState(false);
    const [resetMsg, setResetMsg] = useState(false);
    const emailRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        emailRef.current?.focus();
        if (searchParams.get('session') === 'expired') {
            setSessionExpired(true);
        }
        if (searchParams.get('registered') === 'true') {
            setRegisteredMsg(true);
        }
        if (searchParams.get('reset') === 'true') {
            setResetMsg(true);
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
        <div className="min-h-screen w-full bg-blue-800 flex items-center justify-center p-4 sm:p-6 lg:p-8 font-['Inter']">
            {/* Main Card Container */}
            <div className="w-full max-w-6xl rounded-[2rem] shadow-2xl overflow-hidden flex flex-col lg:flex-row min-h-[650px]">

                {/* Left Side - Illustration (Blue Theme) - Keeping light bg for contrast with image */}
                <div className="hidden lg:flex w-full lg:w-1/2 bg-blue-50 items-center justify-center p-12 relative overflow-hidden">
                    {/* Abstract Background Shapes */}
                    <div className="absolute top-10 left-10 w-20 h-20 bg-blue-200 rounded-full blur-2xl opacity-50"></div>
                    <div className="absolute bottom-10 right-10 w-32 h-32 bg-blue-300 rounded-full blur-3xl opacity-50"></div>

                    <img
                        src={loginIllustration}
                        alt="Team Collaboration"
                        className="w-full h-auto max-w-md object-contain z-10 relative drop-shadow-xl"
                    />
                </div>

                {/* Right Side - Login Form - Dark/Transparent to show global blue */}
                <div className="w-full lg:w-1/2 p-8 lg:p-16 flex flex-col justify-center bg-blue-800">

                    <div className="w-full max-w-md mx-auto">
                        {/* Header */}
                        <div className="mb-10 text-center lg:text-left">
                            <h1 className="text-4xl font-bold text-white mb-2">Hello,</h1>
                            <h1 className="text-4xl font-bold text-white">Welcome back</h1>
                        </div>

                        {/* Error/Success Messages */}
                        {sessionExpired && (
                            <div className="bg-yellow-50 text-yellow-800 p-4 rounded-xl text-sm mb-6 flex items-center gap-2 border border-yellow-100">
                                <Icons.Alert className="w-5 h-5 flex-shrink-0" />
                                <span>Your session has expired. Please log in again.</span>
                            </div>
                        )}

                        {registeredMsg && (
                            <div className="bg-emerald-55 text-emerald-800 bg-white p-4 rounded-xl text-sm mb-6 flex items-center gap-2 border border-emerald-200">
                                <Icons.Check className="w-5 h-5 flex-shrink-0 text-emerald-600" />
                                <span>Account created successfully! Please sign in.</span>
                            </div>
                        )}

                        {resetMsg && (
                            <div className="bg-emerald-55 text-emerald-800 bg-white p-4 rounded-xl text-sm mb-6 flex items-center gap-2 border border-emerald-200">
                                <Icons.Check className="w-5 h-5 flex-shrink-0 text-emerald-600" />
                                <span>Password reset successfully! Please sign in.</span>
                            </div>
                        )}

                        {error && (
                            <div className="bg-red-50 text-red-700 p-4 rounded-xl text-sm mb-6 flex items-center gap-2 border border-red-100">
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
                                        className="w-full px-0 py-3 bg-transparent border-b-2 border-blue-300/30 text-white placeholder-blue-200 focus:outline-none focus:border-white transition-colors text-base"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        placeholder="Username or email"
                                    />
                                </div>

                                <div>
                                    <input
                                        type="password"
                                        required
                                        className="w-full px-0 py-3 bg-transparent border-b-2 border-blue-300/30 text-white placeholder-blue-200 focus:outline-none focus:border-white transition-colors text-base"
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
                                        <div className={`w-5 h-5 border-2 rounded ${rememberMe ? 'bg-blue-600 border-blue-600' : 'border-blue-300 group-hover:border-white'} flex items-center justify-center transition-colors`}>
                                            {rememberMe && <Icons.Check className="w-3 h-3 text-white" />}
                                        </div>
                                    </div>
                                    <span className="ml-2 text-sm text-blue-100 group-hover:text-white transition-colors">Remember me</span>
                                </label>
                                <Link to="/forgot-password" className="text-sm font-medium text-white hover:text-blue-200 transition-colors">
                                    Forgot password?
                                </Link>
                            </div>

                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full py-4 px-6 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-base font-semibold shadow-xl shadow-blue-900/20 disabled:opacity-70 flex justify-center items-center gap-2 transition-colors"
                            >
                                {loading ? 'Signing in...' : 'Login'}
                            </button>
                        </form>

                        {/* Footer Link */}
                        <div className="mt-8 text-center">
                            <span className="text-blue-200 text-sm">Don't have an account? </span>
                            <Link to="/signup" className="text-white font-bold text-sm hover:underline">
                                Click here
                            </Link>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Login;
