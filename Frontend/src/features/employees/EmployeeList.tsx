<<<<<<< Updated upstream
import React, { useState, useEffect } from 'react';
import { Icons } from '../../components/Icons';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatWidget } from '../../components/ui/StatWidget';
import { GlassCard } from '../../components/ui/GlassCard';

interface Employee {
    id: string;
    name: string;
    role: string;
    status: 'Active' | 'Inactive';
    department: string;
}

export const EmployeeList: React.FC = () => {
    const API_BASE = import.meta.env.VITE_API_BASE_URL || 'https://master-business-os.onrender.com';
    const [loading, setLoading] = useState(true);
    const [employees, setEmployees] = useState<Employee[]>([]);
    const [search, setSearch] = useState('');
    const [showAddModal, setShowAddModal] = useState(false);
    const [showEditModal, setShowEditModal] = useState(false);
    const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);

    const [newEmpName, setNewEmpName] = useState('');
    const [newEmpRole, setNewEmpRole] = useState('Staff');

    useEffect(() => {
        fetch(`${API_BASE}/api/employees`)
            .then(res => res.json())
            .then(data => {
                const list = Array.isArray(data) ? data : [];
                setEmployees(list.map((e: any) => ({
                    id: e.id.toString(),
                    name: e.name,
                    role: e.role,
                    status: e.status || 'Active',
                    department: e.department || 'General'
                })));
                setLoading(false);
            })
            .catch(() => setLoading(false));
    }, []);

    const handleAddEmployee = async (e: React.FormEvent) => {
        e.preventDefault();
        const payload = { name: newEmpName, role: newEmpRole, department: 'New Hire' };
        try {
            const res = await fetch(`${API_BASE}/api/employees`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const created = await res.json();
            setEmployees(prev => [...prev, { ...created, id: created.id.toString(), status: 'Active', department: 'New Hire' }]);
            setShowAddModal(false);
            setNewEmpName('');
        } catch (err) {
            alert('Failed to add employee');
        }
    };

    const handleEditClick = (emp: Employee) => {
        setEditingEmployee(emp);
        setShowEditModal(true);
    };

    const handleEditEmployee = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingEmployee) return;
        try {
            const res = await fetch(`${API_BASE}/api/employees/${editingEmployee.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: editingEmployee.name, role: editingEmployee.role })
            });
            if (res.ok) {
                const updated = await res.json();
                setEmployees(prev => prev.map(emp => emp.id === editingEmployee.id ? { ...emp, ...updated } : emp));
                setShowEditModal(false);
                setEditingEmployee(null);
            } else {
                alert('Failed to update employee');
            }
        } catch (err) {
            alert('Failed to update employee');
        }
    };

    const filteredEmployees = employees.filter(emp =>
        emp.name.toLowerCase().includes(search.toLowerCase()) ||
        emp.role.toLowerCase().includes(search.toLowerCase())
    );

    // Stats
    const totalEmployees = employees.length;
    const activeEmployees = employees.filter(e => e.status === 'Active').length;
    const departments = new Set(employees.map(e => e.department)).size;

    if (loading) {
        return <div className="p-10 text-center text-gray-400 animate-pulse">Loading workforce data...</div>;
    }

    return (
        <div className="h-full flex flex-col gap-8">
            <PageHeader
                title="Workforce"
                subtitle="Manage your team members and roles."
                actions={
                    <button onClick={() => setShowAddModal(true)} className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-full font-bold shadow-lg transition-all transform hover:scale-105 flex items-center gap-2">
                        <span className="text-xl leading-none">+</span> New Hire
                    </button>
                }
            />

            {/* Stats Row */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <StatWidget
                    label="Total Workforce"
                    value={totalEmployees}
                    icon={Icons.Users}
                    color="bg-violet-600"
                />
                <StatWidget
                    label="Active Status"
                    value={activeEmployees}
                    icon={Icons.Tasks}
                    color="bg-emerald-600"
                />
                <StatWidget
                    label="Departments"
                    value={departments}
                    icon={Icons.Grid}
                    color="bg-amber-500"
                />
            </div>

            {/* Main Content */}
            <GlassCard className="flex-1 flex flex-col min-h-0">
                <div className="p-6 border-b border-gray-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <h3 className="font-bold text-gray-800 text-lg flex items-center gap-2">
                        <Icons.Users className="text-gray-400" />
                        Team Directory
                    </h3>
                    <div className="relative w-full md:w-64">
                        <input
                            type="text"
                            placeholder="Find team member..."
                            className="w-full bg-gray-50 border border-gray-200 rounded-xl pl-10 pr-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 transition-all"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
                            <Icons.Search />
                        </span>
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto p-0">
                    {filteredEmployees.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-20 text-center">
                            <div className="text-gray-300 mb-4 scale-150"><Icons.Users /></div>
                            <h3 className="text-lg font-medium text-gray-900">No team members found</h3>
                            <button onClick={() => setShowAddModal(true)} className="mt-4 text-blue-600 font-bold hover:underline">Add your first employee</button>
                        </div>
                    ) : (
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-gray-50/50 text-gray-400 text-xs font-bold uppercase tracking-wider border-b border-gray-100">
                                    <th className="py-4 pl-6">Name</th>
                                    <th className="py-4">Role</th>
                                    <th className="py-4">Status</th>
                                    <th className="py-4 pr-6 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {filteredEmployees.map((emp) => (
                                    <tr key={emp.id} className="group hover:bg-blue-50/30 transition-colors">
                                        <td className="py-4 pl-6">
                                            <div className="flex items-center gap-4">
                                                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-100 to-indigo-100 text-blue-600 flex items-center justify-center font-black text-sm shadow-sm ring-2 ring-white">
                                                    {emp.name.charAt(0)}
                                                </div>
                                                <div>
                                                    <div className="font-bold text-gray-900">{emp.name}</div>
                                                    <div className="text-xs text-gray-500 font-medium">{emp.department}</div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="py-4">
                                            <span className="px-3 py-1 rounded-lg text-xs font-bold bg-gray-100 text-gray-600 border border-gray-200">
                                                {emp.role}
                                            </span>
                                        </td>
                                        <td className="py-4">
                                            <span className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold ${emp.status === 'Active' ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' : 'bg-gray-100 text-gray-500'}`}>
                                                <span className={`w-2 h-2 rounded-full ${emp.status === 'Active' ? 'bg-emerald-500' : 'bg-gray-400'}`}></span>
                                                {emp.status}
                                            </span>
                                        </td>
                                        <td className="py-4 pr-6 text-right">
                                            <button
                                                onClick={() => handleEditClick(emp)}
                                                className="text-blue-600 hover:bg-blue-50 p-2 rounded-lg transition-colors font-medium text-sm flex items-center gap-1 ml-auto"
                                            >
                                                <Icons.Edit className="w-4 h-4" /> Edit
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </GlassCard>

            {/* Add Modal */}
            {showAddModal && (
                <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl border border-gray-100 flex flex-col animate-in fade-in zoom-in duration-200">
                        <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50/50 rounded-t-3xl">
                            <h2 className="text-xl font-black text-gray-900">New Hire</h2>
                            <button onClick={() => setShowAddModal(false)} className="w-8 h-8 flex items-center justify-center rounded-full bg-gray-200 hover:bg-gray-300 text-gray-600 transition-colors">&times;</button>
                        </div>
                        <form onSubmit={handleAddEmployee} className="p-8">
                            <div className="space-y-4">
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-1">Full Name</label>
                                    <input className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all" value={newEmpName} onChange={e => setNewEmpName(e.target.value)} required placeholder="e.g. John Doe" />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-1">Role</label>
                                    <select className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all" value={newEmpRole} onChange={e => setNewEmpRole(e.target.value)}>
                                        <option>Staff</option>
                                        <option>Manager</option>
                                        <option>Developer</option>
                                        <option>HR</option>
                                    </select>
                                </div>
                            </div>
                            <div className="flex justify-end gap-3 pt-8">
                                <button type="button" onClick={() => setShowAddModal(false)} className="px-6 py-3 rounded-xl font-bold text-gray-500 hover:bg-gray-100 transition-colors">Cancel</button>
                                <button type="submit" className="px-6 py-3 rounded-xl font-bold bg-blue-600 text-white hover:bg-blue-700 shadow-lg shadow-blue-200 transition-all transform hover:scale-105">Onboard Employee</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Edit Modal */}
            {showEditModal && editingEmployee && (
                <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl border border-gray-100 flex flex-col animate-in fade-in zoom-in duration-200">
                        <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50/50 rounded-t-3xl">
                            <h2 className="text-xl font-black text-gray-900">Edit Profile</h2>
                            <button onClick={() => { setShowEditModal(false); setEditingEmployee(null); }} className="w-8 h-8 flex items-center justify-center rounded-full bg-gray-200 hover:bg-gray-300 text-gray-600 transition-colors">&times;</button>
                        </div>
                        <form onSubmit={handleEditEmployee} className="p-8">
                            <div className="space-y-4">
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-1">Full Name</label>
                                    <input
                                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                                        value={editingEmployee.name}
                                        onChange={e => setEditingEmployee(prev => prev ? { ...prev, name: e.target.value } : null)}
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-1">Role</label>
                                    <select
                                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                                        value={editingEmployee.role}
                                        onChange={e => setEditingEmployee(prev => prev ? { ...prev, role: e.target.value } : null)}
                                    >
                                        <option>Staff</option>
                                        <option>Manager</option>
                                        <option>Developer</option>
                                        <option>HR</option>
                                    </select>
                                </div>
                            </div>
                            <div className="flex justify-end gap-3 pt-8">
                                <button type="button" onClick={() => { setShowEditModal(false); setEditingEmployee(null); }} className="px-6 py-3 rounded-xl font-bold text-gray-500 hover:bg-gray-100 transition-colors">Cancel</button>
                                <button type="submit" className="px-6 py-3 rounded-xl font-bold bg-blue-600 text-white hover:bg-blue-700 shadow-lg shadow-blue-200 transition-all transform hover:scale-105">Save Changes</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
=======
import React, { useEffect, useState } from 'react';
import { getEmployees } from './employee.service';
import type { Employee } from './employee.service';
import { Table } from '../../components/Table';
import { EmptyState } from '../../components/EmptyState';
import { useAuth } from '../auth/AuthContext';

export const EmployeeList: React.FC = () => {
    const [employees, setEmployees] = useState<Employee[]>([]);
    const [loading, setLoading] = useState(true);
    const { user } = useAuth();
    const canManage = user?.role === 'OWNER' || user?.role === 'ADMIN';

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        try {
            setLoading(true);
            const res = await getEmployees();
            // Adjust depending on API response structure. 
            // Backend controller returns { success: true, data: [...] } for List?
            // Actually Employee Controller `getAll` returns `res.status(200).json(result.rows)`.
            // So it is an array directly.
            if (Array.isArray(res)) {
                setEmployees(res);
            } else if (res.data && Array.isArray(res.data)) {
                setEmployees(res.data);
            }
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    if (loading) return <div>Loading employees...</div>;

    if (employees.length === 0) {
        return (
            <EmptyState
                title="No Employees Found"
                description="Get started by adding your first employee."
                action={canManage ? <button className="bg-blue-600 text-white px-4 py-2 rounded">Add Employee</button> : null}
            />
        );
    }

    return (
        <div className="space-y-4">
            <div className="flex justify-between items-center">
                <h1 className="text-2xl font-bold">Employees</h1>
                {canManage && (
                    <button className="bg-black text-white px-4 py-2 rounded text-sm font-medium hover:bg-gray-800">
                        + New Employee
                    </button>
                )}
            </div>

            <Table
                data={employees}
                columns={[
                    { header: 'Name', accessor: (e) => `${e.first_name} ${e.last_name}` },
                    { header: 'Email', accessor: 'email' },
                    { header: 'Role', accessor: 'role' },
                    { header: 'Dept', accessor: (e) => e.department || '-' },
                    {
                        header: 'Status', accessor: (e) => (
                            <span className={`px-2 py-1 rounded text-xs font-bold ${e.status === 'ACTIVE' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                                {e.status}
                            </span>
                        )
                    },
                ]}
            />
>>>>>>> Stashed changes
        </div>
    );
};
