import React from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Icons } from '../../components/Icons';
import { useAuth } from '../../features/auth/AuthContext';

const SidebarItem = ({ to, icon: Icon, label }: { to: string; icon: React.ElementType; label: string }) => (
    <NavLink
        to={to}
        className={({ isActive }) =>
            `flex items-center gap-3 px-4 py-3 rounded-2xl transition-all duration-200 group ${isActive
                ? 'bg-blue-600/20 text-blue-400 font-bold shadow-sm border border-blue-500/10'
                : 'text-slate-400 hover:bg-white/5 hover:text-white'
            }`
        }
    >
        <Icon className="w-5 h-5 flex-shrink-0" strokeWidth={2} />
        <span className="text-sm">{label}</span>
        {/* Hover Arrow indicator */}
        <span className="ml-auto opacity-0 group-hover:opacity-100 transition-opacity text-blue-400 transform translate-x-1">→</span>
    </NavLink>
);

export const MainLayout: React.FC = () => {
    const { logout, user } = useAuth();
    const navigate = useNavigate();

    const handleLogout = () => {
        logout();
        navigate('/login');
    };

    return (
        <div className="flex h-screen bg-[#0f172a] text-white font-['Inter']">
            {/* Sidebar */}
            <aside className="w-56 bg-[#1e293b]/50 backdrop-blur-xl border-r border-white/10 flex flex-col fixed h-full z-30">
                {/* Logo Area */}
                <div className="px-5 py-6 flex items-center gap-3 mb-2">
                    <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-blue-500/20">
                        <Icons.Logo className="w-6 h-6" />
                    </div>
                    <div>
                        <span className="font-extrabold text-xl tracking-tight text-white block leading-tight">BusinessOS</span>
                        <span className="text-[10px] uppercase text-slate-400 font-bold">Workspace</span>
                    </div>
                </div>

                <nav className="flex-1 px-4 py-2 flex flex-col gap-1 overflow-y-auto hide-scrollbar">
                    <div className="px-4 text-[10px] font-bold text-slate-500 uppercase mb-2 mt-2">Core</div>
                    <SidebarItem to="/dashboard" icon={Icons.Dashboard} label="Dashboard" />
                    <SidebarItem to="/inventory" icon={Icons.Inventory} label="Inventory" />
                    <SidebarItem to="/vendors" icon={Icons.List} label="Vendors" />
                    <SidebarItem to="/employees" icon={Icons.Users} label="Employees" />

                    <div className="px-4 text-[10px] font-bold text-slate-500 uppercase mb-2 mt-8">Finance</div>
                    <SidebarItem to="/payroll" icon={Icons.Payroll} label="Payroll" />
                    <SidebarItem to="/reports" icon={Icons.Reports} label="Reports" />

                    <div className="px-4 text-[10px] font-bold text-slate-500 uppercase mb-2 mt-8">Tools</div>
                    <SidebarItem to="/utility-hub" icon={Icons.Tools} label="Utility Hub" />
                </nav>

                <div className="p-4 m-4 bg-white/5 rounded-2xl border border-white/5">
                    {/* User Info */}
                    {user && (
                        <div className="flex items-center gap-3 mb-4">
                            <div className="w-10 h-10 rounded-full bg-slate-700 border border-white/10 flex items-center justify-center font-bold text-white text-sm shadow-sm">
                                {user.email ? user.email[0].toUpperCase() : 'U'}
                            </div>
                            <div className="overflow-hidden">
                                <p className="text-sm font-bold truncate text-slate-200">{user.email}</p>
                            </div>
                        </div>
                    )}

                    <button
                        onClick={handleLogout}
                        className="flex items-center justify-center gap-2 w-full py-2.5 text-white bg-blue-600 rounded-xl text-xs font-bold hover:bg-blue-700 transition-all shadow-lg shadow-blue-900/20"
                    >
                        <Icons.LogOut className="w-4 h-4" /> <span>Sign Out</span>
                    </button>
                </div>
            </aside>

            {/* Main Content Wrapper */}
            <main className="flex-1 ml-56 overflow-auto bg-[#0f172a]">
                <div className="w-full h-full px-8 pt-6 pb-8 md:px-10 max-w-[1800px] mx-auto">
                    <Outlet />
                </div>
            </main>
        </div>
    );
};
