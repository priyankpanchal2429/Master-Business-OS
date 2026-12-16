import React, { useState, useRef, useEffect, Suspense } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Icons } from '../../components/Icons';
import { useAuth } from '../../features/auth/AuthContext';
import { Shield } from 'lucide-react';
import { applyThemePreference, getInitialDarkMode } from '../../utils/theme';
import { FloorOrderNotificationBell } from '../../features/inventory/FloorOrderNotificationBell';
import { preloadRoute } from '../routeLoaders';
import { RouteAwareErrorBoundary } from '../../components/ErrorBoundary';

const NAV_ITEMS = [
    { to: '/dashboard', label: 'Dashboard', icon: Icons.Dashboard },
    { to: '/employees', label: 'Employees', icon: Icons.Users },
    { to: '/payroll', label: 'Payroll', icon: Icons.Payroll },
    { to: '/inventory', label: 'Inventory', icon: Icons.Inventory },
    { to: '/machines', label: 'Machines', icon: Icons.Zap },
    { to: '/quotation', label: 'Quotation', icon: Icons.FileText },
    { to: '/customer-parts', label: 'Job Card', icon: Icons.Grid },
    { to: '/vendors', label: 'Vendors', icon: Icons.Briefcase },
    { to: '/reports', label: 'Reports', icon: Icons.Reports },
    { to: '/utility-hub', label: 'Tools', icon: Icons.Tools },
    { to: '/ai-auditor', label: 'AI Auditor', icon: Shield },
] as const;

// Non-collapsing content loader fallback for route transitions that maintains layout stability
const ContentFallback: React.FC = () => (
    <div className="w-full flex flex-col items-center justify-center min-h-[400px] animate-in fade-in duration-150">
        <div className="w-8 h-8 border-2 border-slate-200 dark:border-dark-border border-t-slate-800 dark:border-t-white rounded-full animate-spin" />
        <span className="text-slate-400 dark:text-dark-muted text-[11px] font-bold uppercase tracking-wider mt-3">
            Loading...
        </span>
    </div>
);

// Pill Navigation Item with eager chunk preloading on hover/focus/touch
const NavPill = ({ to, label, icon: Icon }: { to: string; label: string; icon?: React.ElementType }) => (
    <NavLink
        to={to}
        onMouseEnter={() => preloadRoute(to)}
        onFocus={() => preloadRoute(to)}
        onTouchStart={() => preloadRoute(to)}
        className={({ isActive, isPending }) =>
            `flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[13px] font-bold whitespace-nowrap transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                isActive
                    ? 'bg-primary text-white shadow-sm'
                    : isPending
                    ? 'bg-blue-50 dark:bg-dark-hover text-primary dark:text-blue-300 ring-1 ring-primary/30'
                    : 'text-slate-600 hover:bg-slate-100/80 dark:text-slate-300 dark:hover:bg-dark-hover dark:hover:text-white hover:text-slate-900'
            }`
        }
    >
        {Icon && <Icon className="w-3.5 h-3.5 shrink-0" />}
        {label}
    </NavLink>
);

import { YearSwitcher } from '../../components/YearSwitcher';
import { YearStatusBanner } from '../../components/YearStatusBanner';

export const MainLayout: React.FC = () => {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    
    // Profile dropdown & Mobile Menu State
    const [showProfileDropdown, setShowProfileDropdown] = useState(false);
    const [showMobileNav, setShowMobileNav] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    // Dark Mode State (defaults to Light Mode)
    const [isDarkMode, setIsDarkMode] = useState(getInitialDarkMode);

    useEffect(() => {
        applyThemePreference(isDarkMode);
    }, [isDarkMode]);

    // Auto-close mobile nav drawer and profile menu on route navigation
    useEffect(() => {
        setShowMobileNav(false);
        setShowProfileDropdown(false);
    }, [location.pathname, location.search]);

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
        <div className="min-h-screen bg-bg-app dark:bg-dark-bg text-slate-900 dark:text-slate-100 font-['DM_Sans',sans-serif] flex flex-col transition-colors duration-300">
            
            {/* Floating Top Navigation Bar (z-[80] stays above page sticky toolbars at z-10..z-50, below modals at z-[100]+) */}
            <div className="relative px-3 sm:px-4 lg:px-8 pt-3 sm:pt-4 lg:pt-6 w-full max-w-[1800px] mx-auto z-[80]">
                <nav className="flex items-center justify-between bg-white dark:bg-dark-card/95 dark:backdrop-blur-xl rounded-full py-2 sm:py-2.5 px-3 sm:px-6 shadow-[0_4px_24px_rgba(0,0,0,0.03)] dark:shadow-none border border-slate-200/70 dark:border-dark-border transition-colors duration-300 w-full">
                    
                    {/* Zone 1: Left Logo + Mobile Menu Toggle */}
                    <div className="flex items-center gap-2 shrink-0 mr-2">
                        <button
                            type="button"
                            onClick={() => setShowMobileNav((v) => !v)}
                            className="md:hidden w-9 h-9 rounded-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border flex items-center justify-center text-slate-700 dark:text-slate-200"
                            aria-label="Toggle navigation menu"
                            aria-expanded={showMobileNav}
                        >
                            {showMobileNav ? <Icons.X className="w-4 h-4" /> : <Icons.Menu className="w-4 h-4" />}
                        </button>
                        <div className="flex items-center gap-2.5 text-slate-900 dark:text-white font-extrabold text-base cursor-pointer shrink-0" onClick={() => navigate('/dashboard')}>
                            <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center text-white shadow-xs transition-colors">
                                <Icons.Briefcase className="w-4 h-4" />
                            </div>
                            <span className="hidden xs:inline sm:inline">MasterOS</span>
                        </div>
                    </div>
                    
                    {/* Zone 2: Nav Pills (justify-start prevents Flexbox from clipping leftmost links inside overflow-x-auto) */}
                    <div className="hidden md:flex flex-1 items-center justify-start 2xl:justify-center gap-1 overflow-x-auto hide-scrollbar px-2 min-w-0">
                        {NAV_ITEMS.map((item) => (
                            <NavPill key={item.to} to={item.to} label={item.label} icon={item.icon} />
                        ))}
                    </div>

                    {/* Zone 3: Right Controls */}
                    <div className="flex items-center gap-2.5 shrink-0 ml-2">
                        {/* Global Year Switcher */}
                        <YearSwitcher />

                        {/* Floor Order Notifications */}
                        <FloorOrderNotificationBell />

                        {/* Dark Mode Toggle */}
                        <button
                            type="button"
                            onClick={() => setIsDarkMode(!isDarkMode)} 
                            className="w-9 h-9 rounded-full bg-slate-50 hover:bg-slate-100 dark:bg-dark-bg dark:hover:bg-dark-hover text-slate-600 dark:text-slate-300 flex items-center justify-center transition-all border border-slate-100 dark:border-dark-border shrink-0"
                            title="Toggle Dark Mode"
                        >
                            {isDarkMode ? <Icons.Sun className="w-4 h-4" /> : <Icons.Moon className="w-4 h-4" />}
                        </button>

                        <div className="relative shrink-0" ref={dropdownRef}>
                            <button type="button" onClick={() => setShowProfileDropdown(!showProfileDropdown)} className="w-9 h-9 rounded-full bg-slate-100 dark:bg-dark-bg border border-slate-200 dark:border-dark-border shadow-sm overflow-hidden flex items-center justify-center hover:ring-2 ring-slate-200 dark:ring-dark-border transition-all">
                                 <span className="text-slate-600 dark:text-slate-300 font-bold text-sm">{user?.first_name?.[0] || 'U'}</span>
                            </button>
                            
                            {showProfileDropdown && (
                                <div className="absolute right-0 mt-2 w-48 bg-white dark:bg-dark-card rounded-2xl shadow-xl py-2 border border-slate-100 dark:border-dark-border z-50 animate-in fade-in slide-in-from-top-2">
                                    <div className="px-4 py-3 border-b border-slate-100 dark:border-dark-border mb-2">
                                        <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{user?.first_name}</p>
                                        <p className="text-[11px] font-bold text-slate-400 dark:text-dark-muted truncate mt-0.5">{user?.email}</p>
                                    </div>
                                    <button type="button" onClick={() => navigate('/settings')} className="w-full text-left px-4 py-2 text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-dark-hover hover:text-slate-900 dark:hover:text-white font-bold transition-colors">Settings</button>
                                    <button type="button" onClick={logout} className="w-full text-left px-4 py-2 text-sm text-red-500 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30 font-bold mt-1 transition-colors">Logout</button>
                                </div>
                            )}
                        </div>
                    </div>
                </nav>

                {/* Mobile Navigation Drawer */}
                {showMobileNav && (
                    <div className="md:hidden mt-2 bg-white dark:bg-dark-card rounded-2xl border border-slate-200 dark:border-dark-border p-3 shadow-lg grid grid-cols-2 gap-1.5 animate-in fade-in duration-150">
                        {NAV_ITEMS.map((item) => (
                            <NavLink
                                key={item.to}
                                to={item.to}
                                onMouseEnter={() => preloadRoute(item.to)}
                                onTouchStart={() => preloadRoute(item.to)}
                                className={({ isActive }) =>
                                    `flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-colors ${
                                        isActive
                                            ? 'bg-primary text-white'
                                            : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-dark-hover'
                                    }`
                                }
                            >
                                <item.icon className="w-4 h-4 shrink-0" />
                                <span className="truncate">{item.label}</span>
                            </NavLink>
                        ))}
                    </div>
                )}
            </div>

            {/* Global Year Status & Annual Freeze Notice */}
            <YearStatusBanner />

            {/* Main Content Area */}
            <main className="flex-1 overflow-auto w-full max-w-[1800px] mx-auto px-3 sm:px-4 lg:px-8 py-6 pb-24">
                <RouteAwareErrorBoundary contained>
                    <Suspense fallback={<ContentFallback />}>
                        <Outlet />
                    </Suspense>
                </RouteAwareErrorBoundary>
            </main>
        </div>
    );
};
