import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import {
    Mail,
    Lock,
    Eye,
    EyeOff,
    Zap,
    ShieldCheck,
    BarChart3,
    ArrowRight,
    AlertCircle,
    CheckCircle2,
    Building2,
    Loader2
} from 'lucide-react';
import useAuth from './useAuth';

export const Login: React.FC = () => {
    const { login } = useAuth();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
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
        } catch (err: any) {
            setError(
                err.response?.data?.error ||
                err.response?.data?.message ||
                'Authentication failed. Please verify your credentials and try again.'
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen w-full bg-slate-950 text-slate-100 flex items-center justify-center p-4 sm:p-6 lg:p-8 relative overflow-hidden font-['Inter'] selection:bg-indigo-500/30 selection:text-indigo-200">
            {/* Ambient Lighting Orbs */}
            <div className="absolute -top-32 -left-32 w-[520px] h-[520px] rounded-full bg-indigo-600/10 blur-[130px] pointer-events-none" />
            <div className="absolute -bottom-32 -right-32 w-[620px] h-[620px] rounded-full bg-blue-600/10 blur-[150px] pointer-events-none" />
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] rounded-full bg-indigo-950/20 blur-[180px] pointer-events-none" />

            {/* Subtle Tech Grid Texture */}
            <div className="absolute inset-0 bg-[linear-gradient(to_right,#33415512_1px,transparent_1px),linear-gradient(to_bottom,#33415512_1px,transparent_1px)] bg-[size:3.5rem_3.5rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_70%,transparent_100%)] pointer-events-none" />

            {/* Main Glass Container */}
            <div className="w-full max-w-5xl rounded-3xl bg-slate-900/60 border border-slate-800/80 shadow-2xl backdrop-blur-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 relative z-10 transition-all">

                {/* Left Panel: Enterprise Product Showcase (5 cols on lg) */}
                <div className="hidden lg:flex lg:col-span-5 flex-col justify-between p-10 xl:p-12 bg-gradient-to-br from-indigo-950/40 via-slate-900/70 to-slate-950/90 border-r border-slate-800/70 relative overflow-hidden">
                    {/* Corner Accent Light */}
                    <div className="absolute -top-16 -left-16 w-44 h-44 bg-indigo-500/15 rounded-full blur-3xl pointer-events-none" />

                    {/* Top: Branding & Version Pill */}
                    <div className="space-y-4">
                        <div className="flex items-center gap-3">
                            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-indigo-600 to-blue-500 flex items-center justify-center shadow-lg shadow-indigo-500/25 border border-indigo-400/30">
                                <Building2 className="w-5 h-5 text-white" />
                            </div>
                            <div>
                                <div className="flex items-center gap-2">
                                    <span className="font-extrabold text-white text-lg tracking-tight">Master Business OS</span>
                                </div>
                                <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-indigo-300/90 bg-indigo-500/10 border border-indigo-500/20 px-2 py-0.5 rounded-full mt-0.5">
                                    Enterprise Suite v2.0
                                </span>
                            </div>
                        </div>

                        <p className="text-slate-400 text-xs leading-relaxed pt-2">
                            Operational intelligence, automated payroll compliance, and unified business command.
                        </p>
                    </div>

                    {/* Middle: Feature Capabilities Showcase */}
                    <div className="space-y-4 my-8">
                        {/* Feature 1 */}
                        <div className="p-3.5 rounded-2xl bg-slate-900/60 border border-slate-800/80 backdrop-blur-md flex items-start gap-3.5 hover:border-slate-700/80 transition-all">
                            <div className="w-8 h-8 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                                <Zap className="w-4 h-4 text-indigo-400" />
                            </div>
                            <div>
                                <h4 className="text-xs font-semibold text-slate-200">Automated Payroll & Bonus</h4>
                                <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                                    Bi-weekly cycle precision, real-time 2.89% bonus engine, and loan deductions.
                                </p>
                            </div>
                        </div>

                        {/* Feature 2 */}
                        <div className="p-3.5 rounded-2xl bg-slate-900/60 border border-slate-800/80 backdrop-blur-md flex items-start gap-3.5 hover:border-slate-700/80 transition-all">
                            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                            </div>
                            <div>
                                <h4 className="text-xs font-semibold text-slate-200">Audit-Grade Ledger Integrity</h4>
                                <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                                    Biometric punch sync, immutable cash records, and zero-defect reconciliation.
                                </p>
                            </div>
                        </div>

                        {/* Feature 3 */}
                        <div className="p-3.5 rounded-2xl bg-slate-900/60 border border-slate-800/80 backdrop-blur-md flex items-start gap-3.5 hover:border-slate-700/80 transition-all">
                            <div className="w-8 h-8 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                                <BarChart3 className="w-4 h-4 text-blue-400" />
                            </div>
                            <div>
                                <h4 className="text-xs font-semibold text-slate-200">Real-Time Operational Pulse</h4>
                                <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                                    Live machine tracking, parts lifecycle management, and instant analytics.
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Bottom: System Heartbeat Status */}
                    <div className="flex items-center justify-between pt-4 border-t border-slate-800/60 text-xs">
                        <div className="flex items-center gap-2">
                            <span className="relative flex h-2 w-2">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                            </span>
                            <span className="text-slate-300 font-medium text-[11px]">Systems Operational</span>
                        </div>
                        <span className="text-[10px] text-slate-500 font-mono">99.98% Uptime</span>
                    </div>
                </div>

                {/* Right Panel: Authentication Form (7 cols on lg) */}
                <div className="col-span-1 lg:col-span-7 p-8 sm:p-12 lg:p-14 flex flex-col justify-center bg-slate-900/40">
                    <div className="w-full max-w-md mx-auto space-y-7">

                        {/* Header */}
                        <div>
                            {/* Mobile-only small brand logo */}
                            <div className="flex lg:hidden items-center gap-2.5 mb-6">
                                <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-600 to-blue-500 flex items-center justify-center shadow-md">
                                    <Building2 className="w-4 h-4 text-white" />
                                </div>
                                <span className="font-extrabold text-white text-base tracking-tight">Master Business OS</span>
                            </div>

                            <h1 className="text-3xl font-extrabold text-white tracking-tight">Welcome back</h1>
                            <p className="text-slate-400 text-sm mt-1.5">
                                Enter your corporate credentials to access your workspace.
                            </p>
                        </div>

                        {/* Feedback / Alert Banners */}
                        {sessionExpired && (
                            <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs flex items-center gap-2.5 animate-fadeIn">
                                <AlertCircle className="w-4 h-4 flex-shrink-0 text-amber-400" />
                                <span>Your session has expired. Please sign in again to continue.</span>
                            </div>
                        )}

                        {registeredMsg && (
                            <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs flex items-center gap-2.5 animate-fadeIn">
                                <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-400" />
                                <span>Account created successfully. You can now sign in.</span>
                            </div>
                        )}

                        {resetMsg && (
                            <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs flex items-center gap-2.5 animate-fadeIn">
                                <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-400" />
                                <span>Password reset successfully. Sign in with your new credentials.</span>
                            </div>
                        )}

                        {error && (
                            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-300 text-xs flex items-center gap-2.5 animate-fadeIn">
                                <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-400" />
                                <span>{error}</span>
                            </div>
                        )}

                        {/* Form */}
                        <form onSubmit={handleSubmit} className="space-y-5">
                            {/* Email Input */}
                            <div className="space-y-1.5">
                                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider">
                                    Username or Email
                                </label>
                                <div className="relative rounded-xl bg-slate-950/70 border border-slate-800 focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/20 transition-all">
                                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                                        <Mail className="w-4 h-4 text-slate-500" />
                                    </div>
                                    <input
                                        ref={emailRef}
                                        type="text"
                                        required
                                        autoComplete="username"
                                        className="w-full bg-transparent py-3.5 pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:outline-none font-medium"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        placeholder="admin@company.com"
                                    />
                                </div>
                            </div>

                            {/* Password Input */}
                            <div className="space-y-1.5">
                                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider">
                                    Password
                                </label>
                                <div className="relative rounded-xl bg-slate-950/70 border border-slate-800 focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/20 transition-all">
                                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                                        <Lock className="w-4 h-4 text-slate-500" />
                                    </div>
                                    <input
                                        type={showPassword ? 'text' : 'password'}
                                        required
                                        autoComplete="current-password"
                                        className="w-full bg-transparent py-3.5 pl-10 pr-11 text-sm text-white placeholder-slate-500 focus:outline-none font-medium"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        placeholder="••••••••••••"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(!showPassword)}
                                        className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-500 hover:text-slate-300 transition-colors focus:outline-none"
                                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                                    >
                                        {showPassword ? (
                                            <EyeOff className="w-4 h-4" />
                                        ) : (
                                            <Eye className="w-4 h-4" />
                                        )}
                                    </button>
                                </div>
                            </div>

                            {/* Remember Me & Forgot Password */}
                            <div className="flex items-center justify-between pt-1">
                                <label className="flex items-center cursor-pointer group select-none">
                                    <input
                                        type="checkbox"
                                        className="sr-only"
                                        checked={rememberMe}
                                        onChange={(e) => setRememberMe(e.target.checked)}
                                    />
                                    <div
                                        className={`w-4 h-4 rounded-md border flex items-center justify-center transition-all ${
                                            rememberMe
                                                ? 'bg-indigo-600 border-indigo-500 shadow-sm shadow-indigo-600/30'
                                                : 'border-slate-700 bg-slate-950/60 group-hover:border-slate-600'
                                        }`}
                                    >
                                        {rememberMe && (
                                            <svg className="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                            </svg>
                                        )}
                                    </div>
                                    <span className="ml-2 text-xs text-slate-400 group-hover:text-slate-300 transition-colors">
                                        Remember session
                                    </span>
                                </label>

                                <Link
                                    to="/forgot-password"
                                    className="text-xs font-semibold text-indigo-400 hover:text-indigo-300 transition-colors"
                                >
                                    Forgot password?
                                </Link>
                            </div>

                            {/* Submit Button */}
                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full py-3.5 px-6 bg-gradient-to-r from-indigo-600 via-blue-600 to-indigo-700 hover:from-indigo-500 hover:to-blue-500 text-white rounded-xl text-sm font-semibold shadow-lg shadow-indigo-600/25 hover:shadow-indigo-600/35 active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed flex justify-center items-center gap-2 transition-all mt-2"
                            >
                                {loading ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin text-white" />
                                        <span>Authenticating...</span>
                                    </>
                                ) : (
                                    <>
                                        <span>Sign in to Dashboard</span>
                                        <ArrowRight className="w-4 h-4" />
                                    </>
                                )}
                            </button>
                        </form>

                        {/* Footer */}
                        <div className="pt-2 text-center">
                            <span className="text-slate-400 text-xs">Don't have enterprise access? </span>
                            <Link to="/signup" className="text-indigo-400 hover:text-indigo-300 font-semibold text-xs hover:underline transition-colors">
                                Create an account
                            </Link>
                        </div>
                    </div>
                </div>

            </div>
        </div>
    );
};

export default Login;
