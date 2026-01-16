import React, { useState, useEffect } from 'react';
import { Icons } from '../../components/Icons';
import { useToast } from '../../components/ui/Toast';
import { createEmployee, updateEmployee, Employee } from './employee.service';

interface HireEmployeeModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: (employee: any) => void; // Pass back the new/updated employee
    initialData?: any; // If editing
}

export const HireEmployeeModal: React.FC<HireEmployeeModalProps> = ({ isOpen, onClose, onSuccess, initialData }) => {
    const { showToast } = useToast();
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Explicit State - No Auto-Sync Magic
    const [firstName, setFirstName] = useState('');
    const [lastName, setLastName] = useState('');
    const [mobile, setMobile] = useState('');
    const [role, setRole] = useState('STAFF');
    const [salary, setSalary] = useState('');
    const [shiftStart, setShiftStart] = useState('09:00');
    const [shiftEnd, setShiftEnd] = useState('18:00');

    // Load Data Effect
    useEffect(() => {
        if (isOpen && initialData) {
            setFirstName(initialData.first_name || '');
            setLastName(initialData.last_name || '');
            setMobile(initialData.mobile_number || '');
            setRole(initialData.role || 'STAFF');
            setSalary(initialData.per_day_salary?.toString() || '');
            setShiftStart(initialData.shift_start_time || '09:00');
            setShiftEnd(initialData.shift_end_time || '18:00');
        } else if (isOpen) {
            // Reset for New Hire
            setFirstName('');
            setLastName('');
            setMobile('');
            setRole('STAFF');
            setSalary('');
            setShiftStart('09:00');
            setShiftEnd('18:00');
        }
    }, [isOpen, initialData]);

    if (!isOpen) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!firstName || !lastName || !mobile || !salary) {
            showToast('Please fill all required fields', 'error');
            return;
        }

        setIsSubmitting(true);

        const payload = {
            first_name: firstName,
            last_name: lastName,
            mobile_number: mobile,
            role: role as 'STAFF' | 'ADMIN' | 'OWNER',
            per_day_salary: Number(salary),
            base_salary: Number(salary) * 26,
            shift_start_time: shiftStart,
            shift_end_time: shiftEnd,
            status: 'ACTIVE' as 'ACTIVE' | 'INACTIVE' | 'RESIGNED',
            date_of_joining: new Date().toISOString(),
            password: !initialData ? `Pass@${Date.now().toString().slice(-4)}` : undefined // Auto-gen password for new
        };

        try {
            let result;
            if (initialData?.id) {
                result = await updateEmployee(initialData.id, payload);
                showToast('Employee updated!', 'success');
            } else {
                result = await createEmployee(payload);
                showToast('New employee hired!', 'success');
            }

            // Map result to UI format if needed, or pass raw if compatible
            // Assuming result is the full employee object
            onSuccess(result);
            onClose();
        } catch (err: any) {
            console.error(err);
            const msg = err.response?.data?.error || 'Failed to save employee';
            showToast(msg, 'error');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[100] p-4 animate-in fade-in duration-200">
            <div className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl border border-gray-100 flex flex-col max-h-[90vh] overflow-hidden">

                {/* Header */}
                <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50">
                    <div>
                        <h2 className="text-xl font-black text-gray-900">{initialData ? 'Edit Employee' : 'Hire New Employee'}</h2>
                        <p className="text-sm text-gray-500">Enter basic details to get started.</p>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-gray-200 rounded-full transition-colors">
                        <Icons.X className="w-5 h-5 text-gray-500" />
                    </button>
                </div>

                {/* Body */}
                <form onSubmit={handleSubmit} className="p-8 overflow-y-auto flex-1 space-y-6">

                    {/* Name Row */}
                    <div className="grid grid-cols-2 gap-6">
                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase mb-2">First Name <span className="text-red-500">*</span></label>
                            <input
                                autoFocus
                                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 font-bold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                                placeholder="e.g. Priyank"
                                value={firstName}
                                onChange={e => setFirstName(e.target.value)}
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Last Name <span className="text-red-500">*</span></label>
                            <input
                                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 font-bold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                                placeholder="e.g. Panchal"
                                value={lastName}
                                onChange={e => setLastName(e.target.value)}
                            />
                        </div>
                    </div>

                    {/* Contact & Role */}
                    <div className="grid grid-cols-2 gap-6">
                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Mobile Number <span className="text-red-500">*</span></label>
                            <input
                                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 font-bold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                                placeholder="+91 98765 43210"
                                value={mobile}
                                onChange={e => setMobile(e.target.value)}
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Role</label>
                            <select
                                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 font-bold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all appearance-none"
                                value={role}
                                onChange={e => setRole(e.target.value)}
                            >
                                <option value="STAFF">Staff</option>
                                <option value="ADMIN">Admin</option>
                                <option value="MANAGER">Manager</option>
                            </select>
                        </div>
                    </div>

                    {/* Salary & Timings */}
                    <div className="bg-blue-50/50 p-6 rounded-2xl border border-blue-100/50 space-y-4">
                        <div className="flex items-center gap-2 mb-2">
                            <Icons.Rupee className="w-5 h-5 text-blue-600" />
                            <h3 className="font-bold text-blue-900">Compensation & Shift</h3>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Per Day Salary (₹) <span className="text-red-500">*</span></label>
                            <input
                                type="number"
                                className="w-full bg-white border border-blue-200 rounded-xl px-4 py-3 font-black text-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                                placeholder="0.00"
                                value={salary}
                                onChange={e => setSalary(e.target.value)}
                            />
                            <p className="text-xs text-gray-400 mt-2 font-medium">
                                Est. Monthly: <span className="text-gray-900 font-bold">₹{salary ? (Number(salary) * 26).toLocaleString() : '0'}</span>
                            </p>
                        </div>

                        <div className="grid grid-cols-2 gap-4 pt-2">
                            <div>
                                <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1">Shift Start</label>
                                <input type="time" value={shiftStart} onChange={e => setShiftStart(e.target.value)} className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm font-bold" />
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1">Shift End</label>
                                <input type="time" value={shiftEnd} onChange={e => setShiftEnd(e.target.value)} className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm font-bold" />
                            </div>
                        </div>
                    </div>

                </form>

                {/* Footer */}
                <div className="p-6 border-t border-gray-100 bg-gray-50 flex justify-end gap-3">
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={isSubmitting}
                        className="px-6 py-3 rounded-xl font-bold text-gray-500 hover:bg-gray-200 transition-colors disabled:opacity-50"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={handleSubmit}
                        disabled={isSubmitting}
                        className="px-8 py-3 rounded-xl font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-lg shadow-blue-200 transition-all flex items-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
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
            </div>
        </div>
    );
};
