import React, { useState, useRef, useEffect } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Icons } from '../../components/Icons';
import { useAuth } from '../../features/auth/AuthContext';

// Pill Navigation Item
const NavPill = ({ to, label, icon: Icon }: { to: string; label: string; icon?: React.ElementType }) => (
    <NavLink
        to={to}
        className={({ isActive }) =>
            `flex items-center gap-1.5 px-5 py-2.5 rounded-full text-sm font-bold whitespace-nowrap transition-colors ${
                isActive
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-[#181818] shadow-md'
                    : 'text-slate-500 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-[#383838] dark:hover:text-white hover:text-slate-900'
            }`
        }
    >
        {Icon && <Icon className="w-4 h-4" />}
        {label}
    </NavLink>
);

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
        <div className="min-h-screen bg-[#f4f7fe] dark:bg-[#181818] text-slate-900 dark:text-slate-100 font-['DM_Sans',sans-serif] flex flex-col overflow-hidden transition-colors duration-300">
            
            {/* Floating Top Navigation Bar */}
            <div className="px-4 lg:px-8 pt-4 lg:pt-8 w-full max-w-[1800px] mx-auto z-50">
                <nav className="flex justify-between items-center bg-white dark:bg-[#282828]/95 dark:backdrop-blur-xl rounded-full py-3.5 pl-8 pr-4 shadow-[0_4px_24px_rgba(0,0,0,0.03)] dark:shadow-none border border-slate-100 dark:border-[#383838] transition-colors duration-300">
                    
                    {/* Left side: Logo & Links */}
                    <div className="flex items-center gap-6 overflow-x-auto hide-scrollbar">
                        {/* Logo */}
                        <div className="flex items-center gap-3 text-slate-900 dark:text-white font-bold text-lg cursor-pointer shrink-0 mr-2" onClick={() => navigate('/dashboard')}>
                            <div className="w-8 h-8 bg-slate-900 dark:bg-white rounded-full flex items-center justify-center text-white dark:text-[#181818] transition-colors">
                                <Icons.Briefcase className="w-4 h-4" />
                            </div>
                            MasterOS
                        </div>
                        
                        {/* Scrollable Pill Nav */}
                        <div className="flex items-center gap-1 shrink-0">
                            <NavPill to="/dashboard" label="Dashboard" icon={Icons.Dashboard} />
                            <NavPill to="/employees" label="Employees" icon={Icons.Users} />
                            <NavPill to="/payroll" label="Payroll" icon={Icons.Payroll} />
                            <NavPill to="/inventory" label="Inventory" icon={Icons.Inventory} />
                            <NavPill to="/price-list" label="Price List" icon={Icons.List} />
                            <NavPill to="/machines" label="Machines" icon={Icons.Zap} />
                            <NavPill to="/customer-parts" label="Job Card" icon={Icons.Grid} />
                            <NavPill to="/vendors" label="Vendors" icon={Icons.Briefcase} />
                            <NavPill to="/reports" label="Reports" icon={Icons.Reports} />
                            <NavPill to="/utility-hub" label="Tools" icon={Icons.Tools} />
                            <NavPill to="/sticker-studio" label="Stickers" icon={Icons.Printer} />
                        </div>
                    </div>
                    
                    {/* Right side: Search, Bell, Theme, Profile */}
                    <div className="flex items-center gap-2 shrink-0 ml-4 hidden md:flex">
                        <div className="relative hidden xl:block">
                            <Icons.Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 dark:text-[#888]" />
                            <input type="text" placeholder="Search..." className="pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-[#181818] border border-slate-100 dark:border-[#383838] rounded-full text-sm focus:outline-none focus:ring-2 focus:ring-slate-200 dark:focus:ring-emerald-500 w-56 font-medium transition-all focus:w-64 dark:text-white" />
                        </div>
                        
                        {/* Dark Mode Toggle */}
                        <button 
                            onClick={() => setIsDarkMode(!isDarkMode)} 
                            className="w-11 h-11 ml-2 rounded-full bg-slate-50 hover:bg-slate-100 dark:bg-[#181818] dark:hover:bg-[#383838] text-slate-600 dark:text-slate-300 flex items-center justify-center transition-all"
                            title="Toggle Dark Mode"
                        >
                            {isDarkMode ? <Icons.Sun className="w-5 h-5" /> : <Icons.Moon className="w-5 h-5" />}
                        </button>

                        <div className="relative" ref={dropdownRef}>
                            <button onClick={() => setShowProfileDropdown(!showProfileDropdown)} className="w-11 h-11 ml-1 rounded-full bg-slate-100 dark:bg-[#181818] border-2 border-white dark:border-[#383838] shadow-sm overflow-hidden flex items-center justify-center hover:ring-2 ring-slate-200 dark:ring-[#484848] transition-all">
                                 <span className="text-slate-600 dark:text-slate-300 font-bold text-lg">{user?.first_name?.[0] || 'U'}</span>
                            </button>
                            
                            {showProfileDropdown && (
                                <div className="absolute right-0 mt-2 w-48 bg-white dark:bg-[#282828] rounded-2xl shadow-xl py-2 border border-slate-100 dark:border-[#383838] z-50 animate-in fade-in slide-in-from-top-2">
                                    <div className="px-4 py-3 border-b border-slate-100 dark:border-[#383838] mb-2">
                                        <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{user?.first_name}</p>
                                        <p className="text-[11px] font-bold text-slate-400 dark:text-[#888] truncate mt-0.5">{user?.email}</p>
                                    </div>
                                    <button onClick={() => navigate('/settings')} className="w-full text-left px-4 py-2 text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#383838] hover:text-slate-900 dark:hover:text-white font-bold transition-colors">Settings</button>
                                    <button onClick={logout} className="w-full text-left px-4 py-2 text-sm text-red-500 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30 font-bold mt-1 transition-colors">Logout</button>
                                </div>
                            )}
                        </div>
                    </div>
                </nav>
            </div>

            {/* Main Content Area */}
            <main className="flex-1 overflow-auto w-full max-w-[1800px] mx-auto px-4 lg:px-8 py-6 pb-24">
                <Outlet />
            </main>
        </div>
    );
};
