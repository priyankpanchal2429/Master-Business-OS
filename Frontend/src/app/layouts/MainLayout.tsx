import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { Icons } from '../../components/Icons';

const SidebarItem = ({ to, icon: Icon, label }: { to: string; icon: any; label: string }) => (
    <NavLink
        to={to}
        className={({ isActive }) =>
            `flex items-center gap-3 p-3 rounded ${isActive ? 'bg-blue-50 text-blue-600 font-medium' : 'text-gray-600'}`
        }
        style={({ isActive }) => ({
            backgroundColor: isActive ? '#EFF6FF' : 'transparent',
            color: isActive ? '#2563EB' : '#4B5563',
            fontWeight: isActive ? 600 : 400
        })}
    >
        <Icon />
        <span>{label}</span>
    </NavLink>
);

export const MainLayout: React.FC = () => {
    return (
        <div className="flex h-screen bg-app">
            {/* Sidebar */}
            <aside className="w-64 bg-white border-r border-gray-200 flex flex-col" style={{ backgroundColor: 'var(--bg-card)', borderRight: '1px solid var(--border)' }}>
                <div className="p-6 border-b border-gray-100 flex items-center gap-3">
                    <div className="w-8 h-8 bg-blue-600 rounded flex items-center justify-center text-white">
                        <Icons.Logo />
                    </div>
                    <span className="font-bold text-lg">MasterBiz</span>
                </div>

                <nav className="flex-1 p-4 flex flex-col gap-1">
                    <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2 mt-2">Core</div>
                    <SidebarItem to="/dashboard" icon={Icons.Dashboard} label="Dashboard" />
                    <SidebarItem to="/inventory" icon={Icons.Inventory} label="Inventory" />
                    <SidebarItem to="/vendors" icon={Icons.List} label="Vendors" /> {/* Reusing List icon or specific Vendor icon */}
                    <SidebarItem to="/employees" icon={Icons.Users} label="Employees" />

                    <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2 mt-6">Finance</div>
                    <SidebarItem to="/payroll" icon={Icons.Payroll} label="Payroll" />
                    <SidebarItem to="/reports" icon={Icons.Reports} label="Reports" />
                </nav>

                <div className="p-4 border-t border-gray-100">
                    <button
                        onClick={() => {
                            localStorage.removeItem('token');
                            localStorage.removeItem('user');
                            window.location.href = '/login';
                        }}
                        className="flex items-center gap-3 w-full p-2 text-red-600 rounded text-sm"
                    >
                        <Icons.LogOut /> <span>Sign Out</span>
                    </button>
                </div>
            </aside>

            {/* Main Content */}
            <main className="flex-1 overflow-auto bg-gray-50">
                <div className="w-full h-full p-8 max-w-[1500px] mx-auto">
                    <Outlet />
                </div>
            </main>
        </div>
    );
};
