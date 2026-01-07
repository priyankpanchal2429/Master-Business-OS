import React from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Icons } from '../../components/Icons';
import { useAuth } from '../../features/auth/AuthContext';

const SidebarItem = ({ to, icon: Icon, label }: { to: string; icon: React.ElementType; label: string }) => (
    <NavLink
        to={to}
        className={({ isActive }) =>
            `flex items-center gap-3 px-4 py-3 rounded-2xl transition-all duration-200 group ${isActive
                ? 'bg-blue-50 text-blue-700 font-semibold shadow-sm'
                : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'
            }`
        }
    >
        <Icon className="w-5 h-5 flex-shrink-0" strokeWidth={2} />
        <span className="text-sm tracking-wide">{label}</span>
        {/* Hover Arrow indicator */}
        <span className="ml-auto opacity-0 group-hover:opacity-100 transition-opacity text-gray-300 transform translate-x-1">→</span>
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
        <div className="flex h-screen bg-[#F8FAFC]"> {/* Lighter background */}
            {/* Sidebar */}
            <aside className="w-72 bg-white flex flex-col fixed h-full z-30 shadow-[4px_0_24px_rgba(0,0,0,0.02)]">
                {/* Logo Area */}
                <div className="px-8 py-8 flex items-center gap-3 mb-2">
                    <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-blue-200">
                        <Icons.Logo className="w-6 h-6" />
                    </div>
                    <div>
                        <span className="font-extrabold text-xl tracking-tight text-gray-900 block leading-tight">BusinessOS</span>
                        <span className="text-[10px] uppercase tracking-widest text-gray-400 font-bold">Workspace</span>
                    </div>
                </div>

                <nav className="flex-1 px-4 py-2 flex flex-col gap-1 overflow-y-auto hide-scrollbar">
                    <div className="px-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2 mt-2">Core</div>
                    <SidebarItem to="/dashboard" icon={Icons.Dashboard} label="Dashboard" />
                    <SidebarItem to="/inventory" icon={Icons.Inventory} label="Inventory" />
                    <SidebarItem to="/vendors" icon={Icons.List} label="Vendors" />
                    <SidebarItem to="/employees" icon={Icons.Users} label="Employees" />

                    <div className="px-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2 mt-8">Finance</div>
                    <SidebarItem to="/payroll" icon={Icons.Payroll} label="Payroll" />
                    <SidebarItem to="/reports" icon={Icons.Reports} label="Reports" />

                    <div className="px-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2 mt-8">Tools</div>
                    <SidebarItem to="/utility-hub" icon={Icons.Tools} label="Utility Hub" />
                </nav>

                <div className="p-4 m-4 bg-gray-50 rounded-2xl border border-gray-100">
                    {/* User Info */}
                    {user && (
                        <div className="flex items-center gap-3 mb-4">
                            <div className="w-10 h-10 rounded-full bg-white border border-gray-200 flex items-center justify-center font-bold text-blue-600 text-sm shadow-sm">
                                {user.email ? user.email[0].toUpperCase() : 'U'}
                            </div>
                            <div className="overflow-hidden">
                                <p className="text-sm font-bold truncate text-gray-800">{user.email}</p>
                                <p className="text-[10px] text-gray-500 font-medium uppercase tracking-wider">{user.role?.toLowerCase()}</p>
                            </div>
                        </div>
                    )}

                    <button
                        onClick={handleLogout}
                        className="flex items-center justify-center gap-2 w-full py-2.5 text-white bg-gray-900 rounded-xl text-xs font-bold hover:bg-gray-800 transition-all shadow-md hover:shadow-lg"
                    >
                        <Icons.LogOut className="w-4 h-4" /> <span>Sign Out</span>
                    </button>
                </div>
            </aside>

            {/* Main Content Wrapper - Adjusted margin for wider sidebar */}
            <main className="flex-1 ml-72 overflow-auto bg-[#F8FAFC]">
                <div className="w-full h-full p-8 md:p-12 max-w-[1600px] mx-auto">
                    <Outlet />
                </div>
            </main>
        </div>
    );
};
