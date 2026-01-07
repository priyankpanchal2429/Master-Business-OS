import React, { useState, useEffect } from 'react';
import { Icons } from '../../components/Icons';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatWidget } from '../../components/ui/StatWidget';
import { GlassCard } from '../../components/ui/GlassCard';
import { getEmployees, createEmployee, updateEmployee } from './employee.service';

// UI Interface (Mapped from Backend)
interface UIEmployee {
    id: string;
    name: string;
    role: string;
    status: 'Active' | 'Inactive'; // UI uses Title Case
    department: string;
    email: string;
}

interface BackendEmployee {
    id: string;
    first_name: string;
    last_name: string;
    role: string;
    status: string;
    department?: string;
    email: string;
}

export const EmployeeList: React.FC = () => {
    const [loading, setLoading] = useState(true);
    const [employees, setEmployees] = useState<UIEmployee[]>([]);
    const [search, setSearch] = useState('');
    const [showAddModal, setShowAddModal] = useState(false);
    const [showEditModal, setShowEditModal] = useState(false);
    const [editingEmployee, setEditingEmployee] = useState<UIEmployee | null>(null);

    // Form State
    const [newEmpName, setNewEmpName] = useState('');
    const [newEmpEmail, setNewEmpEmail] = useState('');
    const [newEmpRole, setNewEmpRole] = useState('Staff');

    const loadData = async () => {
        setLoading(true);
        try {
            const data = await getEmployees();
            const list = Array.isArray(data) ? data : (data.data || []);

            // Map Backend Data to UI Data
            const mapped: UIEmployee[] = list.map((e: BackendEmployee) => ({
                id: e.id,
                name: e.first_name + ' ' + e.last_name,
                role: e.role, // Backend is OWNER, ADMIN, STAFF
                status: e.status === 'ACTIVE' ? 'Active' : 'Inactive',
                department: e.department || 'General',
                email: e.email
            }));
            setEmployees(mapped);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    const handleAddEmployee = async (e: React.FormEvent) => {
        e.preventDefault();

        // Simple name split
        const [firstName, ...lastNameParts] = newEmpName.split(' ');
        const lastName = lastNameParts.join(' ') || '';

        const payload = {
            first_name: firstName,
            last_name: lastName,
            email: newEmpEmail,
            role: newEmpRole.toUpperCase() as "OWNER" | "ADMIN" | "STAFF", // Map to backend enum
            status: 'ACTIVE' as "ACTIVE" | "INACTIVE",
            date_of_joining: new Date().toISOString(),
            base_salary: 0 // Default
        };

        try {
            await createEmployee(payload);
            await loadData();
            setShowAddModal(false);
            setNewEmpName('');
            setNewEmpEmail('');
        } catch {
            alert('Failed to add employee. Email might use duplicate.');
        }
    };

    const handleEditClick = (emp: UIEmployee) => {
        setEditingEmployee(emp);
        setShowEditModal(true);
    };

    const handleEditEmployee = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingEmployee) return;

        const [firstName, ...lastNameParts] = editingEmployee.name.split(' ');
        const lastName = lastNameParts.join(' ') || '';

        try {
            await updateEmployee(editingEmployee.id, {
                first_name: firstName,
                last_name: lastName,
                role: editingEmployee.role.toUpperCase() as "OWNER" | "ADMIN" | "STAFF"
            });
            await loadData();
            setShowEditModal(false);
            setEditingEmployee(null);
        } catch {
            alert('Failed to update employee');
        }
    };

    const filteredEmployees = employees.filter(emp =>
        emp.name.toLowerCase().includes(search.toLowerCase()) ||
        emp.role.toLowerCase().includes(search.toLowerCase()) ||
        emp.email.toLowerCase().includes(search.toLowerCase())
    );

    // Stats
    const totalEmployees = employees.length;
    const activeEmployees = employees.filter(e => e.status === 'Active').length;
    const departments = new Set(employees.map(e => e.department)).size;

    // Loading state is now handled inside the main return with a skeleton


    return (
        <div className="h-full flex flex-col gap-8">
            <PageHeader
                title="Workforce"
                subtitle="Manage your team members and roles."
                className="mb-6"
                actions={
                    <button onClick={() => setShowAddModal(true)} className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-full font-bold shadow-lg transition-all transform hover:scale-105 flex items-center gap-2">
                        <span className="text-xl leading-none">+</span> New Hire
                    </button>
                }
            />

            {/* Main Content */}
            <GlassCard className="flex-1 flex flex-col min-h-0">
                <div className="p-6 border-b border-gray-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <h3 className="font-bold text-gray-800 text-lg flex items-center gap-2">
                            <Icons.Users className="text-gray-400" />
                            Team Directory
                        </h3>
                        <div className="h-8 w-px bg-gray-200 mx-2"></div>
                        <span className="text-xl font-bold text-gray-400 uppercase flex items-center gap-2">
                            Total: <span className="text-gray-900 text-2xl font-black">
                                {loading ? <div className="h-8 w-12 bg-gray-200 rounded animate-pulse inline-block" /> : String(totalEmployees).padStart(2, '0')}
                            </span>
                        </span>
                    </div>

                    <div className="relative w-full md:w-64">
                        <input
                            type="text"
                            placeholder="Find team member..."
                            className="w-full bg-gray-50 border border-gray-200 rounded-xl pl-10 pr-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 transition-all font-medium"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
                            <Icons.Search />
                        </span>
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto p-0">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-gray-50/50 text-gray-400 text-xs font-bold uppercase border-b border-gray-100">
                                <th className="py-4 pl-6">Name</th>
                                <th className="py-4">Role</th>
                                <th className="py-4">Status</th>
                                <th className="py-4 pr-6 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                            {loading ? (
                                // SKELETON LOADER ROWS
                                Array.from({ length: 6 }).map((_, i) => (
                                    <tr key={`skeleton-${i}`} className="animate-pulse">
                                        <td className="py-4 pl-6">
                                            <div className="flex items-center gap-4">
                                                <div className="w-10 h-10 rounded-full bg-gray-200"></div>
                                                <div className="space-y-2">
                                                    <div className="h-4 w-32 bg-gray-200 rounded"></div>
                                                    <div className="h-3 w-24 bg-gray-200 rounded"></div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="py-4">
                                            <div className="h-6 w-16 bg-gray-200 rounded-lg"></div>
                                        </td>
                                        <td className="py-4">
                                            <div className="h-6 w-20 bg-gray-200 rounded-full"></div>
                                        </td>
                                        <td className="py-4 pr-6 text-right">
                                            <div className="h-8 w-16 bg-gray-200 rounded ml-auto"></div>
                                        </td>
                                    </tr>
                                ))
                            ) : filteredEmployees.length === 0 ? (
                                <tr>
                                    <td colSpan={4} className="py-20 text-center">
                                        <div className="flex flex-col items-center justify-center">
                                            <div className="text-gray-300 mb-4 scale-150"><Icons.Users /></div>
                                            <h3 className="text-lg font-medium text-gray-900">No team members found</h3>
                                            <button onClick={() => setShowAddModal(true)} className="mt-4 text-blue-600 font-bold hover:underline">Add your first employee</button>
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                filteredEmployees.map((emp) => (
                                    <tr key={emp.id} className="group hover:bg-blue-50/30 transition-colors">
                                        <td className="py-4 pl-6">
                                            <div className="flex items-center gap-4">
                                                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-100 to-indigo-100 text-blue-600 flex items-center justify-center font-black text-sm shadow-sm ring-2 ring-white">
                                                    {emp.name.charAt(0)}
                                                </div>
                                                <div>
                                                    <div className="font-bold text-gray-900">{emp.name}</div>
                                                    <div className="text-xs text-gray-500 font-medium">{emp.email}</div>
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
                                ))
                            )}
                        </tbody>
                    </table>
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
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Full Name</label>
                                    <input className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all" value={newEmpName} onChange={e => setNewEmpName(e.target.value)} required placeholder="e.g. John Doe" />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Email</label>
                                    <input type="email" className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all" value={newEmpEmail} onChange={e => setNewEmpEmail(e.target.value)} required placeholder="john@company.com" />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Role</label>
                                    <select className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all" value={newEmpRole} onChange={e => setNewEmpRole(e.target.value)}>
                                        <option value="STAFF">Staff</option>
                                        <option value="ADMIN">Admin</option>
                                        <option value="OWNER">Owner</option>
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

            {/* Edit Modal (Simplified logic just for name/role to match backend constraints for now) */}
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
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Full Name</label>
                                    <input
                                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                                        value={editingEmployee.name}
                                        onChange={e => setEditingEmployee(prev => prev ? { ...prev, name: e.target.value } : null)}
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Role</label>
                                    <select
                                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                                        value={editingEmployee.role}
                                        onChange={e => setEditingEmployee(prev => prev ? { ...prev, role: e.target.value } : null)}
                                    >
                                        <option value="STAFF">Staff</option>
                                        <option value="ADMIN">Admin</option>
                                        <option value="OWNER">Owner</option>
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
        </div>
    );
};
