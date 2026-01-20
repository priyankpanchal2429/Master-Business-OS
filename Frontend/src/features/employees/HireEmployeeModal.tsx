import React, { useState, useEffect } from 'react';
import { Icons } from '../../components/Icons';
import { useToast } from '../../components/ui/Toast';
import { createEmployee, updateEmployee, Employee } from './employee.service';
import { ImageCropperModal } from '../../components/ui/ImageCropperModal';

interface HireEmployeeModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: (employee: Employee | Partial<Employee>) => void;
    initialData?: Partial<Employee>;
}

export const HireEmployeeModal: React.FC<HireEmployeeModalProps> = ({ isOpen, onClose, onSuccess, initialData }) => {
    const { showToast } = useToast();
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Cropper State
    const [showCropper, setShowCropper] = useState(false);
    const [tempImage, setTempImage] = useState<string | null>(null);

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

    // Loan State (for editing)
    const [loanActive, setLoanActive] = useState(false);
    const [loanTotalAmount, setLoanTotalAmount] = useState(0);
    const [loanBalanceAmount, setLoanBalanceAmount] = useState(0);
    const [loanWeeklyDeduction, setLoanWeeklyDeduction] = useState(500);
    const [loanStartDate, setLoanStartDate] = useState('');
    const [showLoanForm, setShowLoanForm] = useState(false);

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
            // Load loan data
            setLoanActive(initialData.loan_active || false);
            setLoanTotalAmount(initialData.loan_total_amount || 0);
            setLoanBalanceAmount(initialData.loan_balance_amount || 0);
            setLoanWeeklyDeduction(initialData.loan_weekly_deduction || 500);
            setLoanStartDate(initialData.loan_start_date ? String(initialData.loan_start_date).split('T')[0] : '');
            setShowLoanForm(false);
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
            // Reset loan states
            setLoanActive(false);
            setLoanTotalAmount(0);
            setLoanBalanceAmount(0);
            setLoanWeeklyDeduction(500);
            setLoanStartDate('');
            setShowLoanForm(false);
        }
    }, [isOpen, initialData]);

    if (!isOpen) return null;





    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                const dataUrl = reader.result as string;
                setTempImage(dataUrl);
                setShowCropper(true);
                // Reset file input so same file can be selected again if needed
                e.target.value = '';
            };
            reader.readAsDataURL(file);
        }
    };

    const handleCropComplete = (croppedImage: string) => {
        setProfilePicture(croppedImage);
        setPhotoPreview(croppedImage);
        setShowCropper(false);
        setTempImage(null);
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

            // Loan Fields (only when editing)
            ...(initialData ? {
                loan_active: loanActive,
                loan_total_amount: loanTotalAmount,
                loan_balance_amount: loanBalanceAmount,
                loan_weekly_deduction: loanWeeklyDeduction,
                loan_start_date: loanStartDate || undefined
            } : {}),

            status: 'ACTIVE' as const,
            password: !initialData ? `Pass@${Date.now().toString().slice(-4)}` : undefined
        };

        try {
            let result;
            if (initialData?.id) {
                // Wait for server update to complete
                result = await updateEmployee(initialData.id, payload);
                showToast('Employee updated successfully!', 'success');

                // Map the backend response to UI format (removed for brevity, keeping existing logic in spirit)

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
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-[100] p-4 animate-in fade-in duration-300">
            <div className="bg-gradient-to-br from-[#0f172a] via-[#1e293b] to-[#0f172a] w-full max-w-2xl rounded-3xl shadow-2xl shadow-black/50 border border-white/10 flex flex-col max-h-[90vh] overflow-hidden">

                {/* Header */}
                <div className="relative p-6 border-b border-white/10">
                    <div className="absolute inset-0 bg-gradient-to-r from-blue-600/10 via-purple-600/5 to-transparent"></div>
                    <div className="relative flex justify-between items-center">
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center shadow-lg shadow-blue-500/30">
                                <Icons.Users className="w-6 h-6 text-white" />
                            </div>
                            <div>
                                <h2 className="text-2xl font-black text-white tracking-tight">
                                    {initialData ? 'Edit Employee' : 'New Hire'}
                                </h2>
                                <p className="text-sm text-slate-400">Fill in the employee details below</p>
                            </div>
                        </div>
                        <button
                            onClick={onClose}
                            className="w-10 h-10 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center transition-all hover:scale-105"
                        >
                            <Icons.X className="w-5 h-5 text-slate-400" />
                        </button>
                    </div>
                </div>

                {/* Body - Scrollable Form */}
                <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto">
                    <div className="p-6 space-y-6">

                        {/* Photo Upload - Centered */}
                        <div className="flex justify-center">
                            <div className="relative group">
                                {photoPreview ? (
                                    <img
                                        src={photoPreview}
                                        alt="Preview"
                                        className="w-24 h-24 rounded-2xl object-cover border-2 border-blue-500/50 shadow-lg shadow-blue-500/20"
                                        onError={() => setPhotoPreview('')}
                                    />
                                ) : (
                                    <div className="w-24 h-24 rounded-2xl bg-[#1e293b] flex items-center justify-center border-2 border-dashed border-white/20 group-hover:border-blue-500/50 transition-colors">
                                        <Icons.Users className="w-10 h-10 text-slate-600" />
                                    </div>
                                )}
                                <label className="absolute -bottom-2 -right-2 w-9 h-9 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center cursor-pointer hover:scale-110 transition-transform shadow-lg shadow-blue-500/40">
                                    <Icons.Upload className="w-4 h-4 text-white" />
                                    <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
                                </label>
                            </div>
                        </div>

                        {/* Personal Information Section */}
                        <div className="bg-[#1e293b]/50 rounded-2xl p-5 border border-white/5 space-y-5">
                            <div className="flex items-center gap-3 pb-3 border-b border-white/5">
                                <div className="w-8 h-8 rounded-lg bg-blue-500/10 flex items-center justify-center">
                                    <Icons.Users className="w-4 h-4 text-blue-400" />
                                </div>
                                <h3 className="font-bold text-white">Personal Information</h3>
                            </div>

                            {/* Name Row */}
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">
                                        First Name <span className="text-red-400">*</span>
                                    </label>
                                    <input
                                        autoFocus
                                        className="w-full bg-[#0f172a] border border-white/10 rounded-xl px-4 py-3 text-white font-medium placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/50 transition-all"
                                        placeholder="Priyank"
                                        value={firstName}
                                        onChange={e => setFirstName(e.target.value)}
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">
                                        Last Name <span className="text-red-400">*</span>
                                    </label>
                                    <input
                                        className="w-full bg-[#0f172a] border border-white/10 rounded-xl px-4 py-3 text-white font-medium placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/50 transition-all"
                                        placeholder="Panchal"
                                        value={lastName}
                                        onChange={e => setLastName(e.target.value)}
                                    />
                                </div>
                            </div>

                            {/* Contact, Birthday, Age */}
                            <div className="grid grid-cols-3 gap-4">
                                <div>
                                    <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">
                                        Phone <span className="text-red-400">*</span>
                                    </label>
                                    <input
                                        type="tel"
                                        className="w-full bg-[#0f172a] border border-white/10 rounded-xl px-4 py-3 text-white font-medium placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/50 transition-all"
                                        placeholder="9876543210"
                                        value={mobile}
                                        onChange={e => setMobile(e.target.value.replace(/\D/g, ''))}
                                        maxLength={10}
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">Birthday</label>
                                    <input
                                        type="date"
                                        className="w-full bg-[#0f172a] border border-white/10 rounded-xl px-4 py-3 text-white font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/50 transition-all"
                                        value={birthday}
                                        onChange={e => setBirthday(e.target.value)}
                                        max={new Date().toISOString().split('T')[0]}
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">Age</label>
                                    <div className="w-full bg-[#0f172a]/50 border border-white/5 rounded-xl px-4 py-3 text-slate-400 font-bold">
                                        {age ? `${age} yrs` : '-'}
                                    </div>
                                </div>
                            </div>

                            {/* Address */}
                            <div>
                                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">Address</label>
                                <textarea
                                    className="w-full bg-[#0f172a] border border-white/10 rounded-xl px-4 py-3 text-white font-medium placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/50 transition-all resize-none"
                                    placeholder="Full address (optional)"
                                    rows={2}
                                    value={address}
                                    onChange={e => setAddress(e.target.value)}
                                />
                            </div>
                        </div>

                        {/* Salary & Shift Section */}
                        <div className="bg-gradient-to-br from-blue-500/10 via-[#1e293b]/50 to-purple-500/5 rounded-2xl p-5 border border-blue-500/20 space-y-5">
                            <div className="flex items-center gap-3 pb-3 border-b border-white/10">
                                <div className="w-8 h-8 rounded-lg bg-blue-500/20 flex items-center justify-center">
                                    <Icons.Rupee className="w-4 h-4 text-blue-400" />
                                </div>
                                <h3 className="font-bold text-white">Salary & Shift</h3>
                            </div>

                            {/* Shift Times */}
                            <div className="grid grid-cols-3 gap-4">
                                <div>
                                    <label className="flex items-center gap-1.5 text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">
                                        <Icons.Clock className="w-3.5 h-3.5 text-blue-400" /> Shift Start
                                    </label>
                                    <input
                                        type="time"
                                        value={shiftStart}
                                        onChange={e => setShiftStart(e.target.value)}
                                        className="w-full bg-[#0f172a] border border-white/10 rounded-lg px-3 py-2.5 text-white font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/40 transition-all"
                                    />
                                </div>
                                <div>
                                    <label className="flex items-center gap-1.5 text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">
                                        <Icons.Clock className="w-3.5 h-3.5 text-blue-400" /> Shift End
                                    </label>
                                    <input
                                        type="time"
                                        value={shiftEnd}
                                        onChange={e => setShiftEnd(e.target.value)}
                                        className="w-full bg-[#0f172a] border border-white/10 rounded-lg px-3 py-2.5 text-white font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/40 transition-all"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">Break (min)</label>
                                    <input
                                        type="number"
                                        value={breakTime}
                                        onChange={e => setBreakTime(Number(e.target.value))}
                                        className="w-full bg-[#0f172a] border border-white/10 rounded-lg px-3 py-2.5 text-white font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/40 transition-all accent-white"
                                    />
                                </div>
                            </div>

                            {/* Duration & Per Day */}
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">Duration</label>
                                    <div className="w-full bg-[#0f172a]/50 border border-white/5 rounded-lg px-3 py-2.5 text-emerald-400 font-bold">
                                        {formatDuration(totalDuration)}
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">
                                        Per Day (₹) <span className="text-red-400">*</span>
                                    </label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        value={perDayAmount}
                                        onChange={e => setPerDayAmount(e.target.value)}
                                        placeholder="1200"
                                        className="w-full bg-[#0f172a] border border-white/10 rounded-lg px-3 py-2.5 text-white font-medium placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500/40 transition-all accent-white"
                                    />
                                </div>
                            </div>

                            {/* Billable & Hourly */}
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">Billable Hrs</label>
                                    <div className="w-full bg-[#0f172a]/50 border border-white/5 rounded-lg px-3 py-2.5 text-slate-300 font-medium">
                                        {billableHours} hrs
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">Hourly Rate</label>
                                    <div className="w-full bg-[#0f172a]/50 border border-white/5 rounded-lg px-3 py-2.5 text-slate-300 font-medium">
                                        ₹{perHourRate}
                                    </div>
                                </div>
                            </div>

                            {/* Monthly Salary Display */}
                            <div className="bg-gradient-to-r from-blue-500/10 to-purple-500/10 p-4 rounded-xl border border-white/10">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Monthly Salary</p>
                                        <p className="text-3xl font-black text-white mt-1">
                                            ₹{(perShiftAmount * 26).toLocaleString()}
                                        </p>
                                    </div>
                                    <div className="text-right text-xs text-slate-500 space-y-0.5">
                                        <p>₹{perShiftAmount} × 26 days</p>
                                        <p>₹{perHourRate}/hr</p>
                                    </div>
                                </div>
                            </div>

                            {/* Pay Type Toggle */}
                            <div className="flex items-center gap-3">
                                <input
                                    type="checkbox"
                                    id="payByHours"
                                    checked={payByHours}
                                    onChange={e => setPayByHours(e.target.checked)}
                                    className="w-4 h-4 rounded bg-[#0f172a] border-white/20 text-blue-500 focus:ring-blue-500/30"
                                />
                                <label htmlFor="payByHours" className="text-sm font-medium text-slate-400">
                                    Pay by hours (hourly calculation)
                                </label>
                            </div>
                        </div>

                        {/* Emergency Contact Section */}
                        <div className="bg-[#1e293b]/50 rounded-2xl p-5 border border-white/5 space-y-4">
                            <div className="flex items-center gap-3 pb-3 border-b border-white/5">
                                <div className="w-8 h-8 rounded-lg bg-red-500/10 flex items-center justify-center">
                                    <Icons.Phone className="w-4 h-4 text-red-400" />
                                </div>
                                <h3 className="font-bold text-white">Emergency Contact</h3>
                                <span className="text-[10px] text-slate-600 uppercase font-bold">(Optional)</span>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">Name</label>
                                    <input
                                        className="w-full bg-[#0f172a] border border-white/10 rounded-xl px-4 py-3 text-white font-medium placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/50 transition-all"
                                        placeholder="John Doe"
                                        value={emergencyName}
                                        onChange={e => setEmergencyName(e.target.value)}
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">Phone</label>
                                    <input
                                        type="tel"
                                        className="w-full bg-[#0f172a] border border-white/10 rounded-xl px-4 py-3 text-white font-medium placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/50 transition-all"
                                        placeholder="9876543210"
                                        value={emergencyPhone}
                                        onChange={e => setEmergencyPhone(e.target.value.replace(/\D/g, ''))}
                                        maxLength={10}
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Loan Section (Only when editing) */}
                        {initialData && (
                            <div className="bg-[#1e293b]/50 rounded-2xl p-5 border border-amber-500/20 space-y-4">
                                <div className="flex items-center justify-between pb-3 border-b border-white/5">
                                    <div className="flex items-center gap-3">
                                        <div className="w-8 h-8 rounded-lg bg-amber-500/10 flex items-center justify-center">
                                            <Icons.Wallet className="w-4 h-4 text-amber-400" />
                                        </div>
                                        <h3 className="font-bold text-white">Loan Management</h3>
                                    </div>
                                    {loanActive ? (
                                        <span className="px-3 py-1 rounded-full bg-amber-500/10 text-amber-400 text-xs font-bold border border-amber-500/20">
                                            Active Loan
                                        </span>
                                    ) : (
                                        <button
                                            type="button"
                                            onClick={() => setShowLoanForm(!showLoanForm)}
                                            className="px-3 py-1.5 rounded-lg bg-amber-500/10 text-amber-400 text-xs font-bold border border-amber-500/20 hover:bg-amber-500/20 transition-all"
                                        >
                                            + Add Loan
                                        </button>
                                    )}
                                </div>

                                {loanActive ? (
                                    <div className="space-y-4">
                                        {/* Current Loan Details */}
                                        <div className="grid grid-cols-3 gap-4">
                                            <div className="bg-[#0f172a]/50 rounded-xl p-4 border border-white/5">
                                                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Total Loan</p>
                                                <p className="text-xl font-black text-white">₹{loanTotalAmount.toLocaleString()}</p>
                                            </div>
                                            <div className="bg-[#0f172a]/50 rounded-xl p-4 border border-amber-500/20">
                                                <p className="text-[10px] font-bold text-amber-400 uppercase tracking-wider mb-1">Balance</p>
                                                <p className="text-xl font-black text-amber-400">₹{loanBalanceAmount.toLocaleString()}</p>
                                            </div>
                                            <div className="bg-[#0f172a]/50 rounded-xl p-4 border border-white/5">
                                                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Weekly Deduction</p>
                                                <p className="text-xl font-black text-white">₹{loanWeeklyDeduction}</p>
                                            </div>
                                        </div>
                                        <div className="flex items-center justify-between text-sm">
                                            <span className="text-slate-400">Started: {loanStartDate || 'N/A'}</span>
                                            <div className="flex gap-3">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setShowLoanForm(true);
                                                        // Data is already in state, so just showing form allows editing
                                                    }}
                                                    className="text-blue-400 hover:text-blue-300 text-xs font-bold"
                                                >
                                                    Edit
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        if (confirm('Are you sure you want to delete this loan? This cannot be undone.')) {
                                                            setLoanActive(false);
                                                            setLoanTotalAmount(0);
                                                            setLoanBalanceAmount(0);
                                                            setLoanWeeklyDeduction(500);
                                                            setLoanStartDate('');
                                                        }
                                                    }}
                                                    className="text-red-400 hover:text-red-300 text-xs font-bold"
                                                >
                                                    Delete
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ) : showLoanForm ? (
                                    <div className="space-y-4">
                                        <div className="flex justify-between items-center mb-2">
                                            <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                                                {loanActive ? 'Edit Loan Details' : 'New Loan Details'}
                                            </h4>
                                        </div>
                                        {/* New Loan Form */}
                                        <div className="grid grid-cols-2 gap-4">
                                            <div>
                                                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">Loan Amount</label>
                                                <input
                                                    type="number"
                                                    className="w-full bg-[#0f172a] border border-white/10 rounded-xl px-4 py-3 text-white font-medium placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                                                    placeholder="10000"
                                                    value={loanTotalAmount || ''}
                                                    onChange={e => {
                                                        const val = Number(e.target.value);
                                                        setLoanTotalAmount(val);
                                                        setLoanBalanceAmount(val);
                                                    }}
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">Weekly Deduction</label>
                                                <input
                                                    type="number"
                                                    className="w-full bg-[#0f172a] border border-white/10 rounded-xl px-4 py-3 text-white font-medium placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                                                    placeholder="500"
                                                    value={loanWeeklyDeduction || ''}
                                                    onChange={e => setLoanWeeklyDeduction(Number(e.target.value))}
                                                />
                                            </div>
                                        </div>
                                        <div>
                                            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">Start Date</label>
                                            <input
                                                type="date"
                                                className="w-full bg-[#0f172a] border border-white/10 rounded-xl px-4 py-3 text-white font-medium focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                                                value={loanStartDate}
                                                onChange={e => setLoanStartDate(e.target.value)}
                                            />
                                        </div>
                                        <div className="flex gap-3">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    if (loanTotalAmount > 0) {
                                                        // If editing active loan, balance might differ from total, 
                                                        // but normally we assume admin edits balance if needed.
                                                        // For new loan, balance = total.
                                                        // logic: if editing (loanActive was true before entering edit mode), keep balance unless user changes it?
                                                        // The inputs are bound to state. If user changes total, they effectively reset the loan terms?
                                                        // Let's assume user knows what they are doing.

                                                        // If creating NEW loan
                                                        if (!loanActive) {
                                                            setLoanBalanceAmount(loanTotalAmount);
                                                        }

                                                        setLoanActive(true);
                                                        setShowLoanForm(false);
                                                    }
                                                }}
                                                className="flex-1 py-2.5 rounded-xl bg-amber-500 text-white font-bold text-sm hover:bg-amber-400 transition-all"
                                            >
                                                {loanActive ? 'Update Loan' : 'Add Loan'}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setShowLoanForm(false)}
                                                className="px-4 py-2.5 rounded-xl text-slate-400 font-bold text-sm hover:bg-white/5 transition-all"
                                            >
                                                Cancel
                                            </button>
                                        </div>
                                    </div>
                                ) : (
                                    <p className="text-sm text-slate-500 text-center py-4">No active loan for this employee</p>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Footer */}
                    <div className="sticky bottom-0 p-5 border-t border-white/10 bg-[#0f172a]/95 backdrop-blur-sm flex justify-end gap-3">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={isSubmitting}
                            className="px-6 py-3 rounded-xl font-bold text-slate-400 hover:bg-white/5 transition-all disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="px-8 py-3 rounded-xl font-bold text-white bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 shadow-lg shadow-blue-500/30 transition-all flex items-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed hover:scale-[1.02] active:scale-[0.98]"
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

                {/* Cropper Modal Overlay */}
                {showCropper && tempImage && (
                    <ImageCropperModal
                        imageSrc={tempImage}
                        onCancel={() => { setShowCropper(false); setTempImage(null); }}
                        onCropComplete={handleCropComplete}
                    />
                )}
            </div>
        </div>
    );
};
