import React, { useState, useCallback } from 'react';
import { Icons } from '../../components/Icons';
import { PageHeader } from '../../components/ui/PageHeader';
import { GlassCard } from '../../components/ui/GlassCard';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Label } from '../../components/ui/Label';
import { useToast } from '../../components/ui/Toast';
import { useCachedFetch } from '../../contexts/DataCacheContext';
import { getEmployees, createEmployee, updateEmployee, deleteEmployee } from './employee.service';
import { EmployeeForm } from './EmployeeForm';
import { EmployeeCard } from './EmployeeCard';

// UI Interface (Mapped from Backend)
interface UIEmployee {
    id: string;
    name: string;
    role: string;
    status: 'Active' | 'Inactive' | 'Resigned';
    department: string;
    email: string;
    profile_picture?: string;
    mobile_number?: string;
    address?: string;
    date_of_birth?: string;
    shift_start_time?: string;
    shift_end_time?: string;
    break_time?: string;
    per_day_salary?: string;
    emergency_contact_name?: string;
    emergency_contact_phone?: string;
    loan_active: boolean;
    loan_total_amount?: string;
    loan_balance_amount?: string;
}

interface BackendEmployee {
    id?: string;
    _id?: string;
    first_name: string;
    last_name: string;
    role: string;
    status: string;
    department?: string;
    email: string;
    profile_picture?: string;
    mobile_number?: string;
    address?: string;
    date_of_birth?: string;
    shift_start_time?: string;
    shift_end_time?: string;
    break_time?: number;
    per_day_salary?: number;
    emergency_contact?: {
        name: string;
        phone: string;
    };
}

// Transform backend data to UI format
const mapEmployees = (data: BackendEmployee[] | { data: BackendEmployee[] }): UIEmployee[] => {
    const list = Array.isArray(data) ? data : (data.data || []);
    return list.map((e: BackendEmployee) => ({
        id: e.id || e._id || '',
        name: e.first_name + ' ' + e.last_name,
        role: e.role,
        status: (e.status === 'ACTIVE' ? 'Active' : (e.status === 'RESIGNED' ? 'Resigned' : 'Inactive')) as 'Active' | 'Inactive' | 'Resigned',
        department: e.department || 'General',
        email: e.email,
        profile_picture: e.profile_picture,
        mobile_number: e.mobile_number,
        address: e.address,
        date_of_birth: e.date_of_birth,
        shift_start_time: e.shift_start_time,
        shift_end_time: e.shift_end_time,
        break_time: e.break_time?.toString(),
        per_day_salary: e.per_day_salary?.toString(),
        emergency_contact_name: e.emergency_contact?.name,
        emergency_contact_phone: e.emergency_contact?.phone,
        loan_active: (e as unknown as { loan_active?: boolean }).loan_active || false,
        loan_total_amount: (e as unknown as { loan_total_amount?: number }).loan_total_amount?.toString(),
        loan_balance_amount: (e as unknown as { loan_balance_amount?: number }).loan_balance_amount?.toString()
    }));
};

export const EmployeeList: React.FC = () => {
    const { showToast } = useToast();

    // Stale-while-revalidate: cached data shows instantly, refreshes in background
    const fetchEmployees = useCallback(async () => {
        const data = await getEmployees();
        return mapEmployees(data);
    }, []);

    const { data: employees, isLoading: loading, refresh: loadData, setData: setEmployees } = useCachedFetch<UIEmployee[]>(
        'employees',
        fetchEmployees
    );

    const [search, setSearch] = useState('');
    const [showAddModal, setShowAddModal] = useState(false);
    const [showEditModal, setShowEditModal] = useState(false);
    const [editingEmployee, setEditingEmployee] = useState<UIEmployee | null>(null);

    // Tabs
    const [activeTab, setActiveTab] = useState<'active' | 'resigned'>('active');

    // Resignation Modal State
    const [showResignModal, setShowResignModal] = useState(false);
    const [resigningEmployee, setResigningEmployee] = useState<UIEmployee | null>(null);
    const [resignationDate, setResignationDate] = useState(new Date().toISOString().split('T')[0]);
    const [lastWorkingDay, setLastWorkingDay] = useState(new Date().toISOString().split('T')[0]);

    // Delete Modal State
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [deletingEmployee, setDeletingEmployee] = useState<UIEmployee | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    // Form Handlers
    const handleFormSubmit = async (data: any) => {
        try {
            let savedEmployee: UIEmployee;

            if (editingEmployee) {
                // UPDATE
                const response = await updateEmployee(editingEmployee.id, data);
                // The backend returns the raw object, we need to map it to UI format if needed. 
                // However, for simplicity and speed, we can merge the response with existing data or strictly use the response if well-formed.
                // Ideally, we should use 'mapEmployees' but that returns an array.
                // Let's create a helper or just re-map the single item.
                savedEmployee = mapEmployees([response])[0];

                showToast('Employee updated successfully.', 'success');

                // Optimistic Update
                if (employees) {
                    const updatedList = employees.map(e => e.id === savedEmployee.id ? savedEmployee : e);
                    setEmployees(updatedList);
                }

            } else {
                // CREATE
                const response = await createEmployee(data);
                savedEmployee = mapEmployees([response])[0];

                showToast('Employee created successfully.', 'success');

                // Optimistic Update
                if (employees) {
                    setEmployees([savedEmployee, ...employees]);
                }
            }

            // Close Modals
            setShowAddModal(false);
            setShowEditModal(false);
            setEditingEmployee(null);

            // Background refresh (optional, unawaited)
            loadData();

        } catch (err: any) {
            console.error(err);
            const msg = err.response?.data?.error || err.message || 'Operation failed.';
            if (msg.includes('already exists') || msg.includes('duplicate')) {
                alert(`Error: ${msg}`);
            } else {
                showToast(msg, 'error');
            }
        }
    };

    const handleEditClick = (emp: UIEmployee) => {
        // Transform UIEmployee to format expected by EmployeeForm
        const nameParts = emp.name.trim().split(' ');
        const first_name = nameParts[0] || '';
        const last_name = nameParts.slice(1).join(' ') || '';

        const formCompatibleData = {
            id: emp.id,
            first_name,
            last_name,
            role: emp.role,
            status: emp.status,
            department: emp.department,
            email: emp.email,
            profile_picture: emp.profile_picture,
            mobile_number: emp.mobile_number,
            address: emp.address,
            date_of_birth: emp.date_of_birth,
            shift_start_time: emp.shift_start_time,
            shift_end_time: emp.shift_end_time,
            break_time: emp.break_time ? Number(emp.break_time) : 60,
            per_day_salary: emp.per_day_salary ? Number(emp.per_day_salary) : 0,
            emergency_contact: {
                name: emp.emergency_contact_name || '',
                phone: emp.emergency_contact_phone || ''
            }
        };

        setEditingEmployee(formCompatibleData as any);
        setShowEditModal(true);
    };

    // Delete Handlers
    const handleDeleteClick = (emp: UIEmployee) => {
        setDeletingEmployee(emp);
        setShowDeleteConfirm(true);
    };

    const handleDeleteEmployee = async () => {
        if (!deletingEmployee || isDeleting) return;

        setIsDeleting(true);
        const employeeToDelete = deletingEmployee;

        try {
            await deleteEmployee(employeeToDelete.id);

            // OPTIMISTIC UPDATE: Remove from local state immediately
            if (employees) {
                const updatedList = employees.filter(e => e.id !== employeeToDelete.id);
                setEmployees(updatedList);
            }

            showToast('Employee deleted successfully.', 'success');
            setShowDeleteConfirm(false);
            setDeletingEmployee(null);
        } catch (err) {
            console.error('Delete failed', err);
            showToast('Failed to delete employee.', 'error');
            // Keep modal open so user can retry
        } finally {
            setIsDeleting(false);
        }
    };

    // Resignation Handlers
    const openResignModal = (emp: UIEmployee) => {
        setResigningEmployee(emp);
        setShowResignModal(true);
    };

    const handleResignEmployee = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!resigningEmployee) return;

        try {
            await updateEmployee(resigningEmployee.id, {
                status: 'RESIGNED',
                resignation_date: resignationDate,
                last_working_day: lastWorkingDay
            });
            await loadData();
            setShowResignModal(false);
            setResigningEmployee(null);
            showToast('Employee marked as resigned.', 'success');
        } catch {
            showToast('Failed to update resignation status', 'error');
        }
    };

    // Stats - use empty array if null
    const employeeList = employees || [];
    const activeCount = employeeList.filter(e => e.status === 'Active' || e.status === 'Inactive').length;
    const resignedCount = employeeList.filter(e => e.status === 'Resigned').length;

    // Filtering Logic
    const filteredEmployees = employeeList.filter(emp => {
        // Tab filter
        const matchesTab = activeTab === 'active'
            ? emp.status !== 'Resigned'
            : emp.status === 'Resigned';

        // Search filter
        const matchesSearch =
            emp.name.toLowerCase().includes(search.toLowerCase()) ||
            emp.role.toLowerCase().includes(search.toLowerCase()) ||
            emp.email.toLowerCase().includes(search.toLowerCase()) ||
            (emp.mobile_number && emp.mobile_number.includes(search));

        return matchesTab && matchesSearch;
    });

    // Skeleton Rows
    const SkeletonRow = () => (
        <div className="bg-white rounded-xl border border-gray-100 p-4 animate-pulse">
            <div className="flex items-center gap-5">
                <div className="w-16 h-16 rounded-xl bg-gray-200 flex-shrink-0"></div>
                <div className="flex-1 space-y-2">
                    <div className="h-5 w-40 bg-gray-200 rounded"></div>
                    <div className="h-4 w-64 bg-gray-100 rounded"></div>
                </div>
                <div className="h-6 w-20 bg-gray-100 rounded-full"></div>
                <div className="h-8 w-16 bg-gray-100 rounded"></div>
            </div>
        </div>
    );

    return (
        <div className="h-full flex flex-col gap-6">
            {/* Page Header */}
            <PageHeader
                title="Workforce"
                subtitle="Manage your team members and roles."
                actions={
                    <button
                        type="button"
                        onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            console.log('New Hire Clicked');
                            setShowAddModal(true);
                        }}
                        className="relative z-50 bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-full font-bold shadow-lg shadow-blue-200 transition-all transform hover:scale-105 flex items-center gap-2 cursor-pointer"
                    >
                        <Icons.Plus className="w-5 h-5 pointer-events-none" />
                        New Hire
                    </button>
                }
            />

            {/* Main Card Container */}
            <GlassCard className="flex-1 flex flex-col min-h-0">
                {/* Header Bar */}
                <div className="p-5 border-b border-gray-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    {/* Tabs */}
                    <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-xl">
                        <button
                            onClick={() => setActiveTab('active')}
                            className={`px-4 py-2 rounded-lg text-sm font-bold transition-all flex items-center gap-2 ${activeTab === 'active'
                                ? 'bg-white text-gray-900 shadow-sm'
                                : 'text-gray-500 hover:text-gray-700'
                                }`}
                        >
                            <Icons.Users className="w-4 h-4" />
                            Active Team
                            <span className="ml-1 px-1.5 py-0.5 bg-gray-200 rounded text-xs">{activeCount}</span>
                        </button>
                        <button
                            onClick={() => setActiveTab('resigned')}
                            className={`px-4 py-2 rounded-lg text-sm font-bold transition-all flex items-center gap-2 ${activeTab === 'resigned'
                                ? 'bg-white text-red-600 shadow-sm'
                                : 'text-gray-500 hover:text-gray-700'
                                }`}
                        >
                            <Icons.LogOut className="w-4 h-4" />
                            Ex-Employees
                            <span className="ml-1 px-1.5 py-0.5 bg-red-100 text-red-600 rounded text-xs">{resignedCount}</span>
                        </button>
                    </div>

                    {/* Search */}
                    <div className="relative w-full md:w-80">
                        <input
                            type="text"
                            placeholder="Search by name, role, email..."
                            className="w-full bg-gray-50 border border-gray-200 rounded-xl pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-300 transition-all font-medium"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
                            <Icons.Search className="w-4 h-4" />
                        </span>
                        {search && (
                            <button
                                onClick={() => setSearch('')}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                            >
                                <Icons.X className="w-4 h-4" />
                            </button>
                        )}
                    </div>
                </div>

                {/* Employee List */}
                <div className="flex-1 overflow-y-auto">
                    {/* Table Header */}
                    {!loading && filteredEmployees.length > 0 && (
                        <div className="grid grid-cols-12 gap-4 px-8 py-3 bg-gray-50/50 border-b border-gray-100 text-[11px] font-bold text-gray-400 uppercase tracking-wider sticky top-0 z-10 backdrop-blur-sm">
                            <div className="col-span-4">Name & Contact</div>
                            <div className="col-span-2">Shift Timing</div>
                            <div className="col-span-2">Salary Details</div>
                            <div className="col-span-2">Loan Status</div>
                            <div className="col-span-1">Status</div>
                            <div className="col-span-1 text-center">Action</div>
                        </div>
                    )}

                    <div className="p-5 pt-2">
                        {loading ? (
                            <div className="space-y-3">
                                {Array.from({ length: 6 }).map((_, i) => (
                                    <SkeletonRow key={i} />
                                ))}
                            </div>
                        ) : filteredEmployees.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-20 text-center">
                                <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mb-4">
                                    <Icons.Users className="w-10 h-10 text-gray-300" />
                                </div>
                                <h3 className="text-lg font-bold text-gray-900 mb-1">
                                    {search ? 'No matches found' : 'No team members yet'}
                                </h3>
                                <p className="text-gray-500 text-sm mb-4">
                                    {search ? 'Try adjusting your search terms' : 'Start by adding your first employee'}
                                </p>
                                {!search && activeTab === 'active' && (
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            console.log('Empty State Add Clicked');
                                            setShowAddModal(true);
                                        }}
                                        className="relative z-50 text-blue-600 font-bold hover:underline flex items-center gap-1 cursor-pointer"
                                    >
                                        <Icons.Plus className="w-4 h-4 pointer-events-none" />
                                        Add your first hire
                                    </button>
                                )}
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {filteredEmployees.map((emp) => (
                                    <EmployeeCard
                                        key={emp.id}
                                        employee={emp}
                                        onEdit={() => handleEditClick(emp)}
                                        onResign={() => openResignModal(emp)}
                                        onDelete={() => handleDeleteClick(emp)}
                                        isResignedView={activeTab === 'resigned'}
                                    />
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </GlassCard >

            {/* Add Modal */}
            {
                showAddModal && (
                    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                        <div className="bg-white rounded-3xl w-full max-w-4xl shadow-2xl border border-gray-100 p-8 animate-in fade-in zoom-in max-h-[90vh] flex flex-col">
                            <EmployeeForm
                                mode="add"
                                onSubmit={handleFormSubmit}
                                onCancel={() => setShowAddModal(false)}
                            />
                        </div>
                    </div>
                )
            }

            {/* Edit Modal */}
            {
                showEditModal && editingEmployee && (
                    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                        <div className="bg-white rounded-3xl w-full max-w-4xl shadow-2xl border border-gray-100 p-8 animate-in fade-in zoom-in max-h-[90vh] flex flex-col">
                            <EmployeeForm
                                mode="edit"
                                initialData={editingEmployee}
                                onSubmit={handleFormSubmit}
                                onCancel={() => { setShowEditModal(false); setEditingEmployee(null); }}
                            />
                        </div>
                    </div>
                )
            }

            {/* Delete Confirmation Modal */}
            {
                showDeleteConfirm && deletingEmployee && (
                    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                        <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl border border-gray-100 p-6 animate-in fade-in zoom-in">
                            <div className="text-center">
                                <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                                    <Icons.Trash className="w-8 h-8 text-red-600" />
                                </div>
                                <h3 className="text-xl font-bold text-gray-900 mb-2">Delete Employee?</h3>
                                <p className="text-gray-500 text-sm mb-6">
                                    Are you sure you want to delete <strong>{deletingEmployee.name}</strong>? This action cannot be undone.
                                </p>
                                <div className="flex gap-3">
                                    <button
                                        onClick={() => { if (!isDeleting) { setShowDeleteConfirm(false); setDeletingEmployee(null); } }}
                                        disabled={isDeleting}
                                        className="flex-1 px-4 py-3 rounded-xl font-bold text-gray-600 bg-gray-100 hover:bg-gray-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        onClick={handleDeleteEmployee}
                                        disabled={isDeleting}
                                        className="flex-1 px-4 py-3 rounded-xl font-bold text-white bg-red-600 hover:bg-red-700 transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-red-200"
                                    >
                                        {isDeleting ? (
                                            <>
                                                <Icons.Refresh className="w-4 h-4 animate-spin" />
                                                Deleting...
                                            </>
                                        ) : (
                                            'Delete'
                                        )}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )
            }

            {/* Resignation Modal */}
            {
                showResignModal && resigningEmployee && (
                    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                        <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl border border-gray-100 p-6 animate-in fade-in zoom-in">
                            <div className="flex items-center justify-between mb-6">
                                <div>
                                    <h3 className="text-xl font-bold text-gray-900">Mark as Resigned</h3>
                                    <p className="text-sm text-gray-500">{resigningEmployee.name}</p>
                                </div>
                                <button
                                    onClick={() => { setShowResignModal(false); setResigningEmployee(null); }}
                                    className="w-8 h-8 flex items-center justify-center rounded-full bg-gray-100 hover:bg-gray-200 text-gray-600 transition-colors"
                                >
                                    &times;
                                </button>
                            </div>
                            <form onSubmit={handleResignEmployee} className="space-y-4">
                                <div>
                                    <Label htmlFor="resignDate">Resignation Date</Label>
                                    <Input
                                        id="resignDate"
                                        type="date"
                                        value={resignationDate}
                                        onChange={(e) => setResignationDate(e.target.value)}
                                        required
                                    />
                                </div>
                                <div>
                                    <Label htmlFor="lastWorkingDay">Last Working Day</Label>
                                    <Input
                                        id="lastWorkingDay"
                                        type="date"
                                        value={lastWorkingDay}
                                        onChange={(e) => setLastWorkingDay(e.target.value)}
                                        required
                                    />
                                </div>
                                <div className="flex gap-3 pt-2">
                                    <Button
                                        type="button"
                                        variant="secondary"
                                        onClick={() => { setShowResignModal(false); setResigningEmployee(null); }}
                                        className="flex-1"
                                    >
                                        Cancel
                                    </Button>
                                    <Button type="submit" variant="primary" className="flex-1 bg-amber-600 hover:bg-amber-700">
                                        Confirm Resignation
                                    </Button>
                                </div>
                            </form>
                        </div>
                    </div>
                )
            }
        </div>
    );
};
