import React, { useState, useEffect } from 'react';
import { Icons } from '../../components/Icons';
import { useToast } from '../../components/ui/Toast';

export interface EmployeeFormData {
    id?: string;
    first_name: string;
    last_name: string;
    email: string; // Auto-generated or pre-filled
    password?: string; // Auto-generated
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
    initialData?: any; // Using any for flexibility with UIEmployee/BackendEmployee mapping, but ideally strict
    onSubmit: (data: any) => Promise<void>;
    onCancel: () => void;
}

export const EmployeeForm: React.FC<EmployeeFormProps> = ({ mode, initialData, onSubmit, onCancel }) => {
    const { showToast } = useToast();
    const [currentStep, setCurrentStep] = useState(1);
    const totalSteps = 3;

    // Form State
    const [formData, setFormData] = useState<EmployeeFormData>({
        first_name: '',
        last_name: '',
        email: '',
        role: 'STAFF',
        status: 'Active',
        mobile_number: '',
        address: '',
        profile_picture: '',
        date_of_birth: '',
        shift_start_time: '08:15',
        shift_end_time: '18:00',
        break_time: 60,
        per_day_salary: 0,
        emergency_contact: { name: '', phone: '' },
        ...initialData
    });

    // Helper to update form data
    const updateField = (field: keyof EmployeeFormData, value: any) => {
        setFormData(prev => ({ ...prev, [field]: value }));
    };

    const updateNestedField = (parent: 'emergency_contact', field: string, value: string) => {
        setFormData(prev => ({
            ...prev,
            [parent]: { ...prev[parent], [field]: value }
        }));
    };

    // Initialize from initialData if mainly flattening needed
    useEffect(() => {
        if (initialData) {
            // Map UIEmployee to EmployeeFormData
            // Identify if name needs splitting
            let fname = initialData.name ? initialData.name.split(' ')[0] : (initialData.first_name || '');
            let lname = initialData.name ? initialData.name.split(' ').slice(1).join(' ') : (initialData.last_name || '');

            setFormData(prev => ({
                ...prev,
                id: initialData.id,
                first_name: fname,
                last_name: lname,
                email: initialData.email || '',
                role: initialData.role || 'STAFF',
                status: initialData.status as any || 'Active',
                mobile_number: initialData.mobile_number || '',
                address: initialData.address || '',
                profile_picture: initialData.profile_picture || '',
                date_of_birth: initialData.date_of_birth || '',
                shift_start_time: initialData.shift_start_time || '08:15',
                shift_end_time: initialData.shift_end_time || '18:00',
                break_time: initialData.break_time ? Number(initialData.break_time) : 60,
                per_day_salary: initialData.per_day_salary ? Number(initialData.per_day_salary) : 0,
                emergency_contact: {
                    name: initialData.emergency_contact_name || initialData.emergency_contact?.name || '',
                    phone: initialData.emergency_contact_phone || initialData.emergency_contact?.phone || ''
                }
            }));
        }
    }, [initialData]);

    // Wizard Logic
    const handleNextStep = () => {
        if (currentStep === 1) {
            const fullName = `${formData.first_name} ${formData.last_name}`.trim();
            if (!fullName) { showToast('Full Legal Name is required.', 'error'); return; }
            if (!formData.mobile_number.trim()) { showToast('Contact Number is required.', 'error'); return; }
        }
        if (currentStep === 2) {
            if (!formData.shift_start_time || !formData.shift_end_time) { showToast('Shift timings are required.', 'error'); return; }
            if (!formData.per_day_salary) { showToast('Per Day Salary is required.', 'error'); return; }
        }

        if (currentStep < totalSteps) setCurrentStep(prev => prev + 1);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        // Final Payload Construction
        const fullName = `${formData.first_name} ${formData.last_name}`.trim();
        // Auto-generate email/password for Add mode if empty
        let finalData = { ...formData };

        // FIX: Ensure status is Uppercase for Backend Enum and casting numbers
        if (finalData.status) {
            finalData.status = finalData.status.toUpperCase() as any;
        }
        if (finalData.per_day_salary) {
            finalData.per_day_salary = Number(finalData.per_day_salary);
        }

        if (mode === 'add') {
            const [fname, ...lnameParts] = fullName.split(' ');
            finalData.first_name = fname;
            finalData.last_name = lnameParts.join(' ');

            // Generate a simple password if not set (backend requires it)
            if (!finalData.password) {
                finalData.password = `Pass@${Date.now().toString().slice(-6)}`;
            }
            finalData.date_of_joining = new Date().toISOString();
            finalData.base_salary = Number(finalData.per_day_salary) * 26;
        } else {
            const [fname, ...lnameParts] = fullName.split(' ');
            finalData.first_name = fname;
            finalData.last_name = lnameParts.join(' ');
            finalData.base_salary = Number(finalData.per_day_salary) * 26;
        }

        await onSubmit(finalData);
    };

    // Derived Calculations
    const [calculatedHourlyRate, setCalculatedHourlyRate] = useState('0.00');
    const [calculatedAge, setCalculatedAge] = useState('');
    const [calculatedDuration, setCalculatedDuration] = useState('0h');
    const [calculatedBillable, setCalculatedBillable] = useState('0h');

    // Name Input State (Local to allow spaces)
    const [nameInput, setNameInput] = useState('');

    useEffect(() => {
        if (mode === 'edit' && initialData) {
            // Initialize name input from initialData
            const fname = initialData.name ? initialData.name.split(' ')[0] : (initialData.first_name || '');
            const lname = initialData.name ? initialData.name.split(' ').slice(1).join(' ') : (initialData.last_name || '');
            setNameInput(`${fname} ${lname}`.trim());
        }
    }, [mode, initialData]);

    useEffect(() => {
        // Sync nameInput to formData (debounce or direct)
        // We do direct for simplicity, but don't trim trailing spaces in the *input* value (handled by nameInput state)
        const [f, ...l] = nameInput.split(' ');
        setFormData(prev => ({ ...prev, first_name: f, last_name: l.join(' ') }));
    }, [nameInput]);


    useEffect(() => {
        if (formData.date_of_birth) {
            const birthDate = new Date(formData.date_of_birth);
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
    }, [formData.date_of_birth]);

    useEffect(() => {
        if (formData.shift_start_time && formData.shift_end_time) {
            const start = new Date(`1970-01-01T${formData.shift_start_time}`);
            const end = new Date(`1970-01-01T${formData.shift_end_time}`);
            let diffMs = end.getTime() - start.getTime();
            if (diffMs < 0) diffMs += 24 * 60 * 60 * 1000;

            const totalMinutes = diffMs / (1000 * 60);
            const durationHrs = Math.floor(totalMinutes / 60);
            const durationMins = Math.round(totalMinutes % 60);
            setCalculatedDuration(`${durationHrs}:${durationMins.toString().padStart(2, '0')}`);

            const breakMins = Number(formData.break_time || 0);
            const billableMinutes = Math.max(0, totalMinutes - breakMins);
            const billableHrs = Math.floor(billableMinutes / 60);
            const billableMins = Math.round(billableMinutes % 60);
            setCalculatedBillable(`${billableHrs}:${billableMins.toString().padStart(2, '0')}`);

            const billableHoursDecimal = billableMinutes / 60;
            if (billableHoursDecimal > 0 && formData.per_day_salary) {
                // Round to nearest integer then .00
                const rawRate = Number(formData.per_day_salary) / billableHoursDecimal;
                const roundedRate = Math.round(rawRate);
                setCalculatedHourlyRate(roundedRate.toFixed(2));
            } else {
                setCalculatedHourlyRate('0.00');
            }
        }
    }, [formData.shift_start_time, formData.shift_end_time, formData.per_day_salary, formData.break_time]);


    // Render Helpers
    const fullName = `${formData.first_name} ${formData.last_name}`.trim();

    return (
        <div className="flex flex-col h-full">
            {/* Header with Step Indicator */}
            <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-black text-gray-900">
                    {mode === 'edit' ? 'Edit Employee' :
                        (currentStep === 1 ? 'Personal Info' : currentStep === 2 ? 'Work & Salary' : 'Emergency Contact')}
                </h3>

                {mode === 'add' ? (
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
                ) : (
                    <button onClick={onCancel} className="w-8 h-8 flex items-center justify-center rounded-full bg-gray-200 hover:bg-gray-300 text-gray-600 transition-colors">&times;</button>
                )}
            </div>

            <form
                onSubmit={handleSubmit}
                className="space-y-4"
                onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                        e.preventDefault();
                    }
                }}
            >
                {/* Step 1: Personal Info */}
                {currentStep === 1 && (
                    <div className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-200">
                        <div className="flex gap-4 items-stretch">
                            <div className="flex-shrink-0 flex flex-col">
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Photo</label>
                                <div className="relative group cursor-pointer w-32 flex-1 rounded-xl bg-gradient-to-br from-blue-100 to-indigo-100 border-2 border-dashed border-gray-300 flex items-center justify-center overflow-hidden hover:border-blue-500 hover:from-blue-200 hover:to-indigo-200 transition-all">
                                    {formData.profile_picture ? (
                                        <img src={formData.profile_picture} alt="Profile" className="w-full h-full object-cover" />
                                    ) : (
                                        <span className="text-2xl font-black text-blue-600">
                                            {nameInput
                                                ? nameInput.split(' ').map(n => n[0]?.toUpperCase() || '').slice(0, 2).join('')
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
                                                reader.onloadend = () => updateField('profile_picture', reader.result as string);
                                                reader.readAsDataURL(file);
                                            }
                                        }}
                                    />
                                </div>
                            </div>

                            <div className="flex-1 space-y-3">
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Full Legal Name <span className="text-red-500">*</span></label>
                                    <input
                                        required
                                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                                        placeholder="e.g. Priyank Panchal"
                                        value={nameInput}
                                        onChange={e => setNameInput(e.target.value)}
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Contact Number <span className="text-red-500">*</span></label>
                                        <input
                                            required
                                            className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                                            placeholder="+91"
                                            value={formData.mobile_number}
                                            onChange={e => updateField('mobile_number', e.target.value)}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Email (Required)</label>
                                        <input
                                            required
                                            type="email"
                                            className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                                            placeholder="john@company.com"
                                            value={formData.email}
                                            onChange={e => updateField('email', e.target.value)}
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="grid grid-cols-3 gap-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Birthday</label>
                                <div className="relative">
                                    <input
                                        type="date"
                                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                                        value={formData.date_of_birth ? new Date(formData.date_of_birth).toISOString().split('T')[0] : ''}
                                        onChange={e => updateField('date_of_birth', e.target.value)}
                                        style={{ colorScheme: 'light' }}
                                    />
                                    <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400">
                                        <Icons.Calendar className="w-5 h-5" />
                                    </div>
                                </div>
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
                                        value={formData.status}
                                        onChange={(e) => updateField('status', e.target.value)}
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

                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Residential Address</label>
                            <textarea
                                rows={2}
                                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all resize-none"
                                placeholder="Enter full address"
                                value={formData.address}
                                onChange={e => updateField('address', e.target.value)}
                            />
                        </div>
                    </div>
                )}

                {currentStep === 2 && (
                    <div className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-200">
                        <div className="grid grid-cols-3 gap-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Shift Start <span className="text-red-500">*</span></label>
                                <div className="relative">
                                    <input
                                        type="time"
                                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                                        value={formData.shift_start_time}
                                        onChange={e => updateField('shift_start_time', e.target.value)}
                                        style={{ colorScheme: 'light' }}
                                    />
                                    <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400">
                                        <Icons.Clock className="w-5 h-5" />
                                    </div>
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Shift End <span className="text-red-500">*</span></label>
                                <div className="relative">
                                    <input
                                        type="time"
                                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                                        value={formData.shift_end_time}
                                        onChange={e => updateField('shift_end_time', e.target.value)}
                                        style={{ colorScheme: 'light' }}
                                    />
                                    <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400">
                                        <Icons.Clock className="w-5 h-5" />
                                    </div>
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Break (min)</label>
                                <input
                                    type="number"
                                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                                    value={formData.break_time}
                                    onChange={e => updateField('break_time', Number(e.target.value))}
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Per Day Salary (₹) <span className="text-red-500">*</span></label>
                            <input
                                type="number"
                                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                                placeholder="Enter amount"
                                value={formData.per_day_salary || ''}
                                onChange={e => updateField('per_day_salary', e.target.value)}
                            />
                        </div>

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

                {currentStep === 3 && (
                    <div className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-200">
                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Emergency Contact Name</label>
                            <input
                                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                                placeholder="e.g. Spouse, Parent"
                                value={formData.emergency_contact.name}
                                onChange={e => updateNestedField('emergency_contact', 'name', e.target.value)}
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Emergency Contact Number</label>
                            <input
                                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                                placeholder="+91"
                                value={formData.emergency_contact.phone}
                                onChange={e => updateNestedField('emergency_contact', 'phone', e.target.value)}
                            />
                        </div>
                    </div>
                )}

                {/* Footer Actions */}
                <div className="flex justify-between pt-4 border-t border-gray-100 mt-6">
                    {mode === 'add' && currentStep === 1 ? (
                        <button type="button" onClick={onCancel} className="text-gray-400 hover:text-gray-600 font-bold px-4 py-2">
                            Cancel
                        </button>
                    ) : (
                        <button
                            type="button"
                            onClick={() => setCurrentStep(prev => prev - 1)}
                            className={`text-gray-400 hover:text-gray-600 font-bold px-4 py-2 ${currentStep === 1 ? 'invisible' : ''}`}
                        >
                            Back
                        </button>
                    )}

                    {currentStep < totalSteps ? (
                        <button
                            type="button"
                            onClick={handleNextStep}
                            className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-3 rounded-xl font-bold shadow-lg shadow-blue-200 transition-all"
                        >
                            Next Step
                        </button>
                    ) : (
                        <button
                            type="submit"
                            className="bg-green-600 hover:bg-green-700 text-white px-8 py-3 rounded-xl font-bold shadow-lg shadow-green-200 transition-all"
                        >
                            {mode === 'add' ? 'Complete Hiring' : 'Save Changes'}
                        </button>
                    )}
                </div>
            </form>
        </div>
    );
};
