import React, { useState, useRef, useEffect, Suspense } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Icons } from '../../components/Icons';
import { useAuth } from '../../features/auth/AuthContext';
import { Shield } from 'lucide-react';

// Non-collapsing content loader fallback for route transitions that maintains layout stability
const ContentFallback: React.FC = () => (
    <div className="w-full flex flex-col items-center justify-center min-h-[400px] animate-in fade-in duration-150">
        <div className="w-8 h-8 border-2 border-slate-200 dark:border-dark-border border-t-slate-800 dark:border-t-white rounded-full animate-spin" />
        <span className="text-slate-400 dark:text-dark-muted text-[11px] font-bold uppercase tracking-wider mt-3">
            Loading...
        </span>
    </div>
);

// Pill Navigation Item with active & in-flight pending visual feedback
const NavPill = ({ to, label, icon: Icon }: { to: string; label: string; icon?: React.ElementType }) => (
    <NavLink
        to={to}
        className={({ isActive, isPending }) =>
            `flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[13px] font-bold whitespace-nowrap transition-all ${
                isActive
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-sm'
                    : isPending
                    ? 'bg-slate-100 dark:bg-dark-hover text-slate-800 dark:text-slate-100 animate-pulse ring-1 ring-slate-300 dark:ring-slate-600'
                    : 'text-slate-500 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-dark-hover dark:hover:text-white hover:text-slate-900'
            }`
        }
    >
        {Icon && <Icon className="w-3.5 h-3.5" />}
        {label}
    </NavLink>
);

import { YearSwitcher } from '../../components/YearSwitcher';
import { YearStatusBanner } from '../../components/YearStatusBanner';

export const MainLayout: React.FC = () => {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    
    // Profile dropdown state
    const [showProfileDropdown, setShowProfileDropdown] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    // Dark Mode State
    const [isDarkMode, setIsDarkMode] = useState(() => {
        if (typeof window !== 'undefined') {
            return localStorage.getItem('theme') === 'dark' || 
                   (!('theme' in localStorage) && window.matchMedia('(prefers-color-scheme: dark)').matches);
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

    // Close dropdown when clicking outside
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setShowProfileDropdown(false);
            }
        };

        if (showProfileDropdown) {
            document.addEventListener('mousedown', handleClickOutside);
        }

        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [showProfileDropdown]);

    return (
        <div className="min-h-screen bg-bg-app dark:bg-dark-bg text-slate-900 dark:text-slate-100 font-['DM_Sans',sans-serif] flex flex-col overflow-hidden transition-colors duration-300">
            
            {/* Floating Top Navigation Bar */}
            <div className="px-4 lg:px-8 pt-4 lg:pt-6 w-full max-w-[1800px] mx-auto z-50">
                <nav className="flex items-center justify-between bg-white dark:bg-dark-card/95 dark:backdrop-blur-xl rounded-full py-2.5 px-6 shadow-[0_4px_24px_rgba(0,0,0,0.03)] dark:shadow-none border border-slate-100 dark:border-dark-border transition-colors duration-300 w-full">
                    
                    {/* Zone 1: Left Logo */}
                    <div className="flex items-center gap-2.5 text-slate-900 dark:text-white font-extrabold text-base cursor-pointer shrink-0 mr-2" onClick={() => navigate('/dashboard')}>
                        <div className="w-8 h-8 bg-slate-900 dark:bg-white rounded-full flex items-center justify-center text-white dark:text-slate-900 transition-colors">
                            <Icons.Briefcase className="w-4 h-4" />
                        </div>
                        MasterOS
                    </div>
                    
                    {/* Zone 2: Centered Nav Pills */}
                    <div className="flex-1 flex items-center justify-center gap-1 overflow-x-auto hide-scrollbar px-2 min-w-0">
                        <NavPill to="/dashboard" label="Dashboard" icon={Icons.Dashboard} />
                        <NavPill to="/employees" label="Employees" icon={Icons.Users} />
                        <NavPill to="/payroll" label="Payroll" icon={Icons.Payroll} />
                        <NavPill to="/inventory" label="Inventory" icon={Icons.Inventory} />
                        <NavPill to="/machines" label="Machines" icon={Icons.Zap} />
                        <NavPill to="/customer-parts" label="Job Card" icon={Icons.Grid} />
                        <NavPill to="/vendors" label="Vendors" icon={Icons.Briefcase} />
                        <NavPill to="/reports" label="Reports" icon={Icons.Reports} />
                        <NavPill to="/utility-hub" label="Tools" icon={Icons.Tools} />
                        <NavPill to="/ai-auditor" label="AI Auditor" icon={Shield} />
                    </div>

                    {/* Zone 3: Right Controls */}
                    <div className="flex items-center gap-2.5 shrink-0 ml-2">
                        {/* Global Year Switcher */}
                        <YearSwitcher />

                        {/* Dark Mode Toggle */}
                        <button 
                            onClick={() => setIsDarkMode(!isDarkMode)} 
                            className="w-9 h-9 rounded-full bg-slate-50 hover:bg-slate-100 dark:bg-dark-bg dark:hover:bg-dark-hover text-slate-600 dark:text-slate-300 flex items-center justify-center transition-all border border-slate-100 dark:border-dark-border shrink-0"
                            title="Toggle Dark Mode"
                        >
                            {isDarkMode ? <Icons.Sun className="w-4 h-4" /> : <Icons.Moon className="w-4 h-4" />}
                        </button>

                        <div className="relative shrink-0" ref={dropdownRef}>
                            <button onClick={() => setShowProfileDropdown(!showProfileDropdown)} className="w-9 h-9 rounded-full bg-slate-100 dark:bg-dark-bg border border-slate-200 dark:border-dark-border shadow-sm overflow-hidden flex items-center justify-center hover:ring-2 ring-slate-200 dark:ring-dark-border transition-all">
                                 <span className="text-slate-600 dark:text-slate-300 font-bold text-sm">{user?.first_name?.[0] || 'U'}</span>
                            </button>
                            
                            {showProfileDropdown && (
                                <div className="absolute right-0 mt-2 w-48 bg-white dark:bg-dark-card rounded-2xl shadow-xl py-2 border border-slate-100 dark:border-dark-border z-50 animate-in fade-in slide-in-from-top-2">
                                    <div className="px-4 py-3 border-b border-slate-100 dark:border-dark-border mb-2">
                                        <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{user?.first_name}</p>
                                        <p className="text-[11px] font-bold text-slate-400 dark:text-dark-muted truncate mt-0.5">{user?.email}</p>
                                    </div>
                                    <button onClick={() => navigate('/settings')} className="w-full text-left px-4 py-2 text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-dark-hover hover:text-slate-900 dark:hover:text-white font-bold transition-colors">Settings</button>
                                    <button onClick={logout} className="w-full text-left px-4 py-2 text-sm text-red-500 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30 font-bold mt-1 transition-colors">Logout</button>
                                </div>
                            )}
                        </div>
                    </div>
                </nav>
            </div>

            {/* Global Year Status & Annual Freeze Notice */}
            <YearStatusBanner />

            {/* Main Content Area */}
            <main className="flex-1 overflow-auto w-full max-w-[1800px] mx-auto px-4 lg:px-8 py-6 pb-24">
                <Suspense fallback={<ContentFallback />}>
                    <Outlet />
                </Suspense>
            </main>
        </div>
    );
};
