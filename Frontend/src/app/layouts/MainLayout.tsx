import React, { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { Icons } from '../../components/Icons';

const SidebarItem = ({ to, icon: Icon, label, onClick }: { to: string; icon: React.ElementType; label: string; onClick?: () => void }) => (
    <NavLink
        to={to}
        onClick={onClick}
        className={({ isActive }) =>
            `flex items-center gap-3 px-4 py-3 rounded-2xl transition-all duration-200 group ${isActive
                ? 'bg-blue-600/20 text-blue-400 font-bold shadow-sm border border-blue-500/10'
                : 'text-slate-400 hover:bg-white/5 hover:text-white'
            }`
        }
    >
        <Icon className="w-5 h-5 flex-shrink-0" strokeWidth={2} />
        <span className="text-sm whitespace-nowrap">{label}</span>
        {/* Hover Arrow indicator */}
        <span className="ml-auto opacity-0 group-hover:opacity-100 transition-opacity text-blue-400 transform translate-x-1">→</span>
    </NavLink>
);

export const MainLayout: React.FC = () => {
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

    const closeMobileMenu = () => setIsMobileMenuOpen(false);

    return (
        <div className="flex h-screen bg-[#0f172a] text-white font-['Inter'] overflow-hidden">
            {/* Mobile Header */}
            <div className="md:hidden fixed top-0 left-0 right-0 h-16 bg-[#1e293b]/90 backdrop-blur-xl border-b border-white/10 z-40 flex items-center justify-between px-4">
                <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white shadow-lg shadow-blue-500/20">
                        <Icons.Logo className="w-5 h-5" />
                    </div>
                    <span className="font-extrabold text-lg tracking-tight text-white">BusinessOS</span>
                </div>
                <button
                    onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                    className="p-2 text-slate-400 hover:text-white transition-colors"
                >
                    {isMobileMenuOpen ? <Icons.X className="w-6 h-6" /> : <Icons.Menu className="w-6 h-6" />}
                </button>
            </div>

            {/* Mobile Menu Overlay */}
            {isMobileMenuOpen && (
                <div
                    className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 md:hidden animate-in fade-in duration-200"
                    onClick={closeMobileMenu}
                />
            )}

            {/* Sidebar */}
            <aside className={`
                w-64 md:w-56 bg-[#1e293b]/95 backdrop-blur-xl border-r border-white/10 flex flex-col fixed h-full z-50 transition-transform duration-300 ease-in-out
                ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'}
                md:translate-x-0
            `}>
                {/* Logo Area (Desktop) */}
                <div className="px-5 py-6 flex items-center gap-3 mb-2 hidden md:flex">
                    <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-blue-500/20">
                        <Icons.Logo className="w-6 h-6" />
                    </div>
                    <div>
                        <span className="font-extrabold text-xl tracking-tight text-white block leading-tight">BusinessOS</span>
                        <span className="text-[10px] uppercase text-slate-400 font-bold">Workspace</span>
                    </div>
                </div>

                {/* Mobile Menu Title */}
                <div className="md:hidden h-16 flex items-center px-6 border-b border-white/10 mb-2">
                    <span className="font-bold text-slate-300 text-lg">Menu</span>
                </div>

                <nav className="flex-1 px-4 py-2 flex flex-col gap-1 overflow-y-auto hide-scrollbar">
                    <div className="px-4 text-[10px] font-bold text-slate-500 uppercase mb-2 mt-2">Core</div>
                    <SidebarItem to="/dashboard" icon={Icons.Dashboard} label="Dashboard" onClick={closeMobileMenu} />
                    <SidebarItem to="/inventory" icon={Icons.Inventory} label="Inventory" onClick={closeMobileMenu} />
                    <SidebarItem to="/vendors" icon={Icons.List} label="Vendors" onClick={closeMobileMenu} />
                    <SidebarItem to="/employees" icon={Icons.Users} label="Employees" onClick={closeMobileMenu} />
                    <SidebarItem to="/machines" icon={Icons.Database} label="Machine BOM" onClick={closeMobileMenu} />
                    <SidebarItem to="/customer-parts" icon={Icons.Users} label="Customer Parts" onClick={closeMobileMenu} />

                    <div className="px-4 text-[10px] font-bold text-slate-500 uppercase mb-2 mt-8">Finance</div>
                    <SidebarItem to="/payroll" icon={Icons.Payroll} label="Payroll" onClick={closeMobileMenu} />
                    <SidebarItem to="/reports" icon={Icons.Reports} label="Reports" onClick={closeMobileMenu} />

                    <div className="px-4 text-[10px] font-bold text-slate-500 uppercase mb-2 mt-8">Tools</div>
                    <SidebarItem to="/utility-hub" icon={Icons.Tools} label="Utility Hub" onClick={closeMobileMenu} />
                </nav>

                {/* <div className="p-4 m-4">
                    <SidebarItem to="/settings" icon={Icons.Settings} label="Settings" onClick={closeMobileMenu} />
                </div> */}
            </aside>

            {/* Main Content Wrapper */}
            <main className="flex-1 md:ml-56 ml-0 overflow-auto bg-[#0f172a] h-full pt-16 md:pt-0 transition-all duration-300">
                <div className="w-full min-h-full px-4 pt-6 pb-20 md:px-10 md:pt-6 md:pb-8 max-w-[1800px] mx-auto">
                    <Outlet />
                </div>
            </main>
        </div>
    );
};
