import React, { useState, useEffect } from 'react';
import { Icons } from '../../components/Icons';
import { useToast } from '../../components/ui/Toast';

export interface EmployeeFormData {
    id?: string;
    first_name: string;
    last_name: string;
    password?: string;
    role: string;
    status: 'Active' | 'Inactive' | 'Resigned';
    date_of_joining?: string;
    profile_picture?: string;
    mobile_number: string;
    address: string;
    date_of_birth?: string;
    shift_start_time: string;
    shift_end_time: string;
    break_time: number;
    per_day_salary: number;
    base_salary?: number;
    emergency_contact: {
        name: string;
        phone: string;
    };
}

interface EmployeeFormProps {
    mode: 'add' | 'edit';
    initialData?: any;
    onSubmit: (data: any) => Promise<void>;
    onCancel: () => void;
}

export const EmployeeForm: React.FC<EmployeeFormProps> = ({ mode, initialData, onSubmit, onCancel }) => {
    const { showToast } = useToast();
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Form State
    const [formData, setFormData] = useState<EmployeeFormData>({
        first_name: '',
        last_name: '',
        role: 'STAFF',
        status: 'Active',
        mobile_number: '',
        address: '',
        profile_picture: '',
        date_of_birth: '',
        shift_start_time: '09:00',
        shift_end_time: '18:00',
        break_time: 60,
        per_day_salary: 0,
        emergency_contact: { name: '', phone: '' },
        ...initialData
    });

    // Local state for combined name input
    const [fullNameInput, setFullNameInput] = useState('');

    // --- EFFECT: Initialize Data ---
    useEffect(() => {
        if (initialData) {
            // Reconstruct full name for input
            const fname = initialData.first_name || '';
            const lname = initialData.last_name || '';
            setFullNameInput(`${fname} ${lname}`.trim());

            setFormData(prev => ({
                ...prev,
                id: initialData.id,
                first_name: fname,
                last_name: lname,
                role: initialData.role || 'STAFF',
                status: initialData.status ? (initialData.status.charAt(0).toUpperCase() + initialData.status.slice(1).toLowerCase()) as any : 'Active',
                mobile_number: initialData.mobile_number || '',
                address: initialData.address || '',
                profile_picture: initialData.profile_picture || '',
                date_of_birth: initialData.date_of_birth ? new Date(initialData.date_of_birth).toISOString().split('T')[0] : '', // Safe Date Format
                shift_start_time: initialData.shift_start_time || '09:00',
                shift_end_time: initialData.shift_end_time || '18:00',
                break_time: initialData.break_time ? Number(initialData.break_time) : 60,
                per_day_salary: initialData.per_day_salary ? Number(initialData.per_day_salary) : 0,
                emergency_contact: {
                    name: initialData.emergency_contact?.name || '',
                    phone: initialData.emergency_contact?.phone || ''
                }
            }));
        }
    }, [initialData]);

    // --- EFFECT: Sync Name Input to Form Data ---
    useEffect(() => {
        const parts = fullNameInput.trim().split(' ');
        if (parts.length >= 1) {
            setFormData(prev => ({
                ...prev,
                first_name: parts[0],
                last_name: parts.slice(1).join(' ')
            }));
        } else {
            setFormData(prev => ({ ...prev, first_name: fullNameInput, last_name: '' }));
        }
    }, [fullNameInput]);

    // --- HELPER: Update Fields ---
    const updateField = (field: keyof EmployeeFormData, value: any) => {
        setFormData(prev => ({ ...prev, [field]: value }));
    };

    const updateNestedField = (parent: 'emergency_contact', field: string, value: string) => {
        setFormData(prev => ({
            ...prev,
            [parent]: { ...prev[parent], [field]: value }
        }));
    };

    // --- CALCULATIONS ---
    const calculateAge = () => {
        if (!formData.date_of_birth) return '—';
        const birthDate = new Date(formData.date_of_birth);
        const today = new Date();
        let age = today.getFullYear() - birthDate.getFullYear();
        const m = today.getMonth() - birthDate.getMonth();
        if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
            age--;
        }
        return isNaN(age) ? '—' : `${age} yrs`;
    };

    const calculateDuration = () => {
        if (!formData.shift_start_time || !formData.shift_end_time) return '0h';
        const start = new Date(`1970-01-01T${formData.shift_start_time}`);
        const end = new Date(`1970-01-01T${formData.shift_end_time}`);
        let diffMs = end.getTime() - start.getTime();
        if (diffMs < 0) diffMs += 24 * 60 * 60 * 1000;
        const totalHrs = diffMs / (1000 * 60 * 60);
        return `${totalHrs.toFixed(1)}h`;
    };

    const calculateHourlyRate = () => {
        if (!formData.shift_start_time || !formData.shift_end_time || !formData.per_day_salary) return '0.00';

        const start = new Date(`1970-01-01T${formData.shift_start_time}`);
        const end = new Date(`1970-01-01T${formData.shift_end_time}`);
        let diffMs = end.getTime() - start.getTime();
        if (diffMs < 0) diffMs += 24 * 60 * 60 * 1000;

        // Subtract break
        const breakMs = (formData.break_time || 0) * 60 * 1000;
        const billableMs = Math.max(0, diffMs - breakMs);
        const billableHrs = billableMs / (1000 * 60 * 60);

        if (billableHrs <= 0) return '0.00';
        return (Number(formData.per_day_salary) / billableHrs).toFixed(2);
    };

    // --- SUBMIT ---
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        // Validation
        if (!formData.first_name || !formData.last_name) {
            showToast('Please enter full First and Last name.', 'error');
            return;
        }
        if (!formData.mobile_number) {
            showToast('Mobile number is required.', 'error');
            return;
        }

        setIsSubmitting(true);

        try {
            // Prepare Payload
            let finalData = { ...formData };

            // Generate Defaults
            if (mode === 'add') {
                if (!finalData.password) finalData.password = `Pass@${Date.now().toString().slice(-6)}`;
                finalData.date_of_joining = new Date().toISOString();
            }

            // Format Enums
            finalData.status = (finalData.status.toUpperCase() as any);
            finalData.base_salary = Number(finalData.per_day_salary) * 26; // Approx Monthly

            await onSubmit(finalData);
        } catch (err) {
            setIsSubmitting(false); // Only re-enable if failed
        }
    };

    return (
        <form onSubmit={handleSubmit} className="flex flex-col h-full bg-white text-gray-900">
            {/* Header */}
            <div className="flex items-center justify-between pb-6 border-b border-gray-100 mb-6">
                <div>
                    <h2 className="text-2xl font-black text-gray-900 tracking-tight">
                        {mode === 'add' ? 'Onboard New Talent' : 'Update Employee Profile'}
                    </h2>
                    <p className="text-sm text-gray-500 font-medium mt-1">
                        {mode === 'add' ? 'Enter details below to create a new employee account.' : 'Modify personal or professional details.'}
                    </p>
                </div>
                <div className="flex items-center gap-3">
                    <button
                        type="button"
                        onClick={onCancel}
                        className="px-5 py-2.5 rounded-xl text-sm font-bold text-gray-500 hover:bg-gray-100 transition-all"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={isSubmitting}
                        className="px-6 py-2.5 rounded-xl text-sm font-bold text-white bg-gray-900 hover:bg-black shadow-lg shadow-gray-200 transition-all flex items-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
                    >
                        {isSubmitting ? <Icons.Refresh className="w-4 h-4 animate-spin" /> : <Icons.Check className="w-4 h-4" />}
                        {mode === 'add' ? 'Hire Employee' : 'Save Changes'}
                    </button>
                </div>
            </div>

            {/* Grid Layout */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-8 flex-1 overflow-y-auto pr-2 pb-2">

                {/* COLUMN 1: Identity & Personal (5 cols) */}
                <div className="md:col-span-5 space-y-6">
                    {/* Photo Uploader */}
                    <div className="group relative w-32 h-32 mx-auto md:mx-0 rounded-2xl overflow-hidden bg-gray-100 border-2 border-dashed border-gray-300 hover:border-blue-500 transition-all cursor-pointer">
                        {formData.profile_picture ? (
                            <img src={formData.profile_picture} alt="Profile" className="w-full h-full object-cover" />
                        ) : (
                            <div className="w-full h-full flex items-center justify-center text-gray-400">
                                <Icons.Users className="w-8 h-8" />
                            </div>
                        )}
                        <input
                            type="file"
                            accept="image/*"
                            className="absolute inset-0 opacity-0 cursor-pointer"
                            onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                    const reader = new FileReader();
                                    reader.onloadend = () => updateField('profile_picture', reader.result as string);
                                    reader.readAsDataURL(file);
                                }
                            }}
                        />
                        <div className="absolute bottom-0 inset-x-0 bg-black/50 text-white text-[10px] font-bold text-center py-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            UPLOAD
                        </div>
                    </div>

                    {/* Personal Fields */}
                    <div className="space-y-4">
                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5">Full Legal Name <span className="text-red-500">*</span></label>
                            <input
                                required
                                value={fullNameInput}
                                onChange={(e) => setFullNameInput(e.target.value)}
                                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 font-semibold focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all placeholder:text-gray-400"
                                placeholder="e.g. Priyank Panchal"
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5">Mobile <span className="text-red-500">*</span></label>
                                <input
                                    required
                                    value={formData.mobile_number}
                                    onChange={(e) => updateField('mobile_number', e.target.value)}
                                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 font-medium focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all"
                                    placeholder="+91"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5">Role</label>
                                <div className="relative">
                                    <select
                                        value={formData.role}
                                        onChange={(e) => updateField('role', e.target.value)}
                                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 font-medium focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all appearance-none"
                                    >
                                        <option value="STAFF">Staff</option>
                                        <option value="ADMIN">Admin</option>
                                        <option value="OWNER">Owner</option>
                                    </select>
                                    <Icons.ChevronDown className="w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                </div>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5">Date of Birth</label>
                                <input
                                    type="date"
                                    value={formData.date_of_birth}
                                    onChange={(e) => updateField('date_of_birth', e.target.value)}
                                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 font-medium focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5">Age</label>
                                <div className="w-full bg-gray-100 border border-gray-200 rounded-xl px-4 py-3 text-gray-500 font-bold select-none cursor-not-allowed">
                                    {calculateAge()}
                                </div>
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5">Address</label>
                            <textarea
                                rows={3}
                                value={formData.address}
                                onChange={(e) => updateField('address', e.target.value)}
                                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 font-medium focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all resize-none"
                                placeholder="Enter full residential address..."
                            />
                        </div>
                    </div>
                </div>

                {/* COLUMN 2: Professional & Specs (7 cols) */}
                <div className="md:col-span-7 space-y-8 pl-0 md:pl-8 border-l border-gray-100">

                    {/* Shift Section */}
                    <div className="bg-gray-50/50 rounded-2xl p-6 border border-gray-100">
                        <div className="flex items-center gap-2 mb-4">
                            <div className="p-2 bg-blue-100 rounded-lg text-blue-600"><Icons.Clock className="w-5 h-5" /></div>
                            <h3 className="font-bold text-gray-900">Shift & Timing</h3>
                        </div>

                        <div className="grid grid-cols-3 gap-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5">Start Time <span className="text-red-500">*</span></label>
                                <input
                                    type="time"
                                    required
                                    value={formData.shift_start_time}
                                    onChange={(e) => updateField('shift_start_time', e.target.value)}
                                    className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2.5 text-gray-900 font-bold focus:outline-none focus:border-blue-500 transition-all"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5">End Time <span className="text-red-500">*</span></label>
                                <input
                                    type="time"
                                    required
                                    value={formData.shift_end_time}
                                    onChange={(e) => updateField('shift_end_time', e.target.value)}
                                    className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2.5 text-gray-900 font-bold focus:outline-none focus:border-blue-500 transition-all"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5">Total Duration</label>
                                <div className="w-full bg-gray-200/50 border border-transparent rounded-xl px-3 py-2.5 text-gray-600 font-bold text-center">
                                    {calculateDuration()}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Salary Section */}
                    <div className="bg-gray-50/50 rounded-2xl p-6 border border-gray-100">
                        <div className="flex items-center gap-2 mb-4">
                            <div className="p-2 bg-green-100 rounded-lg text-green-600"><Icons.Rupee className="w-5 h-5" /></div>
                            <h3 className="font-bold text-gray-900">Compensation</h3>
                        </div>

                        <div className="grid grid-cols-2 gap-6">
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5">Per Day Salary (₹) <span className="text-red-500">*</span></label>
                                <div className="relative">
                                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 font-bold">₹</span>
                                    <input
                                        type="number"
                                        required
                                        value={formData.per_day_salary || ''}
                                        onChange={(e) => updateField('per_day_salary', e.target.value)}
                                        className="w-full bg-white border border-gray-200 rounded-xl pl-8 pr-4 py-3 text-xl text-gray-900 font-black focus:outline-none focus:border-green-500 focus:ring-2 focus:ring-green-100 transition-all placeholder:text-gray-300"
                                        placeholder="0"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5">Break Time (mins)</label>
                                <input
                                    type="number"
                                    value={formData.break_time}
                                    onChange={(e) => updateField('break_time', Number(e.target.value))}
                                    className="w-full bg-white border border-gray-200 rounded-xl px-4 py-3 text-gray-900 font-bold focus:outline-none focus:border-blue-500 transition-all"
                                />
                            </div>
                        </div>

                        {/* Auto Stats */}
                        <div className="mt-4 pt-4 border-t border-gray-200 grid grid-cols-2 gap-4">
                            <div>
                                <div className="text-[10px] font-bold text-gray-400 uppercase">Est. Monthly (26 Days)</div>
                                <div className="text-lg font-black text-gray-900">₹{(Number(formData.per_day_salary) * 26).toLocaleString()}</div>
                            </div>
                            <div>
                                <div className="text-[10px] font-bold text-gray-400 uppercase">Effective Hourly Rate</div>
                                <div className="text-lg font-black text-green-600">₹{calculateHourlyRate()}<span className="text-xs text-gray-400 font-medium ml-1">/hr</span></div>
                            </div>
                        </div>
                    </div>

                    {/* Emergency Contact */}
                    <div>
                        <h4 className="text-xs font-bold text-gray-400 uppercase mb-3">Emergency Contact</h4>
                        <div className="grid grid-cols-2 gap-4">
                            <input
                                value={formData.emergency_contact.name}
                                onChange={(e) => updateNestedField('emergency_contact', 'name', e.target.value)}
                                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 text-sm font-medium focus:outline-none focus:border-blue-500 transition-all"
                                placeholder="Contact Name"
                            />
                            <input
                                value={formData.emergency_contact.phone}
                                onChange={(e) => updateNestedField('emergency_contact', 'phone', e.target.value)}
                                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 text-sm font-medium focus:outline-none focus:border-blue-500 transition-all"
                                placeholder="Contact Number"
                            />
                        </div>
                    </div>

                </div>
            </div>
        </form>
    );
};
