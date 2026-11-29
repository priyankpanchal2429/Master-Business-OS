import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Link, useSearchParams, useLocation } from 'react-router-dom';
import { resolveSafeRedirect } from './authRedirect';
import {
    Mail,
    Lock,
    Eye,
    EyeOff,
    Cog,
    PackageCheck,
    Clock,
    ArrowRight,
    AlertCircle,
    CheckCircle2,
    Sun,
    Moon,
    Loader2
} from 'lucide-react';
import useAuth from './useAuth';
import companyLogo from '../../assets/rajesh-engineering-logo.jpg';

export const Login: React.FC = () => {
    const { login } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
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

    // Dark/Light Theme state in sync with MainLayout
    const [isDarkMode, setIsDarkMode] = useState(() => {
        if (typeof window !== 'undefined') {
            return (
                localStorage.getItem('theme') === 'dark' ||
                (!('theme' in localStorage) && window.matchMedia('(prefers-color-scheme: dark)').matches)
            );
        }
        return false;
    });

    useEffect(() => {
        const root = window.document.documentElement;
        if (isDarkMode) {
            root.classList.add('dark');
            localStorage.setItem('theme', 'dark');
        } else {
            root.classList.remove('dark');
            localStorage.setItem('theme', 'light');
        }
    }, [isDarkMode]);

    const toggleTheme = () => setIsDarkMode((prev) => !prev);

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
            const fromState = (location.state as { from?: { pathname?: string; search?: string } } | null)?.from;
            const fromPath = fromState?.pathname ? `${fromState.pathname}${fromState.search || ''}` : null;
            const target = resolveSafeRedirect(searchParams.get('redirect') || fromPath, '/dashboard');
            navigate(target, { replace: true });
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
        <div className="min-h-screen bg-bg-app dark:bg-dark-bg text-slate-900 dark:text-slate-100 font-['DM_Sans',sans-serif] flex flex-col justify-between p-4 sm:p-6 lg:p-8 transition-colors duration-300">
            {/* Top Bar: Brand Mark + Theme Switcher */}
            <header className="w-full max-w-5xl mx-auto flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                    <img
                        src={companyLogo}
                        alt="Rajesh Engineering"
                        className="w-9 h-9 rounded-xl object-cover shadow-sm border border-slate-200/80 dark:border-dark-border"
                    />
                    <div className="flex flex-col justify-center">
                        <span className="font-extrabold text-sm sm:text-base tracking-tight text-slate-900 dark:text-white uppercase leading-none">
                            Rajesh Engineering
                        </span>
                        <span className="text-[10px] font-bold text-slate-500 dark:text-dark-muted tracking-wider uppercase leading-none mt-1">
                            Operations Portal
                        </span>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={toggleTheme}
                    className="w-9 h-9 rounded-full bg-white hover:bg-slate-100 dark:bg-dark-card dark:hover:bg-dark-hover text-slate-600 dark:text-slate-300 flex items-center justify-center transition-all border border-slate-200/80 dark:border-dark-border shadow-sm"
                    title={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                >
                    {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                </button>
            </header>

            {/* Main Executive Card Container */}
            <main className="w-full max-w-5xl mx-auto my-auto py-6">
                <div className="bg-white dark:bg-dark-card border border-slate-200/80 dark:border-dark-border rounded-[2rem] shadow-[0_4px_30px_rgba(0,0,0,0.04)] dark:shadow-[0_16px_50px_rgba(0,0,0,0.4)] overflow-hidden grid grid-cols-1 lg:grid-cols-12 transition-all">

                    {/* Left Panel: Rajesh Engineering Showcase (5 cols on lg) */}
                    <div className="hidden lg:flex lg:col-span-5 flex-col justify-between p-10 bg-slate-50/70 dark:bg-dark-bg border-r border-slate-200/80 dark:border-dark-border relative overflow-hidden">
                        {/* Subtle background ambient ring */}
                        <div className="absolute -top-20 -left-20 w-44 h-44 bg-amber-500/5 dark:bg-amber-400/5 rounded-full blur-2xl pointer-events-none" />

                        {/* Top: Company Header & Badge */}
                        <div className="space-y-4">
                            <div className="flex items-center gap-3.5">
                                <img
                                    src={companyLogo}
                                    alt="Rajesh Engineering Logo"
                                    className="w-14 h-14 rounded-2xl object-cover shadow-md border border-slate-200/80 dark:border-dark-border"
                                />
                                <div>
                                    <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-amber-600 dark:text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2.5 py-0.5 rounded-full mb-1">
                                        Precision Facility
                                    </span>
                                    <h2 className="text-xl font-black tracking-tight text-slate-900 dark:text-white uppercase leading-tight font-['DM_Sans',sans-serif]">
                                        Rajesh Engineering
                                    </h2>
                                </div>
                            </div>
                            <p className="text-xs font-medium text-slate-500 dark:text-dark-muted leading-relaxed">
                                CNC precision machining, production scheduling, and plant workforce control.
                            </p>
                        </div>

                        {/* Middle: Core Operational Modules */}
                        <div className="space-y-3.5 my-8">
                            {/* Module 1: CNC Machining */}
                            <div className="p-3.5 rounded-2xl bg-white dark:bg-dark-card border border-slate-200/70 dark:border-dark-border shadow-sm flex items-start gap-3.5 transition-all">
                                <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-dark-hover text-slate-800 dark:text-slate-200 flex items-center justify-center flex-shrink-0 mt-0.5">
                                    <Cog className="w-4 h-4" />
                                </div>
                                <div>
                                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">Machines & CNC Hub</h4>
                                    <p className="text-[11px] text-slate-500 dark:text-dark-muted mt-0.5 leading-snug">
                                        Shift utilization, cycle telemetry, and maintenance schedules.
                                    </p>
                                </div>
                            </div>

                            {/* Module 2: Job Cards & Parts */}
                            <div className="p-3.5 rounded-2xl bg-white dark:bg-dark-card border border-slate-200/70 dark:border-dark-border shadow-sm flex items-start gap-3.5 transition-all">
                                <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-dark-hover text-slate-800 dark:text-slate-200 flex items-center justify-center flex-shrink-0 mt-0.5">
                                    <PackageCheck className="w-4 h-4" />
                                </div>
                                <div>
                                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">Production & Job Cards</h4>
                                    <p className="text-[11px] text-slate-500 dark:text-dark-muted mt-0.5 leading-snug">
                                        Customer part catalog, batch sticker studio, and dispatch logs.
                                    </p>
                                </div>
                            </div>

                            {/* Module 3: Timesheet & Bonus */}
                            <div className="p-3.5 rounded-2xl bg-white dark:bg-dark-card border border-slate-200/70 dark:border-dark-border shadow-sm flex items-start gap-3.5 transition-all">
                                <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-dark-hover text-slate-800 dark:text-slate-200 flex items-center justify-center flex-shrink-0 mt-0.5">
                                    <Clock className="w-4 h-4" />
                                </div>
                                <div>
                                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">Biometric Timesheet & Payroll</h4>
                                    <p className="text-[11px] text-slate-500 dark:text-dark-muted mt-0.5 leading-snug">
                                        Live clock punch sync, loan settlements, and 2.89% bonus engine.
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* Bottom: Facility Live Status */}
                        <div className="flex items-center justify-between pt-4 border-t border-slate-200/80 dark:border-dark-border/40 text-xs">
                            <div className="flex items-center gap-2">
                                <span className="relative flex h-2 w-2">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                                </span>
                                <span className="text-slate-700 dark:text-slate-300 font-bold text-[11px]">Plant Operations Active</span>
                            </div>
                            <span className="text-[10px] text-slate-400 dark:text-dark-muted font-bold uppercase tracking-wider">
                                Shift 1
                            </span>
                        </div>
                    </div>

                    {/* Right Panel: Secure Portal Login (7 cols on lg) */}
                    <div className="col-span-1 lg:col-span-7 p-8 sm:p-12 lg:p-14 flex flex-col justify-center">
                        <div className="w-full max-w-md mx-auto space-y-6">

                            {/* Header */}
                            <div>
                                {/* Mobile-only brand badge */}
                                <div className="flex lg:hidden items-center gap-2.5 mb-5">
                                    <img
                                        src={companyLogo}
                                        alt="Rajesh Engineering"
                                        className="w-10 h-10 rounded-xl object-cover shadow-sm border border-slate-200/80 dark:border-dark-border"
                                    />
                                    <div className="flex flex-col justify-center">
                                        <span className="font-extrabold text-sm tracking-tight text-slate-900 dark:text-white uppercase leading-none">
                                            Rajesh Engineering
                                        </span>
                                        <span className="text-[10px] font-bold text-slate-500 dark:text-dark-muted tracking-wider uppercase leading-none mt-1">
                                            Operations Portal
                                        </span>
                                    </div>
                                </div>

                                <div className="inline-block text-[11px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-1">
                                    Rajesh Engineering System
                                </div>
                                <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                                    Workplace Sign In
                                </h1>
                                <p className="text-slate-500 dark:text-dark-muted text-sm mt-1 font-medium">
                                    Enter your authorized credentials to access company tools.
                                </p>
                            </div>

                            {/* Feedback Banners */}
                            {sessionExpired && (
                                <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-800/40 text-amber-800 dark:text-amber-300 text-xs flex items-center gap-2.5 font-medium">
                                    <AlertCircle className="w-4 h-4 flex-shrink-0 text-amber-600 dark:text-amber-400" />
                                    <span>Your session has expired. Please sign in again.</span>
                                </div>
                            )}

                            {registeredMsg && (
                                <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-800/40 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2.5 font-medium">
                                    <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-600 dark:text-emerald-400" />
                                    <span>Account verified successfully. You can now sign in.</span>
                                </div>
                            )}

                            {resetMsg && (
                                <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-800/40 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2.5 font-medium">
                                    <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-600 dark:text-emerald-400" />
                                    <span>Password updated. Sign in with your new credentials.</span>
                                </div>
                            )}

                            {error && (
                                <div className="p-3.5 rounded-2xl bg-red-50 dark:bg-red-950/25 border border-red-200 dark:border-red-800/40 text-red-800 dark:text-red-300 text-xs flex items-center gap-2.5 font-medium">
                                    <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-600 dark:text-red-400" />
                                    <span>{error}</span>
                                </div>
                            )}

                            {/* Form */}
                            <form onSubmit={handleSubmit} className="space-y-4">
                                {/* Email / Work ID */}
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 uppercase tracking-wider">
                                        Username or Email
                                    </label>
                                    <div className="relative">
                                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400 dark:text-dark-muted">
                                            <Mail className="w-4 h-4" />
                                        </div>
                                        <input
                                            ref={emailRef}
                                            type="text"
                                            required
                                            autoComplete="username"
                                            className="w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl py-3 pl-10 pr-4 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-slate-900 dark:focus:border-white focus:ring-1 focus:ring-slate-900 dark:focus:ring-white transition-all font-medium"
                                            value={email}
                                            onChange={(e) => setEmail(e.target.value)}
                                            placeholder="admin@rajeshengineering.com"
                                        />
                                    </div>
                                </div>

                                {/* Password */}
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 uppercase tracking-wider">
                                        Password
                                    </label>
                                    <div className="relative">
                                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400 dark:text-dark-muted">
                                            <Lock className="w-4 h-4" />
                                        </div>
                                        <input
                                            type={showPassword ? 'text' : 'password'}
                                            required
                                            autoComplete="current-password"
                                            className="w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl py-3 pl-10 pr-10 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-slate-900 dark:focus:border-white focus:ring-1 focus:ring-slate-900 dark:focus:ring-white transition-all font-medium"
                                            value={password}
                                            onChange={(e) => setPassword(e.target.value)}
                                            placeholder="••••••••••••"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword(!showPassword)}
                                            className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 dark:text-dark-muted dark:hover:text-white transition-colors"
                                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                                        >
                                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                        </button>
                                    </div>
                                </div>

                                {/* Remember Me & Forgot Password */}
                                <div className="flex items-center justify-between pt-1">
                                    <label className="flex items-center cursor-pointer select-none">
                                        <input
                                            type="checkbox"
                                            className="sr-only"
                                            checked={rememberMe}
                                            onChange={(e) => setRememberMe(e.target.checked)}
                                        />
                                        <div
                                            className={`w-4 h-4 rounded-md border flex items-center justify-center transition-all ${
                                                rememberMe
                                                    ? 'bg-slate-900 dark:bg-white border-slate-900 dark:border-white'
                                                    : 'border-slate-300 dark:border-dark-border bg-slate-50 dark:bg-dark-bg'
                                            }`}
                                        >
                                            {rememberMe && (
                                                <svg
                                                    className="w-2.5 h-2.5 text-white dark:text-slate-900"
                                                    fill="none"
                                                    viewBox="0 0 24 24"
                                                    stroke="currentColor"
                                                    strokeWidth={3}
                                                >
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                                </svg>
                                            )}
                                        </div>
                                        <span className="ml-2 text-xs font-medium text-slate-600 dark:text-dark-muted">
                                            Remember session
                                        </span>
                                    </label>

                                    <Link
                                        to="/forgot-password"
                                        className="text-xs font-bold text-slate-600 hover:text-slate-900 dark:text-dark-muted dark:hover:text-white transition-colors"
                                    >
                                        Forgot password?
                                    </Link>
                                </div>

                                {/* Submit Button */}
                                <div className="pt-2">
                                    <button
                                        type="submit"
                                        disabled={loading}
                                        className="w-full py-3.5 px-6 rounded-full bg-slate-900 hover:bg-black dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 font-bold text-sm shadow-sm transition-all flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
                                    >
                                        {loading ? (
                                            <>
                                                <Loader2 className="w-4 h-4 animate-spin" />
                                                <span>Authenticating...</span>
                                            </>
                                        ) : (
                                            <>
                                                <span>Enter Workplace</span>
                                                <ArrowRight className="w-4 h-4" />
                                            </>
                                        )}
                                    </button>
                                </div>
                            </form>

                            {/* Card Footer */}
                            <div className="mt-8 pt-6 border-t border-slate-100 dark:border-dark-border/60 text-center">
                                <span className="text-slate-500 dark:text-dark-muted text-xs font-medium">
                                    Need plant credentials?{' '}
                                </span>
                                <Link
                                    to="/signup"
                                    className="text-slate-900 dark:text-white font-bold text-xs hover:underline transition-colors"
                                >
                                    Request access
                                </Link>
                            </div>
                        </div>
                    </div>

                </div>
            </main>

            {/* Bottom Facility Footer */}
            <footer className="w-full max-w-5xl mx-auto text-center py-2">
                <span className="text-[11px] text-slate-400 dark:text-dark-muted font-medium">
                    Rajesh Engineering • Precision Manufacturing & Operations Suite
                </span>
            </footer>
        </div>
    );
};

export default Login;
