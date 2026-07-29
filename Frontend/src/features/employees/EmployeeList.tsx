import React, { useState, useCallback } from 'react';
import { DndContext, closestCenter, DragEndEvent, useSensor, useSensors, PointerSensor } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy, rectSortingStrategy, arrayMove } from '@dnd-kit/sortable';
import { SortableItem } from '../../components/ui/SortableItem';
import { reorderEmployees as reorderEmployeesApi } from './employee.service';
import { Icons } from '../../components/Icons';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { MagnifyingAvatar } from '../../components/ui/MagnifyingAvatar';
import { LazyAvatar } from '../../components/ui/LazyAvatar';
import { ResignedEmployeeProfile } from './ResignedEmployeeProfile';

import { useToast } from '../../components/ui/Toast';
import { useCachedFetch } from '../../contexts/DataCacheContext';
import { getEmployees, updateEmployee, deleteEmployee, Employee } from './employee.service';
import { HireEmployeeModal } from './HireEmployeeModal';
import { LoanModal } from './LoanModal';
import { EmployeeCard } from './EmployeeCard';

// UI Interface (Mapped from Backend)
interface UIEmployee {
    id: string;
    first_name: string;
    last_name: string;
    name: string;
    role: string;
    status: 'Active' | 'Inactive' | 'Resigned';
    department: string;
    email: string;
    profile_picture?: string;
    biometric_id?: string;
    mobile_number?: string;
    address?: string;
    date_of_birth?: string;
    shift_start_time?: string;
    shift_end_time?: string;
    break_time?: string;
    per_day_salary?: string;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    salary_history?: any[];
    emergency_contact_name?: string;
    emergency_contact_phone?: string;
    hasActiveLoan?: boolean;
    resign_date?: string;
    last_working_day?: string;
    resignation_reason?: string;
}

interface BackendEmployee {
    id?: string;
    _id?: string;
    first_name: string;
    last_name: string;
    job_title?: string;
    role?: string;
    status: string;
    department?: string;
    email: string;
    profile_picture?: string;
    biometric_id?: string;
    mobile_number?: string;
    address?: string;
    date_of_birth?: string;
    shift_start_time?: string;
    shift_end_time?: string;
    break_time?: number;
    per_day_salary?: number;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    salary_history?: any[];
    emergency_contact?: {
        name: string;
        phone: string;
    };
    loan_active?: boolean;
    loan_balance_amount?: number;
    resign_date?: string;
    last_working_day?: string;
    resignation_reason?: string;
}

// Transform backend data to UI format
const mapEmployees = (data: BackendEmployee[] | { data: BackendEmployee[] }): UIEmployee[] => {
    const list = Array.isArray(data) ? data : (data.data || []);
    return list.map((e: BackendEmployee) => ({
        id: e.id || e._id || '',
        first_name: e.first_name || '',
        last_name: e.last_name || '',
        name: (e.first_name || '') + ' ' + (e.last_name || ''),
        role: e.job_title || e.role || '',
        status: (e.status === 'ACTIVE' ? 'Active' : (e.status === 'RESIGNED' ? 'Resigned' : 'Inactive')) as 'Active' | 'Inactive' | 'Resigned',
        department: e.department || 'General',
        email: e.email || '',
        profile_picture: e.profile_picture,
        biometric_id: e.biometric_id,
        mobile_number: e.mobile_number,
        address: e.address,
        date_of_birth: e.date_of_birth,
        shift_start_time: e.shift_start_time,
        shift_end_time: e.shift_end_time,
        break_time: e.break_time?.toString(),
        per_day_salary: e.per_day_salary?.toString(),
        salary_history: e.salary_history,
        emergency_contact_name: e.emergency_contact?.name,
        emergency_contact_phone: e.emergency_contact?.phone,
        hasActiveLoan: e.loan_active === true || (e.loan_balance_amount || 0) > 0,
        resign_date: e.resign_date,
        last_working_day: e.last_working_day,
        resignation_reason: e.resignation_reason,
    }));
};

const formatTo12Hour = (time: string) => {
    if (!time) return '';
    const [hours, minutes] = time.split(':');
    const h = parseInt(hours, 10);
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    return `${h12}:${minutes} ${ampm}`;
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
    const [editingEmployee, setEditingEmployee] = useState<Partial<Employee> | null>(null);
    const [viewingResignedEmployee, setViewingResignedEmployee] = useState<UIEmployee | null>(null);

    // Loan Modal State
    const [showLoanModal, setShowLoanModal] = useState(false);
    const [loanEmployee, setLoanEmployee] = useState<UIEmployee | null>(null);

    // Tabs
    const [activeTab, setActiveTab] = useState<'active' | 'resigned'>('active');

    // View Mode (List/Grid)
    const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');

    // Resignation Modal State
    const [showResignModal, setShowResignModal] = useState(false);
    const [resigningEmployee, setResigningEmployee] = useState<UIEmployee | null>(null);
    const [resignationDate, setResignationDate] = useState(new Date().toISOString().split('T')[0]);
    const [lastWorkingDay, setLastWorkingDay] = useState(new Date().toISOString().split('T')[0]);
    const [resignationReason, setResignationReason] = useState('');

    // Delete Modal State
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [deletingEmployee, setDeletingEmployee] = useState<UIEmployee | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    // --- NEW HANDLER: Simple Success Callback ---
    const handleSaveSuccess = (_savedEmployee: Employee | Partial<Employee>) => { // eslint-disable-line @typescript-eslint/no-unused-vars
        // We reload data from server to ensure fresh state and proper type mapping
        loadData();
    };

    const handleEditClick = (emp: UIEmployee) => {
        if (emp.status === 'Resigned') {
            setViewingResignedEmployee(emp);
            return;
        }

        // Transform UIEmployee to format expected by EmployeeForm
        const nameParts = emp.name.trim().split(' ');
        const first_name = nameParts[0] || '';
        const last_name = nameParts.slice(1).join(' ') || '';

        const formCompatibleData = {
            id: emp.id,
            first_name,
            last_name,
            role: emp.role,
            status: (emp.status === 'Active' ? 'ACTIVE' : 'INACTIVE'),
            department: emp.department,
            email: emp.email,
            profile_picture: emp.profile_picture,
            biometric_id: emp.biometric_id,
            mobile_number: emp.mobile_number,
            address: emp.address,
            date_of_birth: emp.date_of_birth,
            shift_start_time: emp.shift_start_time,
            shift_end_time: emp.shift_end_time,
            break_time: emp.break_time ? Number(emp.break_time) : 60,
            per_day_salary: emp.per_day_salary ? Number(emp.per_day_salary) : 0,
            salary_history: emp.salary_history,
            emergency_contact: {
                name: emp.emergency_contact_name || '',
                phone: emp.emergency_contact_phone || ''
            }
        };

        setEditingEmployee(formCompatibleData as unknown as Partial<Employee>);
        setShowEditModal(true);
    };

    const handleManageLoans = (emp: UIEmployee) => {
        setLoanEmployee(emp);
        setShowLoanModal(true);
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
        setResignationReason('');
        setShowResignModal(true);
    };

    const handleResignEmployee = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!resigningEmployee) return;

        try {
            await updateEmployee(resigningEmployee.id, {
                status: 'RESIGNED',
                resign_date: resignationDate,
                last_working_day: lastWorkingDay,
                resignation_reason: resignationReason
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

    // Drag and Drop Logic
    const sensors = useSensors(
        useSensor(PointerSensor, {
            activationConstraint: {
                distance: 8, // Prevent accidental drags
            },
        })
    );

    const handleDragEnd = async (event: DragEndEvent) => {
        const { active, over } = event;
        if (!over || active.id === over.id || !employees) return;

        // Optimistic Update
        const oldIndex = filteredEmployees.findIndex(e => e.id === active.id);
        const newIndex = filteredEmployees.findIndex(e => e.id === over.id);

        arrayMove(filteredEmployees, oldIndex, newIndex);

        // Update Local State (We need to update the main 'employees' list, not just filtered)
        // But since we only allow DnD when filtered is likely same as main (if we restrict), 
        // or we just find indices in main list.

        // Let's assume reordering works on the current view.
        // We need to construct the new full list. 
        // If sorting is filtered, it's tricky. 
        // Best approach: Only allow sorting when !search.

        if (search) {
            showToast("Clear search to reorder", "info");
            return;
        }

        const fullListOldIndex = employees.findIndex(e => e.id === active.id);
        const fullListNewIndex = employees.findIndex(e => e.id === over.id); // This might be approximate if filtering by tab

        // Actually, we should just reorder the visible list and send those IDs to backend?
        // Backend `reorderEmployees` takes a list of IDs and sets sequence 0..N.
        // If we send a subset (Active tab), then Resigned employees might lose their sequence or clash?
        // Usually, we reorder within the whole scope or just update the sequence of the moved item relative to others.
        // My backend uses "bulk write sequence = index". So I MUST send the FULL LIST of IDs in desired order.

        // So, if we are in 'Active' tab, we are only seeing active employees.
        // If we move A below B. We want A to have a higher sequence than B.
        // This is complex if we don't see Resigned employees.
        // Simplified: The backend list is sorted by sequence.
        // We reorder the 'employees' array locally using arrayMove.

        const newEmployees = arrayMove(employees, fullListOldIndex, fullListNewIndex);
        setEmployees(newEmployees); // Optimistic

        // Send new order of IDs to backend
        try {
            await reorderEmployeesApi(newEmployees.map(e => e.id));
        } catch (err) {
            console.error("Reorder failed", err);
            showToast("Failed to save order", "error");
            loadData(); // Revert
        }
    };



    return (
        <div className="font-['DM_Sans',sans-serif]">
            {/* Header Area */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between mb-8 gap-4 px-2">
                <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                    <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-dark-text tracking-tight">Team Directory</h1>
                </div>
                <div className="flex flex-wrap items-center gap-4 lg:gap-6">
                    {/* Controls (Search, Tabs, View Toggle) */}
                    <div className="flex items-center gap-2 bg-white dark:bg-dark-card rounded-xl p-1 shadow-[0_2px_12px_rgba(0,0,0,0.02)] border border-slate-100 dark:border-dark-card">
                        <button
                            onClick={() => setActiveTab('active')}
                            className={`px-4 py-2 rounded-lg text-[13px] font-bold transition-all flex items-center gap-2 ${activeTab === 'active'
                                ? 'bg-slate-50 dark:bg-dark-bg text-slate-900 dark:text-dark-text shadow-sm border border-slate-200 dark:border-dark-border'
                                : 'text-slate-500 dark:text-dark-muted hover:text-slate-700 hover:bg-slate-50 dark:hover:bg-dark-hover'
                                }`}
                        >
                            Active <span className={`px-1.5 py-0.5 rounded text-[10px] ${activeTab === 'active' ? 'bg-white dark:bg-dark-card text-slate-900 dark:text-dark-text border border-slate-200 dark:border-dark-border' : 'bg-slate-100 dark:bg-dark-hover text-slate-500 dark:text-dark-muted'}`}>{activeCount}</span>
                        </button>
                        <button
                            onClick={() => setActiveTab('resigned')}
                            className={`px-4 py-2 rounded-lg text-[13px] font-bold transition-all flex items-center gap-2 ${activeTab === 'resigned'
                                ? 'bg-slate-50 dark:bg-dark-bg text-slate-900 dark:text-dark-text shadow-sm border border-slate-200 dark:border-dark-border'
                                : 'text-slate-500 dark:text-dark-muted hover:text-slate-700 hover:bg-slate-50 dark:hover:bg-dark-hover'
                                }`}
                        >
                            Resigned <span className={`px-1.5 py-0.5 rounded text-[10px] ${activeTab === 'resigned' ? 'bg-white dark:bg-dark-card text-slate-900 dark:text-dark-text border border-slate-200 dark:border-dark-border' : 'bg-slate-100 dark:bg-dark-hover text-slate-500 dark:text-dark-muted'}`}>{resignedCount}</span>
                        </button>
                    </div>

                    <div className="relative w-full sm:w-64 lg:w-80">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                            <Icons.Search className="text-slate-400 w-4 h-4" />
                        </div>
                        <input
                            type="text"
                            placeholder="Search team..."
                            className="w-full bg-white dark:bg-dark-card border border-slate-100 dark:border-dark-card rounded-xl pl-10 pr-10 py-2.5 text-[13px] text-slate-900 dark:text-dark-text focus:outline-none focus:border-slate-300 shadow-[0_2px_12px_rgba(0,0,0,0.02)] transition-all font-bold placeholder-slate-400"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                        {search && (
                            <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                                <Icons.X className="w-4 h-4" />
                            </button>
                        )}
                    </div>

                    <div className="flex bg-white dark:bg-dark-card p-1 rounded-xl shadow-[0_2px_12px_rgba(0,0,0,0.02)] border border-slate-100 dark:border-dark-card">
                        <button onClick={() => setViewMode('list')} className={`p-2 rounded-lg transition-all ${viewMode === 'list' ? 'bg-slate-50 dark:bg-dark-bg text-slate-900 dark:text-dark-text border border-slate-200 dark:border-dark-border shadow-sm' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-50 dark:hover:bg-dark-hover'}`}>
                            <Icons.List className="w-4 h-4" />
                        </button>
                        <button onClick={() => setViewMode('grid')} className={`p-2 rounded-lg transition-all ${viewMode === 'grid' ? 'bg-slate-50 dark:bg-dark-bg text-slate-900 dark:text-dark-text border border-slate-200 dark:border-dark-border shadow-sm' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-50 dark:hover:bg-dark-hover'}`}>
                            <Icons.Grid className="w-4 h-4" />
                        </button>
                    </div>

                    <Button
                        onClick={() => setShowAddModal(true)}
                        icon={<Icons.Plus className="w-4 h-4" />}
                    >
                        New Hire
                    </Button>
                </div>
            </div>

            {/* Main Content Area */}
            <div className="w-full">
                    {/* Employee List (Cards) */}                    <div className="p-5 pt-2">
                        {loading ? (
                            <div className={viewMode === 'grid' ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4' : 'space-y-3 pt-2'}>
                                {Array.from({ length: 6 }).map((_, i) => (
                                    <div key={i} className="bg-white dark:bg-dark-card rounded-3xl border border-slate-100 dark:border-dark-card p-5 shadow-sm animate-pulse">
                                        <div className="flex items-center gap-5">
                                            <div className="w-16 h-16 rounded-xl bg-slate-100 dark:bg-dark-hover flex-shrink-0"></div>
                                            <div className="flex-1 space-y-2">
                                                <div className="h-5 w-40 bg-slate-100 dark:bg-dark-hover rounded"></div>
                                                <div className="h-4 w-64 bg-slate-50 dark:bg-dark-bg rounded"></div>
                                            </div>
                                            <div className="h-6 w-20 bg-slate-100 dark:bg-dark-hover rounded-full"></div>
                                            <div className="h-8 w-16 bg-slate-100 dark:bg-dark-hover rounded"></div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : filteredEmployees.length === 0 ? (
                            <EmptyState
                                icon={<Icons.Users className="w-7 h-7 text-slate-300" />}
                                title={search ? 'No matches found' : 'No team members yet'}
                                message={search ? 'Try adjusting your search terms' : 'Start by adding your first employee'}
                                action={(!search && activeTab === 'active') ? (
                                    <Button variant="ghost" onClick={() => setShowAddModal(true)}>
                                        Add your first hire
                                    </Button>
                                ) : undefined}
                            />
                        ) : viewMode === 'list' ? (
                            <DndContext
                                sensors={sensors}
                                collisionDetection={closestCenter}
                                onDragEnd={handleDragEnd}
                            >
                                <SortableContext
                                    items={filteredEmployees.map(e => e.id)}
                                    strategy={verticalListSortingStrategy}
                                >
                                    <div className="bg-white dark:bg-dark-card rounded-3xl p-4 sm:p-6 shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-slate-100 dark:border-dark-card flex flex-col">
                                        {filteredEmployees.map((emp) => (
                                            <SortableItem key={emp.id} id={emp.id} disabled={!!search}>
                                                <EmployeeCard
                                                    employee={emp}
                                                    onEdit={() => handleEditClick(emp)}
                                                    onManageLoans={() => handleManageLoans(emp)}
                                                    onResign={() => openResignModal(emp)}
                                                    onDelete={() => handleDeleteClick(emp)}
                                                    isResignedView={activeTab === 'resigned'}
                                                />
                                            </SortableItem>
                                        ))}
                                    </div>
                                </SortableContext>
                            </DndContext>
                        ) : (
                            /* Grid View */
                            <DndContext
                                sensors={sensors}
                                collisionDetection={closestCenter}
                                onDragEnd={handleDragEnd}
                            >
                                <SortableContext
                                    items={filteredEmployees.map(e => e.id)}
                                    strategy={rectSortingStrategy}
                                >
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4">
                                        {filteredEmployees.map((emp) => (
                                            <SortableItem key={emp.id} id={emp.id} disabled={!!search} className="h-full">
                                                <div className={`group bg-white dark:bg-dark-card rounded-3xl p-5 shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-slate-100 dark:border-dark-card flex flex-col justify-between h-full min-h-[240px] relative overflow-hidden transition-all duration-300 hover:border-slate-200 hover:shadow-[0_8px_30px_rgba(0,0,0,0.06)] hover:-translate-y-1 ${activeTab === 'resigned' ? 'opacity-60 grayscale' : ''}`}>
                                                    
                                                    <div className="flex justify-between items-start mb-4">
                                                        <div className="flex items-center gap-2 min-w-0 pr-2">
                                                            <div className={`w-2.5 h-2.5 rounded-full shrink-0 ${emp.status === 'Active' ? 'bg-emerald-500 animate-pulse' : emp.status === 'Resigned' ? 'bg-red-500' : 'bg-amber-500'}`}></div>
                                                            <h3 className="text-slate-600 dark:text-slate-300 font-bold text-[14px] truncate">{emp.name}</h3>
                                                        </div>
                                                        <div className="relative shrink-0">
                                                            <LazyAvatar employeeId={emp.id} name={emp.name} size={36} shape="circle" className="rounded-full border border-slate-200 dark:border-dark-border shadow-sm" />
                                                            {emp.hasActiveLoan && <div className="absolute -bottom-1 -right-1 w-3.5 h-3.5 bg-amber-500 rounded-full border-2 border-white" title="Active Loan"></div>}
                                                        </div>
                                                    </div>

                                                    <div className="flex flex-col justify-end h-full">
                                                        <div className="z-10 pb-1 w-full">
                                                            <div className="flex items-baseline justify-between w-full mb-3 pb-3 border-b border-slate-100 dark:border-dark-card">
                                                                <p className="text-[28px] leading-none font-bold tracking-tight text-slate-900 dark:text-dark-text truncate">
                                                                    {emp.per_day_salary ? `₹${Number(emp.per_day_salary).toLocaleString()}` : '-'}
                                                                </p>
                                                                <p className="text-[13px] font-bold text-slate-400 tracking-tight">/ day</p>
                                                            </div>
                                                            <div className="flex items-center justify-between w-full">
                                                                <p className="text-[13px] font-bold text-slate-400 flex items-center gap-1.5"><Icons.Clock className="w-3.5 h-3.5" /> Shift</p>
                                                                <p className="text-[13px] font-bold text-slate-700">
                                                                    {emp.shift_start_time ? `${formatTo12Hour(emp.shift_start_time)} - ${emp.shift_end_time ? formatTo12Hour(emp.shift_end_time) : '?'}` : 'None'}
                                                                </p>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {/* Actions Container */}
                                                    <div className="pt-3 border-t border-slate-100 dark:border-dark-card flex flex-wrap items-center justify-center gap-2 mt-auto">
                                                        <button onClick={() => handleEditClick(emp)} className="flex-1 py-2 px-2 rounded-xl bg-slate-50 dark:bg-dark-bg text-slate-600 dark:text-slate-300 hover:bg-blue-50 hover:text-blue-600 flex items-center justify-center gap-1.5 transition-colors text-xs font-bold" title="Edit">
                                                            <Icons.Edit className="w-3.5 h-3.5" /> Edit
                                                        </button>
                                                        {activeTab !== 'resigned' && (
                                                            <button onClick={() => openResignModal(emp)} className="flex-1 py-2 px-2 rounded-xl bg-slate-50 dark:bg-dark-bg text-slate-600 dark:text-slate-300 hover:bg-amber-50 hover:text-amber-600 flex items-center justify-center gap-1.5 transition-colors text-xs font-bold" title="Resign">
                                                                <Icons.LogOut className="w-3.5 h-3.5" /> Resign
                                                            </button>
                                                        )}
                                                        <button onClick={() => handleDeleteClick(emp)} className="flex-1 py-2 px-2 rounded-xl bg-slate-50 dark:bg-dark-bg text-slate-600 dark:text-slate-300 hover:bg-red-50 hover:text-red-600 flex items-center justify-center gap-1.5 transition-colors text-xs font-bold" title="Delete">
                                                            <Icons.Trash className="w-3.5 h-3.5" /> Delete
                                                        </button>
                                                    </div>
                                                </div>
                                            </SortableItem>
                                        ))}
                                    </div>
                                </SortableContext>
                            </DndContext>
                        )}
                    </div>
                </div>

            {/* Add Modal */}
            {/* NEW HIRE MODAL */}
            {
                (showAddModal || showEditModal) && (
                    <HireEmployeeModal
                        isOpen={true}
                        onClose={() => {
                            setShowAddModal(false);
                            setShowEditModal(false);
                            setEditingEmployee(null);
                        }}
                        onSuccess={handleSaveSuccess}
                        initialData={editingEmployee || undefined}
                    />
                )
            }

            <ConfirmDialog
                isOpen={showDeleteConfirm && !!deletingEmployee}
                title="Delete Employee?"
                message={`Are you sure you want to delete ${deletingEmployee?.name}? This action cannot be undone.`}
                confirmLabel={isDeleting ? 'Deleting...' : 'Delete'}
                variant="danger"
                onConfirm={handleDeleteEmployee}
                onCancel={() => { if (!isDeleting) { setShowDeleteConfirm(false); setDeletingEmployee(null); } }}
            />

            {/* Loan Modal */}
            {
                showLoanModal && loanEmployee && (
                    <LoanModal
                        employeeId={loanEmployee.id}
                        employeeName={loanEmployee.name}
                        onClose={() => {
                            setShowLoanModal(false);
                            setLoanEmployee(null);
                        }}
                    />
                )
            }

            {/* Resignation Modal */}
            <Modal
                isOpen={showResignModal && !!resigningEmployee}
                onClose={() => { setShowResignModal(false); setResigningEmployee(null); }}
                title="Mark as Resigned"
            >
                <Modal.Body>
                    <form id="resign-form" onSubmit={handleResignEmployee} className="space-y-6">
                        <div className="space-y-4">
                            <div>
                                <label className="block text-[11px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-2">Resignation Date</label>
                                <input
                                    type="date"
                                    value={resignationDate}
                                    onChange={(e) => setResignationDate(e.target.value)}
                                    required
                                    className="w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl px-4 py-3 text-slate-900 dark:text-dark-text font-medium focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500/50 transition-all [color-scheme:light]"
                                />
                            </div>
                            <div>
                                <label className="block text-[11px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-2">Last Working Day</label>
                                <input
                                    type="date"
                                    value={lastWorkingDay}
                                    onChange={(e) => setLastWorkingDay(e.target.value)}
                                    required
                                    className="w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl px-4 py-3 text-slate-900 dark:text-dark-text font-medium focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500/50 transition-all [color-scheme:light]"
                                />
                            </div>
                            <div>
                                <label className="block text-[11px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-2">Resignation Reason (Optional)</label>
                                <textarea
                                    value={resignationReason}
                                    onChange={(e) => setResignationReason(e.target.value)}
                                    rows={3}
                                    className="w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl px-4 py-3 text-slate-900 dark:text-dark-text font-medium focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500/50 transition-all resize-none placeholder-slate-400"
                                    placeholder="Enter reason for resignation..."
                                />
                            </div>
                        </div>
                    </form>
                </Modal.Body>
                <Modal.Footer>
                    <div className="flex gap-3 w-full">
                        <Button
                            variant="outline"
                            className="flex-1"
                            onClick={() => { setShowResignModal(false); setResigningEmployee(null); }}
                        >
                            Cancel
                        </Button>
                        <Button
                            variant="primary"
                            className="flex-1 bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400"
                            type="submit"
                            form="resign-form"
                        >
                            Confirm Resignation
                        </Button>
                    </div>
                </Modal.Footer>
            </Modal>

            {viewingResignedEmployee && (
                <ResignedEmployeeProfile
                    employee={viewingResignedEmployee}
                    onClose={() => setViewingResignedEmployee(null)}
                />
            )}
        </div >
    );
};
