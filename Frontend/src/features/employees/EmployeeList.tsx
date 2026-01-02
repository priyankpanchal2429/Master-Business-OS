import React, { useState, useEffect } from 'react';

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
            <div className="text-4xl mb-4">👥</div>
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
        <div className="space-y-6 relative">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">Employees</h1>
                    <p className="text-muted text-sm mt-1">Manage your team members and roles.</p>
                </div>
                <button onClick={() => setShowAddModal(true)} className="btn btn-primary">
                    <span>+ Add Employee</span>
                </button>
            </div>

            <div className="flex gap-4 items-center bg-white p-2 rounded-lg border shadow-sm max-w-lg">
                <span className="pl-2">🔍</span>
                <input
                    type="text"
                    placeholder="Search by name or role..."
                    className="flex-1 outline-none text-sm p-1"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                />
            </div>

            <div className="card overflow-hidden">
                {loading ? (
                    <div className="p-6 space-y-4">
                        <SkeletonRow />
                        <SkeletonRow />
                        <SkeletonRow />
                    </div>
                ) : filteredEmployees.length === 0 ? (
                    <div className="p-6"><EmptyState /></div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-gray-50 border-b">
                                <tr>
                                    <th className="p-4 font-medium text-gray-500">Name</th>
                                    <th className="p-4 font-medium text-gray-500">Role</th>
                                    <th className="p-4 font-medium text-gray-500">Status</th>
                                    <th className="p-4 font-medium text-gray-500 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {filteredEmployees.map((emp) => (
                                    <tr key={emp.id} className="hover:bg-gray-50 transition-colors group">
                                        <td className="p-4">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-bold">
                                                    {emp.name.charAt(0)}
                                                </div>
                                                <div>
                                                    <div className="font-medium text-gray-900">{emp.name}</div>
                                                    <div className="text-gray-500 text-xs">{emp.department}</div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="p-4">
                                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                                                {emp.role}
                                            </span>
                                        </td>
                                        <td className="p-4">
                                            <span className="inline-flex items-center gap-1.5">
                                                <span className="w-1.5 h-1.5 rounded-full bg-green-500"></span>
                                                <span className="text-green-700 font-medium">Active</span>
                                            </span>
                                        </td>
                                        <td className="p-4 text-right">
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
                    </div>
                )}
            </div>

            {showAddModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-lg p-6 w-full max-w-md shadow-xl">
                        <h2 className="text-xl font-bold mb-4">Add New Employee</h2>
                        <form onSubmit={handleAddEmployee} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium mb-1">Full Name</label>
                                <input className="w-full p-2 border rounded" value={newEmpName} onChange={e => setNewEmpName(e.target.value)} required />
                            </div>
                            <div>
                                <label className="block text-sm font-medium mb-1">Role</label>
                                <select className="w-full p-2 border rounded" value={newEmpRole} onChange={e => setNewEmpRole(e.target.value)}>
                                    <option>Staff</option>
                                    <option>Manager</option>
                                    <option>Developer</option>
                                </select>
                            </div>
                            <div className="flex justify-end gap-2 pt-4">
                                <button type="button" onClick={() => setShowAddModal(false)} className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded">Cancel</button>
                                <button type="submit" className="btn btn-primary">Create Profile</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {showEditModal && editingEmployee && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-lg p-6 w-full max-w-md shadow-xl">
                        <h2 className="text-xl font-bold mb-4">Edit Employee</h2>
                        <form onSubmit={handleEditEmployee} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium mb-1">Full Name</label>
                                <input
                                    className="w-full p-2 border rounded"
                                    value={editingEmployee.name}
                                    onChange={e => setEditingEmployee({ ...editingEmployee, name: e.target.value })}
                                    required
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium mb-1">Role</label>
                                <select
                                    className="w-full p-2 border rounded"
                                    value={editingEmployee.role}
                                    onChange={e => setEditingEmployee({ ...editingEmployee, role: e.target.value })}
                                >
                                    <option>Staff</option>
                                    <option>Manager</option>
                                    <option>Developer</option>
                                </select>
                            </div>
                            <div className="flex justify-end gap-2 pt-4">
                                <button type="button" onClick={() => { setShowEditModal(false); setEditingEmployee(null); }} className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded">Cancel</button>
                                <button type="submit" className="btn btn-primary">Save Changes</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};
