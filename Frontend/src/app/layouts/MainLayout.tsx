import React, { useState, useRef, useEffect } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Icons } from '../../components/Icons';
import { useAuth } from '../../features/auth/AuthContext';

// Pill Navigation Item
const NavPill = ({ to, label }: { to: string; label: string }) => (
    <NavLink
        to={to}
        className={({ isActive }) =>
            `px-4 py-2 rounded-full text-sm font-bold whitespace-nowrap transition-colors ${
                isActive
                    ? 'bg-slate-900 text-white shadow-md'
                    : 'text-slate-500 hover:text-slate-900'
            }`
        }
    >
        {label}
    </NavLink>
);

export const MainLayout: React.FC = () => {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    
    // Profile dropdown state
    const [showProfileDropdown, setShowProfileDropdown] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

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
        <div className="min-h-screen bg-[#f4f7fe] text-slate-900 font-['DM_Sans',sans-serif] flex flex-col overflow-hidden">
            
            {/* Floating Top Navigation Bar */}
            <div className="px-4 lg:px-8 pt-4 lg:pt-8 w-full max-w-[1800px] mx-auto z-50">
                <nav className="flex justify-between items-center bg-white rounded-full p-2 pl-6 pr-3 shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-slate-100">
                    
                    {/* Left side: Logo & Links */}
                    <div className="flex items-center gap-6 overflow-x-auto hide-scrollbar">
                        {/* Logo */}
                        <div className="flex items-center gap-3 text-slate-900 font-bold text-lg cursor-pointer shrink-0 mr-2" onClick={() => navigate('/dashboard')}>
                            <div className="w-8 h-8 bg-slate-900 rounded-full flex items-center justify-center text-white">
                                <Icons.Briefcase className="w-4 h-4" />
                            </div>
                            MasterOS
                        </div>
                        
                        {/* Scrollable Pill Nav */}
                        <div className="flex items-center gap-1 shrink-0">
                            <NavPill to="/dashboard" label="Dashboard" />
                            <NavPill to="/employees" label="Employees" />
                            <NavPill to="/payroll" label="Payroll" />
                            <NavPill to="/inventory" label="Inventory" />
                            <NavPill to="/machines" label="Machines" />
                            <NavPill to="/customer-parts" label="Parts" />
                            <NavPill to="/vendors" label="Vendors" />
                            <NavPill to="/reports" label="Reports" />
                            <NavPill to="/utility-hub" label="Tools" />
                        </div>
                    </div>
                    
                    {/* Right side: Search, Bell, Profile */}
                    <div className="flex items-center gap-2 shrink-0 ml-4 hidden md:flex">
                        <div className="relative hidden xl:block">
                            <Icons.Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input type="text" placeholder="Search..." className="pl-10 pr-4 py-2 bg-slate-50 border border-slate-100 rounded-full text-sm focus:outline-none focus:ring-2 focus:ring-slate-200 w-56 font-medium transition-all focus:w-64" />
                        </div>
                        

                        <div className="relative" ref={dropdownRef}>
                            <button onClick={() => setShowProfileDropdown(!showProfileDropdown)} className="w-10 h-10 ml-1 rounded-full bg-slate-100 border-2 border-white shadow-sm overflow-hidden flex items-center justify-center hover:ring-2 ring-slate-200 transition-all">
                                 <span className="text-slate-600 font-bold">{user?.first_name?.[0] || 'U'}</span>
                            </button>
                            
                            {showProfileDropdown && (
                                <div className="absolute right-0 mt-2 w-48 bg-white rounded-2xl shadow-xl py-2 border border-slate-100 z-50 animate-in fade-in slide-in-from-top-2">
                                    <div className="px-4 py-3 border-b border-slate-100 mb-2">
                                        <p className="text-sm font-bold text-slate-900 truncate">{user?.first_name}</p>
                                        <p className="text-[11px] font-bold text-slate-400 truncate mt-0.5">{user?.email}</p>
                                    </div>
                                    <button onClick={() => navigate('/settings')} className="w-full text-left px-4 py-2 text-sm text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-bold transition-colors">Settings</button>
                                    <button onClick={logout} className="w-full text-left px-4 py-2 text-sm text-red-500 hover:bg-red-50 font-bold mt-1 transition-colors">Logout</button>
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
