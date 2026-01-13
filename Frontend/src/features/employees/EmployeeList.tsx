import React, { useState, useEffect } from 'react';
import { Icons } from '../../components/Icons';
import { PageHeader } from '../../components/ui/PageHeader';
import { GlassCard } from '../../components/ui/GlassCard';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Label } from '../../components/ui/Label';
import { useToast } from '../../components/ui/Toast';
import { getEmployees, createEmployee, updateEmployee, deleteEmployee } from './employee.service';

// UI Interface (Mapped from Backend)
interface UIEmployee {
    id: string;
    name: string;
    role: string;
    status: 'Active' | 'Inactive' | 'Resigned';
    department: string;
    email: string;
    // Extended Details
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
    // Extended fields from backend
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

export const EmployeeList: React.FC = () => {
    const { showToast } = useToast();
    const [loading, setLoading] = useState(true);
    const [employees, setEmployees] = useState<UIEmployee[]>([]);
    const [search, setSearch] = useState('');
    const [showAddModal, setShowAddModal] = useState(false);
    const [showEditModal, setShowEditModal] = useState(false);
    const [editingEmployee, setEditingEmployee] = useState<UIEmployee | null>(null);

    // Logic Extensions (Tabs, Resignation, D&D)
    const [activeTab, setActiveTab] = useState<'active' | 'resigned'>('active');
    const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
    const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

    // Resignation State
    const [showResignModal, setShowResignModal] = useState(false);
    const [resigningEmployee, setResigningEmployee] = useState<UIEmployee | null>(null);
    const [resignationDate, setResignationDate] = useState(new Date().toISOString().split('T')[0]);
    const [lastWorkingDay, setLastWorkingDay] = useState(new Date().toISOString().split('T')[0]);

    // Form State
    const [newEmpName, setNewEmpName] = useState('');
    // const [newEmpEmail, setNewEmpEmail] = useState(''); // Removed (Auto-generated)
    // Role is hardcoded to STAFF in handleAddEmployee for now, or editable in Edit. State removed as unused in Add form.
    const [newEmpMobile, setNewEmpMobile] = useState('');
    const [newEmpAddress, setNewEmpAddress] = useState('');
    const [newEmpImage, setNewEmpImage] = useState<string>(''); // Base64
    const [newEmpEmergencyName, setNewEmpEmergencyName] = useState('');
    const [newEmpEmergencyMobile, setNewEmpEmergencyMobile] = useState('');
    const [newEmpShiftStart, setNewEmpShiftStart] = useState('08:15');
    const [newEmpShiftEnd, setNewEmpShiftEnd] = useState('18:00');

    const [newEmpPerDaySalary, setNewEmpPerDaySalary] = useState('');
    const [newEmpDob, setNewEmpDob] = useState('');
    const [newEmpBreakTime, setNewEmpBreakTime] = useState('60'); // Default 60 mins

    // Wizard State
    const [currentStep, setCurrentStep] = useState(1);
    const totalSteps = 3;

    const handleNextStep = () => {
        if (currentStep === 1) {
            if (!newEmpName.trim()) { showToast('Full Legal Name is required.', 'error'); return; }
            if (!newEmpMobile.trim()) { showToast('Contact Number is required.', 'error'); return; }
        }
        if (currentStep === 2) {
            if (!newEmpShiftStart || !newEmpShiftEnd) { showToast('Shift timings are required.', 'error'); return; }
            if (!newEmpPerDaySalary) { showToast('Per Day Salary is required.', 'error'); return; }
        }

        if (currentStep < totalSteps) setCurrentStep(prev => prev + 1);
    };

    const handlePrevStep = () => {
        if (currentStep > 1) setCurrentStep(prev => prev - 1);
    };

    // Derived Calculations
    const [calculatedHourlyRate, setCalculatedHourlyRate] = useState('0');
    const [calculatedAge, setCalculatedAge] = useState('');
    const [calculatedDuration, setCalculatedDuration] = useState('0h');
    const [calculatedBillable, setCalculatedBillable] = useState('0h');
    const [newEmpStatus, setNewEmpStatus] = useState<'Active' | 'Inactive'>('Active'); // Default Status

    // Effect: Calculate Age
    useEffect(() => {
        if (newEmpDob) {
            const birthDate = new Date(newEmpDob);
            const today = new Date();
            let age = today.getFullYear() - birthDate.getFullYear();
            const m = today.getMonth() - birthDate.getMonth();
            if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
                age--;
            }
            setCalculatedAge(age.toString());
        } else {
            setCalculatedAge('');
        }
    }, [newEmpDob]);

    // Effect: Calculate Shift Details
    useEffect(() => {
        if (newEmpShiftStart && newEmpShiftEnd) {
            const start = new Date(`1970-01-01T${newEmpShiftStart}`);
            const end = new Date(`1970-01-01T${newEmpShiftEnd}`);
            let diffMs = end.getTime() - start.getTime();
            if (diffMs < 0) diffMs += 24 * 60 * 60 * 1000; // Handle overnight shifts

            const totalMinutes = diffMs / (1000 * 60);
            const durationHrs = Math.floor(totalMinutes / 60);
            const durationMins = Math.round(totalMinutes % 60);
            setCalculatedDuration(`${durationHrs}:${durationMins.toString().padStart(2, '0')}`);

            const breakMins = Number(newEmpBreakTime || 0);
            const billableMinutes = Math.max(0, totalMinutes - breakMins);
            const billableHrs = Math.floor(billableMinutes / 60);
            const billableMins = Math.round(billableMinutes % 60);
            setCalculatedBillable(`${billableHrs}:${billableMins.toString().padStart(2, '0')}`);

            const billableHoursDecimal = billableMinutes / 60;
            if (billableHoursDecimal > 0 && newEmpPerDaySalary) {
                setCalculatedHourlyRate((Number(newEmpPerDaySalary) / billableHoursDecimal).toFixed(2));
            } else {
                setCalculatedHourlyRate('0');
            }
        }
    }, [newEmpShiftStart, newEmpShiftEnd, newEmpPerDaySalary, newEmpBreakTime]);

    // Old Effect Removed (Replaced by specific effects above)

    const loadData = async () => {
        setLoading(true);
        try {
            const data = await getEmployees();
            const list = Array.isArray(data) ? data : (data.data || []);

            // Map Backend Data to UI Data
            const mapped: UIEmployee[] = list.map((e: BackendEmployee) => ({
                id: e.id || e._id || '',
                name: e.first_name + ' ' + e.last_name,
                role: e.role,
                status: (e.status === 'ACTIVE' ? 'Active' : (e.status === 'RESIGNED' ? 'Resigned' : 'Inactive')) as 'Active' | 'Inactive' | 'Resigned',
                department: e.department || 'General',
                email: e.email,
                // Map extended fields
                profile_picture: e.profile_picture,
                mobile_number: e.mobile_number,
                address: e.address,
                date_of_birth: e.date_of_birth,
                shift_start_time: e.shift_start_time,
                shift_end_time: e.shift_end_time,
                break_time: e.break_time?.toString(),
                per_day_salary: e.per_day_salary?.toString(),
                emergency_contact_name: e.emergency_contact?.name,
                emergency_contact_phone: e.emergency_contact?.phone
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

        // Auto-generate email placeholder since it's backend-required
        // Format: mobile@staff.local
        const generatedEmail = `${newEmpMobile.replace(/\D/g, '')}@staff.local`;

        // Auto-generate default password: Staff@<last4digits>
        const mobileDigits = newEmpMobile.replace(/\D/g, '');
        const generatedPassword = `Staff@${mobileDigits.slice(-4) || '1234'}`;

        const payload = {
            first_name: firstName,
            last_name: lastName,
            email: generatedEmail, // Auto-generated
            password: generatedPassword, // Auto-generated password
            role: "STAFF" as "OWNER" | "ADMIN" | "STAFF", // Forced Default
            status: 'ACTIVE' as "ACTIVE" | "INACTIVE",
            date_of_joining: new Date().toISOString(),
            base_salary: Number(newEmpPerDaySalary) * 26,
            // Extended Fields
            profile_picture: newEmpImage,
            mobile_number: newEmpMobile,
            address: newEmpAddress,
            emergency_contact: {
                name: newEmpEmergencyName,
                phone: newEmpEmergencyMobile
            },
            shift_start_time: newEmpShiftStart,
            shift_end_time: newEmpShiftEnd,

            per_day_salary: Number(newEmpPerDaySalary),
            date_of_birth: newEmpDob,
            break_time: Number(newEmpBreakTime)
        };

        try {
            await createEmployee(payload);
            await loadData();
            setShowAddModal(false);
            setCurrentStep(1); // Reset wizard
            // Reset Form (Ideally separate function)
            setNewEmpName('');
            setNewEmpMobile('');
            setNewEmpAddress('');
            setNewEmpImage('');
            setNewEmpPerDaySalary('');
            setNewEmpEmergencyName('');
            setNewEmpEmergencyMobile('');
            showToast('Employee profile created successfully.', 'success');
        } catch {
            showToast('Failed to add employee. Mobile number might duplicate an existing account.', 'error');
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
                mobile_number: editingEmployee.mobile_number,
                address: editingEmployee.address,
                profile_picture: editingEmployee.profile_picture,
                shift_start_time: editingEmployee.shift_start_time,
                shift_end_time: editingEmployee.shift_end_time,
                per_day_salary: editingEmployee.per_day_salary ? Number(editingEmployee.per_day_salary) : undefined,
                base_salary: editingEmployee.per_day_salary ? Number(editingEmployee.per_day_salary) * 26 : undefined,
                break_time: editingEmployee.break_time ? Number(editingEmployee.break_time) : undefined,
                date_of_birth: editingEmployee.date_of_birth,
                emergency_contact: {
                    name: editingEmployee.emergency_contact_name || '',
                    phone: editingEmployee.emergency_contact_phone || ''
                }
            });
            await loadData();
            setShowEditModal(false);
            setEditingEmployee(null);
            showToast('Employee profile updated successfully.', 'success');
        } catch {
            showToast('Failed to update employee.', 'error');
        }
    };

    // Delete Logic
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [deletingEmployee, setDeletingEmployee] = useState<UIEmployee | null>(null);

    const handleDeleteClick = (emp: UIEmployee) => {
        setDeletingEmployee(emp);
        setShowDeleteConfirm(true);
    };

    const handleDeleteEmployee = async () => {
        if (!deletingEmployee) return;
        try {
            await deleteEmployee(deletingEmployee.id);
            await loadData();
            setShowDeleteConfirm(false);
            setDeletingEmployee(null);
            showToast('Employee deleted successfully.', 'success');
        } catch {
            showToast('Failed to delete employee.', 'error');
        }
    };

    // Resignation Logic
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
        } catch {
            alert('Failed to update resignation status');
        }
    };

    // Drag & Drop Logic
    const handleDragStart = (_e: React.DragEvent, index: number) => {
        setDraggedIndex(index);
        // e.dataTransfer.effectAllowed = "move"; // Optional
    };

    const handleDragOver = (e: React.DragEvent, index: number) => {
        e.preventDefault(); // Necessary for drop
        if (draggedIndex === null) return;
        if (draggedIndex !== index) {
            setDragOverIndex(index);
        }
    };

    const handleDrop = (e: React.DragEvent, dropIndex: number) => {
        e.preventDefault();
        if (draggedIndex === null) return;

        const newItems = [...employees];
        const [moved] = newItems.splice(draggedIndex, 1);
        newItems.splice(dropIndex, 0, moved);

        setEmployees(newItems);
        setDraggedIndex(null);
        setDragOverIndex(null);

        // TODO: Call API to save order if backend supports it
        // api.post('/employees/reorder', { ids: newItems.map(e => e.id) });
    };

    const filteredEmployees = employees.filter(emp => {
        // 1. Filter by Tab (Active vs Resigned)
        const matchesTab = activeTab === 'active'
            ? (emp.status === 'Active' || emp.status === 'Inactive') // Keep Inactive in Active tab? Or separate? Assuming Active/Inactive are 'Current'
            : emp.status === 'Resigned';

        // 2. Filter by Search
        const matchesSearch =
            emp.name.toLowerCase().includes(search.toLowerCase()) ||
            emp.role.toLowerCase().includes(search.toLowerCase()) ||
            emp.email.toLowerCase().includes(search.toLowerCase());

        return matchesTab && matchesSearch;
    });

    // Stats
    const totalEmployees = employees.length;
    // const activeEmployees = employees.filter(e => e.status === 'Active').length;
    // const departments = new Set(employees.map(e => e.department)).size;

    // Loading state is now handled inside the main return with a skeleton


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

                {/* Tabs */}
                <div className="px-6 pt-4 flex gap-2 border-b border-gray-100">
                    <button
                        onClick={() => setActiveTab('active')}
                        className={`pb-3 px-1 text-sm font-bold border-b-2 transition-colors flex items-center gap-2 ${activeTab === 'active' ? 'border-gray-900 text-gray-900' : 'border-transparent text-gray-400 hover:text-gray-600'}`}
                    >
                        <Icons.Users className="w-4 h-4" />
                        Active Team
                    </button>
                    <button
                        onClick={() => setActiveTab('resigned')}
                        className={`pb-3 px-1 text-sm font-bold border-b-2 transition-colors flex items-center gap-2 ${activeTab === 'resigned' ? 'border-red-500 text-red-500' : 'border-transparent text-gray-400 hover:text-gray-600'}`}
                    >
                        <Icons.ChevronRight className="w-4 h-4" />
                        Ex-Employees
                    </button>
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
                                            {activeTab === 'active' && <button onClick={() => setShowAddModal(true)} className="mt-4 text-blue-600 font-bold hover:underline">Add your first employee</button>}
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                filteredEmployees.map((emp, index) => (
                                    <tr
                                        key={emp.id}
                                        draggable={activeTab === 'active'}
                                        onDragStart={(e) => handleDragStart(e, index)}
                                        onDragOver={(e) => handleDragOver(e, index)}
                                        onDrop={(e) => handleDrop(e, index)}
                                        className={`group hover:bg-blue-50/30 transition-colors ${dragOverIndex === index ? 'border-t-2 border-blue-500' : ''}`}
                                        style={{ opacity: draggedIndex === index ? 0.5 : 1 }}
                                    >
                                        <td className="py-4 pl-6">
                                            <div className="flex items-center gap-4">
                                                {/* Drag Handle (Visible on Hover in Active Tab) */}
                                                {activeTab === 'active' && (
                                                    <div className="text-gray-300 cursor-grab hover:text-gray-500 opacity-0 group-hover:opacity-100 transition-opacity">
                                                        <Icons.MoreVertical className="w-4 h-4" />
                                                    </div>
                                                )}

                                                <div className={`w-10 h-10 rounded-full flex items-center justify-center font-black text-sm shadow-sm ring-2 ring-white ${emp.status === 'Resigned' ? 'bg-gray-100 text-gray-400 grayscale' : 'bg-gradient-to-br from-blue-100 to-indigo-100 text-blue-600'}`}>
                                                    {emp.name.charAt(0)}
                                                </div>
                                                <div>
                                                    <div className={`font-bold ${emp.status === 'Resigned' ? 'text-gray-500 line-through decoration-gray-300' : 'text-gray-900'}`}>{emp.name}</div>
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
                                            <span className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold ${emp.status === 'Active' ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' :
                                                (emp.status === 'Resigned' ? 'bg-red-50 text-red-600 border border-red-100' : 'bg-gray-100 text-gray-500')
                                                }`}>
                                                <span className={`w-2 h-2 rounded-full ${emp.status === 'Active' ? 'bg-emerald-500' :
                                                    (emp.status === 'Resigned' ? 'bg-red-500' : 'bg-gray-400')
                                                    }`}></span>
                                                {emp.status}
                                            </span>
                                        </td>
                                        <td className="py-4 pr-6 text-right">
                                            <div className="flex items-center justify-end gap-2">
                                                {activeTab === 'active' && (
                                                    <button
                                                        onClick={() => openResignModal(emp)}
                                                        className="text-gray-400 hover:text-red-500 hover:bg-red-50 p-2 rounded-lg transition-colors font-medium text-sm"
                                                        title="Mark as Resigned"
                                                    >
                                                        <Icons.LogOut className="w-4 h-4" />
                                                    </button>
                                                )}
                                                <button
                                                    onClick={() => handleEditClick(emp)}
                                                    className="text-blue-600 hover:bg-blue-50 p-2 rounded-lg transition-colors font-medium text-sm flex items-center gap-1"
                                                >
                                                    <Icons.Edit className="w-4 h-4" /> Edit
                                                </button>
                                                <button
                                                    onClick={() => handleDeleteClick(emp)}
                                                    className="text-gray-400 hover:text-red-600 hover:bg-red-50 p-2 rounded-lg transition-colors font-medium text-sm"
                                                    title="Delete Employee"
                                                >
                                                    <Icons.Trash className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </GlassCard>

            {/* Add Modal - Step-based Wizard with Vendor-style Design */}
            {showAddModal && (
                <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-3xl w-full max-w-xl shadow-2xl border border-gray-100 p-6 animate-in fade-in zoom-in">
                        {/* Header with Step Indicator */}
                        <div className="flex items-center justify-between mb-6">
                            <h3 className="text-xl font-black text-gray-900">
                                {currentStep === 1 ? 'Personal Info' : currentStep === 2 ? 'Work & Salary' : 'Emergency Contact'}
                            </h3>
                            <div className="flex items-center gap-2">
                                {[1, 2, 3].map((step) => (
                                    <div
                                        key={step}
                                        className={`w-2.5 h-2.5 rounded-full transition-all ${currentStep === step
                                            ? 'bg-blue-600 w-6'
                                            : currentStep > step
                                                ? 'bg-blue-600'
                                                : 'bg-gray-200'
                                            }`}
                                    />
                                ))}
                            </div>
                        </div>


                        <form
                            onSubmit={handleAddEmployee}
                            className="space-y-4"
                            onKeyDown={(e) => {
                                // Prevent form submission on Enter key except on last step
                                if (e.key === 'Enter' && currentStep < 3) {
                                    e.preventDefault();
                                    handleNextStep();
                                }
                            }}
                        >
                            {/* Step 1: Personal Info */}
                            {currentStep === 1 && (
                                <div className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-200">
                                    {/* Photo + Name Row */}
                                    <div className="flex gap-4 items-stretch">
                                        {/* Photo Upload with Initials */}
                                        <div className="flex-shrink-0 flex flex-col">
                                            <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Photo</label>
                                            <div className="relative group cursor-pointer w-32 flex-1 rounded-xl bg-gradient-to-br from-blue-100 to-indigo-100 border-2 border-dashed border-gray-300 flex items-center justify-center overflow-hidden hover:border-blue-500 hover:from-blue-200 hover:to-indigo-200 transition-all">
                                                {newEmpImage ? (
                                                    <img src={newEmpImage} alt="Profile" className="w-full h-full object-cover" />
                                                ) : (
                                                    <span className="text-2xl font-black text-blue-600">
                                                        {newEmpName.trim()
                                                            ? newEmpName.trim().split(' ').map(n => n[0]?.toUpperCase() || '').slice(0, 2).join('')
                                                            : <Icons.Users className="w-8 h-8 text-gray-400" />
                                                        }
                                                    </span>
                                                )}
                                                <input
                                                    type="file"
                                                    accept="image/*"
                                                    className="absolute inset-0 opacity-0 cursor-pointer"
                                                    onChange={(e) => {
                                                        const file = e.target.files?.[0];
                                                        if (file) {
                                                            const reader = new FileReader();
                                                            reader.onloadend = () => setNewEmpImage(reader.result as string);
                                                            reader.readAsDataURL(file);
                                                        }
                                                    }}
                                                />
                                            </div>
                                        </div>


                                        {/* Name + Contact */}
                                        <div className="flex-1 space-y-3">
                                            <div>
                                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Full Legal Name <span className="text-red-500">*</span></label>
                                                <input
                                                    required
                                                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                                                    placeholder="e.g. Priyank Panchal"
                                                    value={newEmpName}
                                                    onChange={e => setNewEmpName(e.target.value)}
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Contact Number <span className="text-red-500">*</span></label>
                                                <input
                                                    required
                                                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                                                    placeholder="+91"
                                                    value={newEmpMobile}
                                                    onChange={e => setNewEmpMobile(e.target.value)}
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-3 gap-4">
                                        <div>
                                            <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Birthday</label>
                                            <input
                                                type="date"
                                                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                                                value={newEmpDob}
                                                onChange={e => setNewEmpDob(e.target.value)}
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Age</label>
                                            <div className="w-full bg-gray-100 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 font-bold">
                                                {calculatedAge || '—'}
                                            </div>
                                        </div>
                                        <div>
                                            <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Status</label>
                                            <div className="relative">
                                                <select
                                                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all appearance-none pr-10"
                                                    value={newEmpStatus}
                                                    onChange={(e) => setNewEmpStatus(e.target.value as 'Active' | 'Inactive')}
                                                >
                                                    <option value="Active">Active</option>
                                                    <option value="Inactive">Inactive</option>
                                                </select>
                                                <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-gray-500">
                                                    <Icons.ChevronDown className="w-5 h-5" />
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Residential Address</label>
                                        <textarea
                                            rows={2}
                                            className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all resize-none"
                                            placeholder="Enter full address"
                                            value={newEmpAddress}
                                            onChange={e => setNewEmpAddress(e.target.value)}
                                        />
                                    </div>
                                </div>
                            )}

                            {/* Step 2: Work & Salary */}
                            {currentStep === 2 && (
                                <div className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-200">
                                    <div className="grid grid-cols-3 gap-4">
                                        <div>
                                            <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Shift Start <span className="text-red-500">*</span></label>
                                            <input
                                                type="time"
                                                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                                                value={newEmpShiftStart}
                                                onChange={e => setNewEmpShiftStart(e.target.value)}
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Shift End <span className="text-red-500">*</span></label>
                                            <input
                                                type="time"
                                                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                                                value={newEmpShiftEnd}
                                                onChange={e => setNewEmpShiftEnd(e.target.value)}
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Break (min)</label>
                                            <input
                                                type="number"
                                                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                                                value={newEmpBreakTime}
                                                onChange={e => setNewEmpBreakTime(e.target.value)}
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Per Day Salary (₹) <span className="text-red-500">*</span></label>
                                        <input
                                            type="number"
                                            className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                                            placeholder="Enter amount"
                                            value={newEmpPerDaySalary}
                                            onChange={e => setNewEmpPerDaySalary(e.target.value)}
                                        />
                                    </div>

                                    {/* Calculated Values Display */}
                                    <div className="bg-gray-50 rounded-xl p-4 border border-gray-100">
                                        <div className="grid grid-cols-3 gap-4 text-center">
                                            <div>
                                                <div className="text-[10px] font-bold text-gray-400 uppercase">Duration</div>
                                                <div className="font-bold text-gray-900">{calculatedDuration}</div>
                                            </div>
                                            <div>
                                                <div className="text-[10px] font-bold text-gray-400 uppercase">Billable</div>
                                                <div className="font-bold text-gray-900">{calculatedBillable}</div>
                                            </div>
                                            <div>
                                                <div className="text-[10px] font-bold text-gray-400 uppercase">Hourly</div>
                                                <div className="font-bold text-gray-900">₹{calculatedHourlyRate}</div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Step 3: Emergency Contact */}
                            {currentStep === 3 && (
                                <div className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-200">
                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Emergency Contact Name</label>
                                        <input
                                            className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                                            placeholder="e.g. Spouse, Parent"
                                            value={newEmpEmergencyName}
                                            onChange={e => setNewEmpEmergencyName(e.target.value)}
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Emergency Phone Number</label>
                                        <input
                                            className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                                            placeholder="+91"
                                            value={newEmpEmergencyMobile}
                                            onChange={e => setNewEmpEmergencyMobile(e.target.value)}
                                        />
                                    </div>
                                </div>
                            )}

                            {/* Footer Buttons */}
                            <div className="flex justify-between gap-3 mt-6 pt-4 border-t border-gray-100">
                                <div>
                                    {currentStep > 1 && (
                                        <button
                                            type="button"
                                            onClick={handlePrevStep}
                                            className="px-5 py-2.5 rounded-xl font-bold text-gray-500 hover:bg-gray-100 transition-colors"
                                        >
                                            Back
                                        </button>
                                    )}
                                </div>
                                <div className="flex gap-3">
                                    <button
                                        type="button"
                                        onClick={() => { setShowAddModal(false); setCurrentStep(1); }}
                                        className="px-5 py-2.5 rounded-xl font-bold text-gray-500 hover:bg-gray-100 transition-colors"
                                    >
                                        Cancel
                                    </button>
                                    {currentStep < 3 ? (
                                        <button
                                            type="button"
                                            onClick={handleNextStep}
                                            className="px-6 py-2.5 rounded-xl font-bold bg-blue-600 text-white hover:bg-blue-700 shadow-lg shadow-blue-200 transition-all"
                                        >
                                            Next
                                        </button>
                                    ) : (
                                        <button
                                            type="submit"
                                            className="px-6 py-2.5 rounded-xl font-bold bg-blue-600 text-white hover:bg-blue-700 shadow-lg shadow-blue-200 transition-all"
                                        >
                                            Save Employee
                                        </button>
                                    )}
                                </div>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Edit Modal - Full Fields (Matching Add Form) */}
            {showEditModal && editingEmployee && (
                <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-3xl w-full max-w-xl shadow-2xl border border-gray-100 p-6 animate-in fade-in zoom-in max-h-[90vh] overflow-y-auto">
                        <div className="flex items-center justify-between mb-6">
                            <h3 className="text-xl font-black text-gray-900">Edit Employee</h3>
                            <button onClick={() => { setShowEditModal(false); setEditingEmployee(null); }} className="w-8 h-8 flex items-center justify-center rounded-full bg-gray-200 hover:bg-gray-300 text-gray-600 transition-colors">&times;</button>
                        </div>
                        <form onSubmit={handleEditEmployee} className="space-y-6">

                            {/* Personal Info */}
                            <div className="space-y-4">
                                <h4 className="font-bold text-gray-900 border-b pb-2">Personal Information</h4>
                                <div className="flex gap-4">
                                    {/* Photo Upload */}
                                    <div className="relative group cursor-pointer w-24 h-24 flex-shrink-0 rounded-xl bg-gray-100 border-2 border-dashed border-gray-300 flex items-center justify-center overflow-hidden hover:border-blue-500 transition-all">
                                        {editingEmployee.profile_picture ? (
                                            <img src={editingEmployee.profile_picture} alt="Profile" className="w-full h-full object-cover" />
                                        ) : (
                                            <span className="text-xl font-black text-gray-400">
                                                {editingEmployee.name.charAt(0)}
                                            </span>
                                        )}
                                        <input
                                            type="file"
                                            accept="image/*"
                                            className="absolute inset-0 opacity-0 cursor-pointer"
                                            onChange={(e) => {
                                                const file = e.target.files?.[0];
                                                if (file) {
                                                    const reader = new FileReader();
                                                    reader.onloadend = () => {
                                                        setEditingEmployee(prev => prev ? { ...prev, profile_picture: reader.result as string } : null);
                                                    };
                                                    reader.readAsDataURL(file);
                                                }
                                            }}
                                        />
                                    </div>

                                    <div className="flex-1 space-y-4">
                                        <div>
                                            <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Full Name <span className="text-red-500">*</span></label>
                                            <input
                                                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                                                value={editingEmployee.name}
                                                onChange={e => setEditingEmployee(prev => prev ? { ...prev, name: e.target.value } : null)}
                                                required
                                            />
                                        </div>
                                        <div className="grid grid-cols-2 gap-4">
                                            <div>
                                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Birthday</label>
                                                <input
                                                    type="date"
                                                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                                                    value={editingEmployee.date_of_birth ? new Date(editingEmployee.date_of_birth).toISOString().split('T')[0] : ''}
                                                    onChange={e => setEditingEmployee(prev => prev ? { ...prev, date_of_birth: e.target.value } : null)}
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Status</label>
                                                <div className="relative">
                                                    <select
                                                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all appearance-none pr-10"
                                                        value={editingEmployee.status}
                                                        onChange={e => setEditingEmployee(prev => prev ? { ...prev, status: e.target.value as 'Active' | 'Inactive' | 'Resigned' } : null)}
                                                    >
                                                        <option value="Active">Active</option>
                                                        <option value="Inactive">Inactive</option>
                                                        <option value="Resigned">Resigned</option>
                                                    </select>
                                                    <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-gray-500">
                                                        <Icons.ChevronDown className="w-5 h-5" />
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Mobile Number</label>
                                        <input
                                            className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                                            value={editingEmployee.mobile_number || ''}
                                            onChange={e => setEditingEmployee(prev => prev ? { ...prev, mobile_number: e.target.value } : null)}
                                            placeholder="+91"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Address</label>
                                        <input
                                            className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                                            value={editingEmployee.address || ''}
                                            onChange={e => setEditingEmployee(prev => prev ? { ...prev, address: e.target.value } : null)}
                                            placeholder="City, State"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Shift Details */}
                            <div className="space-y-4">
                                <h4 className="font-bold text-gray-900 border-b pb-2">Shift & Salary</h4>
                                <div className="grid grid-cols-3 gap-4">
                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Start Time</label>
                                        <input
                                            type="time"
                                            className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                                            value={editingEmployee.shift_start_time || ''}
                                            onChange={e => setEditingEmployee(prev => prev ? { ...prev, shift_start_time: e.target.value } : null)}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 uppercase mb-1">End Time</label>
                                        <input
                                            type="time"
                                            className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                                            value={editingEmployee.shift_end_time || ''}
                                            onChange={e => setEditingEmployee(prev => prev ? { ...prev, shift_end_time: e.target.value } : null)}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Break (Mins)</label>
                                        <input
                                            type="number"
                                            className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                                            value={editingEmployee.break_time || ''}
                                            onChange={e => setEditingEmployee(prev => prev ? { ...prev, break_time: e.target.value } : null)}
                                        />
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Per Day Salary (₹)</label>
                                    <input
                                        type="number"
                                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                                        value={editingEmployee.per_day_salary || ''}
                                        onChange={e => setEditingEmployee(prev => prev ? { ...prev, per_day_salary: e.target.value } : null)}
                                    />
                                </div>
                            </div>

                            {/* Emergency Contact */}
                            <div className="space-y-4">
                                <h4 className="font-bold text-gray-900 border-b pb-2">Emergency Contact</h4>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Name</label>
                                        <input
                                            className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                                            value={editingEmployee.emergency_contact_name || ''}
                                            onChange={e => setEditingEmployee(prev => prev ? { ...prev, emergency_contact_name: e.target.value } : null)}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Mobile</label>
                                        <input
                                            className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                                            value={editingEmployee.emergency_contact_phone || ''}
                                            onChange={e => setEditingEmployee(prev => prev ? { ...prev, emergency_contact_phone: e.target.value } : null)}
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Footer Buttons */}
                            <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-gray-100">
                                <button type="button" onClick={() => { setShowEditModal(false); setEditingEmployee(null); }} className="px-6 py-3 rounded-xl font-bold text-gray-500 hover:bg-gray-100 transition-colors">Cancel</button>
                                <button type="submit" className="px-6 py-3 rounded-xl font-bold bg-blue-600 text-white hover:bg-blue-700 shadow-lg shadow-blue-200 transition-all">Save Changes</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Delete Confirmation Modal */}
            {showDeleteConfirm && deletingEmployee && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl border border-gray-200 p-6 animate-in fade-in zoom-in duration-200">
                        <div className="flex items-center gap-4 mb-6">
                            <div className="w-12 h-12 bg-red-50 rounded-xl flex items-center justify-center text-red-600">
                                <Icons.Trash className="w-6 h-6" />
                            </div>
                            <div>
                                <h3 className="font-bold text-lg text-gray-900">Delete Employee?</h3>
                                <p className="text-sm text-gray-500">{deletingEmployee.name}</p>
                            </div>
                        </div>
                        <p className="text-sm text-gray-600 mb-6">
                            This will permanently remove this employee from the system. This action cannot be undone.
                        </p>
                        <div className="flex gap-3">
                            <Button variant="outline" onClick={() => { setShowDeleteConfirm(false); setDeletingEmployee(null); }} className="flex-1">Cancel</Button>
                            <Button variant="danger" onClick={handleDeleteEmployee} className="flex-1">Delete</Button>
                        </div>
                    </div>
                </div>
            )}

            {/* Resign Modal */}
            {showResignModal && resigningEmployee && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl border border-gray-200 p-6 animate-in fade-in zoom-in duration-200">
                        <div className="flex items-center gap-4 mb-6">
                            <div className="w-12 h-12 bg-red-50 rounded-xl flex items-center justify-center text-red-600">
                                <Icons.LogOut className="w-6 h-6" />
                            </div>
                            <div>
                                <h3 className="font-bold text-lg text-gray-900">Confirm Resignation</h3>
                                <p className="text-sm text-gray-500">{resigningEmployee.name}</p>
                            </div>
                        </div>

                        <div className="space-y-4 mb-6">
                            <Input
                                label="Resignation Date"
                                type="date"
                                value={resignationDate}
                                onChange={(e) => setResignationDate(e.target.value)}
                            />
                            <Input
                                label="Last Working Day"
                                type="date"
                                value={lastWorkingDay}
                                onChange={(e) => setLastWorkingDay(e.target.value)}
                            />
                        </div>

                        <div className="flex gap-3">
                            <Button variant="outline" onClick={() => setShowResignModal(false)} className="flex-1">Cancel</Button>
                            <Button variant="danger" onClick={handleResignEmployee} className="flex-1">Confirm</Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
