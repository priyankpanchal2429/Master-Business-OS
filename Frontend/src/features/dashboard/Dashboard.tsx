import React from 'react';

const StatCard = ({ title, value, trend, icon, color }: any) => (
    <div className="card p-6 flex items-start justify-between">
        <div>
            <p className="text-sm text-gray-500 font-medium mb-1">{title}</p>
            <h3 className="text-2xl font-bold text-gray-900">{value}</h3>
            {trend && <span className="text-xs text-green-600 font-medium">+{trend}% from last month</span>}
        </div>
        <div className={`p-3 rounded-lg ${color} text-white`}>
            {icon}
        </div>
    </div>
);

export const Dashboard: React.FC = () => {
    return (
        <div className="space-y-8">
            <div className="flex justify-between items-center">
                <h1 className="text-2xl font-bold">Dashboard</h1>
                <span className="text-sm text-gray-500">Last updated: Just now</span>
            </div>

            {/* Metrics Row */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <StatCard title="Total Employees" value="24" trend="12" icon="👥" color="bg-blue-600" />
                <StatCard title="Inventory Value" value="$45,200" trend="5" icon="📦" color="bg-purple-600" />
                <StatCard title="Pending tasks" value="3" icon="📝" color="bg-orange-500" />
                <StatCard title="Monthly Revenue" value="$12,500" trend="8" icon="💰" color="bg-green-600" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Main Content */}
                <div className="lg:col-span-2 space-y-6">
                    <div className="card p-6 min-h-[300px]">
                        <h3 className="text-lg font-bold mb-4">Revenue Trend</h3>
                        <div className="h-48 bg-gray-50 rounded flex items-center justify-center text-gray-400">
                            [Chart Component Placeholder]
                        </div>
                    </div>
                </div>

                {/* Sidebar Content */}
                <div className="space-y-6">
                    <div className="card p-6">
                        <h3 className="text-lg font-bold mb-4">Quick Actions</h3>
                        <div className="space-y-3">
                            <button onClick={() => window.location.href = '/employees'} className="w-full text-left p-3 rounded hover:bg-gray-50 border border-gray-100 flex items-center gap-3 transition-colors">
                                <span className="bg-blue-100 p-2 rounded text-blue-600">👤</span>
                                <span className="font-medium text-sm">Add New Employee</span>
                            </button>
                            <button onClick={() => window.location.href = '/payroll'} className="w-full text-left p-3 rounded hover:bg-gray-50 border border-gray-100 flex items-center gap-3 transition-colors">
                                <span className="bg-green-100 p-2 rounded text-green-600">💵</span>
                                <span className="font-medium text-sm">Run Payroll</span>
                            </button>
                            <button onClick={() => window.location.href = '/inventory'} className="w-full text-left p-3 rounded hover:bg-gray-50 border border-gray-100 flex items-center gap-3 transition-colors">
                                <span className="bg-purple-100 p-2 rounded text-purple-600">📦</span>
                                <span className="font-medium text-sm">Stock Adjustment</span>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
