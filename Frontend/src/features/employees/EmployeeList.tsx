import React, { useState, useCallback } from 'react';
import { DndContext, closestCenter, DragEndEvent, useSensor, useSensors, PointerSensor } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy, rectSortingStrategy, arrayMove } from '@dnd-kit/sortable';
import { SortableItem } from '../../components/ui/SortableItem';
import { reorderEmployees as reorderEmployeesApi } from './employee.service';
import { Icons } from '../../components/Icons';
import { PageHeader } from '../../components/ui/PageHeader';
import { GlassCard } from '../../components/ui/GlassCard';
import { MagnifyingAvatar } from '../../components/ui/MagnifyingAvatar';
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
                        className="relative z-50 bg-blue-600 hover:bg-blue-500 text-white px-6 py-3 rounded-full font-bold shadow-lg shadow-blue-500/30 transition-all transform hover:scale-105 flex items-center gap-2 cursor-pointer border border-blue-400/20"
                    >
                        <Icons.Plus className="w-5 h-5 pointer-events-none" />
                        New Hire
                    </button>
                }
            />

            {/* Main Card Container */}
            <GlassCard className="flex-1 flex flex-col min-h-0 !bg-[#151e32]/80 backdrop-blur-2xl !border-white/5">
                {/* Header Bar */}
                <div className="p-6 border-b border-white/5 flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4">

                    {/* Left: Title, Search, Tabs */}
                    <div className="flex flex-col sm:flex-row items-center gap-4 w-full xl:w-auto flex-1">
                        <h3 className="font-bold text-white text-lg flex items-center gap-2 whitespace-nowrap hidden lg:flex">
                            <Icons.Users className="text-blue-400" />
                            Team Directory
                        </h3>

                        {/* Search Bar */}
                        <div className="relative w-full sm:w-96 lg:w-[500px]">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                <Icons.Search className="text-slate-400 w-4 h-4" />
                            </div>
                            <input
                                type="text"
                                placeholder="Search by name, role, email, phone..."
                                className="w-full bg-[#0f172a]/50 border border-white/10 rounded-xl pl-10 pr-10 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all font-medium placeholder-slate-500"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                            {search && (
                                <button
                                    onClick={() => setSearch('')}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white transition-colors"
                                >
                                    <Icons.X className="w-4 h-4" />
                                </button>
                            )}
                        </div>

                        {/* Tabs */}
                        <div className="flex items-center gap-1 bg-[#0f172a]/50 p-1 rounded-xl border border-white/5 shrink-0">
                            <button
                                onClick={() => setActiveTab('active')}
                                className={`px-4 py-2 rounded-lg text-sm font-bold transition-all flex items-center gap-2 ${activeTab === 'active'
                                    ? 'bg-blue-600/20 text-blue-400 shadow-lg border border-blue-500/20'
                                    : 'text-slate-500 hover:text-slate-300 hover:bg-white/5'
                                    }`}
                            >
                                <Icons.Users className="w-4 h-4" />
                                Active
                                <span className={`ml-1 px-2 py-0.5 rounded-full text-xs font-black ${activeTab === 'active' ? 'bg-blue-500/20 text-blue-400' : 'bg-slate-800 text-slate-500'}`}>{activeCount}</span>
                            </button>
                            <button
                                onClick={() => setActiveTab('resigned')}
                                className={`px-4 py-2 rounded-lg text-sm font-bold transition-all flex items-center gap-2 ${activeTab === 'resigned'
                                    ? 'bg-red-500/20 text-red-400 shadow-lg border border-red-500/20'
                                    : 'text-slate-500 hover:text-slate-300 hover:bg-white/5'
                                    }`}
                            >
                                <Icons.LogOut className="w-4 h-4" />
                                Resigned
                                <span className={`ml-1 px-2 py-0.5 rounded-full text-xs font-black ${activeTab === 'resigned' ? 'bg-red-500/20 text-red-400' : 'bg-slate-800 text-slate-500'}`}>{resignedCount}</span>
                            </button>
                        </div>
                    </div>

                    {/* Right: Count & View Toggle */}
                    <div className="flex items-center gap-4 shrink-0 border-l border-white/5 pl-4">
                        <span className="text-sm font-bold text-slate-500 uppercase flex items-center gap-2">
                            Total: <span className="text-white text-xl font-black">{String(filteredEmployees.length).padStart(2, '0')}</span>
                        </span>

                        <div className="flex bg-[#0f172a]/50 p-1 rounded-xl border border-white/5">
                            <button
                                onClick={() => setViewMode('list')}
                                className={`p-2 rounded-lg transition-all ${viewMode === 'list' ? 'bg-[#1e293b] shadow-lg text-blue-400' : 'text-slate-500 hover:text-white'}`}
                            >
                                <Icons.List />
                            </button>
                            <button
                                onClick={() => setViewMode('grid')}
                                className={`p-2 rounded-lg transition-all ${viewMode === 'grid' ? 'bg-[#1e293b] shadow-lg text-blue-400' : 'text-slate-500 hover:text-white'}`}
                            >
                                <Icons.Grid />
                            </button>
                        </div>
                    </div>
                </div>

                {/* Employee List */}
                <div className="flex-1 overflow-y-auto bg-[#0f172a]/20">
                    {/* Table Header - Only show in List View */}
                    {!loading && filteredEmployees.length > 0 && viewMode === 'list' && (
                        <div className="grid grid-cols-12 gap-4 px-8 py-4 bg-[#1e293b]/50 border-b border-white/5 text-[11px] font-bold text-slate-400 uppercase tracking-wider sticky top-0 z-10 backdrop-blur-md">
                            <div className="col-span-3">Name & Contact</div>
                            <div className="col-span-2 text-center">Shift Timing</div>
                            <div className="col-span-2 text-center">Salary Details</div>
                            <div className="col-span-1 text-center">Loans</div>
                            <div className="col-span-1 text-center">Status</div>
                            <div className="col-span-3 text-right pr-11">Action</div>
                        </div>
                    )}

                    <div className="p-5 pt-2">
                        {loading ? (
                            <div className={viewMode === 'grid' ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4' : 'space-y-3 pt-2'}>
                                {Array.from({ length: 6 }).map((_, i) => (
                                    <div key={i} className="bg-[#1e293b]/30 rounded-xl border border-white/5 p-4 animate-pulse">
                                        <div className="flex items-center gap-5">
                                            <div className="w-16 h-16 rounded-xl bg-white/5 flex-shrink-0"></div>
                                            <div className="flex-1 space-y-2">
                                                <div className="h-5 w-40 bg-white/5 rounded"></div>
                                                <div className="h-4 w-64 bg-white/5 rounded"></div>
                                            </div>
                                            <div className="h-6 w-20 bg-white/5 rounded-full"></div>
                                            <div className="h-8 w-16 bg-white/5 rounded"></div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : filteredEmployees.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-20 text-center">
                                <div className="w-20 h-20 bg-white/5 rounded-full flex items-center justify-center mb-4 border border-white/5">
                                    <Icons.Users className="w-10 h-10 text-slate-500" />
                                </div>
                                <h3 className="text-lg font-bold text-white mb-1">
                                    {search ? 'No matches found' : 'No team members yet'}
                                </h3>
                                <p className="text-slate-400 text-sm mb-4">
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
                                        className="relative z-50 text-blue-400 font-bold hover:underline flex items-center gap-1 cursor-pointer"
                                    >
                                        <Icons.Plus className="w-4 h-4 pointer-events-none" />
                                        Add your first hire
                                    </button>
                                )}
                            </div>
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
                                    <div className="space-y-3">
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
                                                <div
                                                    className={`group relative overflow-hidden bg-[#0f172a]/80 backdrop-blur-xl rounded-3xl border border-white/5 p-5 transition-all duration-300 hover:border-white/10 hover:shadow-2xl hover:-translate-y-1 ${activeTab === 'resigned' ? 'opacity-60 grayscale' : ''} h-full`}
                                                >
                                                    {/* Glow Background */}
                                                    <div className={`absolute -left-10 -top-10 w-40 h-40 blur-[60px] rounded-full pointer-events-none opacity-20 group-hover:opacity-30 transition-opacity ${emp.status === 'Active' ? 'bg-emerald-500' : emp.status === 'Resigned' ? 'bg-red-500' : 'bg-amber-500'}`} />

                                                    <div className="relative z-10 flex gap-5 items-center">
                                                        {/* Left: Avatar with Ring */}
                                                        <div className="flex-shrink-0 relative">
                                                            <div className={`absolute inset-0 rounded-2xl opacity-20 blur-md ${emp.status === 'Active' ? 'bg-emerald-500' : emp.status === 'Resigned' ? 'bg-red-500' : 'bg-amber-500'}`}></div>
                                                            <MagnifyingAvatar
                                                                src={emp.profile_picture}
                                                                fallback={emp.name.split(' ').map(n => n[0]?.toUpperCase() || '').slice(0, 2).join('')}
                                                                alt={emp.name}
                                                                size={96}
                                                                className={`rounded-2xl border-2 ${emp.status === 'Active' ? 'border-emerald-500/30' : emp.status === 'Resigned' ? 'border-red-500/30' : 'border-amber-500/30'}`}
                                                                shape="square"
                                                            />
                                                            <div className={`absolute -bottom-2 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full text-[9px] font-bold border shadow-lg whitespace-nowrap ${emp.status === 'Active' ? 'bg-emerald-500 text-white border-emerald-400' : emp.status === 'Resigned' ? 'bg-red-500 text-white border-red-400' : 'bg-amber-500 text-white border-amber-400'}`}>
                                                                {emp.status}
                                                            </div>
                                                        </div>

                                                        {/* Right: Info */}
                                                        <div className="flex-1 min-w-0 flex flex-col justify-center">
                                                            <div className="mb-2.5">
                                                                <h3 className="font-bold text-white text-xl truncate leading-tight tracking-tight hover:text-emerald-400 transition-colors cursor-pointer">{emp.name}</h3>
                                                                {emp.mobile_number && (
                                                                    <div className="flex items-center gap-1.5 text-xs text-slate-400 mt-0.5 font-medium">
                                                                        <Icons.Phone className="w-3 h-3 text-emerald-500/70" />
                                                                        {emp.mobile_number}
                                                                    </div>
                                                                )}
                                                            </div>

                                                            <div className="space-y-1.5">
                                                                <div className="flex items-center gap-2 text-xs">
                                                                    <Icons.Clock className="w-3.5 h-3.5 text-slate-500" />
                                                                    <span className="text-slate-300 font-medium">
                                                                        {emp.shift_start_time ? `${emp.shift_start_time} - ${emp.shift_end_time}` : 'No Shift'}
                                                                    </span>
                                                                </div>
                                                                <div className="flex items-center gap-2 text-xs">
                                                                    <Icons.Rupee className="w-3.5 h-3.5 text-slate-500" />
                                                                    <span className="text-white font-bold">
                                                                        {emp.per_day_salary ? `₹${Number(emp.per_day_salary).toLocaleString()}` : '-'} <span className="text-slate-500 font-normal">/ day</span>
                                                                    </span>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {/* Actions */}
                                                    <div className="flex items-center gap-2 pt-3 border-t border-white/5">
                                                        <button
                                                            onClick={() => handleEditClick(emp)}
                                                            className="flex-1 px-3 py-2 text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 rounded-lg transition-colors flex items-center justify-center gap-1.5"
                                                        >
                                                            <Icons.Edit className="w-3.5 h-3.5" /> Edit
                                                        </button>
                                                        {activeTab !== 'resigned' && (
                                                            <button
                                                                onClick={() => openResignModal(emp)}
                                                                className="flex-1 px-3 py-2 text-xs font-medium text-amber-400 hover:bg-amber-500/10 rounded-lg transition-colors flex items-center justify-center gap-1.5"
                                                            >
                                                                <Icons.LogOut className="w-3.5 h-3.5" /> Resign
                                                            </button>
                                                        )}
                                                        <button
                                                            onClick={() => handleDeleteClick(emp)}
                                                            className="flex-1 px-3 py-2 text-xs font-medium text-red-400 hover:bg-red-500/10 rounded-lg transition-colors flex items-center justify-center gap-1.5"
                                                        >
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
                </div >
            </GlassCard >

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

            {/* Delete Confirmation Modal */}
            {
                showDeleteConfirm && deletingEmployee && (
                    <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-[100] p-4 animate-in fade-in duration-300">
                        <div className="bg-gradient-to-br from-[#0f172a] via-[#1e293b] to-[#0f172a] rounded-3xl w-full max-w-sm shadow-2xl shadow-black/50 border border-white/10 p-6">
                            <div className="text-center">
                                <div className="w-16 h-16 bg-red-500/10 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg shadow-red-500/20">
                                    <Icons.Trash className="w-8 h-8 text-red-500" />
                                </div>
                                <h3 className="text-2xl font-black text-white tracking-tight mb-2">Delete Employee?</h3>
                                <p className="text-slate-400 text-sm mb-8 leading-relaxed">
                                    Are you sure you want to delete <strong className="text-white">{deletingEmployee.name}</strong>?<br />
                                    This action cannot be undone.
                                </p>
                                <div className="flex gap-3">
                                    <button
                                        onClick={() => { if (!isDeleting) { setShowDeleteConfirm(false); setDeletingEmployee(null); } }}
                                        disabled={isDeleting}
                                        className="flex-1 px-4 py-3 rounded-xl font-bold text-slate-400 hover:bg-white/5 transition-all disabled:opacity-50"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        onClick={handleDeleteEmployee}
                                        disabled={isDeleting}
                                        className="flex-1 px-4 py-3 rounded-xl font-bold text-white bg-gradient-to-r from-red-600 to-red-500 hover:from-red-500 hover:to-red-400 shadow-lg shadow-red-500/30 transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed hover:scale-[1.02] active:scale-[0.98]"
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
            {
                showResignModal && resigningEmployee && (
                    <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-[100] p-4 animate-in fade-in duration-300">
                        <div className="bg-gradient-to-br from-[#0f172a] via-[#1e293b] to-[#0f172a] rounded-3xl w-full max-w-md shadow-2xl shadow-black/50 border border-white/10 p-0 overflow-hidden">
                            {/* Header */}
                            <div className="relative p-6 border-b border-white/10">
                                <div className="absolute inset-0 bg-gradient-to-r from-amber-600/10 via-orange-600/5 to-transparent"></div>
                                <div className="relative flex justify-between items-center">
                                    <div className="flex items-center gap-4">
                                        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-500 to-amber-600 flex items-center justify-center shadow-lg shadow-amber-500/30">
                                            <Icons.LogOut className="w-6 h-6 text-white" />
                                        </div>
                                        <div>
                                            <h2 className="text-xl font-black text-white tracking-tight">Mark as Resigned</h2>
                                            <p className="text-xs text-slate-400 font-bold uppercase tracking-wider">{resigningEmployee.name}</p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => { setShowResignModal(false); setResigningEmployee(null); }}
                                        className="w-10 h-10 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center transition-all hover:scale-105"
                                    >
                                        <Icons.X className="w-5 h-5 text-slate-400" />
                                    </button>
                                </div>
                            </div>

                            <form onSubmit={handleResignEmployee} className="p-6 space-y-6">
                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">Resignation Date</label>
                                        <input
                                            type="date"
                                            value={resignationDate}
                                            onChange={(e) => setResignationDate(e.target.value)}
                                            required
                                            className="w-full bg-[#0f172a] border border-white/10 rounded-xl px-4 py-3 text-white font-medium focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500/50 transition-all [color-scheme:dark]"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">Last Working Day</label>
                                        <input
                                            type="date"
                                            value={lastWorkingDay}
                                            onChange={(e) => setLastWorkingDay(e.target.value)}
                                            required
                                            className="w-full bg-[#0f172a] border border-white/10 rounded-xl px-4 py-3 text-white font-medium focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500/50 transition-all [color-scheme:dark]"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">Resignation Reason (Optional)</label>
                                        <textarea
                                            value={resignationReason}
                                            onChange={(e) => setResignationReason(e.target.value)}
                                            rows={3}
                                            className="w-full bg-[#0f172a] border border-white/10 rounded-xl px-4 py-3 text-white font-medium focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500/50 transition-all resize-none placeholder-slate-600"
                                            placeholder="Enter reason for resignation..."
                                        />
                                    </div>
                                </div>

                                <div className="flex gap-3 pt-2">
                                    <button
                                        type="button"
                                        onClick={() => { setShowResignModal(false); setResigningEmployee(null); }}
                                        className="flex-1 px-4 py-3 rounded-xl font-bold text-slate-400 hover:bg-white/5 transition-all"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        className="flex-1 px-4 py-3 rounded-xl font-bold text-white bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 shadow-lg shadow-amber-500/30 transition-all hover:scale-[1.02] active:scale-[0.98]"
                                    >
                                        Confirm Resignation
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )
            }

            {viewingResignedEmployee && (
                <ResignedEmployeeProfile
                    employee={viewingResignedEmployee}
                    onClose={() => setViewingResignedEmployee(null)}
                />
            )}
        </div >
    );
};
