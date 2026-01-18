import React, { useState, useEffect } from 'react';
import { Icons } from '../../components/Icons';
import { useToast } from '../../components/ui/Toast';
import { createEmployee, updateEmployee, Employee } from './employee.service';

interface HireEmployeeModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: (employee: Employee | Partial<Employee>) => void;
    initialData?: Partial<Employee>;
}

export const HireEmployeeModal: React.FC<HireEmployeeModalProps> = ({ isOpen, onClose, onSuccess, initialData }) => {
    const { showToast } = useToast();
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Personal Information
    const [firstName, setFirstName] = useState('');
    const [lastName, setLastName] = useState('');
    const [mobile, setMobile] = useState('');
    const [birthday, setBirthday] = useState('');
    const [age, setAge] = useState(0);
    const [address, setAddress] = useState('');
    const [profilePicture, setProfilePicture] = useState('');
    const [photoPreview, setPhotoPreview] = useState('');



    // Shift & Pay
    const [shiftStart, setShiftStart] = useState('09:00');
    const [shiftEnd, setShiftEnd] = useState('18:00');
    const [breakTime, setBreakTime] = useState(60);
    const [totalDuration, setTotalDuration] = useState(0);
    const [billableHours, setBillableHours] = useState(0);
    const [perDayAmount, setPerDayAmount] = useState('');
    const [perHourRate, setPerHourRate] = useState(0);
    const [perShiftAmount, setPerShiftAmount] = useState(0);
    const [payByHours, setPayByHours] = useState(false);

    // Emergency Contact
    const [emergencyName, setEmergencyName] = useState('');
    const [emergencyPhone, setEmergencyPhone] = useState('');

    // Auto-calculate Age from Birthday
    useEffect(() => {
        if (birthday) {
            const birthDate = new Date(birthday);
            const today = new Date();
            let calculatedAge = today.getFullYear() - birthDate.getFullYear();
            const monthDiff = today.getMonth() - birthDate.getMonth();
            if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
                calculatedAge--;
            }
            setAge(calculatedAge >= 0 ? calculatedAge : 0);
        } else {
            setAge(0);
        }
    }, [birthday]);

    // Auto-calculate Total Duration and Billable Hours
    useEffect(() => {
        if (shiftStart && shiftEnd) {
            const [startH, startM] = shiftStart.split(':').map(Number);
            const [endH, endM] = shiftEnd.split(':').map(Number);
            const startMinutes = startH * 60 + startM;
            const endMinutes = endH * 60 + endM;
            const duration = endMinutes - startMinutes - breakTime;
            setTotalDuration(duration > 0 ? duration : 0);
            setBillableHours(duration > 0 ? Number((duration / 60).toFixed(2)) : 0);
        }
    }, [shiftStart, shiftEnd, breakTime]);

    // Auto-calculate Per Hour Rate (rounded) and Per Shift Amount from Per Day Amount
    useEffect(() => {
        if (perDayAmount && billableHours) {
            const calculatedPerHourRate = Number(perDayAmount) / billableHours;
            const roundedPerHourRate = Math.round(calculatedPerHourRate);
            setPerHourRate(roundedPerHourRate);
            setPerShiftAmount(Number(perDayAmount));
        } else {
            setPerHourRate(0);
            setPerShiftAmount(0);
        }
    }, [perDayAmount, billableHours]);

    // Load initial data for editing
    useEffect(() => {
        if (isOpen && initialData) {
            setFirstName(initialData.first_name || '');
            setLastName(initialData.last_name || '');
            setMobile(initialData.mobile_number || '');
            // FIX: Extract YYYY-MM-DD from ISO date (handles formats like "2000-01-15T00:00:00.000Z")
            setBirthday(initialData.date_of_birth ? initialData.date_of_birth?.split('T')[0] : '');
            setAddress(initialData.address || '');
            // FIX: Set both states for image preview
            const imageUrl = initialData.profile_picture || '';
            setProfilePicture(imageUrl);
            setPhotoPreview(imageUrl);
            setShiftStart(initialData.shift_start_time || '09:00');
            setShiftEnd(initialData.shift_end_time || '18:00');
            setBreakTime(initialData.break_time || 60);
            setPerDayAmount(initialData.per_day_salary?.toString() || '');
            setEmergencyName(initialData.emergency_contact?.name || '');
            setEmergencyPhone(initialData.emergency_contact?.phone || '');
        } else if (isOpen) {
            // Reset for new hire
            setFirstName('');
            setLastName('');
            setMobile('');
            setBirthday('');
            setAddress('');
            setProfilePicture('');
            setPhotoPreview('');
            setShiftStart('09:00');
            setShiftEnd('18:00');
            setBreakTime(60);
            setPerDayAmount('');
            setEmergencyName('');
            setEmergencyPhone('');
        }
    }, [isOpen, initialData]);

    if (!isOpen) return null;



    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            // Create preview URL
            const reader = new FileReader();
            reader.onloadend = () => {
                const dataUrl = reader.result as string;
                setPhotoPreview(dataUrl);
                setProfilePicture(dataUrl); // Store data URL (works for now)
            };
            reader.readAsDataURL(file);
        }
    };

    const formatDuration = (minutes: number): string => {
        const hours = Math.floor(minutes / 60);
        const mins = minutes % 60;
        return `${hours}h ${mins}m`;
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        // Validation
        if (!firstName || !lastName || !mobile || !perDayAmount) {
            showToast('Please fill all required fields (Name, Contact, Per Day Amount)', 'error');
            return;
        }

        if (isNaN(Number(perDayAmount)) || Number(perDayAmount) <= 0) {
            showToast('Invalid per day amount', 'error');
            return;
        }

        if (mobile.length < 10) {
            showToast('Invalid mobile number', 'error');
            return;
        }

        setIsSubmitting(true);

        const payload = {
            first_name: firstName,
            last_name: lastName,
            mobile_number: mobile,

            // Personal - only send if filled
            profile_picture: profilePicture || undefined,
            date_of_birth: birthday || undefined, // FIX: Send undefined if empty
            address: address || undefined,

            // Shift & Pay
            shift_start_time: shiftStart,
            shift_end_time: shiftEnd,
            break_time: breakTime,
            per_day_salary: perShiftAmount,
            base_salary: perShiftAmount * 26,

            // Emergency Contact
            emergency_contact: emergencyName && emergencyPhone ? {
                name: emergencyName,
                phone: emergencyPhone
            } : undefined,

            status: 'ACTIVE' as const,
            password: !initialData ? `Pass@${Date.now().toString().slice(-4)}` : undefined
        };

        try {
            let result;
            if (initialData?.id) {
                // Wait for server update to complete
                result = await updateEmployee(initialData.id, payload);
                showToast('Employee updated successfully!', 'success');

                // Map the backend response to UI format
                const updatedEmployee = {
                    id: result.id || result._id || initialData.id,
                    name: `${result.first_name} ${result.last_name}`,
                    role: result.role || 'Staff',
                    status: (result.status || 'ACTIVE') as 'ACTIVE' | 'INACTIVE' | 'RESIGNED',
                    department: result.department || 'General',
                    email: result.email,
                    profile_picture: result.profile_picture,
                    mobile_number: result.mobile_number,
                    address: result.address,
                    date_of_birth: result.date_of_birth,
                    shift_start_time: result.shift_start_time,
                    shift_end_time: result.shift_end_time,
                    break_time: result.break_time?.toString(),
                    per_day_salary: result.per_day_salary?.toString(),
                    emergency_contact_name: result.emergency_contact?.name,
                    emergency_contact_phone: result.emergency_contact?.phone,
                    loan_active: (result as Partial<Employee>).loan_active || false,
                    loan_total_amount: Number((result as Partial<Employee>).loan_total_amount) || 0,
                    loan_balance_amount: Number((result as Partial<Employee>).loan_balance_amount) || 0
                };

                // Update UI and close modal
                // onSuccess(updatedEmployee); 
                // Fix: Pass the raw result to match type (Employee)
                onSuccess(result as Employee);
                onClose();
            } else {
                // For new employees, wait for server response to get ID
                result = await createEmployee(payload);
                showToast('New employee hired successfully!', 'success');
                onSuccess(result as Employee);
                onClose();
            }
        } catch (err) {
            console.error('Save employee error:', err);
            const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error || (err as Error).message || 'Failed to save employee';
            showToast(msg, 'error');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-[100] p-4 animate-in fade-in duration-200">
            <div className="bg-[#151e32] w-full max-w-2xl rounded-2xl shadow-2xl border border-white/10 flex flex-col max-h-[90vh] overflow-hidden">

                {/* Header */}
                <div className="p-6 border-b border-white/10 flex justify-between items-center bg-gradient-to-r from-blue-500/10 to-transparent">
                    <div>
                        <h2 className="text-2xl font-black text-white">{initialData ? 'Edit Employee' : 'Hire New Employee'}</h2>
                        <p className="text-sm text-slate-400">Complete all required fields to get started</p>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition-colors">
                        <Icons.X className="w-5 h-5 text-slate-400" />
                    </button>
                </div>

                {/* Body - Scrollable Form */}
                <form onSubmit={handleSubmit} className="p-8 overflow-y-auto flex-1 space-y-8 bg-[#0f172a]/30">

                    {/* Photo Upload */}
                    <div className="flex flex-col items-center gap-4 pb-6 border-b border-white/10">
                        <div className="relative">
                            {photoPreview ? (
                                <img
                                    src={photoPreview}
                                    alt="Preview"
                                    className="w-24 h-24 rounded-2xl object-cover border-4 border-blue-500/30"
                                    onError={() => setPhotoPreview('')}
                                />
                            ) : (
                                <div className="w-24 h-24 rounded-2xl bg-[#1e293b] flex items-center justify-center border-2 border-dashed border-white/20">
                                    <Icons.Users className="w-10 h-10 text-slate-500" />
                                </div>
                            )}
                            <label className="absolute bottom-0 right-0 w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center cursor-pointer hover:bg-blue-700 transition-colors shadow-lg">
                                <Icons.Upload className="w-4 h-4 text-white" />
                                <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
                            </label>
                        </div>
                        <p className="text-xs text-slate-500 font-medium">Upload employee photo (optional)</p>
                    </div>

                    {/* Personal Information */}
                    <div className="space-y-6">
                        <div className="flex items-center gap-2 mb-4">
                            <Icons.Users className="w-5 h-5 text-blue-400" />
                            <h3 className="font-bold text-white">Personal Information</h3>
                        </div>

                        {/* Name Row */}
                        <div className="grid grid-cols-2 gap-6">
                            <div>
                                <label className="block text-xs font-bold text-slate-400 uppercase mb-2">
                                    First Name <span className="text-red-500">*</span>
                                </label>
                                <input
                                    autoFocus
                                    className="w-full bg-[#1e293b] border border-white/10 rounded-xl px-4 py-3 font-bold text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all"
                                    placeholder="e.g. Priyank"
                                    value={firstName}
                                    onChange={e => setFirstName(e.target.value)}
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-400 uppercase mb-2">
                                    Last Name <span className="text-red-500">*</span>
                                </label>
                                <input
                                    className="w-full bg-[#1e293b] border border-white/10 rounded-xl px-4 py-3 font-bold text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all"
                                    placeholder="e.g. Panchal"
                                    value={lastName}
                                    onChange={e => setLastName(e.target.value)}
                                />
                            </div>
                        </div>

                        {/* Contact Number, Birthday, Age - Side by Side */}
                        <div className="grid grid-cols-3 gap-4">
                            <div>
                                <label className="block text-xs font-bold text-slate-400 uppercase mb-2">
                                    Contact Number <span className="text-red-500">*</span>
                                </label>
                                <input
                                    type="tel"
                                    className="w-full bg-[#1e293b] border border-white/10 rounded-xl px-4 py-3 font-bold text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all"
                                    placeholder="9876543210"
                                    value={mobile}
                                    onChange={e => setMobile(e.target.value.replace(/\D/g, ''))}
                                    maxLength={10}
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-400 uppercase mb-2">
                                    Birthday
                                </label>
                                <input
                                    type="date"
                                    className="w-full bg-[#1e293b] border border-white/10 rounded-xl px-4 py-3 font-bold text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all"
                                    value={birthday}
                                    onChange={e => setBirthday(e.target.value)}
                                    max={new Date().toISOString().split('T')[0]}
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-400 uppercase mb-2">Age</label>
                                <input
                                    type="text"
                                    className="w-full bg-[#1e293b] border border-gray-200 rounded-xl px-4 py-3 font-bold text-slate-400 cursor-not-allowed"
                                    value={age ? `${age} years` : '-'}
                                    readOnly
                                />
                            </div>
                        </div>

                        {/* Full Address */}
                        <div>
                            <label className="block text-xs font-bold text-slate-400 uppercase mb-2">Full Address</label>
                            <textarea
                                className="w-full bg-[#1e293b] border border-white/10 rounded-xl px-4 py-3 font-medium text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all resize-none"
                                placeholder="Enter full address (optional)"
                                rows={3}
                                value={address}
                                onChange={e => setAddress(e.target.value)}
                            />
                        </div>
                    </div>

                    {/* Salary & Shift Section */}
                    <div className="bg-gradient-to-br from-blue-50 to-indigo-50/30 p-6 rounded-2xl border border-blue-100 space-y-6">
                        <div className="flex items-center gap-2 mb-2">
                            <Icons.Rupee className="w-5 h-5 text-blue-400" />
                            <h3 className="font-bold text-blue-900">Salary & Shift Rules</h3>
                        </div>

                        {/* Shift Times */}
                        <div className="grid grid-cols-3 gap-4">
                            <div>
                                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-2">Shift Start</label>
                                <input
                                    type="time"
                                    value={shiftStart}
                                    onChange={e => setShiftStart(e.target.value)}
                                    className="w-full bg-white border border-blue-200 rounded-lg px-3 py-2 text-sm font-bold text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                                />
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-2">Shift End</label>
                                <input
                                    type="time"
                                    value={shiftEnd}
                                    onChange={e => setShiftEnd(e.target.value)}
                                    className="w-full bg-white border border-blue-200 rounded-lg px-3 py-2 text-sm font-bold text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                                />
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-2">Break (mins)</label>
                                <input
                                    type="number"
                                    value={breakTime}
                                    onChange={e => setBreakTime(Number(e.target.value))}
                                    className="w-full bg-white border border-blue-200 rounded-lg px-3 py-2 text-sm font-bold text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                                />
                            </div>
                        </div>

                        {/* Total Duration & Per Day Amount - Side by Side */}
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-2">Total Duration</label>
                                <input
                                    type="text"
                                    value={formatDuration(totalDuration)}
                                    readOnly
                                    className="w-full bg-blue-100/50 border border-blue-200 rounded-lg px-3 py-2 text-sm font-bold text-gray-700 cursor-not-allowed"
                                />
                                <p className="text-xs text-gray-500 mt-1">Auto-calculated</p>
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-2">
                                    Per Day Amount (₹) <span className="text-red-500">*</span>
                                </label>
                                <input
                                    type="number"
                                    step="0.01"
                                    value={perDayAmount}
                                    onChange={e => setPerDayAmount(e.target.value)}
                                    placeholder="1200"
                                    className="w-full bg-white border border-blue-200 rounded-lg px-3 py-2 text-sm font-bold text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                                />
                            </div>
                        </div>

                        {/* Billable Hours & Per Hour Rate */}
                        <div className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-[10px] font-bold text-slate-400 uppercase mb-2">Billable Hours</label>
                                    <input
                                        type="text"
                                        value={`${billableHours} hrs`}
                                        readOnly
                                        className="w-full bg-blue-100/50 border border-blue-200 rounded-lg px-3 py-2 text-sm font-bold text-gray-700 cursor-not-allowed"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold text-slate-400 uppercase mb-2">Per Hour Rate (₹)</label>
                                    <input
                                        type="text"
                                        value={`₹${perHourRate}`}
                                        readOnly
                                        className="w-full bg-blue-100/50 border border-blue-200 rounded-lg px-3 py-2 text-sm font-bold text-gray-700 cursor-not-allowed"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Monthly Amount (Read-only) */}
                        <div className="bg-white/60 p-4 rounded-xl border border-blue-200">
                            <label className="block text-xs font-bold text-slate-400 uppercase mb-2">Monthly Salary</label>
                            <div className="flex items-baseline gap-2">
                                <span className="text-3xl font-black text-blue-900">₹{(perShiftAmount * 26).toLocaleString()}</span>
                                <span className="text-sm text-gray-500">per month</span>
                            </div>
                            <p className="text-xs text-gray-500 mt-2">
                                Calculation: ₹{perShiftAmount} × 26 days = ₹{(perShiftAmount * 26).toLocaleString()}
                            </p>
                            <p className="text-xs text-slate-400 mt-1">
                                Per Hour: ₹{perHourRate} (rounded) | Per Day: ₹{perShiftAmount}
                            </p>
                        </div>

                        {/* Pay Type Toggle */}
                        <div className="flex items-center gap-3 pt-2">
                            <input
                                type="checkbox"
                                id="payByHours"
                                checked={payByHours}
                                onChange={e => setPayByHours(e.target.checked)}
                                className="w-4 h-4 text-blue-400 rounded focus:ring-2 focus:ring-blue-500/20"
                            />
                            <label htmlFor="payByHours" className="text-sm font-bold text-gray-700">
                                Pay by hours (hourly rate calculation)
                            </label>
                        </div>
                    </div>

                    {/* Emergency Contact */}
                    <div className="space-y-4">
                        <div className="flex items-center gap-2">
                            <Icons.Phone className="w-5 h-5 text-red-600" />
                            <h3 className="font-bold text-white">Emergency Contact</h3>
                            <span className="text-xs text-slate-500">(Optional)</span>
                        </div>

                        <div className="grid grid-cols-2 gap-6">
                            <div>
                                <label className="block text-xs font-bold text-slate-400 uppercase mb-2">Contact Name</label>
                                <input
                                    className="w-full bg-[#1e293b] border border-white/10 rounded-xl px-4 py-3 font-medium text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all"
                                    placeholder="e.g. John Doe"
                                    value={emergencyName}
                                    onChange={e => setEmergencyName(e.target.value)}
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-400 uppercase mb-2">Contact Phone</label>
                                <input
                                    type="tel"
                                    className="w-full bg-[#1e293b] border border-white/10 rounded-xl px-4 py-3 font-medium text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all"
                                    placeholder="9876543210"
                                    value={emergencyPhone}
                                    onChange={e => setEmergencyPhone(e.target.value.replace(/\D/g, ''))}
                                    maxLength={10}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Footer */}
                    <div className="p-6 border-t border-white/10 bg-[#151e32] flex justify-end gap-3">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={isSubmitting}
                            className="px-6 py-3 rounded-xl font-bold text-slate-400 hover:bg-white/10 transition-colors disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="px-8 py-3 rounded-xl font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-lg shadow-blue-500/30 transition-all flex items-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
                        >
                            {isSubmitting ? (
                                <>
                                    <Icons.Refresh className="w-4 h-4 animate-spin" />
                                    Saving...
                                </>
                            ) : (
                                <>
                                    <Icons.Check className="w-5 h-5" />
                                    {initialData ? 'Save Changes' : 'Hire Employee'}
                                </>
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};
