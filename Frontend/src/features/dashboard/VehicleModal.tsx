import React, { useState } from 'react';
import { X, Car, Truck, Bike, Shield, Calendar, AlertCircle } from 'lucide-react';
import { IndianDateInput } from '../../components/ui/IndianDateInput';
import { IVehicle, VehicleFormData, createVehicle, updateVehicle } from './vehicleInsurance.service';
import { useToast } from '../../components/ui/Toast';

interface VehicleModalProps {
    isOpen: boolean;
    vehicle?: IVehicle | null;
    onClose: () => void;
    onSuccess: () => void;
}

const COMMON_INSURERS = [
    'ICICI Lombard',
    'New India Assurance',
    'Bajaj Allianz',
    'HDFC ERGO',
    'Tata AIG',
    'Acko General Insurance',
    'Go Digit General Insurance',
    'United India Insurance',
    'National Insurance',
    'SBI General Insurance',
    'Reliance General Insurance',
    'Oriental Insurance',
    'Star Health / Allied',
    'Chola MS'
];

export const VehicleModal: React.FC<VehicleModalProps> = ({
    isOpen,
    vehicle,
    onClose,
    onSuccess
}) => {
    const { showToast } = useToast();
    const isEdit = !!vehicle;

    const [regNumber, setRegNumber] = useState(vehicle?.registration_number || '');
    const [nickname, setNickname] = useState(vehicle?.nickname || '');
    const [vehicleType, setVehicleType] = useState<'CAR' | 'TEMPO' | 'BIKE' | 'FORKLIFT' | 'OTHER'>(vehicle?.vehicle_type || 'CAR');
    const [pucExpiry, setPucExpiry] = useState(vehicle?.puc_expiry_date || '');

    // Initial Insurance details (only for new vehicle or edit)
    const [policyNumber, setPolicyNumber] = useState(vehicle?.current_insurance?.policy_number || '');
    const [insurer, setInsurer] = useState(vehicle?.current_insurance?.insurance_company || '');
    const [policyType, setPolicyType] = useState<'COMPREHENSIVE' | 'THIRD_PARTY' | 'ZERO_DEP'>(vehicle?.current_insurance?.policy_type || 'COMPREHENSIVE');
    const [startDate, setStartDate] = useState(vehicle?.current_insurance?.start_date || '');
    const [expiryDate, setExpiryDate] = useState(vehicle?.current_insurance?.expiry_date || '');
    const [premiumPaid, setPremiumPaid] = useState<string>(vehicle?.current_insurance?.premium_paid !== undefined ? String(vehicle.current_insurance.premium_paid) : '');
    const [notes, setNotes] = useState(vehicle?.current_insurance?.notes || '');

    const [isSaving, setIsSaving] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');

    if (!isOpen) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrorMsg('');

        const cleanReg = regNumber.toUpperCase().trim().replace(/[\s-]/g, '');
        if (!cleanReg) {
            setErrorMsg('Registration number is required.');
            return;
        }
        if (!nickname.trim()) {
            setErrorMsg('Vehicle nickname/description is required.');
            return;
        }

        setIsSaving(true);
        try {
            if (isEdit && vehicle) {
                await updateVehicle(vehicle._id, {
                    registration_number: cleanReg,
                    nickname: nickname.trim(),
                    vehicle_type: vehicleType,
                    puc_expiry_date: pucExpiry,
                    ...(vehicle.current_insurance ? {
                        current_insurance: {
                            ...vehicle.current_insurance,
                            policy_number: policyNumber.trim(),
                            insurance_company: insurer.trim(),
                            policy_type: policyType,
                            start_date: startDate,
                            expiry_date: expiryDate,
                            premium_paid: Number(premiumPaid) || 0,
                            notes: notes.trim()
                        }
                    } : {})
                });
                showToast('Vehicle updated successfully', 'success');
            } else {
                const formData: VehicleFormData = {
                    registration_number: cleanReg,
                    nickname: nickname.trim(),
                    vehicle_type: vehicleType,
                    puc_expiry_date: pucExpiry,
                    initial_policy_number: policyNumber.trim(),
                    initial_insurance_company: insurer.trim(),
                    initial_policy_type: policyType,
                    initial_start_date: startDate || new Date().toISOString().split('T')[0],
                    initial_expiry_date: expiryDate,
                    initial_premium_paid: Number(premiumPaid) || 0,
                    initial_notes: notes.trim()
                };
                await createVehicle(formData);
                showToast('Vehicle added to vault', 'success');
            }
            onSuccess();
            onClose();
        } catch (err: any) {
            setErrorMsg(err.response?.data?.message || err.message || 'Operation failed');
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-3xl w-full max-w-xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-dark-border">
                    <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/40 flex items-center justify-center">
                            <Car className="w-5 h-5" />
                        </div>
                        <div>
                            <h3 className="font-bold text-slate-900 dark:text-dark-text text-base">
                                {isEdit ? 'Edit Vehicle Details' : 'Add Vehicle to Vault'}
                            </h3>
                            <p className="text-[11px] text-slate-400 dark:text-dark-muted">
                                Track policy numbers, expiry countdowns & payment history
                            </p>
                        </div>
                    </div>
                    <button
                        onClick={onClose}
                        className="w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-dark-hover flex items-center justify-center text-slate-400 transition-colors"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                {/* Body */}
                <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
                    {errorMsg && (
                        <div className="p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/40 rounded-xl flex items-center gap-2 text-xs font-bold text-red-600 dark:text-red-400">
                            <AlertCircle className="w-4 h-4 shrink-0" />
                            <span>{errorMsg}</span>
                        </div>
                    )}

                    {/* Section 1: Vehicle Profile */}
                    <div className="space-y-3">
                        <div className="text-[11px] font-black uppercase tracking-wider text-slate-400 dark:text-dark-muted">
                            1. Vehicle Identification
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                    Registration No. *
                                </label>
                                <input
                                    type="text"
                                    value={regNumber}
                                    onChange={e => setRegNumber(e.target.value)}
                                    placeholder="e.g. GJ05AB1234"
                                    className="w-full px-3.5 py-2 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl text-sm font-black uppercase text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                                    required
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                    Nickname / Vehicle Name *
                                </label>
                                <input
                                    type="text"
                                    value={nickname}
                                    onChange={e => setNickname(e.target.value)}
                                    placeholder="e.g. Bolero Delivery / Creta"
                                    className="w-full px-3.5 py-2 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                                    required
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                    Vehicle Category
                                </label>
                                <div className="flex gap-2">
                                    {[
                                        { id: 'CAR', label: 'Car', icon: Car },
                                        { id: 'TEMPO', label: 'Tempo', icon: Truck },
                                        { id: 'BIKE', label: 'Bike', icon: Bike },
                                        { id: 'FORKLIFT', label: 'Forklift', icon: Car }
                                    ].map(item => (
                                        <button
                                            key={item.id}
                                            type="button"
                                            onClick={() => setVehicleType(item.id as any)}
                                            className={`flex-1 py-1.5 px-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1 transition-all ${
                                                vehicleType === item.id
                                                    ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                                                    : 'bg-slate-50 dark:bg-dark-bg text-slate-600 dark:text-slate-400 border-slate-200 dark:border-dark-border hover:bg-slate-100'
                                            }`}
                                        >
                                            <item.icon className="w-3 h-3" />
                                            {item.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                    PUC Valid Upto (Optional)
                                </label>
                                <IndianDateInput
                                    value={pucExpiry}
                                    onDateChange={setPucExpiry}
                                    placeholder="DD/MM/YYYY"
                                    className="w-full px-3.5 py-2 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                                />
                            </div>
                        </div>
                    </div>

                    <div className="border-t border-slate-100 dark:border-dark-border pt-4 space-y-3">
                        <div className="flex items-center justify-between">
                            <div className="text-[11px] font-black uppercase tracking-wider text-slate-400 dark:text-dark-muted">
                                2. Active Insurance Policy Details
                            </div>
                            <span className="text-[10px] text-blue-500 font-bold flex items-center gap-1">
                                <Shield className="w-3 h-3" />
                                Live Policy
                            </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                    Insurance Company
                                </label>
                                <input
                                    type="text"
                                    list="insurers-list"
                                    value={insurer}
                                    onChange={e => setInsurer(e.target.value)}
                                    placeholder="e.g. ICICI Lombard / Acko"
                                    className="w-full px-3.5 py-2 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                                />
                                <datalist id="insurers-list">
                                    {COMMON_INSURERS.map(ins => (
                                        <option key={ins} value={ins} />
                                    ))}
                                </datalist>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                    Policy Number
                                </label>
                                <input
                                    type="text"
                                    value={policyNumber}
                                    onChange={e => setPolicyNumber(e.target.value)}
                                    placeholder="e.g. 3001/298492049"
                                    className="w-full px-3.5 py-2 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div>
                                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                    Policy Type
                                </label>
                                <select
                                    value={policyType}
                                    onChange={e => setPolicyType(e.target.value as any)}
                                    className="w-full px-3 py-2 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl text-xs font-bold text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                                >
                                    <option value="COMPREHENSIVE">Comprehensive</option>
                                    <option value="ZERO_DEP">Zero Depreciation</option>
                                    <option value="THIRD_PARTY">Third Party Only</option>
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                    Start Date
                                </label>
                                <IndianDateInput
                                    value={startDate}
                                    onDateChange={setStartDate}
                                    placeholder="DD/MM/YYYY"
                                    className="w-full px-3.5 py-2 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                    Expiry Date *
                                </label>
                                <IndianDateInput
                                    value={expiryDate}
                                    onDateChange={setExpiryDate}
                                    placeholder="DD/MM/YYYY"
                                    className="w-full px-3.5 py-2 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                    Premium Paid (₹ Amount)
                                </label>
                                <div className="relative">
                                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-sm">
                                        ₹
                                    </span>
                                    <input
                                        type="number"
                                        value={premiumPaid}
                                        onChange={e => setPremiumPaid(e.target.value)}
                                        placeholder="e.g. 12450"
                                        className="w-full pl-8 pr-3.5 py-2 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl text-sm font-black text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                    Notes / IDV
                                </label>
                                <input
                                    type="text"
                                    value={notes}
                                    onChange={e => setNotes(e.target.value)}
                                    placeholder="e.g. 50% NCB applied, IDV ₹4.5L"
                                    className="w-full px-3.5 py-2 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Footer Actions */}
                    <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-dark-border">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-4 py-2 text-sm font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-dark-hover rounded-xl transition-colors"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isSaving}
                            className="px-6 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-sm font-bold shadow-md shadow-blue-500/20 transition-all active:scale-95 disabled:opacity-50"
                        >
                            {isSaving ? 'Saving...' : isEdit ? 'Save Changes' : 'Add Vehicle'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};
