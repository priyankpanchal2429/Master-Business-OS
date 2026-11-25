import React, { useState, useEffect, useCallback } from 'react';
import { 
    Car, 
    Truck, 
    Bike, 
    Shield, 
    Plus, 
    Copy, 
    Check, 
    RefreshCw, 
    History, 
    Edit2, 
    Trash2, 
    AlertTriangle, 
    CheckCircle2, 
    Clock, 
    ArrowUpRight, 
    ArrowDownRight, 
    Minus 
} from 'lucide-react';
import { 
    IVehicle, 
    getVehicles, 
    deleteVehicle, 
    calculateInsuranceStatus, 
    getYoYComparison,
    extractApiErrorMessage
} from './vehicleInsurance.service';
import { VehicleModal } from './VehicleModal';
import { VehicleRenewalModal } from './VehicleRenewalModal';
import { VehicleHistoryModal } from './VehicleHistoryModal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { useToast } from '../../components/ui/Toast';

export const VehicleInsuranceWidget: React.FC = () => {
    const { showToast } = useToast();

    const [vehicles, setVehicles] = useState<IVehicle[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [copiedPolicyId, setCopiedPolicyId] = useState<string | null>(null);

    // Modal States
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [editingVehicle, setEditingVehicle] = useState<IVehicle | null>(null);
    const [renewingVehicle, setRenewingVehicle] = useState<IVehicle | null>(null);
    const [historyVehicle, setHistoryVehicle] = useState<IVehicle | null>(null);
    const [deletingVehicleId, setDeletingVehicleId] = useState<string | null>(null);

    const fetchVehiclesList = useCallback(async () => {
        try {
            setLoading(true);
            setLoadError(null);
            const data = await getVehicles();
            setVehicles(data || []);
        } catch (err: any) {
            console.error('Failed to load vehicles', err);
            setLoadError(extractApiErrorMessage(err, 'Unable to load vehicle insurance records.'));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchVehiclesList();
    }, [fetchVehiclesList]);

    const handleCopyPolicy = (policyNo: string) => {
        navigator.clipboard.writeText(policyNo);
        setCopiedPolicyId(policyNo);
        showToast('Policy number copied to clipboard', 'success');
        setTimeout(() => setCopiedPolicyId(null), 2000);
    };

    const handleDeleteConfirm = async () => {
        if (!deletingVehicleId) return;
        try {
            await deleteVehicle(deletingVehicleId);
            showToast('Vehicle removed from vault', 'success');
            setDeletingVehicleId(null);
            fetchVehiclesList();
        } catch (err: any) {
            showToast(extractApiErrorMessage(err, 'Failed to delete vehicle'), 'error');
        }
    };

    // Calculate Summary Badges
    const counts = vehicles.reduce(
        (acc, v) => {
            const status = calculateInsuranceStatus(v.current_insurance?.expiry_date).status;
            if (status === 'ACTIVE') acc.active++;
            else if (status === 'EXPIRING_SOON') acc.expiringSoon++;
            else if (status === 'EXPIRED') acc.expired++;
            return acc;
        },
        { active: 0, expiringSoon: 0, expired: 0 }
    );

    const getVehicleIcon = (type: string) => {
        switch (type) {
            case 'TEMPO': return Truck;
            case 'BIKE': return Bike;
            default: return Car;
        }
    };

    return (
        <div className="bg-white dark:bg-dark-card rounded-3xl p-6 shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-slate-100 dark:border-dark-card mb-8">
            {/* Widget Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <div>
                    <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/40 flex items-center justify-center shrink-0">
                            <Shield className="w-5 h-5" />
                        </div>
                        <div>
                            <h3 className="text-zinc-800 dark:text-white font-light text-[22px] tracking-tight leading-none">
                                Vehicle <span className="font-bold">Insurance</span>
                            </h3>
                            <p className="text-[12px] text-slate-400 dark:text-dark-muted font-medium mt-1">
                                Policy records, expiry countdowns & year-over-year payment ledger
                            </p>
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-2.5 flex-wrap">
                    {/* Status Summary Pills */}
                    {counts.expiringSoon > 0 && (
                        <span className="px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-900/40 text-[11px] font-black uppercase tracking-wider flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {counts.expiringSoon} Expiring Soon
                        </span>
                    )}

                    {counts.expired > 0 && (
                        <span className="px-2.5 py-1 rounded-full bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-900/40 text-[11px] font-black uppercase tracking-wider flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" />
                            {counts.expired} Lapsed
                        </span>
                    )}

                    {counts.active > 0 && (
                        <span className="px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900/40 text-[11px] font-black uppercase tracking-wider flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            {counts.active} Active
                        </span>
                    )}

                    <button
                        onClick={() => setIsAddModalOpen(true)}
                        className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold shadow-sm shadow-blue-500/20 transition-all flex items-center gap-1.5 active:scale-95"
                    >
                        <Plus className="w-3.5 h-3.5" />
                        Add Vehicle
                    </button>
                </div>
            </div>

            {/* Loading Skeleton */}
            {loading && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {[1, 2, 3].map(i => (
                        <div key={i} className="h-44 bg-slate-100 dark:bg-dark-hover/40 rounded-2xl animate-pulse" />
                    ))}
                </div>
            )}

            {/* Error State */}
            {!loading && loadError && (
                <div className="p-4 mb-4 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/40 rounded-2xl flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs font-bold text-red-600 dark:text-red-400">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>{loadError}</span>
                    </div>
                    <button
                        onClick={fetchVehiclesList}
                        className="px-3 py-1 bg-white dark:bg-dark-card border border-red-200 dark:border-red-900/40 text-red-600 dark:text-red-400 rounded-lg text-xs font-bold hover:bg-red-100/50 transition-colors shrink-0"
                    >
                        Retry
                    </button>
                </div>
            )}

            {/* Empty State */}
            {!loading && !loadError && vehicles.length === 0 && (
                <div className="text-center py-12 px-4 border border-dashed border-slate-200 dark:border-dark-border rounded-2xl bg-slate-50/50 dark:bg-dark-bg/40">
                    <Car className="w-10 h-10 text-slate-300 dark:text-zinc-600 mx-auto mb-2" />
                    <h4 className="text-sm font-bold text-slate-700 dark:text-slate-300">No Vehicles in Vault</h4>
                    <p className="text-xs text-slate-400 dark:text-dark-muted max-w-sm mx-auto mt-1 mb-4">
                        Store your vehicle registration numbers, insurance companies, policy numbers, and track what you paid year-over-year.
                    </p>
                    <button
                        onClick={() => setIsAddModalOpen(true)}
                        className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-all inline-flex items-center gap-1.5"
                    >
                        <Plus className="w-3.5 h-3.5" />
                        Add First Vehicle
                    </button>
                </div>
            )}

            {/* Vehicles Grid */}
            {!loading && vehicles.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {vehicles.map(v => {
                        const Icon = getVehicleIcon(v.vehicle_type);
                        const insurance = v.current_insurance;
                        const statusInfo = calculateInsuranceStatus(insurance?.expiry_date);
                        const yoy = getYoYComparison(v);

                        return (
                            <div
                                key={v._id}
                                className="bg-slate-50/80 dark:bg-dark-bg/60 border border-slate-200/80 dark:border-dark-border/80 rounded-2xl p-4 flex flex-col justify-between hover:border-slate-300 dark:hover:border-dark-border transition-all group"
                            >
                                <div>
                                    {/* Top Row: Reg No, Nickname & Status */}
                                    <div className="flex items-start justify-between gap-2 mb-3">
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            <div className="w-9 h-9 rounded-xl bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0 shadow-2xs">
                                                <Icon className="w-4 h-4" />
                                            </div>
                                            <div className="min-w-0">
                                                <div className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-tight truncate">
                                                    {v.registration_number}
                                                </div>
                                                <div className="text-xs text-slate-500 dark:text-dark-muted font-medium truncate">
                                                    {v.nickname}
                                                </div>
                                            </div>
                                        </div>

                                        {/* Status Badge */}
                                        <div className="shrink-0">
                                            {statusInfo.status === 'ACTIVE' && (
                                                <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900/40 text-[10px] font-bold">
                                                    {statusInfo.label}
                                                </span>
                                            )}
                                            {statusInfo.status === 'EXPIRING_SOON' && (
                                                <span className="px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-900/40 text-[10px] font-black animate-pulse">
                                                    {statusInfo.label}
                                                </span>
                                            )}
                                            {statusInfo.status === 'EXPIRED' && (
                                                <span className="px-2 py-0.5 rounded-full bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-900/40 text-[10px] font-black">
                                                    {statusInfo.label}
                                                </span>
                                            )}
                                            {statusInfo.status === 'NO_POLICY' && (
                                                <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-dark-hover text-slate-400 text-[10px] font-bold">
                                                    No Policy
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    {/* Middle: Insurance Company & Policy Number with Copy */}
                                    <div className="p-3 bg-white dark:bg-dark-card rounded-xl border border-slate-100 dark:border-dark-border mb-3 space-y-1.5 shadow-2xs">
                                        <div className="flex items-center justify-between text-xs">
                                            <span className="text-slate-400 dark:text-dark-muted font-bold text-[11px] uppercase tracking-wider">
                                                Insurer
                                            </span>
                                            <span className="font-bold text-slate-800 dark:text-slate-200 truncate max-w-[170px]">
                                                {insurance?.insurance_company || 'Not Recorded'}
                                            </span>
                                        </div>

                                        <div className="flex items-center justify-between text-xs">
                                            <span className="text-slate-400 dark:text-dark-muted font-bold text-[11px] uppercase tracking-wider">
                                                Policy #
                                            </span>
                                            {insurance?.policy_number ? (
                                                <button
                                                    onClick={() => handleCopyPolicy(insurance.policy_number)}
                                                    className="font-mono font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 group/btn"
                                                    title="Click to copy policy number"
                                                >
                                                    <span>{insurance.policy_number}</span>
                                                    {copiedPolicyId === insurance.policy_number ? (
                                                        <Check className="w-3 h-3 text-emerald-500" />
                                                    ) : (
                                                        <Copy className="w-3 h-3 text-slate-400 opacity-60 group-hover/btn:opacity-100" />
                                                    )}
                                                </button>
                                            ) : (
                                                <span className="text-slate-400">—</span>
                                            )}
                                        </div>

                                        {insurance?.expiry_date && (
                                            <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-100 dark:border-dark-border/60">
                                                <span className="text-slate-400">Expires:</span>
                                                <span className="font-bold text-slate-700 dark:text-slate-300">
                                                    {insurance.expiry_date}
                                                </span>
                                            </div>
                                        )}
                                    </div>

                                    {/* Year-over-Year (YoY) Cost Box */}
                                    <div className="p-2.5 bg-slate-100/70 dark:bg-dark-hover/40 rounded-xl border border-slate-200/60 dark:border-dark-border/40 mb-3">
                                        <div className="flex items-center justify-between text-xs font-bold mb-1">
                                            <span className="text-slate-500 dark:text-dark-muted text-[10px] uppercase tracking-wider">
                                                This Year Paid
                                            </span>
                                            <span className="text-slate-900 dark:text-white font-black text-sm">
                                                ₹{yoy.thisYearPaid.toLocaleString()}
                                            </span>
                                        </div>

                                        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-dark-muted">
                                            <span>Last Year:</span>
                                            {yoy.hasPriorHistory && yoy.lastYearPaid !== null ? (
                                                <div className="flex items-center gap-2">
                                                    <span className="font-bold text-slate-700 dark:text-slate-300">
                                                        ₹{yoy.lastYearPaid.toLocaleString()}
                                                    </span>
                                                    <span className="text-[10px] font-black">
                                                        {yoy.diffAmount !== null && yoy.diffAmount > 0 ? (
                                                            <span className="text-amber-600 dark:text-amber-400 flex items-center">
                                                                <ArrowUpRight className="w-3 h-3" />
                                                                +₹{yoy.diffAmount.toLocaleString()} (+{yoy.diffPercent?.toFixed(1)}%)
                                                            </span>
                                                        ) : yoy.diffAmount !== null && yoy.diffAmount < 0 ? (
                                                            <span className="text-emerald-600 dark:text-emerald-400 flex items-center">
                                                                <ArrowDownRight className="w-3 h-3" />
                                                                −₹{Math.abs(yoy.diffAmount).toLocaleString()} ({yoy.diffPercent?.toFixed(1)}%)
                                                            </span>
                                                        ) : (
                                                            <span className="text-slate-400 flex items-center">
                                                                <Minus className="w-3 h-3" />
                                                                ₹0 diff
                                                            </span>
                                                        )}
                                                    </span>
                                                </div>
                                            ) : (
                                                <span className="text-slate-400 text-[10px] italic">
                                                    No prior year data
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* Card Footer Actions */}
                                <div className="flex items-center justify-between pt-2 border-t border-slate-200/60 dark:border-dark-border/60 gap-1.5">
                                    <div className="flex items-center gap-1">
                                        <button
                                            onClick={() => setRenewingVehicle(v)}
                                            className="px-2.5 py-1 bg-purple-50 dark:bg-purple-950/30 hover:bg-purple-100 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-900/40 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-colors"
                                            title="Log new policy renewal"
                                        >
                                            <RefreshCw className="w-3 h-3" />
                                            Renew
                                        </button>
                                        <button
                                            onClick={() => setHistoryVehicle(v)}
                                            className="px-2 py-1 bg-white dark:bg-dark-card hover:bg-slate-100 dark:hover:bg-dark-hover text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-dark-border rounded-lg text-[11px] font-bold flex items-center gap-1 transition-colors"
                                            title="View all past payments"
                                        >
                                            <History className="w-3 h-3" />
                                            History
                                        </button>
                                    </div>

                                    <div className="flex items-center gap-1">
                                        <button
                                            onClick={() => setEditingVehicle(v)}
                                            className="p-1 text-slate-400 hover:text-blue-500 rounded-lg hover:bg-slate-100 dark:hover:bg-dark-hover transition-colors"
                                            title="Edit vehicle details"
                                        >
                                            <Edit2 className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                            onClick={() => setDeletingVehicleId(v._id)}
                                            className="p-1 text-slate-400 hover:text-red-500 rounded-lg hover:bg-slate-100 dark:hover:bg-dark-hover transition-colors"
                                            title="Delete vehicle"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Modals */}
            <VehicleModal
                isOpen={isAddModalOpen}
                onClose={() => setIsAddModalOpen(false)}
                onSuccess={fetchVehiclesList}
            />

            <VehicleModal
                isOpen={!!editingVehicle}
                vehicle={editingVehicle}
                onClose={() => setEditingVehicle(null)}
                onSuccess={fetchVehiclesList}
            />

            <VehicleRenewalModal
                isOpen={!!renewingVehicle}
                vehicle={renewingVehicle}
                onClose={() => setRenewingVehicle(null)}
                onSuccess={fetchVehiclesList}
            />

            <VehicleHistoryModal
                isOpen={!!historyVehicle}
                vehicle={historyVehicle}
                onClose={() => setHistoryVehicle(null)}
            />

            <ConfirmDialog
                isOpen={!!deletingVehicleId}
                title="Delete Vehicle?"
                message="Are you sure you want to remove this vehicle from your vault? All renewal and payment records for this vehicle will be deleted."
                confirmLabel="Delete"
                variant="danger"
                onConfirm={handleDeleteConfirm}
                onCancel={() => setDeletingVehicleId(null)}
            />
        </div>
    );
};
