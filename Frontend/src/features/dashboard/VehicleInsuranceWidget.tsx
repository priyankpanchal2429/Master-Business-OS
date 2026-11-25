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
import {
    formatIndianPlate,
    cleanVehicleDisplayName,
    resolveVehicleAsset,
    resolveInsurerLogo
} from './vehicleAssets';
import { VehicleModal } from './VehicleModal';
import { VehicleRenewalModal } from './VehicleRenewalModal';
import { VehicleHistoryModal } from './VehicleHistoryModal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { useToast } from '../../components/ui/Toast';

// Helper to format ISO YYYY-MM-DD as readable "20 Nov 2027"
const formatReadableDate = (isoDate?: string): string => {
    if (!isoDate) return '—';
    const [y, m, d] = isoDate.split('-').map(Number);
    if (!y || !m || !d) return isoDate;
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
    });
};

// Insurer logo badge with resilient monogram fallback
const InsurerLogoBadge: React.FC<{ companyName?: string; size?: 'md' | 'lg' }> = ({
    companyName,
    size = 'lg'
}) => {
    const [imgFailed, setImgFailed] = useState(false);
    const { logoUrl, displayName, initials } = resolveInsurerLogo(companyName);

    const dims = size === 'lg' ? 'w-14 h-14 rounded-2xl p-2' : 'w-11 h-11 rounded-xl p-1.5';

    if (logoUrl && !imgFailed) {
        return (
            <div
                className={`${dims} bg-white border border-slate-200/90 dark:border-dark-border shadow-xs flex items-center justify-center shrink-0 overflow-hidden`}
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
            className={`${dims} bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200/70 dark:border-blue-800/50 font-black text-sm flex items-center justify-center shrink-0`}
        >
            {initials}
        </div>
    );
};

// Prominent Indian HSRP License Plate pill
const IndianLicensePlate: React.FC<{ registrationNumber: string; large?: boolean }> = ({
    registrationNumber,
    large = false
}) => (
    <div className="inline-flex items-stretch rounded-lg overflow-hidden border border-slate-300 dark:border-slate-600 bg-white shadow-xs select-all shrink-0">
        <div className="bg-blue-700 px-1.5 flex flex-col items-center justify-center text-[7px] font-black text-white leading-none tracking-tighter">
            <span>IND</span>
        </div>
        <div
            className={`${
                large ? 'px-3 py-1 text-sm' : 'px-2.5 py-0.5 text-xs'
            } font-black font-mono tracking-widest text-slate-900`}
        >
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

    const renderStatusPill = (statusInfo: ReturnType<typeof calculateInsuranceStatus>, large = false) => {
        const sizeClass = large ? 'px-3 py-1 text-xs' : 'px-2.5 py-0.5 text-[11px]';
        if (statusInfo.status === 'ACTIVE') {
            return (
                <span className={`${sizeClass} inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25 font-bold whitespace-nowrap`}>
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    {statusInfo.label}
                </span>
            );
        }
        if (statusInfo.status === 'EXPIRING_SOON') {
            return (
                <span className={`${sizeClass} inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 font-black animate-pulse whitespace-nowrap`}>
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                    {statusInfo.label}
                </span>
            );
        }
        if (statusInfo.status === 'EXPIRED') {
            return (
                <span className={`${sizeClass} inline-flex items-center gap-1.5 rounded-full bg-red-500/15 text-red-600 dark:text-red-400 border border-red-500/30 font-black whitespace-nowrap`}>
                    <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
                    {statusInfo.label}
                </span>
            );
        }
        return (
            <span className={`${sizeClass} inline-flex items-center rounded-full bg-slate-100 dark:bg-dark-hover text-slate-400 font-bold whitespace-nowrap`}>
                No Policy
            </span>
        );
    };

    const renderPolicyCopyButton = (policyNumber?: string, large = false) => {
        if (!policyNumber) {
            return <span className="text-slate-400 font-medium">Not recorded</span>;
        }
        return (
            <button
                onClick={() => handleCopyPolicy(policyNumber)}
                className={`font-mono font-bold text-blue-600 dark:text-blue-400 hover:text-blue-500 dark:hover:text-blue-300 inline-flex items-center gap-2 group/btn transition-colors text-left ${
                    large ? 'text-base sm:text-lg tracking-wide' : 'text-sm tracking-wide'
                }`}
                title="Click to copy policy number"
            >
                <span>{policyNumber}</span>
                {copiedPolicyId === policyNumber ? (
                    <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                ) : (
                    <Copy className="w-4 h-4 text-slate-400 opacity-70 group-hover/btn:opacity-100 shrink-0" />
                )}
            </button>
        );
    };

    const renderYoYLine = (v: IVehicle) => {
        const yoy = getYoYComparison(v);
        if (!yoy.hasPriorHistory || yoy.lastYearPaid === null) {
            return (
                <p className="text-xs font-medium text-slate-400 dark:text-dark-muted">
                    Last Year: <span className="text-slate-500 dark:text-slate-400">No prior record</span>
                </p>
            );
        }

        return (
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                <span className="text-slate-500 dark:text-dark-muted">
                    Last Year:{' '}
                    <span className="text-slate-800 dark:text-slate-200 font-bold">
                        ₹{yoy.lastYearPaid.toLocaleString('en-IN')}
                    </span>
                </span>
                {yoy.diffAmount !== null && yoy.diffAmount > 0 ? (
                    <span className="text-amber-600 dark:text-amber-400 font-bold inline-flex items-center">
                        <ArrowUpRight className="w-3.5 h-3.5" />
                        +₹{yoy.diffAmount.toLocaleString('en-IN')} (+{yoy.diffPercent?.toFixed(1)}%)
                    </span>
                ) : yoy.diffAmount !== null && yoy.diffAmount < 0 ? (
                    <span className="text-emerald-600 dark:text-emerald-400 font-bold inline-flex items-center">
                        <ArrowDownRight className="w-3.5 h-3.5" />
                        −₹{Math.abs(yoy.diffAmount).toLocaleString('en-IN')} ({yoy.diffPercent?.toFixed(1)}%)
                    </span>
                ) : (
                    <span className="text-slate-400 inline-flex items-center">
                        <Minus className="w-3.5 h-3.5" />
                        ₹0 diff
                    </span>
                )}
            </div>
        );
    };

    const renderActionBar = (v: IVehicle) => (
        <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-dark-border/80">
            <div className="flex items-center gap-2">
                <button
                    onClick={() => setRenewingVehicle(v)}
                    className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold shadow-xs shadow-blue-500/20 flex items-center gap-1.5 transition-all active:scale-95"
                    title="Log new policy renewal"
                >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Renew
                </button>
                <button
                    onClick={() => setHistoryVehicle(v)}
                    className="px-3 py-1.5 bg-slate-100 dark:bg-dark-hover hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors"
                    title="View all past payments"
                >
                    <History className="w-3.5 h-3.5" />
                    History
                </button>
            </div>

            <div className="flex items-center gap-1">
                <button
                    onClick={() => setEditingVehicle(v)}
                    className="p-2 text-slate-400 hover:text-blue-500 rounded-xl hover:bg-slate-100 dark:hover:bg-dark-hover transition-colors"
                    title="Edit vehicle details"
                >
                    <Edit2 className="w-4 h-4" />
                </button>
                <button
                    onClick={() => setDeletingVehicleId(v._id)}
                    className="p-2 text-slate-400 hover:text-red-500 rounded-xl hover:bg-slate-100 dark:hover:bg-dark-hover transition-colors"
                    title="Delete vehicle"
                >
                    <Trash2 className="w-4 h-4" />
                </button>
            </div>
        </div>
    );

    const renderStudioImageFrame = (v: IVehicle, heightClass: string) => {
        const Icon = getVehicleIcon(v.vehicle_type);
        const asset = resolveVehicleAsset(v.nickname, v.vehicle_type);
        const displayTitle = cleanVehicleDisplayName(v.nickname);

        return (
            <div
                className={`relative ${heightClass} w-full rounded-2xl overflow-hidden bg-gradient-to-br from-slate-800 via-zinc-900 to-neutral-950 border border-slate-200/30 dark:border-white/5 shrink-0`}
            >
                {asset.imageUrl ? (
                    <img
                        src={asset.imageUrl}
                        alt={displayTitle || asset.modelLabel}
                        style={{ objectPosition: asset.objectPosition || 'center center' }}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-slate-400">
                        <Icon className="w-16 h-16 opacity-35" />
                        <span className="text-[11px] font-bold uppercase tracking-widest opacity-50">
                            {asset.modelLabel}
                        </span>
                    </div>
                )}
            </div>
        );
    };

    const gridLayoutClass =
        vehicles.length === 1
            ? 'grid grid-cols-1 gap-4'
            : vehicles.length === 2
            ? 'grid grid-cols-1 lg:grid-cols-2 gap-6'
            : 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6';

    return (
        <div className="bg-white dark:bg-dark-card rounded-3xl p-6 shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-slate-100 dark:border-dark-card mb-8">
            {/* Widget Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/40 flex items-center justify-center shrink-0">
                        <Shield className="w-5 h-5" />
                    </div>
                    <div>
                        <h3 className="text-zinc-800 dark:text-white font-light text-[22px] tracking-tight leading-none">
                            Vehicle <span className="font-bold">Insurance</span>
                        </h3>
                        <p className="text-xs text-slate-400 dark:text-dark-muted font-medium mt-1">
                            Policy records, expiry countdowns &amp; year-over-year payment ledger
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2.5 flex-wrap">
                    {counts.expiringSoon > 0 && (
                        <span className="px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-900/40 text-xs font-black uppercase tracking-wider flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5" />
                            {counts.expiringSoon} Expiring Soon
                        </span>
                    )}

                    {counts.expired > 0 && (
                        <span className="px-3 py-1 rounded-full bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-900/40 text-xs font-black uppercase tracking-wider flex items-center gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            {counts.expired} Lapsed
                        </span>
                    )}

                    {counts.active > 0 && (
                        <span className="px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900/40 text-xs font-black uppercase tracking-wider flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {counts.active} Active
                        </span>
                    )}

                    <button
                        onClick={() => setIsAddModalOpen(true)}
                        className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold shadow-sm shadow-blue-500/20 transition-all flex items-center gap-1.5 active:scale-95"
                    >
                        <Plus className="w-4 h-4" />
                        Add Vehicle
                    </button>
                </div>
            </div>

            {/* Loading Skeleton */}
            {loading && (
                <div className="h-48 bg-slate-100 dark:bg-dark-hover/40 rounded-2xl animate-pulse" />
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
                        const yoy = getYoYComparison(v);
                        const displayTitle = cleanVehicleDisplayName(v.nickname);
                        const isSingle = vehicles.length === 1;

                        if (isSingle) {
                            // Modern Single-Vehicle Flat Executive Layout (No nested boxes)
                            return (
                                <div
                                    key={v._id}
                                    className="rounded-2xl border border-slate-200/80 dark:border-dark-border bg-slate-50/40 dark:bg-dark-bg/30 p-5 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-0 lg:divide-x divide-slate-200/80 dark:divide-dark-border items-stretch group"
                                >
                                    {/* Zone 1: Clean Studio Car Visual + Big Plate & Model Name */}
                                    <div className="lg:col-span-4 lg:pr-6 flex flex-col justify-between gap-4">
                                        {renderStudioImageFrame(v, 'h-44')}
                                        <div className="flex flex-col items-start gap-2">
                                            <IndianLicensePlate registrationNumber={v.registration_number} large />
                                            <h4 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight leading-snug">
                                                {displayTitle}
                                            </h4>
                                        </div>
                                    </div>

                                    {/* Zone 2: Insurance Provider + Large Policy Number */}
                                    <div className="lg:col-span-3 lg:px-6 flex flex-col justify-between gap-5 py-1">
                                        <div className="space-y-2.5">
                                            <span className="text-[11px] font-bold text-slate-400 dark:text-dark-muted uppercase tracking-wider block">
                                                Insurance Provider
                                            </span>
                                            <div className="flex items-center gap-3.5">
                                                <InsurerLogoBadge companyName={insurance?.insurance_company} size="lg" />
                                                <div className="min-w-0">
                                                    <div className="text-xl font-black text-slate-900 dark:text-white tracking-tight truncate">
                                                        {insurance?.insurance_company || 'Not Recorded'}
                                                    </div>
                                                    <span className="text-xs font-semibold text-slate-400 dark:text-dark-muted capitalize">
                                                        {(insurance?.policy_type || 'Comprehensive').toLowerCase().replace('_', ' ')}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="space-y-1.5">
                                            <span className="text-[11px] font-bold text-slate-400 dark:text-dark-muted uppercase tracking-wider block">
                                                Policy Number
                                            </span>
                                            {renderPolicyCopyButton(insurance?.policy_number, true)}
                                        </div>
                                    </div>

                                    {/* Zone 3: Expiry Hero Date + Status Countdown */}
                                    <div className="lg:col-span-2 lg:px-6 flex flex-col justify-between gap-5 py-1">
                                        <div className="space-y-2.5">
                                            <span className="text-[11px] font-bold text-slate-400 dark:text-dark-muted uppercase tracking-wider block">
                                                Expires On
                                            </span>
                                            <div className="text-2xl sm:text-[26px] font-black text-slate-900 dark:text-white tracking-tight leading-none">
                                                {formatReadableDate(insurance?.expiry_date)}
                                            </div>
                                            <div>{renderStatusPill(statusInfo, true)}</div>
                                        </div>

                                        {v.puc_expiry_date ? (
                                            <div className="space-y-0.5">
                                                <span className="text-[10px] font-bold text-slate-400 dark:text-dark-muted uppercase tracking-wider block">
                                                    PUC Valid Upto
                                                </span>
                                                <span className="text-sm font-bold text-slate-700 dark:text-slate-300">
                                                    {formatReadableDate(v.puc_expiry_date)}
                                                </span>
                                            </div>
                                        ) : (
                                            <div className="text-xs text-slate-400 dark:text-dark-muted font-medium">
                                                {insurance?.notes ? insurance.notes : 'Auto-tracked renewal'}
                                            </div>
                                        )}
                                    </div>

                                    {/* Zone 4: Premium Paid Hero + YoY + Quick Actions */}
                                    <div className="lg:col-span-3 lg:pl-6 flex flex-col justify-between gap-5 py-1">
                                        <div className="space-y-2">
                                            <span className="text-[11px] font-bold text-slate-400 dark:text-dark-muted uppercase tracking-wider block">
                                                This Year Paid
                                            </span>
                                            <div className="text-3xl font-black text-slate-900 dark:text-white tracking-tight leading-none">
                                                ₹{yoy.thisYearPaid.toLocaleString('en-IN')}
                                            </div>
                                            {renderYoYLine(v)}
                                        </div>

                                        {renderActionBar(v)}
                                    </div>
                                </div>
                            );
                        }

                        // Modern 2-Column / 3-Column Bento Card (No nested box clutter)
                        return (
                            <div
                                key={v._id}
                                className="rounded-2xl border border-slate-200/80 dark:border-dark-border bg-slate-50/40 dark:bg-dark-bg/30 p-5 flex flex-col justify-between gap-5 group hover:border-slate-300 dark:hover:border-slate-600 transition-colors"
                            >
                                <div className="space-y-4">
                                    {renderStudioImageFrame(v, 'h-44')}

                                    {/* Title & Plate */}
                                    <div className="flex flex-col items-start gap-2">
                                        <div className="w-full flex items-center justify-between gap-2">
                                            <IndianLicensePlate registrationNumber={v.registration_number} />
                                            {renderStatusPill(statusInfo)}
                                        </div>
                                        <h4 className="text-lg font-black text-slate-900 dark:text-white tracking-tight leading-snug">
                                            {displayTitle}
                                        </h4>
                                    </div>

                                    {/* Insurer & Policy Row */}
                                    <div className="flex items-center justify-between gap-3 py-3 border-y border-slate-200/70 dark:border-dark-border/80">
                                        <div className="flex items-center gap-3 min-w-0">
                                            <InsurerLogoBadge companyName={insurance?.insurance_company} size="md" />
                                            <div className="min-w-0">
                                                <div className="text-sm font-black text-slate-900 dark:text-white truncate">
                                                    {insurance?.insurance_company || 'Not Recorded'}
                                                </div>
                                                {renderPolicyCopyButton(insurance?.policy_number)}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Expiry & Cost Split */}
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <span className="text-[10px] font-bold text-slate-400 dark:text-dark-muted uppercase tracking-wider block mb-0.5">
                                                Expires On
                                            </span>
                                            <div className="text-lg font-black text-slate-900 dark:text-white tracking-tight">
                                                {formatReadableDate(insurance?.expiry_date)}
                                            </div>
                                        </div>
                                        <div>
                                            <span className="text-[10px] font-bold text-slate-400 dark:text-dark-muted uppercase tracking-wider block mb-0.5">
                                                This Year Paid
                                            </span>
                                            <div className="text-xl font-black text-slate-900 dark:text-white tracking-tight">
                                                ₹{yoy.thisYearPaid.toLocaleString('en-IN')}
                                            </div>
                                        </div>
                                    </div>

                                    {renderYoYLine(v)}
                                </div>

                                {renderActionBar(v)}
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
