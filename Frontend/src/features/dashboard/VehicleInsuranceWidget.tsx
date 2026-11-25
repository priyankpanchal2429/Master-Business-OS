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
    Minus,
    Calendar
} from 'lucide-react';
import {
    IVehicle,
    getVehicles,
    deleteVehicle,
    calculateInsuranceStatus,
    getYoYComparison,
    extractApiErrorMessage
} from './vehicleInsurance.service';
import {
    formatIndianPlate,
    cleanVehicleDisplayName,
    resolveVehicleAsset,
    resolveInsurerLogo
} from './vehicleAssets';
import { formatToIndianDisplay } from '../../utils/dateUtils';
import { VehicleModal } from './VehicleModal';
import { VehicleRenewalModal } from './VehicleRenewalModal';
import { VehicleHistoryModal } from './VehicleHistoryModal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { useToast } from '../../components/ui/Toast';

// Helper component to render insurer logo with resilient monogram fallback
const InsurerLogoBadge: React.FC<{ companyName?: string; size?: 'sm' | 'md' }> = ({
    companyName,
    size = 'md'
}) => {
    const [imgFailed, setImgFailed] = useState(false);
    const { logoUrl, displayName, initials } = resolveInsurerLogo(companyName);

    const dims = size === 'md' ? 'w-11 h-11 rounded-xl p-1.5' : 'w-9 h-9 rounded-lg p-1';

    if (logoUrl && !imgFailed) {
        return (
            <div
                className={`${dims} bg-white border border-slate-200/90 dark:border-dark-border shadow-2xs flex items-center justify-center shrink-0 overflow-hidden`}
            >
                <img
                    src={logoUrl}
                    alt={displayName}
                    onError={() => setImgFailed(true)}
                    className="w-full h-full object-contain"
                />
            </div>
        );
    }

    return (
        <div
            className={`${dims} bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200/70 dark:border-blue-800/50 font-black text-xs flex items-center justify-center shrink-0`}
        >
            {initials}
        </div>
    );
};

// Reusable Indian HSRP License Plate pill
const IndianLicensePlate: React.FC<{ registrationNumber: string }> = ({ registrationNumber }) => (
    <div className="inline-flex items-stretch rounded-md overflow-hidden border border-slate-300/90 bg-white shadow-sm select-all">
        <div className="bg-blue-700 px-1 flex flex-col items-center justify-center text-[6px] font-black text-white leading-none tracking-tighter">
            <span>IND</span>
        </div>
        <div className="px-2 py-0.5 text-[11px] font-black font-mono tracking-wider text-slate-900">
            {formatIndianPlate(registrationNumber)}
        </div>
    </div>
);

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
            case 'TEMPO':
                return Truck;
            case 'BIKE':
                return Bike;
            default:
                return Car;
        }
    };

    const renderStatusPill = (statusInfo: ReturnType<typeof calculateInsuranceStatus>) => {
        if (statusInfo.status === 'ACTIVE') {
            return (
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900/40 text-[10px] font-bold whitespace-nowrap">
                    {statusInfo.label}
                </span>
            );
        }
        if (statusInfo.status === 'EXPIRING_SOON') {
            return (
                <span className="px-2.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-900/40 text-[10px] font-black animate-pulse whitespace-nowrap">
                    {statusInfo.label}
                </span>
            );
        }
        if (statusInfo.status === 'EXPIRED') {
            return (
                <span className="px-2.5 py-0.5 rounded-full bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-900/40 text-[10px] font-black whitespace-nowrap">
                    {statusInfo.label}
                </span>
            );
        }
        return (
            <span className="px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-dark-hover text-slate-400 text-[10px] font-bold whitespace-nowrap">
                No Policy
            </span>
        );
    };

    const renderYoYBlock = (v: IVehicle) => {
        const yoy = getYoYComparison(v);
        return (
            <div className="p-3 bg-slate-100/80 dark:bg-dark-hover/40 rounded-2xl border border-slate-200/70 dark:border-dark-border/50">
                <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                    <span className="text-slate-500 dark:text-dark-muted text-[10px] uppercase tracking-wider">
                        This Year Paid
                    </span>
                    <span className="text-slate-900 dark:text-white font-black text-base">
                        ₹{yoy.thisYearPaid.toLocaleString('en-IN')}
                    </span>
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-dark-muted pt-1.5 border-t border-slate-200/70 dark:border-dark-border/50">
                    <span>Last Year:</span>
                    {yoy.hasPriorHistory && yoy.lastYearPaid !== null ? (
                        <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-700 dark:text-slate-300">
                                ₹{yoy.lastYearPaid.toLocaleString('en-IN')}
                            </span>
                            <span className="text-[10px] font-black">
                                {yoy.diffAmount !== null && yoy.diffAmount > 0 ? (
                                    <span className="text-amber-600 dark:text-amber-400 flex items-center">
                                        <ArrowUpRight className="w-3 h-3" />
                                        +₹{yoy.diffAmount.toLocaleString('en-IN')} (+{yoy.diffPercent?.toFixed(1)}%)
                                    </span>
                                ) : yoy.diffAmount !== null && yoy.diffAmount < 0 ? (
                                    <span className="text-emerald-600 dark:text-emerald-400 flex items-center">
                                        <ArrowDownRight className="w-3 h-3" />
                                        −₹{Math.abs(yoy.diffAmount).toLocaleString('en-IN')} ({yoy.diffPercent?.toFixed(1)}%)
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
                        <span className="text-slate-400 text-[10px] italic">No prior year data</span>
                    )}
                </div>
            </div>
        );
    };

    const renderActionButtons = (v: IVehicle) => (
        <div className="flex items-center justify-between pt-2.5 border-t border-slate-200/60 dark:border-dark-border/60 gap-1.5">
            <div className="flex items-center gap-1.5">
                <button
                    onClick={() => setRenewingVehicle(v)}
                    className="px-3 py-1.5 bg-purple-50 dark:bg-purple-950/30 hover:bg-purple-100 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-900/40 rounded-xl text-[11px] font-bold flex items-center gap-1 transition-colors"
                    title="Log new policy renewal"
                >
                    <RefreshCw className="w-3 h-3" />
                    Renew
                </button>
                <button
                    onClick={() => setHistoryVehicle(v)}
                    className="px-2.5 py-1.5 bg-white dark:bg-dark-card hover:bg-slate-100 dark:hover:bg-dark-hover text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-dark-border rounded-xl text-[11px] font-bold flex items-center gap-1 transition-colors"
                    title="View all past payments"
                >
                    <History className="w-3 h-3" />
                    History
                </button>
            </div>

            <div className="flex items-center gap-1">
                <button
                    onClick={() => setEditingVehicle(v)}
                    className="p-1.5 text-slate-400 hover:text-blue-500 rounded-xl hover:bg-slate-100 dark:hover:bg-dark-hover transition-colors"
                    title="Edit vehicle details"
                >
                    <Edit2 className="w-3.5 h-3.5" />
                </button>
                <button
                    onClick={() => setDeletingVehicleId(v._id)}
                    className="p-1.5 text-slate-400 hover:text-red-500 rounded-xl hover:bg-slate-100 dark:hover:bg-dark-hover transition-colors"
                    title="Delete vehicle"
                >
                    <Trash2 className="w-3.5 h-3.5" />
                </button>
            </div>
        </div>
    );

    const renderVehicleVisual = (v: IVehicle, heightClass: string) => {
        const Icon = getVehicleIcon(v.vehicle_type);
        const asset = resolveVehicleAsset(v.nickname, v.vehicle_type);
        const displayTitle = cleanVehicleDisplayName(v.nickname);

        return (
            <div
                className={`relative ${heightClass} w-full rounded-2xl overflow-hidden bg-gradient-to-br from-slate-800 via-slate-900 to-zinc-900 border border-slate-200/60 dark:border-dark-border/60 shrink-0`}
            >
                {asset.imageUrl ? (
                    <img
                        src={asset.imageUrl}
                        alt={displayTitle || asset.modelLabel}
                        style={{ objectPosition: asset.objectPosition || 'center center' }}
                        className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                ) : (
                    <div className="absolute inset-0 flex items-center justify-center opacity-20">
                        <Icon className="w-24 h-24 text-white" />
                    </div>
                )}

                {/* Gradient overlay for high contrast plate & model text */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-black/20" />

                {/* Top Badge */}
                <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 rounded-full bg-black/50 backdrop-blur-md text-white/90 text-[9px] font-black uppercase tracking-wider border border-white/15 flex items-center gap-1">
                        <Icon className="w-2.5 h-2.5" />
                        {asset.modelLabel}
                    </span>
                </div>

                {/* Bottom Overlay: HSRP Plate + Model Name */}
                <div className="absolute bottom-3 left-3 right-3 flex flex-col items-start gap-1.5">
                    <IndianLicensePlate registrationNumber={v.registration_number} />
                    <div className="text-xs sm:text-sm font-bold text-white tracking-tight truncate w-full drop-shadow-sm">
                        {displayTitle}
                    </div>
                </div>
            </div>
        );
    };

    const gridLayoutClass =
        vehicles.length === 1
            ? 'grid grid-cols-1 gap-4'
            : vehicles.length === 2
            ? 'grid grid-cols-1 lg:grid-cols-2 gap-5'
            : 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5';

    return (
        <div className="bg-white dark:bg-dark-card rounded-3xl p-6 shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-slate-100 dark:border-dark-card mb-8">
            {/* Widget Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
                <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/40 flex items-center justify-center shrink-0">
                        <Shield className="w-5 h-5" />
                    </div>
                    <div>
                        <h3 className="text-zinc-800 dark:text-white font-light text-[22px] tracking-tight leading-none">
                            Vehicle <span className="font-bold">Insurance</span>
                        </h3>
                        <p className="text-[12px] text-slate-400 dark:text-dark-muted font-medium mt-1">
                            Policy records, expiry countdowns &amp; year-over-year payment ledger
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2.5 flex-wrap">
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
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                    <div className="h-48 bg-slate-100 dark:bg-dark-hover/40 rounded-2xl animate-pulse lg:col-span-3" />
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

            {/* Adaptive Vehicles Showcase */}
            {!loading && vehicles.length > 0 && (
                <div className={gridLayoutClass}>
                    {vehicles.map(v => {
                        const insurance = v.current_insurance;
                        const statusInfo = calculateInsuranceStatus(insurance?.expiry_date);
                        const isSingle = vehicles.length === 1;

                        if (isSingle) {
                            // Full-width 3-zone Horizontal Showcase Card (zero wasted side space)
                            return (
                                <div
                                    key={v._id}
                                    className="bg-slate-50/80 dark:bg-dark-bg/60 border border-slate-200/80 dark:border-dark-border/80 rounded-2xl p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch group"
                                >
                                    {/* Zone 1: Vehicle Photo & HSRP Plate */}
                                    <div className="lg:col-span-4 flex">
                                        {renderVehicleVisual(v, 'min-h-[195px] h-full')}
                                    </div>

                                    {/* Zone 2: Insurer Logo & Policy Details */}
                                    <div className="lg:col-span-4 bg-white dark:bg-dark-card rounded-2xl p-4 border border-slate-100 dark:border-dark-border shadow-2xs flex flex-col justify-between gap-3">
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="flex items-center gap-3 min-w-0">
                                                <InsurerLogoBadge companyName={insurance?.insurance_company} size="md" />
                                                <div className="min-w-0">
                                                    <span className="text-[10px] font-bold text-slate-400 dark:text-dark-muted uppercase tracking-wider block">
                                                        Insurance Provider
                                                    </span>
                                                    <div className="text-sm font-black text-slate-900 dark:text-white truncate">
                                                        {insurance?.insurance_company || 'Not Recorded'}
                                                    </div>
                                                </div>
                                            </div>
                                            {renderStatusPill(statusInfo)}
                                        </div>

                                        <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-dark-border/60 text-xs">
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="text-slate-400 font-bold text-[11px] uppercase tracking-wider">
                                                    Policy #
                                                </span>
                                                {insurance?.policy_number ? (
                                                    <button
                                                        onClick={() => handleCopyPolicy(insurance.policy_number)}
                                                        className="font-mono font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1.5 group/btn"
                                                        title="Click to copy policy number"
                                                    >
                                                        <span>{insurance.policy_number}</span>
                                                        {copiedPolicyId === insurance.policy_number ? (
                                                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                                                        ) : (
                                                            <Copy className="w-3.5 h-3.5 text-slate-400 opacity-70 group-hover/btn:opacity-100" />
                                                        )}
                                                    </button>
                                                ) : (
                                                    <span className="text-slate-400">—</span>
                                                )}
                                            </div>

                                            <div className="flex items-center justify-between gap-2">
                                                <span className="text-slate-400 font-bold text-[11px] uppercase tracking-wider flex items-center gap-1">
                                                    <Calendar className="w-3 h-3" />
                                                    Expires On
                                                </span>
                                                <span className="font-black text-slate-800 dark:text-slate-200">
                                                    {insurance?.expiry_date ? formatToIndianDisplay(insurance.expiry_date) : '—'}
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Zone 3: YoY Premium Breakdown & Actions */}
                                    <div className="lg:col-span-4 bg-white dark:bg-dark-card rounded-2xl p-4 border border-slate-100 dark:border-dark-border shadow-2xs flex flex-col justify-between gap-3">
                                        {renderYoYBlock(v)}
                                        {renderActionButtons(v)}
                                    </div>
                                </div>
                            );
                        }

                        // Multi-Vehicle Adaptive Card (2-col or 3-col grid)
                        return (
                            <div
                                key={v._id}
                                className="bg-slate-50/80 dark:bg-dark-bg/60 border border-slate-200/80 dark:border-dark-border/80 rounded-2xl p-4 flex flex-col justify-between hover:border-slate-300 dark:hover:border-dark-border transition-all group gap-3"
                            >
                                <div className="space-y-3">
                                    {renderVehicleVisual(v, 'h-40')}

                                    {/* Policy & Insurer Card */}
                                    <div className="p-3 bg-white dark:bg-dark-card rounded-xl border border-slate-100 dark:border-dark-border space-y-2 shadow-2xs">
                                        <div className="flex items-center justify-between gap-2">
                                            <div className="flex items-center gap-2.5 min-w-0">
                                                <InsurerLogoBadge companyName={insurance?.insurance_company} size="sm" />
                                                <span className="font-bold text-slate-800 dark:text-slate-200 text-xs truncate">
                                                    {insurance?.insurance_company || 'Not Recorded'}
                                                </span>
                                            </div>
                                            {renderStatusPill(statusInfo)}
                                        </div>

                                        <div className="flex items-center justify-between text-xs pt-1.5 border-t border-slate-100 dark:border-dark-border/60">
                                            <span className="text-slate-400 dark:text-dark-muted font-bold text-[10px] uppercase tracking-wider">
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
                                            <div className="flex items-center justify-between text-[11px]">
                                                <span className="text-slate-400">Expires:</span>
                                                <span className="font-bold text-slate-700 dark:text-slate-300">
                                                    {formatToIndianDisplay(insurance.expiry_date)}
                                                </span>
                                            </div>
                                        )}
                                    </div>

                                    {renderYoYBlock(v)}
                                </div>

                                {renderActionButtons(v)}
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
