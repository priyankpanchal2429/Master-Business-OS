import React, { useState, useEffect } from 'react';
import { Icons } from '../../components/Icons';
import { useToast } from '../../components/ui/Toast';
import { createEmployee, updateEmployee, Employee } from './employee.service';
import { ImageCropperModal } from '../../components/ui/ImageCropperModal';
import { SalaryHistory } from './SalaryHistory';
import { IndianDateInput } from '../../components/ui/IndianDateInput';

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
    const [biometricId, setBiometricId] = useState('');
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

    // Salary History State
    const [effectiveDate, setEffectiveDate] = useState('');
    const [salaryHistory, setSalaryHistory] = useState<any[]>([]);

    // Emergency Contact
    const [emergencyName, setEmergencyName] = useState('');
    const [emergencyPhone, setEmergencyPhone] = useState('');

    // Loan State REMOVED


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
            setBiometricId(initialData.biometric_id || '');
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

            // Allow managing full history
            setSalaryHistory((initialData as any).salary_history || []);

            // Default effective date to today for convenience
            setEffectiveDate(new Date().toISOString().split('T')[0]);

            // Loan data load REMOVED
        } else if (isOpen) {
            // Reset for new hire
            setFirstName('');
            setLastName('');
            setBiometricId('');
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
            setEffectiveDate('');
            setSalaryHistory([]);
            // Reset loan states REMOVED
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
            biometric_id: biometricId || undefined,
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
            effective_date: effectiveDate || undefined, // Send effective date

            // Explicit History Override
            salary_history: salaryHistory,

            // Emergency Contact
            emergency_contact: emergencyName && emergencyPhone ? {
                name: emergencyName,
                phone: emergencyPhone
            } : undefined,

            // Loan Fields (only when editing) - REMOVED

            status: 'ACTIVE' as const,
            password: !initialData ? `Pass@${Date.now().toString().slice(-4)}` : undefined
        };

        try {
            let result;
            if (initialData?.id) {
                // Wait for server update to complete
                result = await updateEmployee(initialData.id, payload);
                showToast('Employee updated successfully!', 'success');

                // Invalidate payroll employee cache so Payroll.tsx picks up the new salary
                localStorage.setItem('payroll_emp_cache_version', Date.now().toString());

                // Map the backend response to UI format (removed for brevity, keeping existing logic in spirit)

                // Fix: Pass the raw result to match type (Employee)
                onSuccess(result as Employee);

                // Trigger global event to refresh avatars instantly across the app
                window.dispatchEvent(new CustomEvent('EMP_AVATAR_UPDATE', {
                    detail: { employeeId: initialData.id }
                }));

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
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-[100] p-4 animate-in fade-in duration-300">
            <div className="bg-white dark:bg-dark-card w-full max-w-5xl rounded-3xl shadow-xl border border-slate-100 dark:border-dark-card flex flex-col max-h-[90vh] overflow-hidden">

                {/* Header */}
                <div className="relative p-6 border-b border-slate-100 dark:border-dark-card bg-slate-50 dark:bg-dark-bg">
                    <div className="relative flex justify-between items-center">
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-2xl bg-slate-900 flex items-center justify-center shadow-md">
                                <Icons.Users className="w-6 h-6 text-white" />
                            </div>
                            <div>
                                <h2 className="text-2xl font-bold text-slate-900 dark:text-dark-text tracking-tight">
                                    {initialData ? 'Edit Employee' : 'New Hire'}
                                </h2>
                                <p className="text-sm text-slate-500 dark:text-dark-muted">Fill in the employee details below</p>
                            </div>
                        </div>
                        <button
                            onClick={onClose}
                            className="w-10 h-10 rounded-xl hover:bg-slate-200/50 flex items-center justify-center transition-all hover:scale-105 text-slate-400 hover:text-slate-700"
                        >
                            <Icons.X className="w-5 h-5" />
                        </button>
                    </div>
                </div>

                {/* Body - Scrollable Form */}
                <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto">
                    <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
                        
                        {/* Left Column: Form Fields (Col Span 7) */}
                        <div className="lg:col-span-7 space-y-6">
                            
                            {/* Profile Picture Upload Banner */}
                            <div className="bg-slate-50 dark:bg-dark-bg/50 border border-slate-200 dark:border-dark-border/50 rounded-2xl p-4 flex items-center gap-4">
                                <div className="relative group">
                                    {photoPreview ? (
                                        <img
                                            src={photoPreview}
                                            alt="Preview"
                                            className="w-16 h-16 rounded-xl object-cover border-2 border-slate-200 dark:border-dark-border shadow-sm"
                                            onError={() => setPhotoPreview('')}
                                        />
                                    ) : (
                                        <div className="w-16 h-16 rounded-xl bg-white dark:bg-dark-card flex items-center justify-center border-2 border-dashed border-slate-200 dark:border-dark-border group-hover:border-slate-350 transition-colors">
                                            <Icons.Users className="w-7 h-7 text-slate-400" />
                                        </div>
                                    )}
                                    <label className="absolute -bottom-1 -right-1 w-6 h-6 bg-slate-900 rounded-lg flex items-center justify-center cursor-pointer hover:scale-110 transition-transform shadow-sm text-white">
                                        <Icons.Upload className="w-3 h-3" />
                                        <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
                                    </label>
                                </div>
                                <div>
                                    <h4 className="text-[13px] font-bold text-slate-900 dark:text-dark-text">Profile Image</h4>
                                    <p className="text-[11px] text-slate-450 mt-0.5">Upload a clear photo for the team directory badge.</p>
                                </div>
                            </div>

                            {/* Personal Information Section */}
                            <div className="bg-slate-50 dark:bg-dark-bg/50 rounded-2xl p-5 border border-slate-200 dark:border-dark-border/50 space-y-5">
                                <div className="flex items-center gap-3 pb-3 border-b border-slate-200 dark:border-dark-border/60">
                                    <div className="w-8 h-8 rounded-lg bg-slate-150/50 flex items-center justify-center border border-slate-200 dark:border-dark-border/50">
                                        <Icons.Users className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                                    </div>
                                    <h3 className="font-bold text-slate-900 dark:text-dark-text">Personal Information</h3>
                                </div>

                                {/* Name Row */}
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-2">
                                            First Name <span className="text-red-400">*</span>
                                        </label>
                                        <input
                                            autoFocus
                                            className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-4 py-3 text-slate-900 dark:text-dark-text font-medium placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-950/10 focus:border-slate-400 transition-all"
                                            placeholder="Priyank"
                                            value={firstName}
                                            onChange={e => setFirstName(e.target.value)}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-2">
                                            Last Name <span className="text-red-400">*</span>
                                        </label>
                                        <input
                                            className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-4 py-3 text-slate-900 dark:text-dark-text font-medium placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-950/10 focus:border-slate-400 transition-all"
                                            placeholder="Panchal"
                                            value={lastName}
                                            onChange={e => setLastName(e.target.value)}
                                        />
                                    </div>
                                </div>

                                {/* Phone & Biometric ID Row */}
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-2">
                                            Phone <span className="text-red-400">*</span>
                                        </label>
                                        <input
                                            type="tel"
                                            className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-4 py-3 text-slate-900 dark:text-dark-text font-medium placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-950/10 focus:border-slate-400 transition-all"
                                            placeholder="9876543210"
                                            value={mobile}
                                            onChange={e => setMobile(e.target.value.replace(/\D/g, ''))}
                                            maxLength={10}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-2">
                                            Biometric ID / Device ID
                                        </label>
                                        <input
                                            type="text"
                                            className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-4 py-3 text-slate-900 dark:text-dark-text font-medium placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-950/10 focus:border-slate-400 transition-all"
                                            placeholder="101"
                                            value={biometricId}
                                            onChange={e => setBiometricId(e.target.value)}
                                        />
                                    </div>
                                </div>

                                {/* Birthday & Age Row */}
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-2">Birthday</label>
                                        <IndianDateInput
                                            className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-4 py-3 text-slate-900 dark:text-dark-text font-medium focus:outline-none focus:ring-2 focus:ring-slate-950/10 focus:border-slate-400 transition-all"
                                            containerClassName="w-full"
                                            value={birthday}
                                            onChange={e => setBirthday(e.target.value)}
                                            max={new Date().toISOString().split('T')[0]}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-2">Age</label>
                                        <div className="w-full h-[50px] bg-slate-100/70 dark:bg-dark-hover/70 border border-slate-200 dark:border-dark-border/60 rounded-xl px-4 flex items-center justify-between text-slate-700 dark:text-slate-200 font-medium">
                                            <span>{age ? `${age} years old` : 'Not specified'}</span>
                                            {age ? (
                                                <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-blue-50 text-blue-600 border border-blue-200 dark:bg-blue-950/30 dark:border-blue-900/40 dark:text-blue-400">
                                                    {age} yrs
                                                </span>
                                            ) : null}
                                        </div>
                                    </div>
                                </div>

                                {/* Address */}
                                <div>
                                    <label className="block text-[11px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-2">Address</label>
                                    <textarea
                                        className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-4 py-3 text-slate-900 dark:text-dark-text font-medium placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-950/10 focus:border-slate-400 transition-all resize-none"
                                        placeholder="Full address (optional)"
                                        rows={2}
                                        value={address}
                                        onChange={e => setAddress(e.target.value)}
                                    />
                                </div>
                            </div>

                            {/* Salary & Shift Section */}
                            <div className="bg-slate-50 dark:bg-dark-bg/50 rounded-2xl p-5 border border-slate-200 dark:border-dark-border/50 space-y-5">
                                <div className="flex items-center gap-3 pb-3 border-b border-slate-200 dark:border-dark-border/60">
                                    <div className="w-8 h-8 rounded-lg bg-slate-150/50 flex items-center justify-center border border-slate-200 dark:border-dark-border/50">
                                        <Icons.Rupee className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                                    </div>
                                    <h3 className="font-bold text-slate-900 dark:text-dark-text">Salary & Shift</h3>
                                </div>

                                {/* Shift Times */}
                                <div className="grid grid-cols-3 gap-4">
                                    <div>
                                        <label className="flex items-center gap-1.5 text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-2">
                                            <Icons.Clock className="w-3.5 h-3.5 text-slate-400" /> Shift Start
                                        </label>
                                        <input
                                            type="time"
                                            value={shiftStart}
                                            onChange={e => setShiftStart(e.target.value)}
                                            className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-lg px-3 py-2.5 text-slate-900 dark:text-dark-text font-medium focus:outline-none focus:ring-2 focus:ring-slate-950/10 focus:border-slate-400 transition-all"
                                        />
                                    </div>
                                    <div>
                                        <label className="flex items-center gap-1.5 text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-2">
                                            <Icons.Clock className="w-3.5 h-3.5 text-slate-400" /> Shift End
                                        </label>
                                        <input
                                            type="time"
                                            value={shiftEnd}
                                            onChange={e => setShiftEnd(e.target.value)}
                                            className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-lg px-3 py-2.5 text-slate-900 dark:text-dark-text font-medium focus:outline-none focus:ring-2 focus:ring-slate-950/10 focus:border-slate-400 transition-all"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-2">Break (min)</label>
                                        <input
                                            type="number"
                                            value={breakTime}
                                            onChange={e => setBreakTime(Number(e.target.value))}
                                            className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-lg px-3 py-2.5 text-slate-900 dark:text-dark-text font-medium focus:outline-none focus:ring-2 focus:ring-slate-950/10 focus:border-slate-400 transition-all"
                                        />
                                    </div>
                                </div>

                                {/* Salary Input & Effective Date */}
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-2">Duration</label>
                                        <div className="w-full bg-slate-100 dark:bg-dark-hover border border-slate-200 dark:border-dark-border rounded-lg px-3 py-2.5 text-emerald-700 font-bold">
                                            {formatDuration(totalDuration)}
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-2">
                                            Per Day (₹) <span className="text-red-400">*</span>
                                        </label>
                                        <input
                                            type="number"
                                            step="0.01"
                                            value={perDayAmount}
                                            onChange={e => setPerDayAmount(e.target.value)}
                                            placeholder="1200"
                                            className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-lg px-3 py-2.5 text-slate-900 dark:text-dark-text font-medium placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-950/10 focus:border-slate-400 transition-all"
                                        />
                                    </div>
                                </div>

                                {/* Effective Date (Only when editing) */}
                                {initialData && (
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-2 flex items-center gap-1">
                                            <Icons.Calendar className="w-3.5 h-3.5 text-slate-400" /> Effective Date
                                        </label>
                                        <IndianDateInput
                                            value={effectiveDate}
                                            onChange={e => setEffectiveDate(e.target.value)}
                                            containerClassName="w-full"
                                            className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-lg px-3 py-2.5 text-slate-900 dark:text-dark-text font-medium focus:outline-none focus:ring-2 focus:ring-slate-950/10 focus:border-slate-400 transition-all"
                                        />
                                        <p className="text-[10px] text-slate-500 dark:text-dark-muted mt-1">If changing salary, apply from this date.</p>
                                    </div>
                                )}

                                {/* Billable & Hourly */}
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-2">Billable Hrs</label>
                                        <div className="w-full bg-slate-100 dark:bg-dark-hover border border-slate-200 dark:border-dark-border rounded-lg px-3 py-2.5 text-slate-700 font-medium">
                                            {billableHours} hrs
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-2">Hourly Rate</label>
                                        <div className="w-full bg-slate-100 dark:bg-dark-hover border border-slate-200 dark:border-dark-border rounded-lg px-3 py-2.5 text-slate-700 font-medium">
                                            ₹{perHourRate}
                                        </div>
                                    </div>
                                </div>

                                {/* Monthly Salary Display */}
                                <div className="bg-slate-100 dark:bg-dark-hover border border-slate-200 dark:border-dark-border/60 p-4 rounded-xl">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <p className="text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider">Monthly Salary</p>
                                            <p className="text-3xl font-black text-slate-900 dark:text-dark-text mt-1">
                                                ₹{(perShiftAmount * 26).toLocaleString()}
                                            </p>
                                        </div>
                                        <div className="text-right text-xs text-slate-500 dark:text-dark-muted space-y-0.5">
                                            <p>₹{perShiftAmount} × 26 days</p>
                                            <p>₹{perHourRate}/hr</p>
                                        </div>
                                    </div>
                                </div>

                                {/* Salary History Component */}
                                {initialData && (
                                    <div className="pt-2 border-t border-slate-200 dark:border-dark-border/60">
                                        <SalaryHistory
                                            history={(initialData as any).salary_history}
                                            currentSalary={Number(perDayAmount)}
                                            onUpdateHistory={setSalaryHistory}
                                        />
                                    </div>
                                )}

                                {/* Pay Type Toggle */}
                                <div className="flex items-center gap-3">
                                    <input
                                        type="checkbox"
                                        id="payByHours"
                                        checked={payByHours}
                                        onChange={e => setPayByHours(e.target.checked)}
                                        className="w-4 h-4 rounded bg-white dark:bg-dark-card border-slate-350 text-slate-900 dark:text-dark-text focus:ring-slate-950/10"
                                    />
                                    <label htmlFor="payByHours" className="text-sm font-medium text-slate-550">
                                        Pay by hours (hourly calculation)
                                    </label>
                                </div>
                            </div>

                            {/* Emergency Contact Section */}
                            <div className="bg-slate-50 dark:bg-dark-bg/50 rounded-2xl p-5 border border-slate-200 dark:border-dark-border/50 space-y-4">
                                <div className="flex items-center gap-3 pb-3 border-b border-slate-200 dark:border-dark-border/60">
                                    <div className="w-8 h-8 rounded-lg bg-slate-150/50 flex items-center justify-center border border-slate-200 dark:border-dark-border/50">
                                        <Icons.Phone className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                                    </div>
                                    <h3 className="font-bold text-slate-900 dark:text-dark-text">Emergency Contact</h3>
                                    <span className="text-[10px] text-slate-400 uppercase font-bold">(Optional)</span>
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-2">Name</label>
                                        <input
                                            className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-4 py-3 text-slate-900 dark:text-dark-text font-medium placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-950/10 focus:border-slate-400 transition-all"
                                            placeholder="John Doe"
                                            value={emergencyName}
                                            onChange={e => setEmergencyName(e.target.value)}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-2">Phone</label>
                                        <input
                                            type="tel"
                                            className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-4 py-3 text-slate-900 dark:text-dark-text font-medium placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-950/10 focus:border-slate-400 transition-all"
                                            placeholder="9876543210"
                                            value={emergencyPhone}
                                            onChange={e => setEmergencyPhone(e.target.value.replace(/\D/g, ''))}
                                            maxLength={10}
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Right Column: Live Badge Preview (Col Span 5) */}
                        <div className="lg:col-span-5 lg:sticky lg:top-0 self-start">
                            <div className="bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-3xl p-6 shadow-sm flex flex-col items-center text-center relative overflow-hidden">
                                {/* Decorative Top Bar */}
                                <div className="absolute top-0 inset-x-0 h-2 bg-slate-900" />
                                
                                <div className="w-full flex justify-between items-start mb-6">
                                    <span className="px-3 py-1 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-widest rounded-full">
                                        Directory Card Preview
                                    </span>
                                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                                        initialData ? 'bg-slate-100 dark:bg-dark-hover text-slate-700 border-slate-250' : 'bg-emerald-50 text-emerald-750 border-emerald-100'
                                    }`}>
                                        {initialData ? 'EDITING' : 'NEW HIRE'}
                                    </span>
                                </div>

                                {/* Avatar */}
                                <div className="relative mb-4">
                                    {photoPreview ? (
                                        <img
                                            src={photoPreview}
                                            alt="Badge Preview"
                                            className="w-28 h-28 rounded-3xl object-cover border-4 border-white shadow-md"
                                        />
                                    ) : (
                                        <div className="w-28 h-28 rounded-3xl bg-white dark:bg-dark-card flex items-center justify-center border-4 border-white shadow-md text-slate-400">
                                            <Icons.Users className="w-12 h-12 text-slate-300" />
                                        </div>
                                    )}
                                </div>

                                {/* Name & Contact */}
                                <h3 className="text-xl font-bold text-slate-900 dark:text-dark-text tracking-tight">
                                    {firstName || lastName ? `${firstName} ${lastName}`.trim() : 'Jane/John Doe'}
                                </h3>
                                <p className="text-[11px] font-bold text-slate-400 tracking-tight mt-1">
                                    {mobile ? `+91 ${mobile.slice(0, 5)} ${mobile.slice(5)}` : '+91 00000 00000'}
                                </p>

                                <div className="w-full grid grid-cols-2 gap-4 mt-6 pt-6 border-t border-slate-200 dark:border-dark-border">
                                    <div>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Salary Rate</p>
                                        <p className="text-lg font-black text-slate-900 dark:text-dark-text mt-1">
                                            {perDayAmount ? `₹${Number(perDayAmount).toLocaleString()}` : '₹0'}
                                            <span className="text-[10px] font-bold text-slate-400">/day</span>
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Shift Timing</p>
                                        <p className="text-xs font-bold text-slate-700 mt-2">
                                            {shiftStart && shiftEnd ? `${shiftStart} - ${shiftEnd}` : '09:00 - 18:00'}
                                        </p>
                                    </div>
                                </div>

                                <div className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border/60 rounded-2xl p-4 mt-6 flex justify-between items-center text-left">
                                    <div>
                                        <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Estimated Monthly</p>
                                        <p className="text-base font-bold text-slate-900 dark:text-dark-text mt-0.5">
                                            ₹{(Number(perDayAmount || 0) * 26).toLocaleString()}
                                        </p>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Emergency Phone</p>
                                        <p className="text-xs font-bold text-slate-700 mt-0.5 truncate max-w-[120px]">
                                            {emergencyPhone ? emergencyPhone : 'None'}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>

                    </div>

                    {/* Footer */}
                    <div className="sticky bottom-0 p-5 border-t border-slate-200 dark:border-dark-border bg-slate-50/95 dark:bg-dark-bg/95 backdrop-blur-md flex items-center justify-end gap-3 z-10 shrink-0">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={isSubmitting}
                            className="px-6 py-3 rounded-xl font-bold text-slate-600 dark:text-slate-300 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border hover:bg-slate-100 dark:hover:bg-dark-hover active:bg-slate-200 transition-all disabled:opacity-50 shadow-sm"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="px-8 py-3 rounded-xl font-bold text-white bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 transition-all flex items-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed hover:scale-[1.01] active:scale-[0.99] shadow-md"
                        >
                            {isSubmitting ? (
                                <>
                                    <Icons.Refresh className="w-4 h-4 animate-spin" />
                                    <span>Saving...</span>
                                </>
                            ) : (
                                <>
                                    <Icons.Check className="w-5 h-5" />
                                    <span>{initialData ? 'Save Changes' : 'Hire Employee'}</span>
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
