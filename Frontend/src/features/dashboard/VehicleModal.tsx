import React, { useState, useEffect } from 'react';
import { X, Car, Truck, Bike, AlertCircle, ChevronDown, ChevronUp } from 'lucide-react';
import { IndianDateInput } from '../../components/ui/IndianDateInput';
import { IVehicle, VehicleFormData, createVehicle, updateVehicle, extractApiErrorMessage } from './vehicleInsurance.service';
import { getTodayIstDateIso } from '../../utils/dateUtils';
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
    'Oriental Insurance'
];

export const VehicleModal: React.FC<VehicleModalProps> = ({
    isOpen,
    vehicle,
    onClose,
    onSuccess
}) => {
    const { showToast } = useToast();
    const isEdit = !!vehicle;

    // Core Vehicle Info
    const [regNumber, setRegNumber] = useState(vehicle?.registration_number || '');
    const [nickname, setNickname] = useState(vehicle?.nickname || '');
    const [vehicleType, setVehicleType] = useState<'CAR' | 'TEMPO' | 'BIKE' | 'FORKLIFT' | 'OTHER'>(vehicle?.vehicle_type || 'CAR');

    // Primary Insurance Fields
    const [insurer, setInsurer] = useState(vehicle?.current_insurance?.insurance_company || '');
    const [policyNumber, setPolicyNumber] = useState(vehicle?.current_insurance?.policy_number || '');
    const [expiryDate, setExpiryDate] = useState(vehicle?.current_insurance?.expiry_date || '');
    const [premiumPaid, setPremiumPaid] = useState<string>(
        vehicle?.current_insurance?.premium_paid !== undefined ? String(vehicle.current_insurance.premium_paid) : ''
    );

    // Optional Fields
    const [priorYearPremium, setPriorYearPremium] = useState<string>('');
    const [pucExpiry, setPucExpiry] = useState(vehicle?.puc_expiry_date || '');
    const [notes, setNotes] = useState(vehicle?.current_insurance?.notes || '');
    const [showOptionalFields, setShowOptionalFields] = useState(false);

    const [isSaving, setIsSaving] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');

    // Synchronize form state whenever modal opens or target vehicle changes
    useEffect(() => {
        if (!isOpen) return;
        setRegNumber(vehicle?.registration_number || '');
        setNickname(vehicle?.nickname || '');
        setVehicleType(vehicle?.vehicle_type || 'CAR');
        setInsurer(vehicle?.current_insurance?.insurance_company || '');
        setPolicyNumber(vehicle?.current_insurance?.policy_number || '');
        setExpiryDate(vehicle?.current_insurance?.expiry_date || '');
        setPremiumPaid(
            vehicle?.current_insurance?.premium_paid !== undefined
                ? String(vehicle.current_insurance.premium_paid)
                : ''
        );
        setPriorYearPremium('');
        setPucExpiry(vehicle?.puc_expiry_date || '');
        setNotes(vehicle?.current_insurance?.notes || '');
        setShowOptionalFields(Boolean(vehicle?.puc_expiry_date || vehicle?.current_insurance?.notes));
        setErrorMsg('');
    }, [isOpen, vehicle]);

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
            setErrorMsg('Vehicle nickname is required.');
            return;
        }
        if (!expiryDate) {
            setErrorMsg('Please enter or select a valid Expiry Date (DD/MM/YYYY).');
            return;
        }

        setIsSaving(true);
        try {
            if (isEdit && vehicle) {
                const updatedInsurance = {
                    policy_number: policyNumber.trim(),
                    insurance_company: insurer.trim(),
                    policy_type: vehicle.current_insurance?.policy_type || ('COMPREHENSIVE' as const),
                    start_date: vehicle.current_insurance?.start_date || getTodayIstDateIso(),
                    expiry_date: expiryDate,
                    premium_paid: Number(premiumPaid) || 0,
                    idv_value: vehicle.current_insurance?.idv_value || 0,
                    ncb_percentage: vehicle.current_insurance?.ncb_percentage || 0,
                    notes: notes.trim(),
                    recorded_at: vehicle.current_insurance?.recorded_at || new Date().toISOString()
                };

                await updateVehicle(vehicle._id, {
                    registration_number: cleanReg,
                    nickname: nickname.trim(),
                    vehicle_type: vehicleType,
                    puc_expiry_date: pucExpiry,
                    current_insurance: updatedInsurance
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
                    initial_expiry_date: expiryDate,
                    initial_premium_paid: Number(premiumPaid) || 0,
                    prior_year_premium_paid: priorYearPremium ? Number(priorYearPremium) : undefined,
                    initial_notes: notes.trim()
                };
                await createVehicle(formData);
                showToast('Vehicle added to vault', 'success');
            }
            onSuccess();
            onClose();
        } catch (err: any) {
            setErrorMsg(extractApiErrorMessage(err, 'Failed to save vehicle. Please try again.'));
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-3xl w-full max-w-lg shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
                {/* Clean Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-dark-border">
                    <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/40 flex items-center justify-center shrink-0">
                            <Car className="w-5 h-5" />
                        </div>
                        <div>
                            <h3 className="font-bold text-slate-900 dark:text-dark-text text-base">
                                {isEdit ? 'Edit Vehicle' : 'Add Vehicle'}
                            </h3>
                            <p className="text-[11px] text-slate-400 dark:text-dark-muted">
                                Track policy details, expiration dates & payment history
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-dark-hover flex items-center justify-center text-slate-400 transition-colors"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                {/* Form */}
                <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
                    {errorMsg && (
                        <div className="p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/40 rounded-xl flex items-center gap-2 text-xs font-bold text-red-600 dark:text-red-400">
                            <AlertCircle className="w-4 h-4 shrink-0" />
                            <span>{errorMsg}</span>
                        </div>
                    )}

                    {/* Registration & Nickname */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                Vehicle Reg No. *
                            </label>
                            <input
                                type="text"
                                value={regNumber}
                                onChange={e => setRegNumber(e.target.value)}
                                placeholder="e.g. GJ05AB1234"
                                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl text-sm font-black uppercase text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                                required
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                Nickname / Model *
                            </label>
                            <input
                                type="text"
                                value={nickname}
                                onChange={e => setNickname(e.target.value)}
                                placeholder="e.g. Bolero Delivery / Creta"
                                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                                required
                            />
                        </div>
                    </div>

                    {/* Vehicle Type (Full-width segmented selector — No wrapping or collision) */}
                    <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                            Vehicle Category
                        </label>
                        <div className="grid grid-cols-4 gap-2">
                            {[
                                { id: 'CAR', label: 'Car', icon: Car },
                                { id: 'TEMPO', label: 'Tempo', icon: Truck },
                                { id: 'BIKE', label: 'Bike', icon: Bike },
                                { id: 'FORKLIFT', label: 'Forklift', icon: Car }
                            ].map(item => {
                                const isSelected = vehicleType === item.id;
                                return (
                                    <button
                                        key={item.id}
                                        type="button"
                                        onClick={() => setVehicleType(item.id as any)}
                                        className={`py-2 px-2 rounded-xl border text-xs font-bold flex flex-col items-center justify-center gap-1 transition-all ${
                                            isSelected
                                                ? 'bg-blue-600 text-white border-blue-600 shadow-sm shadow-blue-500/20 scale-[1.02]'
                                                : 'bg-slate-50 dark:bg-dark-bg text-slate-600 dark:text-slate-400 border-slate-200 dark:border-dark-border hover:bg-slate-100 dark:hover:bg-dark-hover'
                                        }`}
                                    >
                                        <item.icon className="w-4 h-4" />
                                        <span>{item.label}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Insurer & Policy Number */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                        <div>
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                Insurance Company
                            </label>
                            <input
                                type="text"
                                list="insurers-simple-list"
                                value={insurer}
                                onChange={e => setInsurer(e.target.value)}
                                placeholder="e.g. ICICI Lombard / Acko"
                                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                            />
                            <datalist id="insurers-simple-list">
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
                                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                            />
                        </div>
                    </div>

                    {/* Expiry Date & Premium Paid (This Year) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                Expiry Date *
                            </label>
                            <IndianDateInput
                                value={expiryDate}
                                onDateChange={setExpiryDate}
                                placeholder="DD/MM/YYYY"
                                containerClassName="w-full"
                                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                This Year Paid (₹)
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
                                    className="w-full pl-8 pr-3.5 py-2.5 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl text-sm font-black text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Optional Accordion (Last Year Paid, PUC, Notes) */}
                    <div className="pt-1">
                        <button
                            type="button"
                            onClick={() => setShowOptionalFields(!showOptionalFields)}
                            className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 transition-colors"
                        >
                            {showOptionalFields ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                            {showOptionalFields ? 'Hide extra fields' : '+ Add PUC Expiry, Last Year\'s Cost or Notes (Optional)'}
                        </button>

                        {showOptionalFields && (
                            <div className="mt-3 p-3.5 bg-slate-50/80 dark:bg-dark-bg/60 rounded-2xl border border-slate-200/80 dark:border-dark-border space-y-3 animate-in fade-in duration-150">
                                {!isEdit && (
                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                                            Last Year Paid (₹ for YoY Comparison)
                                        </label>
                                        <div className="relative">
                                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs">
                                                ₹
                                            </span>
                                            <input
                                                type="number"
                                                value={priorYearPremium}
                                                onChange={e => setPriorYearPremium(e.target.value)}
                                                placeholder="e.g. 13800 (What you paid last time)"
                                                className="w-full pl-7 pr-3 py-2 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                                            />
                                        </div>
                                    </div>
                                )}

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                                            PUC Valid Upto
                                        </label>
                                        <IndianDateInput
                                            value={pucExpiry}
                                            onDateChange={setPucExpiry}
                                            placeholder="DD/MM/YYYY"
                                            containerClassName="w-full"
                                            className="w-full px-3 py-2 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                                            Notes / Remarks
                                        </label>
                                        <input
                                            type="text"
                                            value={notes}
                                            onChange={e => setNotes(e.target.value)}
                                            placeholder="e.g. 50% NCB claim bonus"
                                            className="w-full px-3 py-2 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                                        />
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Footer Actions */}
                    <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-dark-border">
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
