import React, { useState, useEffect } from 'react';
import { Icons } from '../../components/Icons';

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
            alert('Employee Added Successfully!');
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
                alert('Employee Updated Successfully!');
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

    const EmptyState = () => (
        <div className="text-center py-12 bg-white rounded-lg border border-dashed border-gray-300">
            <div className="text-4xl mb-4 text-gray-300 flex justify-center">
                <div className="w-12 h-12"><Icons.Users /></div>
            </div>
            <h3 className="text-lg font-medium text-gray-900">No employees found</h3>
            <p className="text-gray-500 mb-6">Get started by adding your first team member.</p>
            <button onClick={() => setShowAddModal(true)} className="btn btn-primary">Add Employee</button>
        </div>
    );

    const SkeletonRow = () => (
        <div className="flex items-center gap-4 py-4 border-b animate-pulse">
            <div className="w-10 h-10 bg-gray-200 rounded-full"></div>
            <div className="flex-1 space-y-2">
                <div className="h-4 bg-gray-200 rounded w-1/4"></div>
                <div className="h-3 bg-gray-200 rounded w-1/3"></div>
            </div>
        </div>
    );

    return (
        <div className="h-full flex flex-col">
            <div className="page-header">
                <div>
                    <h1 className="page-title">Employees</h1>
                    <p className="page-subtitle">Manage your team members and roles.</p>
                </div>
                <button onClick={() => setShowAddModal(true)} className="btn btn-primary">
                    <span>+ Add Employee</span>
                </button>
            </div>

            <div className="mb-6 max-w-md">
                <div className="relative">
                    <input
                        type="text"
                        placeholder="Search by name or role..."
                        className="form-input pl-10"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
                        <Icons.Search />
                    </span>
                </div>
            </div>

            <div className="table-container flex-1 bg-white">
                {loading ? (
                    <div className="p-6 space-y-4">
                        <SkeletonRow />
                        <SkeletonRow />
                        <SkeletonRow />
                    </div>
                ) : filteredEmployees.length === 0 ? (
                    <div className="p-12 flex justify-center"><EmptyState /></div>
                ) : (
                    <table className="table">
                        <thead>
                            <tr>
                                <th>Name</th>
                                <th>Role</th>
                                <th>Status</th>
                                <th className="text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredEmployees.map((emp) => (
                                <tr key={emp.id}>
                                    <td>
                                        <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-bold text-xs">
                                                {emp.name.charAt(0)}
                                            </div>
                                            <div>
                                                <div className="font-medium text-gray-900">{emp.name}</div>
                                                <div className="text-gray-500 text-xs">{emp.department}</div>
                                            </div>
                                        </div>
                                    </td>
                                    <td>
                                        <span className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-gray-100 text-gray-700 border border-gray-200">
                                            {emp.role}
                                        </span>
                                    </td>
                                    <td>
                                        <span className="inline-flex items-center gap-1.5 text-xs">
                                            <span className={`w-2 h-2 rounded-full ${emp.status === 'Active' ? 'bg-green-500' : 'bg-gray-400'}`}></span>
                                            <span className="font-medium text-gray-700">{emp.status}</span>
                                        </span>
                                    </td>
                                    <td className="text-right">
                                        <button
                                            onClick={() => handleEditClick(emp)}
                                            className="text-blue-600 hover:text-blue-800 text-xs font-medium px-2"
                                        >
                                            Edit
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>

            {showAddModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                    <div className="bg-white rounded p-6 w-full max-w-md shadow-xl border border-gray-200">
                        <h2 className="text-lg font-bold mb-4">Add New Employee</h2>
                        <form onSubmit={handleAddEmployee}>
                            <div className="form-group">
                                <label className="form-label">Full Name</label>
                                <input className="form-input" value={newEmpName} onChange={e => setNewEmpName(e.target.value)} required />
                            </div>
                            <div className="form-group">
                                <label className="form-label">Role</label>
                                <select className="form-select" value={newEmpRole} onChange={e => setNewEmpRole(e.target.value)}>
                                    <option>Staff</option>
                                    <option>Manager</option>
                                    <option>Developer</option>
                                </select>
                            </div>
                            <div className="flex justify-end gap-3 pt-2">
                                <button type="button" onClick={() => setShowAddModal(false)} className="btn btn-secondary">Cancel</button>
                                <button type="submit" className="btn btn-primary">Create Profile</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {showEditModal && editingEmployee && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                    <div className="bg-white rounded p-6 w-full max-w-md shadow-xl border border-gray-200">
                        <h2 className="text-lg font-bold mb-4">Edit Employee</h2>
                        <form onSubmit={handleEditEmployee}>
                            <div className="form-group">
                                <label className="form-label">Full Name</label>
                                <input
                                    className="form-input"
                                    value={editingEmployee.name}
                                    onChange={e => setEditingEmployee(prev => prev ? { ...prev, name: e.target.value } : null)}
                                    required
                                />
                            </div>
                            <div className="form-group">
                                <label className="form-label">Role</label>
                                <select
                                    className="form-select"
                                    value={editingEmployee.role}
                                    onChange={e => setEditingEmployee(prev => prev ? { ...prev, role: e.target.value } : null)}
                                >
                                    <option>Staff</option>
                                    <option>Manager</option>
                                    <option>Developer</option>
                                </select>
                            </div>
                            <div className="flex justify-end gap-3 pt-2">
                                <button type="button" onClick={() => { setShowEditModal(false); setEditingEmployee(null); }} className="btn btn-secondary">Cancel</button>
                                <button type="submit" className="btn btn-primary">Save Changes</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};
