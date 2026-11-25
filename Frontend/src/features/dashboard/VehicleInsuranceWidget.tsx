import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
    Car,
    Truck,
    Bike,
    Shield,
    Zap,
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
    calculatePucStatus,
    getVehicleComplianceAlerts,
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
import {
    IElectricityMeter,
    getElectricityMeters,
    markElectricityBillPaid,
    deleteElectricityMeter,
    calculateBillStatus,
    getElectricityAlerts
} from './electricity.service';
import { ElectricityMeterRows } from './ElectricityMeterRows';
import { ElectricityMeterModal } from './ElectricityMeterModal';
import { LogElectricityBillModal } from './LogElectricityBillModal';
import { ElectricityBillHistoryModal } from './ElectricityBillHistoryModal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { useToast } from '../../components/ui/Toast';

// Format ISO YYYY-MM-DD as readable "20 Nov 2027"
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

// Insurer logo badge with resilient monogram fallback
const InsurerLogoBadge: React.FC<{ companyName?: string }> = ({ companyName }) => {
    const [imgFailed, setImgFailed] = useState(false);
    const { logoUrl, displayName, initials } = resolveInsurerLogo(companyName);

    if (logoUrl && !imgFailed) {
        return (
            <div className="w-11 h-11 rounded-xl p-1.5 bg-white border border-slate-200/90 dark:border-dark-border shadow-2xs flex items-center justify-center shrink-0 overflow-hidden">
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
        <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200/70 dark:border-blue-800/50 font-black text-xs flex items-center justify-center shrink-0">
            {initials}
        </div>
    );
};

// Prominent Indian HSRP License Plate pill
const IndianLicensePlate: React.FC<{ registrationNumber: string; compact?: boolean }> = ({
    registrationNumber,
    compact = false
}) => (
    <div className="inline-flex items-stretch rounded-lg overflow-hidden border border-slate-300 dark:border-slate-500 bg-white shadow-sm select-all shrink-0">
        <div
            className={`bg-blue-700 flex flex-col items-center justify-center font-black text-white leading-none tracking-tighter ${
                compact ? 'px-1.5 text-[7px]' : 'px-2 text-[9px]'
            }`}
        >
            <span>IND</span>
        </div>
        <div
            className={`font-black font-mono tracking-widest text-slate-900 ${
                compact ? 'px-2.5 py-0.5 text-sm' : 'px-3 py-1 text-base sm:text-lg'
            }`}
        >
            {formatIndianPlate(registrationNumber)}
        </div>
    </div>
);

// Compact 3D-perspective interactive vehicle studio frame
const Vehicle3DShowcaseFrame: React.FC<{ vehicle: IVehicle; sizeClass: string }> = ({
    vehicle,
    sizeClass
}) => {
    const Icon = getVehicleIcon(vehicle.vehicle_type);
    const asset = resolveVehicleAsset(vehicle.nickname, vehicle.vehicle_type);
    const displayTitle = cleanVehicleDisplayName(vehicle.nickname);

    return (
        <motion.div
            whileHover={{ rotateY: 6, rotateX: -3, scale: 1.04 }}
            transition={{ type: 'spring', stiffness: 320, damping: 24 }}
            style={{ transformPerspective: 800 }}
            className={`relative ${sizeClass} rounded-xl overflow-hidden bg-gradient-to-br from-slate-800 via-zinc-900 to-neutral-950 border border-slate-200/40 dark:border-white/10 shadow-sm shrink-0`}
        >
            {/* Subtle top studio spotlight rim */}
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(255,255,255,0.14),transparent_65%)] z-10" />

            {asset.imageUrl ? (
                <img
                    src={asset.imageUrl}
                    alt={displayTitle || asset.modelLabel}
                    style={{ objectPosition: asset.objectPosition || 'center center' }}
                    className="w-full h-full object-cover"
                />
            ) : (
                <div className="w-full h-full flex flex-col items-center justify-center gap-1 text-slate-400">
                    <Icon className="w-9 h-9 opacity-45" />
                    <span className="text-[9px] font-bold uppercase tracking-widest opacity-55">
                        {asset.modelLabel}
                    </span>
                </div>
            )}
        </motion.div>
    );
};

export const VehicleInsuranceWidget: React.FC = () => {
    const { showToast } = useToast();

    const [vehicles, setVehicles] = useState<IVehicle[]>([]);
    const [meters, setMeters] = useState<IElectricityMeter[]>([]);
    const [activeFilter, setActiveFilter] = useState<'ALL' | 'VEHICLES' | 'ELECTRICITY'>('ALL');
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [copiedPolicyId, setCopiedPolicyId] = useState<string | null>(null);

    // Vehicle Modal States
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [editingVehicle, setEditingVehicle] = useState<IVehicle | null>(null);
    const [renewingVehicle, setRenewingVehicle] = useState<IVehicle | null>(null);
    const [historyVehicle, setHistoryVehicle] = useState<IVehicle | null>(null);
    const [deletingVehicleId, setDeletingVehicleId] = useState<string | null>(null);

    // Electricity Modal States
    const [isAddMeterOpen, setIsAddMeterOpen] = useState(false);
    const [editingMeter, setEditingMeter] = useState<IElectricityMeter | null>(null);
    const [loggingBillMeter, setLoggingBillMeter] = useState<IElectricityMeter | null>(null);
    const [historyMeter, setHistoryMeter] = useState<IElectricityMeter | null>(null);
    const [deletingMeterId, setDeletingMeterId] = useState<string | null>(null);

    const fetchVehiclesList = useCallback(async () => {
        try {
            setLoading(true);
            setLoadError(null);
            const [vehRes, meterRes] = await Promise.allSettled([
                getVehicles(),
                getElectricityMeters()
            ]);

            if (vehRes.status === 'fulfilled') {
                setVehicles(vehRes.value || []);
            } else {
                console.error('Failed to load vehicles', vehRes.reason);
                setLoadError(extractApiErrorMessage(vehRes.reason, 'Unable to load vehicle insurance records.'));
            }

            if (meterRes.status === 'fulfilled') {
                setMeters(meterRes.value || []);
            } else {
                console.error('Failed to load electricity meters', meterRes.reason);
            }
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchVehiclesList();
    }, [fetchVehiclesList]);

    const handleCopyPolicy = (text: string, label = 'Policy number') => {
        navigator.clipboard.writeText(text);
        setCopiedPolicyId(text);
        showToast(`${label} copied to clipboard`, 'success');
        setTimeout(() => setCopiedPolicyId(null), 2000);
    };

    const handleMarkMeterPaid = async (meter: IElectricityMeter) => {
        try {
            await markElectricityBillPaid(meter._id);
            showToast(`${meter.meter_name} bill marked as PAID`, 'success');
            fetchVehiclesList();
        } catch (err: any) {
            showToast(extractApiErrorMessage(err, 'Failed to mark bill paid'), 'error');
        }
    };

    const handleDeleteConfirm = async () => {
        if (deletingVehicleId) {
            try {
                await deleteVehicle(deletingVehicleId);
                showToast('Vehicle removed from vault', 'success');
                setDeletingVehicleId(null);
                fetchVehiclesList();
            } catch (err: any) {
                showToast(extractApiErrorMessage(err, 'Failed to delete vehicle'), 'error');
            }
            return;
        }
        if (deletingMeterId) {
            try {
                await deleteElectricityMeter(deletingMeterId);
                showToast('Electricity meter removed', 'success');
                setDeletingMeterId(null);
                fetchVehiclesList();
            } catch (err: any) {
                showToast(extractApiErrorMessage(err, 'Failed to delete electricity meter'), 'error');
            }
        }
    };

    const counts = vehicles.reduce(
        (acc, v) => {
            const status = calculateInsuranceStatus(v.current_insurance?.expiry_date).status;
            if (status === 'ACTIVE') acc.active++;
            else if (status === 'EXPIRING_SOON') acc.expiringSoon++;
            else if (status === 'EXPIRED') acc.expired++;

            const puc = calculatePucStatus(v.puc_expiry_date);
            if (puc.status === 'EXPIRING_SOON' || puc.status === 'EXPIRED') acc.pucUrgent++;
            return acc;
        },
        { active: 0, expiringSoon: 0, expired: 0, pucUrgent: 0 }
    );

    const complianceAlerts = getVehicleComplianceAlerts(vehicles);
    const electricityAlerts = getElectricityAlerts(meters);
    const unpaidBillsCount = meters.filter(m => calculateBillStatus(m.current_bill).status !== 'PAID' && calculateBillStatus(m.current_bill).status !== 'NO_BILL').length;

    const renderPucPill = (pucExpiryDate?: string) => {
        const puc = calculatePucStatus(pucExpiryDate);
        if (puc.status === 'NONE') return null;

        if (puc.status === 'EXPIRED') {
            return (
                <span className="px-2 py-0.5 rounded-full bg-red-500/15 text-red-600 dark:text-red-400 border border-red-500/30 text-[10px] font-black whitespace-nowrap">
                    {puc.label}
                </span>
            );
        }
        if (puc.status === 'EXPIRING_SOON') {
            return (
                <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 text-[10px] font-black animate-pulse whitespace-nowrap">
                    {puc.label}
                </span>
            );
        }
        return (
            <span className="px-2 py-0.5 rounded-full bg-slate-200/70 dark:bg-dark-hover text-slate-600 dark:text-slate-300 text-[10px] font-bold whitespace-nowrap">
                PUC: {formatReadableDate(pucExpiryDate)}
            </span>
        );
    };

    const renderStatusFocusBlock = (
        statusInfo: ReturnType<typeof calculateInsuranceStatus>,
        expiryDate?: string,
        compact = false
    ) => {
        const badgeStyles =
            statusInfo.status === 'ACTIVE'
                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                : statusInfo.status === 'EXPIRING_SOON'
                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/35 animate-pulse'
                : statusInfo.status === 'EXPIRED'
                ? 'bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/35'
                : 'bg-slate-200/70 dark:bg-dark-hover text-slate-500 border-slate-300/60 dark:border-dark-border';

        const dotColor =
            statusInfo.status === 'ACTIVE'
                ? 'bg-emerald-500'
                : statusInfo.status === 'EXPIRING_SOON'
                ? 'bg-amber-500'
                : statusInfo.status === 'EXPIRED'
                ? 'bg-red-500'
                : 'bg-slate-400';

        const statusHeadline =
            statusInfo.status === 'ACTIVE'
                ? `${statusInfo.daysLeft} Days Left`
                : statusInfo.status === 'EXPIRING_SOON'
                ? statusInfo.daysLeft === 0
                    ? 'Expires Today'
                    : `${statusInfo.daysLeft} Days Left`
                : statusInfo.status === 'EXPIRED'
                ? `Lapsed ${Math.abs(statusInfo.daysLeft)}d Ago`
                : 'No Policy';

        const statusTag =
            statusInfo.status === 'ACTIVE'
                ? 'ACTIVE'
                : statusInfo.status === 'EXPIRING_SOON'
                ? 'EXPIRING SOON'
                : statusInfo.status === 'EXPIRED'
                ? 'EXPIRED'
                : 'MISSING';

        const headlineColor =
            statusInfo.status === 'ACTIVE'
                ? 'text-emerald-600 dark:text-emerald-400'
                : statusInfo.status === 'EXPIRING_SOON'
                ? 'text-amber-600 dark:text-amber-400'
                : statusInfo.status === 'EXPIRED'
                ? 'text-red-600 dark:text-red-400'
                : 'text-slate-400';

        return (
            <div className="flex flex-col items-start gap-1">
                <span
                    className={`px-2.5 py-0.5 rounded-full border text-[10px] font-black uppercase tracking-wider inline-flex items-center gap-1.5 ${badgeStyles}`}
                >
                    <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />
                    {statusTag}
                </span>
                <div
                    className={`${
                        compact ? 'text-lg' : 'text-xl sm:text-2xl'
                    } font-black tracking-tight leading-tight ${headlineColor}`}
                >
                    {statusHeadline}
                </div>
                <div className="text-xs font-bold text-slate-500 dark:text-dark-muted">
                    Expires: <span className="text-slate-800 dark:text-slate-200">{formatReadableDate(expiryDate)}</span>
                </div>
            </div>
        );
    };

    const renderPolicyCopyButton = (policyNumber?: string) => {
        if (!policyNumber) {
            return <span className="text-xs text-slate-400 font-medium">Not recorded</span>;
        }
        return (
            <button
                onClick={() => handleCopyPolicy(policyNumber)}
                className="font-mono font-bold text-sm tracking-wide text-blue-600 dark:text-blue-400 hover:text-blue-500 dark:hover:text-blue-300 inline-flex items-center gap-1.5 group/btn transition-colors text-left"
                title="Click to copy policy number"
            >
                <span>{policyNumber}</span>
                {copiedPolicyId === policyNumber ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                ) : (
                    <Copy className="w-3.5 h-3.5 text-slate-400 opacity-70 group-hover/btn:opacity-100 shrink-0" />
                )}
            </button>
        );
    };

    const renderYoYText = (v: IVehicle) => {
        const yoy = getYoYComparison(v);
        if (!yoy.hasPriorHistory || yoy.lastYearPaid === null) {
            return (
                <span className="text-[11px] font-medium text-slate-400 dark:text-dark-muted">
                    Last Yr: No prior data
                </span>
            );
        }

        return (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                <span className="text-slate-400 dark:text-dark-muted">
                    Last Yr:{' '}
                    <span className="text-slate-700 dark:text-slate-300 font-bold">
                        ₹{yoy.lastYearPaid.toLocaleString('en-IN')}
                    </span>
                </span>
                {yoy.diffAmount !== null && yoy.diffAmount > 0 ? (
                    <span className="text-amber-600 dark:text-amber-400 font-bold inline-flex items-center">
                        <ArrowUpRight className="w-3 h-3" />
                        +₹{yoy.diffAmount.toLocaleString('en-IN')} (+{yoy.diffPercent?.toFixed(1)}%)
                    </span>
                ) : yoy.diffAmount !== null && yoy.diffAmount < 0 ? (
                    <span className="text-emerald-600 dark:text-emerald-400 font-bold inline-flex items-center">
                        <ArrowDownRight className="w-3 h-3" />
                        −₹{Math.abs(yoy.diffAmount).toLocaleString('en-IN')} ({yoy.diffPercent?.toFixed(1)}%)
                    </span>
                ) : (
                    <span className="text-slate-400 inline-flex items-center">
                        <Minus className="w-3 h-3" />
                        ₹0
                    </span>
                )}
            </div>
        );
    };

    const renderCompactActions = (v: IVehicle) => (
        <div className="flex items-center gap-1.5 shrink-0">
            <button
                onClick={() => setRenewingVehicle(v)}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-bold shadow-xs shadow-blue-500/20 flex items-center gap-1 transition-all active:scale-95"
                title="Log new policy renewal"
            >
                <RefreshCw className="w-3 h-3" />
                Renew
            </button>
            <button
                onClick={() => setHistoryVehicle(v)}
                className="px-2.5 py-1.5 bg-slate-100 dark:bg-dark-hover hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-700 dark:text-slate-200 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors"
                title="View all past payments"
            >
                <History className="w-3 h-3" />
                History
            </button>
            <button
                onClick={() => setEditingVehicle(v)}
                className="p-1.5 text-slate-400 hover:text-blue-500 rounded-lg hover:bg-slate-100 dark:hover:bg-dark-hover transition-colors"
                title="Edit vehicle details"
            >
                <Edit2 className="w-3.5 h-3.5" />
            </button>
            <button
                onClick={() => setDeletingVehicleId(v._id)}
                className="p-1.5 text-slate-400 hover:text-red-500 rounded-lg hover:bg-slate-100 dark:hover:bg-dark-hover transition-colors"
                title="Delete vehicle"
            >
                <Trash2 className="w-3.5 h-3.5" />
            </button>
        </div>
    );

    const gridLayoutClass =
        vehicles.length === 1
            ? 'grid grid-cols-1 gap-3'
            : vehicles.length === 2
            ? 'grid grid-cols-1 lg:grid-cols-2 gap-4'
            : 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4';

    return (
        <div className="bg-white dark:bg-dark-card rounded-3xl p-4 sm:p-5 shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-slate-100 dark:border-dark-card mb-6">
            {/* Compact Header */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-3.5">
                <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/40 flex items-center justify-center shrink-0">
                            <Shield className="w-4 h-4" />
                        </div>
                        <h3 className="text-zinc-800 dark:text-white font-light text-lg tracking-tight leading-none">
                            Fleet &amp; <span className="font-bold">Utility Bills</span>
                        </h3>
                    </div>

                    {/* Quick Section Filter Pills */}
                    <div className="inline-flex p-0.5 rounded-xl bg-slate-100 dark:bg-dark-bg border border-slate-200/70 dark:border-dark-border">
                        {[
                            { id: 'ALL', label: 'All' },
                            { id: 'VEHICLES', label: `Vehicles (${vehicles.length})` },
                            { id: 'ELECTRICITY', label: `Electricity (${meters.length})` }
                        ].map(tab => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setActiveFilter(tab.id as any)}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                                    activeFilter === tab.id
                                        ? 'bg-white dark:bg-dark-card text-slate-900 dark:text-white shadow-2xs'
                                        : 'text-slate-500 dark:text-dark-muted hover:text-slate-800 dark:hover:text-slate-200'
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                    {counts.expiringSoon > 0 && (
                        <span className="px-2.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-900/40 text-[11px] font-black uppercase tracking-wider flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {counts.expiringSoon} Expiring
                        </span>
                    )}

                    {counts.expired > 0 && (
                        <span className="px-2.5 py-0.5 rounded-full bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-900/40 text-[11px] font-black uppercase tracking-wider flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" />
                            {counts.expired} Lapsed
                        </span>
                    )}

                    {counts.active > 0 && (
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900/40 text-[11px] font-black uppercase tracking-wider flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            {counts.active} Active
                        </span>
                    )}

                    {counts.pucUrgent > 0 && (
                        <span className="px-2.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-900/40 text-[11px] font-black uppercase tracking-wider flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" />
                            {counts.pucUrgent} PUC Due
                        </span>
                    )}

                    {unpaidBillsCount > 0 && (
                        <span className="px-2.5 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/40 text-[11px] font-black uppercase tracking-wider flex items-center gap-1">
                            <Zap className="w-3 h-3" />
                            {unpaidBillsCount} Bill Due
                        </span>
                    )}

                    <button
                        onClick={() => setIsAddModalOpen(true)}
                        className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold shadow-xs shadow-blue-500/20 transition-all flex items-center gap-1 active:scale-95"
                    >
                        <Plus className="w-3.5 h-3.5" />
                        Add Vehicle
                    </button>
                    <button
                        onClick={() => setIsAddMeterOpen(true)}
                        className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-black shadow-xs shadow-amber-500/20 transition-all flex items-center gap-1 active:scale-95"
                    >
                        <Zap className="w-3.5 h-3.5" />
                        Add Meter
                    </button>
                </div>
            </div>

            {/* Actionable Alerts Strip (Vehicle 30d Renewal / NCB Grace / PUC / Unpaid Electric Bills) */}
            {!loading && !loadError && (complianceAlerts.length > 0 || electricityAlerts.length > 0) && (
                <div className="mb-3.5 space-y-2">
                    {complianceAlerts.map(alert => {
                        const isCritical = alert.severity === 'CRITICAL';
                        return (
                            <div
                                key={alert.id}
                                className={`px-3.5 py-2.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                                    isCritical
                                        ? 'bg-red-500/10 border-red-500/30 text-red-700 dark:text-red-300'
                                        : 'bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300'
                                }`}
                            >
                                <div className="flex items-center gap-2 text-xs font-bold">
                                    {isCritical ? (
                                        <AlertTriangle className="w-4 h-4 shrink-0" />
                                    ) : (
                                        <Clock className="w-4 h-4 shrink-0" />
                                    )}
                                    <span>{alert.message}</span>
                                </div>
                                {alert.kind === 'INSURANCE' ? (
                                    <button
                                        onClick={() => setRenewingVehicle(alert.vehicle)}
                                        className={`px-3 py-1 rounded-lg text-[11px] font-black uppercase tracking-wider shrink-0 transition-colors ${
                                            isCritical
                                                ? 'bg-red-600 hover:bg-red-500 text-white'
                                                : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                                        }`}
                                    >
                                        Renew Now
                                    </button>
                                ) : (
                                    <button
                                        onClick={() => setEditingVehicle(alert.vehicle)}
                                        className={`px-3 py-1 rounded-lg text-[11px] font-black uppercase tracking-wider shrink-0 transition-colors ${
                                            isCritical
                                                ? 'bg-red-600 hover:bg-red-500 text-white'
                                                : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                                        }`}
                                    >
                                        Update PUC
                                    </button>
                                )}
                            </div>
                        );
                    })}

                    {electricityAlerts.map(alert => {
                        const isCritical = alert.severity === 'CRITICAL';
                        return (
                            <div
                                key={alert.id}
                                className={`px-3.5 py-2.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                                    isCritical
                                        ? 'bg-red-500/10 border-red-500/30 text-red-700 dark:text-red-300'
                                        : 'bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300'
                                }`}
                            >
                                <div className="flex items-center gap-2 text-xs font-bold">
                                    <Zap className="w-4 h-4 shrink-0" />
                                    <span>{alert.message}</span>
                                </div>
                                <button
                                    onClick={() => handleMarkMeterPaid(alert.meter)}
                                    className={`px-3 py-1 rounded-lg text-[11px] font-black uppercase tracking-wider shrink-0 transition-colors ${
                                        isCritical
                                            ? 'bg-red-600 hover:bg-red-500 text-white'
                                            : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                                    }`}
                                >
                                    Mark Paid
                                </button>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Loading Skeleton */}
            {loading && (
                <div className="h-28 bg-slate-100 dark:bg-dark-hover/40 rounded-2xl animate-pulse" />
            )}

            {/* Error State */}
            {!loading && loadError && (
                <div className="p-3.5 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/40 rounded-2xl flex items-center justify-between gap-3">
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
            {!loading && !loadError && vehicles.length === 0 && meters.length === 0 && (
                <div className="text-center py-8 px-4 border border-dashed border-slate-200 dark:border-dark-border rounded-2xl bg-slate-50/50 dark:bg-dark-bg/40">
                    <Car className="w-8 h-8 text-slate-300 dark:text-zinc-600 mx-auto mb-1.5" />
                    <h4 className="text-sm font-bold text-slate-700 dark:text-slate-300">No Vehicles or Meters Added</h4>
                    <p className="text-xs text-slate-400 dark:text-dark-muted max-w-sm mx-auto mt-1 mb-3">
                        Track vehicle insurance, PUC expiry, and monthly electricity bills in one compact spot.
                    </p>
                    <div className="flex items-center justify-center gap-2">
                        <button
                            onClick={() => setIsAddModalOpen(true)}
                            className="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-all inline-flex items-center gap-1"
                        >
                            <Plus className="w-3.5 h-3.5" />
                            Add Vehicle
                        </button>
                        <button
                            onClick={() => setIsAddMeterOpen(true)}
                            className="px-4 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-black transition-all inline-flex items-center gap-1"
                        >
                            <Zap className="w-3.5 h-3.5" />
                            Add Meter
                        </button>
                    </div>
                </div>
            )}

            {/* Adaptive Compact Vehicles Layout */}
            {!loading && activeFilter !== 'ELECTRICITY' && vehicles.length > 0 && (
                <div className={gridLayoutClass}>
                    {vehicles.map(v => {
                        const insurance = v.current_insurance;
                        const statusInfo = calculateInsuranceStatus(insurance?.expiry_date);
                        const yoy = getYoYComparison(v);
                        const displayTitle = cleanVehicleDisplayName(v.nickname);
                        const isSingle = vehicles.length === 1;

                        if (isSingle) {
                            // Ultra-Compact Single-Row Horizontal Strip (~115px height)
                            return (
                                <div
                                    key={v._id}
                                    className="rounded-2xl border border-slate-200/80 dark:border-dark-border bg-slate-50/50 dark:bg-dark-bg/35 p-3.5 flex flex-col xl:flex-row xl:items-center justify-between gap-4 xl:gap-5 group"
                                >
                                    {/* Zone 1: Side-by-side 3D Car Render + Big Plate & Model Name */}
                                    <div className="flex items-center gap-4 min-w-0 xl:flex-[1.3]">
                                        <Vehicle3DShowcaseFrame vehicle={v} sizeClass="w-36 sm:w-40 h-24" />
                                        <div className="min-w-0 flex flex-col items-start gap-2">
                                            <IndianLicensePlate registrationNumber={v.registration_number} />
                                            <h4 className="text-base sm:text-lg font-black text-slate-900 dark:text-white tracking-tight leading-tight line-clamp-2">
                                                {displayTitle}
                                            </h4>
                                        </div>
                                    </div>

                                    <div className="hidden xl:block w-px h-16 bg-slate-200/80 dark:bg-dark-border shrink-0" />

                                    {/* Zone 2: Insurer Logo + Company + Policy # */}
                                    <div className="flex items-center gap-3 min-w-0 xl:flex-1">
                                        <InsurerLogoBadge companyName={insurance?.insurance_company} />
                                        <div className="min-w-0 flex flex-col gap-0.5">
                                            <div className="flex items-center gap-2">
                                                <span className="text-base font-black text-slate-900 dark:text-white tracking-tight truncate">
                                                    {insurance?.insurance_company || 'Not Recorded'}
                                                </span>
                                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-dark-muted">
                                                    {(insurance?.policy_type || 'Comprehensive').toLowerCase().replace('_', ' ')}
                                                </span>
                                            </div>
                                            {renderPolicyCopyButton(insurance?.policy_number)}
                                        </div>
                                    </div>

                                    <div className="hidden xl:block w-px h-16 bg-slate-200/80 dark:bg-dark-border shrink-0" />

                                    {/* Zone 3: Status & Days Left Focus Block + Optional PUC Pill */}
                                    <div className="shrink-0 flex flex-col items-start gap-1.5">
                                        {renderStatusFocusBlock(statusInfo, insurance?.expiry_date)}
                                        {renderPucPill(v.puc_expiry_date)}
                                    </div>

                                    <div className="hidden xl:block w-px h-16 bg-slate-200/80 dark:bg-dark-border shrink-0" />

                                    {/* Zone 4: Premium Paid Hero + Actions */}
                                    <div className="flex flex-wrap sm:flex-nowrap items-center justify-between xl:justify-end gap-4 shrink-0">
                                        <div className="text-left xl:text-right">
                                            <span className="text-[10px] font-bold text-slate-400 dark:text-dark-muted uppercase tracking-wider block">
                                                This Year Paid
                                            </span>
                                            <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight leading-none my-0.5">
                                                ₹{yoy.thisYearPaid.toLocaleString('en-IN')}
                                            </div>
                                            {renderYoYText(v)}
                                        </div>

                                        {renderCompactActions(v)}
                                    </div>
                                </div>
                            );
                        }

                        // Compact 2-Column / 3-Column Bento Card (Side-by-side header thumbnail)
                        return (
                            <div
                                key={v._id}
                                className="rounded-2xl border border-slate-200/80 dark:border-dark-border bg-slate-50/50 dark:bg-dark-bg/35 p-4 flex flex-col justify-between gap-3.5 group hover:border-slate-300 dark:hover:border-slate-600 transition-colors"
                            >
                                {/* Top Compact Vehicle Row */}
                                <div className="flex items-center gap-3">
                                    <Vehicle3DShowcaseFrame vehicle={v} sizeClass="w-32 h-20" />
                                    <div className="min-w-0 flex-1 flex flex-col items-start gap-1.5">
                                        <div className="w-full flex items-center justify-between gap-2">
                                            <IndianLicensePlate registrationNumber={v.registration_number} compact />
                                        </div>
                                        <h4 className="text-sm sm:text-base font-black text-slate-900 dark:text-white tracking-tight leading-snug line-clamp-2">
                                            {displayTitle}
                                        </h4>
                                    </div>
                                </div>

                                {/* Middle Insurer + Optional PUC Pill */}
                                <div className="flex items-center justify-between gap-2 py-2.5 border-y border-slate-200/70 dark:border-dark-border/70">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <InsurerLogoBadge companyName={insurance?.insurance_company} />
                                        <div className="min-w-0">
                                            <div className="text-sm font-black text-slate-900 dark:text-white truncate">
                                                {insurance?.insurance_company || 'Not Recorded'}
                                            </div>
                                            {renderPolicyCopyButton(insurance?.policy_number)}
                                        </div>
                                    </div>
                                    {renderPucPill(v.puc_expiry_date)}
                                </div>

                                {/* Bottom Status Focus + Premium */}
                                <div className="flex items-end justify-between gap-3">
                                    {renderStatusFocusBlock(statusInfo, insurance?.expiry_date, true)}

                                    <div className="text-right">
                                        <span className="text-[10px] font-bold text-slate-400 dark:text-dark-muted uppercase tracking-wider block">
                                            This Year
                                        </span>
                                        <div className="text-xl font-black text-slate-900 dark:text-white tracking-tight">
                                            ₹{yoy.thisYearPaid.toLocaleString('en-IN')}
                                        </div>
                                        {renderYoYText(v)}
                                    </div>
                                </div>

                                <div className="pt-2 border-t border-slate-200/60 dark:border-dark-border/60 flex justify-end">
                                    {renderCompactActions(v)}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Electricity Empty State (when user clicks Electricity tab directly with 0 meters) */}
            {!loading && !loadError && activeFilter === 'ELECTRICITY' && meters.length === 0 && (
                <div className="text-center py-8 px-4 border border-dashed border-slate-200 dark:border-dark-border rounded-2xl bg-slate-50/50 dark:bg-dark-bg/40">
                    <Zap className="w-8 h-8 text-amber-400/70 mx-auto mb-1.5" />
                    <h4 className="text-sm font-bold text-slate-700 dark:text-slate-300">No Electricity Meters Added</h4>
                    <p className="text-xs text-slate-400 dark:text-dark-muted max-w-sm mx-auto mt-1 mb-3">
                        Add your factory, office, or home consumer numbers to track monthly bills and due dates.
                    </p>
                    <button
                        onClick={() => setIsAddMeterOpen(true)}
                        className="px-4 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-black transition-all inline-flex items-center gap-1"
                    >
                        <Zap className="w-3.5 h-3.5" />
                        Add Electricity Meter
                    </button>
                </div>
            )}

            {/* Electricity Meter Rows */}
            {!loading && activeFilter !== 'VEHICLES' && meters.length > 0 && (
                <div className={activeFilter === 'ALL' && vehicles.length > 0 ? 'mt-3 pt-3 border-t border-slate-200/70 dark:border-dark-border/70' : ''}>
                    <ElectricityMeterRows
                        meters={meters}
                        copiedId={copiedPolicyId}
                        onCopyConsumerNo={c => handleCopyPolicy(c, 'Consumer number')}
                        onMarkPaid={handleMarkMeterPaid}
                        onLogNewBill={setLoggingBillMeter}
                        onViewHistory={setHistoryMeter}
                        onEdit={setEditingMeter}
                        onDelete={setDeletingMeterId}
                    />
                </div>
            )}

            {/* Vehicle Modals */}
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

            {/* Electricity Modals */}
            <ElectricityMeterModal
                isOpen={isAddMeterOpen}
                onClose={() => setIsAddMeterOpen(false)}
                onSuccess={fetchVehiclesList}
            />

            <ElectricityMeterModal
                isOpen={!!editingMeter}
                meter={editingMeter}
                onClose={() => setEditingMeter(null)}
                onSuccess={fetchVehiclesList}
            />

            <LogElectricityBillModal
                isOpen={!!loggingBillMeter}
                meter={loggingBillMeter}
                onClose={() => setLoggingBillMeter(null)}
                onSuccess={fetchVehiclesList}
            />

            <ElectricityBillHistoryModal
                isOpen={!!historyMeter}
                meter={historyMeter}
                onClose={() => setHistoryMeter(null)}
            />

            <ConfirmDialog
                isOpen={!!deletingVehicleId || !!deletingMeterId}
                title={deletingMeterId ? 'Delete Electricity Meter?' : 'Delete Vehicle?'}
                message={
                    deletingMeterId
                        ? 'Are you sure you want to remove this electricity meter? All logged monthly bills for it will be deleted.'
                        : 'Are you sure you want to remove this vehicle from your vault? All renewal and payment records for this vehicle will be deleted.'
                }
                confirmLabel="Delete"
                variant="danger"
                onConfirm={handleDeleteConfirm}
                onCancel={() => {
                    setDeletingVehicleId(null);
                    setDeletingMeterId(null);
                }}
            />
        </div>
    );
};
