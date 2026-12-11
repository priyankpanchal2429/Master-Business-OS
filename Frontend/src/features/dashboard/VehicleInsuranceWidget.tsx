import React, { useState, useEffect, useCallback } from 'react';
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
    markElectricityBillUnpaid,
    deleteElectricityMeter,
    calculateBillStatus,
    getElectricityAlerts
} from './electricity.service';
import { ElectricityMeterRows } from './ElectricityMeterRows';
import { ElectricityHeroAlertBanner } from './ElectricityHeroAlertBanner';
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

const POLICY_TYPE_LABELS: Record<string, string> = {
    COMPREHENSIVE: 'Comprehensive',
    ZERO_DEP: 'Zero Dep',
    THIRD_PARTY: 'Third Party'
};

const formatPolicyTypeLabel = (policyType?: string): string =>
    (policyType && POLICY_TYPE_LABELS[policyType]) || 'Annual Premium';

const parseIsoMidnight = (isoDate?: string): Date | null => {
    if (!isoDate) return null;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
    if (!match) return null;
    const dt = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    dt.setHours(0, 0, 0, 0);
    return Number.isNaN(dt.getTime()) ? null : dt;
};

/**
 * Calculates remaining policy coverage percentage for the visual progress bar.
 */
const getPolicyProgressPercent = (
    startDate: string | undefined,
    expiryDate: string | undefined,
    statusInfo: ReturnType<typeof calculateInsuranceStatus>
): number => {
    if (statusInfo.status === 'NO_POLICY') return 0;
    if (statusInfo.status === 'EXPIRED') return 100;
    if (statusInfo.daysLeft <= 0) return 0;

    const start = parseIsoMidnight(startDate);
    const exp = parseIsoMidnight(expiryDate);
    const totalDays =
        start && exp && exp.getTime() > start.getTime()
            ? Math.max(1, Math.round((exp.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)))
            : 365;

    return Math.max(4, Math.min(100, Math.round((statusInfo.daysLeft / totalDays) * 100)));
};

interface CountdownBannerTheme {
    numberText: string;
    unitText: string;
    sublabel: string;
    bannerClass: string;
    fillClass: string;
    ctaText: string;
    ctaClass: string;
}

const getCountdownBannerTheme = (
    statusInfo: ReturnType<typeof calculateInsuranceStatus>
): CountdownBannerTheme => {
    if (statusInfo.status === 'EXPIRED') {
        const lapsedDays = Math.abs(statusInfo.daysLeft);
        const graceLeft = 90 - lapsedDays;
        return {
            numberText: String(lapsedDays),
            unitText: lapsedDays === 1 ? 'Day Lapsed' : 'Days Lapsed',
            sublabel: graceLeft > 0 ? `${graceLeft}d NCB Grace` : 'Uninsured',
            bannerClass:
                'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300',
            fillClass: 'bg-rose-500',
            ctaText: 'Renew Immediately',
            ctaClass: 'bg-rose-600 hover:bg-rose-500 text-white'
        };
    }

    if (statusInfo.status === 'EXPIRING_SOON') {
        const isToday = statusInfo.daysLeft === 0;
        return {
            numberText: isToday ? 'TODAY' : String(statusInfo.daysLeft),
            unitText: isToday ? 'Expires' : statusInfo.daysLeft === 1 ? 'Day Left' : 'Days Left',
            sublabel: isToday ? 'Renew Immediately' : 'Renew Soon',
            bannerClass:
                'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200',
            fillClass: 'bg-amber-500',
            ctaText: 'Renew Now',
            ctaClass: 'bg-amber-500 hover:bg-amber-400 text-slate-950'
        };
    }

    if (statusInfo.status === 'ACTIVE') {
        return {
            numberText: String(statusInfo.daysLeft),
            unitText: statusInfo.daysLeft === 1 ? 'Day Left' : 'Days Left',
            sublabel: 'Policy Active',
            bannerClass:
                'border-emerald-500/30 bg-emerald-500/[0.08] text-emerald-700 dark:text-emerald-300',
            fillClass: 'bg-emerald-500',
            ctaText: 'Renew Policy',
            ctaClass: 'bg-primary hover:bg-primary-hover text-white'
        };
    }

    return {
        numberText: '—',
        unitText: 'No Policy',
        sublabel: 'Coverage Missing',
        bannerClass:
            'border-slate-300/80 dark:border-dark-border bg-slate-100/80 dark:bg-dark-bg/70 text-slate-700 dark:text-slate-300',
        fillClass: 'bg-slate-400',
        ctaText: 'Add Policy',
        ctaClass: 'bg-primary hover:bg-primary-hover text-white'
    };
};

const VehicleFallbackIcon: React.FC<{ type: string; className?: string }> = ({
    type,
    className,
}) => {
    if (type === 'TEMPO') return <Truck className={className} />;
    if (type === 'BIKE') return <Bike className={className} />;
    return <Car className={className} />;
};

// Insurer logo badge with resilient monogram fallback
const InsurerLogoBadge: React.FC<{ companyName?: string }> = ({ companyName }) => {
    const [imgFailed, setImgFailed] = useState(false);
    const { logoUrl, displayName, initials } = resolveInsurerLogo(companyName);

    if (logoUrl && !imgFailed) {
        return (
            <div className="w-6 h-6 rounded-md p-0.5 bg-white dark:bg-slate-100 border border-slate-200 dark:border-dark-border flex items-center justify-center shrink-0 overflow-hidden">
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
        <div className="w-6 h-6 rounded-md bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200/70 dark:border-blue-800/50 font-black text-[10px] flex items-center justify-center shrink-0">
            {initials}
        </div>
    );
};

// Readable Indian HSRP License Plate pill
const IndianLicensePlate: React.FC<{ registrationNumber: string }> = ({ registrationNumber }) => (
    <div className="inline-flex items-stretch rounded-md overflow-hidden border border-slate-300 dark:border-slate-500 bg-white dark:bg-slate-100 shadow-2xs select-all shrink-0">
        <div className="bg-blue-700 px-1.5 flex items-center justify-center font-black text-white text-[8px] leading-none tracking-tighter">
            IND
        </div>
        <div className="font-black font-mono tracking-wider text-slate-900 px-2 py-0.5 text-xs sm:text-sm">
            {formatIndianPlate(registrationNumber)}
        </div>
    </div>
);

// Compact vehicle preview thumbnail
const VehicleThumbnail: React.FC<{ vehicle: IVehicle }> = ({ vehicle }) => {
    const asset = resolveVehicleAsset(vehicle.nickname, vehicle.vehicle_type);
    const displayTitle = cleanVehicleDisplayName(vehicle.nickname);

    return (
        <div className="relative w-16 h-12 rounded-xl overflow-hidden bg-gradient-to-br from-slate-800 via-zinc-900 to-neutral-950 border border-slate-200/60 dark:border-white/10 shadow-xs shrink-0 transition-transform duration-200 hover:scale-105">
            {asset.imageUrl ? (
                <img
                    src={asset.imageUrl}
                    alt={displayTitle || asset.modelLabel}
                    className={`w-full h-full object-cover ${asset.objectPositionClass || 'object-center'}`}
                />
            ) : (
                <div className="w-full h-full flex items-center justify-center text-slate-400">
                    <VehicleFallbackIcon type={vehicle.vehicle_type} className="w-5 h-5 opacity-60" />
                </div>
            )}
        </div>
    );
};

interface VehicleInsuranceWidgetProps {
    externalMeters?: IElectricityMeter[];
    onExternalMetersRefresh?: () => Promise<void> | void;
}

export const VehicleInsuranceWidget: React.FC<VehicleInsuranceWidgetProps> = ({
    externalMeters,
    onExternalMetersRefresh
}) => {
    const { showToast } = useToast();

    const [vehicles, setVehicles] = useState<IVehicle[]>([]);
    const [internalMeters, setInternalMeters] = useState<IElectricityMeter[]>([]);
    const meters = externalMeters ?? internalMeters;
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

    const isExternallyManaged = externalMeters !== undefined;

    const fetchVehiclesList = useCallback(async (silent = false) => {
        try {
            if (!silent) {
                setLoading(true);
            }
            setLoadError(null);
            const [vehRes, meterRes] = await Promise.allSettled([
                getVehicles(),
                isExternallyManaged ? Promise.resolve(null) : getElectricityMeters()
            ]);

            if (vehRes.status === 'fulfilled') {
                setVehicles(vehRes.value || []);
            } else if (!silent) {
                console.error('Failed to load vehicles', vehRes.reason);
                setLoadError(extractApiErrorMessage(vehRes.reason, 'Unable to load vehicle insurance records.'));
            }

            if (!isExternallyManaged) {
                if (meterRes.status === 'fulfilled' && meterRes.value) {
                    setInternalMeters(meterRes.value);
                } else if (meterRes.status === 'rejected') {
                    console.error('Failed to load electricity meters', meterRes.reason);
                }
            }
        } finally {
            if (!silent) {
                setLoading(false);
            }
        }
    }, [isExternallyManaged]);

    const refreshAllData = useCallback(async () => {
        if (onExternalMetersRefresh) {
            await onExternalMetersRefresh();
        }
        await fetchVehiclesList(true);
    }, [fetchVehiclesList, onExternalMetersRefresh]);

    useEffect(() => {
        void fetchVehiclesList();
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
            await refreshAllData();
        } catch (err: any) {
            showToast(extractApiErrorMessage(err, 'Failed to mark bill paid'), 'error');
        }
    };

    const handleMarkMeterUnpaid = async (meter: IElectricityMeter) => {
        try {
            await markElectricityBillUnpaid(meter._id);
            showToast(`${meter.meter_name} bill reverted to UNPAID`, 'warning');
            await refreshAllData();
        } catch (err: any) {
            showToast(extractApiErrorMessage(err, 'Failed to mark bill unpaid'), 'error');
        }
    };

    const handleDeleteConfirm = async () => {
        if (deletingVehicleId) {
            try {
                await deleteVehicle(deletingVehicleId);
                showToast('Vehicle removed from vault', 'success');
                setDeletingVehicleId(null);
                await refreshAllData();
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
                await refreshAllData();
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
    const unpaidBillsCount = meters.filter(
        m => calculateBillStatus(m.current_bill).status !== 'PAID' && calculateBillStatus(m.current_bill).status !== 'NO_BILL'
    ).length;

    const renderPucPill = (pucExpiryDate?: string) => {
        const puc = calculatePucStatus(pucExpiryDate);
        if (puc.status === 'NONE') return null;

        if (puc.status === 'EXPIRED') {
            return (
                <span className="px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/35 text-[11px] font-bold whitespace-nowrap">
                    {puc.label}
                </span>
            );
        }
        if (puc.status === 'EXPIRING_SOON') {
            return (
                <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/35 text-[11px] font-bold whitespace-nowrap">
                    {puc.label}
                </span>
            );
        }
        return (
            <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 text-[11px] font-bold whitespace-nowrap">
                PUC: {puc.daysLeft}d left
            </span>
        );
    };

    const renderPolicyCopyButton = (policyNumber?: string) => {
        if (!policyNumber) {
            return <span className="text-xs text-slate-400 font-medium">No policy #</span>;
        }
        return (
            <button
                type="button"
                onClick={() => handleCopyPolicy(policyNumber)}
                className="font-mono font-bold text-xs text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 group/btn text-left"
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
            return null;
        }

        return (
            <div className="mt-1 flex items-center justify-end gap-1.5 text-xs font-semibold">
                <span className="text-slate-400 dark:text-dark-muted">
                    Prev: ₹{yoy.lastYearPaid.toLocaleString('en-IN')}
                </span>
                {yoy.diffAmount !== null && yoy.diffAmount > 0 ? (
                    <span className="text-amber-600 dark:text-amber-400 font-bold inline-flex items-center">
                        <ArrowUpRight className="w-3 h-3" />
                        +₹{yoy.diffAmount.toLocaleString('en-IN')}
                    </span>
                ) : yoy.diffAmount !== null && yoy.diffAmount < 0 ? (
                    <span className="text-emerald-600 dark:text-emerald-400 font-bold inline-flex items-center">
                        <ArrowDownRight className="w-3 h-3" />
                        −₹{Math.abs(yoy.diffAmount).toLocaleString('en-IN')}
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

    const renderCompactActions = (
        v: IVehicle,
        ctaText: string,
        ctaClass: string
    ) => {
        const labelPrefix = cleanVehicleDisplayName(v.nickname) || v.registration_number;

        return (
            <div className="flex items-center gap-1.5 shrink-0">
                <button
                    type="button"
                    onClick={() => setHistoryVehicle(v)}
                    aria-label={`View payment history for ${labelPrefix}`}
                    className="p-2 text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-xl hover:bg-slate-100 dark:hover:bg-dark-hover transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
                    title="View all past payments"
                >
                    <History className="w-4 h-4" />
                </button>
                <button
                    type="button"
                    onClick={() => setEditingVehicle(v)}
                    aria-label={`Edit details for ${labelPrefix}`}
                    className="p-2 text-slate-400 hover:text-primary dark:hover:text-blue-400 rounded-xl hover:bg-slate-100 dark:hover:bg-dark-hover transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
                    title="Edit vehicle details"
                >
                    <Edit2 className="w-4 h-4" />
                </button>
                <button
                    type="button"
                    onClick={() => setDeletingVehicleId(v._id)}
                    aria-label={`Delete ${labelPrefix}`}
                    className="p-2 text-slate-400 hover:text-red-500 rounded-xl hover:bg-slate-100 dark:hover:bg-dark-hover transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/60"
                    title="Delete vehicle"
                >
                    <Trash2 className="w-4 h-4" />
                </button>
                <button
                    type="button"
                    onClick={() => setRenewingVehicle(v)}
                    aria-label={`${ctaText} for ${labelPrefix}`}
                    className={`min-h-[34px] px-3.5 py-1.5 rounded-xl text-xs font-bold shadow-xs inline-flex items-center gap-1.5 transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70 ${ctaClass}`}
                    title="Log new policy renewal"
                >
                    <RefreshCw className="w-3.5 h-3.5" />
                    {ctaText}
                </button>
            </div>
        );
    };

    const showVehiclesPane = activeFilter !== 'ELECTRICITY';
    const showElectricityPane = activeFilter !== 'VEHICLES';
    const gridColumnsClass =
        showVehiclesPane && showElectricityPane ? 'grid-cols-1 xl:grid-cols-2' : 'grid-cols-1';

    return (
        <section
            aria-label="Fleet and Utility Bills"
            className="bg-white dark:bg-dark-card rounded-2xl p-3.5 sm:p-4 shadow-sm border border-gray-200/80 dark:border-dark-border mb-6"
        >
            {/* Unified Header Bar */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 mb-3">
                <div className="flex flex-wrap items-center gap-2.5">
                    <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-primary/10 dark:bg-blue-950/50 text-primary dark:text-blue-400 flex items-center justify-center shrink-0">
                            <Shield className="w-4 h-4" />
                        </div>
                        <h3 className="text-gray-900 dark:text-white font-bold text-sm sm:text-base tracking-tight leading-none">
                            Fleet &amp; Utility Bills
                        </h3>
                    </div>

                    <div className="inline-flex p-0.5 rounded-xl bg-slate-100 dark:bg-dark-bg border border-slate-200/70 dark:border-dark-border">
                        {[
                            { id: 'ALL', label: 'Split View' },
                            { id: 'VEHICLES', label: `Vehicles (${vehicles.length})` },
                            { id: 'ELECTRICITY', label: `Electricity (${meters.length})` }
                        ].map(tab => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setActiveFilter(tab.id as any)}
                                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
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

                {/* Status Summary Badges */}
                <div className="flex items-center gap-1.5 flex-wrap">
                    {counts.expiringSoon > 0 && (
                        <span className="px-2.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-900/40 text-[11px] font-bold inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {counts.expiringSoon} Expiring
                        </span>
                    )}

                    {counts.expired > 0 && (
                        <span className="px-2.5 py-0.5 rounded-full bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-900/40 text-[11px] font-bold inline-flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" />
                            {counts.expired} Lapsed
                        </span>
                    )}

                    {counts.active > 0 && (
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900/40 text-[11px] font-bold inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            {counts.active} Active
                        </span>
                    )}

                    {counts.pucUrgent > 0 && (
                        <span className="px-2.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-900/40 text-[11px] font-bold inline-flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" />
                            {counts.pucUrgent} PUC Due
                        </span>
                    )}

                    {unpaidBillsCount > 0 && (
                        <span className="px-2.5 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-900/40 text-[11px] font-bold inline-flex items-center gap-1">
                            <Zap className="w-3 h-3" />
                            {unpaidBillsCount} Bill Due
                        </span>
                    )}
                </div>
            </div>

            {/* Slim Actionable Vehicle Alerts Strip */}
            {!loading && !loadError && complianceAlerts.length > 0 && (
                <div className="mb-3 space-y-1.5">
                    {complianceAlerts.map(alert => {
                        const isCritical = alert.severity === 'CRITICAL';
                        return (
                            <div
                                key={alert.id}
                                className={`px-3 py-1.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 ${
                                    isCritical
                                        ? 'bg-red-500/10 border-red-500/30 text-red-700 dark:text-red-300'
                                        : 'bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300'
                                }`}
                            >
                                <div className="flex items-center gap-1.5 text-xs font-bold">
                                    {isCritical ? (
                                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                    ) : (
                                        <Clock className="w-3.5 h-3.5 shrink-0" />
                                    )}
                                    <span>{alert.message}</span>
                                </div>
                                {alert.kind === 'INSURANCE' ? (
                                    <button
                                        type="button"
                                        onClick={() => setRenewingVehicle(alert.vehicle)}
                                        className={`px-2.5 py-0.5 rounded-lg text-[11px] font-bold shrink-0 transition-colors ${
                                            isCritical
                                                ? 'bg-red-600 hover:bg-red-500 text-white'
                                                : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                                        }`}
                                    >
                                        Renew Now
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={() => setEditingVehicle(alert.vehicle)}
                                        className={`px-2.5 py-0.5 rounded-lg text-[11px] font-bold shrink-0 transition-colors ${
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
                </div>
            )}

            {/* Loading / Error States */}
            {loading ? (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
                    <div className="h-28 bg-slate-100 dark:bg-dark-hover/40 rounded-xl animate-pulse" />
                    <div className="h-28 bg-slate-100 dark:bg-dark-hover/40 rounded-xl animate-pulse" />
                </div>
            ) : loadError ? (
                <div className="p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/40 rounded-xl flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs font-bold text-red-600 dark:text-red-400">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>{loadError}</span>
                    </div>
                    <button
                        type="button"
                        onClick={() => void fetchVehiclesList()}
                        className="px-3 py-1 bg-white dark:bg-dark-card border border-red-200 dark:border-red-900/40 text-red-600 dark:text-red-400 rounded-lg text-xs font-bold hover:bg-red-100/50 transition-colors shrink-0"
                    >
                        Retry
                    </button>
                </div>
            ) : (
                /* Two-Part Side-by-Side Workspace: Left = Fleet Insurance | Right = Electricity Bills */
                <div className={`grid ${gridColumnsClass} gap-3.5 items-start`}>
                    {/* LEFT PART: Fleet Insurance */}
                    {showVehiclesPane && (
                        <div className="rounded-xl border border-gray-200/80 dark:border-dark-border bg-gray-50/60 dark:bg-dark-bg/85 p-3">
                            <div className="flex items-center justify-between gap-2 pb-2 mb-2.5 border-b border-gray-200/70 dark:border-dark-border">
                                <div className="flex items-center gap-2">
                                    <Car className="w-4 h-4 text-primary dark:text-blue-400" />
                                    <h4 className="text-sm font-bold text-gray-900 dark:text-dark-text">
                                        Fleet Insurance ({vehicles.length})
                                    </h4>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setIsAddModalOpen(true)}
                                    className="px-2.5 py-1 bg-primary hover:bg-primary-hover text-white rounded-lg text-xs font-bold shadow-xs transition-all inline-flex items-center gap-1 active:scale-95"
                                >
                                    <Plus className="w-3.5 h-3.5" />
                                    Add Vehicle
                                </button>
                            </div>

                            {vehicles.length === 0 ? (
                                <div className="text-center py-6 px-3 rounded-xl border border-dashed border-slate-200 dark:border-dark-border bg-white/60 dark:bg-dark-card/40">
                                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                                        No vehicles added yet.
                                    </p>
                                    <button
                                        type="button"
                                        onClick={() => setIsAddModalOpen(true)}
                                        className="px-3 py-1 bg-primary/10 text-primary dark:bg-blue-950/40 dark:text-blue-300 rounded-lg text-xs font-bold"
                                    >
                                        + Add Vehicle
                                    </button>
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    {vehicles.map(v => {
                                        const insurance = v.current_insurance;
                                        const statusInfo = calculateInsuranceStatus(
                                            insurance?.expiry_date
                                        );
                                        const yoy = getYoYComparison(v);
                                        const displayTitle = cleanVehicleDisplayName(v.nickname);
                                        const bannerTheme = getCountdownBannerTheme(statusInfo);
                                        const progressPct = getPolicyProgressPercent(
                                            insurance?.start_date,
                                            insurance?.expiry_date,
                                            statusInfo
                                        );

                                        return (
                                            <div
                                                key={v._id}
                                                className="rounded-2xl border border-slate-200/80 dark:border-dark-border bg-white dark:bg-dark-card p-4 space-y-3.5 hover:border-slate-300 dark:hover:border-slate-600 transition-colors shadow-2xs"
                                            >
                                                {/* Row 1: Vehicle Identity + Annual Premium KPI */}
                                                <div className="flex flex-wrap items-start justify-between gap-3">
                                                    <div className="flex items-center gap-3 min-w-0">
                                                        <VehicleThumbnail vehicle={v} />
                                                        <div className="min-w-0 space-y-1.5">
                                                            <h5 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white tracking-tight truncate leading-tight">
                                                                {displayTitle}
                                                            </h5>
                                                            <IndianLicensePlate
                                                                registrationNumber={
                                                                    v.registration_number
                                                                }
                                                            />
                                                        </div>
                                                    </div>

                                                    <div className="text-right shrink-0 ml-auto">
                                                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-dark-muted">
                                                            {formatPolicyTypeLabel(
                                                                insurance?.policy_type
                                                            )}
                                                        </div>
                                                        <div className="mt-0.5 font-['Outfit',sans-serif] text-[28px] sm:text-[30px] font-extrabold tabular-nums text-slate-900 dark:text-white tracking-tight leading-none">
                                                            ₹{yoy.thisYearPaid.toLocaleString('en-IN')}
                                                        </div>
                                                        {renderYoYText(v)}
                                                    </div>
                                                </div>

                                                {/* Row 2: Hero Days Left Countdown Banner */}
                                                <div
                                                    className={`rounded-xl border px-3.5 py-3 flex flex-wrap items-center justify-between gap-3 transition-colors ${bannerTheme.bannerClass}`}
                                                >
                                                    <div className="flex items-baseline gap-2.5 min-w-0">
                                                        <span className="font-['Outfit',sans-serif] text-[28px] sm:text-[32px] font-black tabular-nums leading-none tracking-tight">
                                                            {bannerTheme.numberText}
                                                        </span>
                                                        <div className="flex flex-col leading-tight">
                                                            <span className="text-[11px] font-extrabold uppercase tracking-wider">
                                                                {bannerTheme.unitText}
                                                            </span>
                                                            <span className="text-xs font-semibold opacity-85">
                                                                {bannerTheme.sublabel}
                                                            </span>
                                                        </div>
                                                    </div>

                                                    <div className="flex-1 min-w-[160px] max-w-xs space-y-1.5">
                                                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                                                            <span className="text-slate-800 dark:text-slate-100">
                                                                {statusInfo.status === 'EXPIRED'
                                                                    ? `Expired ${formatReadableDate(
                                                                          insurance?.expiry_date
                                                                      )}`
                                                                    : `Exp: ${formatReadableDate(
                                                                          insurance?.expiry_date
                                                                      )}`}
                                                            </span>
                                                            {renderPucPill(v.puc_expiry_date)}
                                                        </div>
                                                        <div className="h-2 w-full rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                                                            <div
                                                                className={`h-full rounded-full transition-all duration-300 ${bannerTheme.fillClass}`}
                                                                style={{ width: `${progressPct}%` }}
                                                            />
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Row 3: Insurer + Copyable Policy + Action Bar */}
                                                <div className="pt-2.5 border-t border-slate-100 dark:border-dark-border flex flex-wrap items-center justify-between gap-2">
                                                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                                                        <InsurerLogoBadge
                                                            companyName={
                                                                insurance?.insurance_company
                                                            }
                                                        />
                                                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 truncate">
                                                            {insurance?.insurance_company ||
                                                                'Not Recorded'}
                                                        </span>
                                                        <span className="text-[11px] font-medium text-slate-400">
                                                            ·
                                                        </span>
                                                        {renderPolicyCopyButton(
                                                            insurance?.policy_number
                                                        )}
                                                    </div>

                                                    {renderCompactActions(
                                                        v,
                                                        bannerTheme.ctaText,
                                                        bannerTheme.ctaClass
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    )}

                    {/* RIGHT PART: Electricity & Utility Bills */}
                    {showElectricityPane && (
                        <div
                            id="electricity-bills-section"
                            className="rounded-xl border border-gray-200/80 dark:border-dark-border bg-gray-50/60 dark:bg-dark-bg/85 p-3"
                        >
                            <div className="flex items-center justify-between gap-2 pb-2 mb-2.5 border-b border-gray-200/70 dark:border-dark-border">
                                <div className="flex items-center gap-2">
                                    <Zap className="w-4 h-4 text-amber-500" />
                                    <h4 className="text-sm font-bold text-gray-900 dark:text-dark-text">
                                        Electricity Bills ({meters.length})
                                    </h4>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setIsAddMeterOpen(true)}
                                    className="px-2.5 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-lg text-xs font-black shadow-xs transition-all inline-flex items-center gap-1 active:scale-95"
                                >
                                    <Plus className="w-3.5 h-3.5" />
                                    Add Meter
                                </button>
                            </div>

                            {electricityAlerts.length > 0 && (
                                <ElectricityHeroAlertBanner
                                    variant="section"
                                    alerts={electricityAlerts}
                                    onMarkPaid={handleMarkMeterPaid}
                                    onMarkUnpaid={handleMarkMeterUnpaid}
                                    onLogNewBill={setLoggingBillMeter}
                                />
                            )}

                            {meters.length === 0 ? (
                                <div className="text-center py-6 px-3 rounded-xl border border-dashed border-slate-200 dark:border-dark-border bg-white/60 dark:bg-dark-card/40">
                                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                                        No electricity meters added yet.
                                    </p>
                                    <button
                                        type="button"
                                        onClick={() => setIsAddMeterOpen(true)}
                                        className="px-3 py-1 bg-amber-500/15 text-amber-700 dark:text-amber-300 rounded-lg text-xs font-bold"
                                    >
                                        + Add Meter
                                    </button>
                                </div>
                            ) : (
                                <ElectricityMeterRows
                                    meters={meters}
                                    copiedId={copiedPolicyId}
                                    onCopyConsumerNo={c => handleCopyPolicy(c, 'Consumer number')}
                                    onMarkPaid={handleMarkMeterPaid}
                                    onMarkUnpaid={handleMarkMeterUnpaid}
                                    onLogNewBill={setLoggingBillMeter}
                                    onViewHistory={setHistoryMeter}
                                    onEdit={setEditingMeter}
                                    onDelete={setDeletingMeterId}
                                />
                            )}
                        </div>
                    )}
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
                onSuccess={refreshAllData}
            />

            <ElectricityMeterModal
                isOpen={!!editingMeter}
                meter={editingMeter}
                onClose={() => setEditingMeter(null)}
                onSuccess={refreshAllData}
            />

            <LogElectricityBillModal
                isOpen={!!loggingBillMeter}
                meter={loggingBillMeter}
                onClose={() => setLoggingBillMeter(null)}
                onSuccess={refreshAllData}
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
        </section>
    );
};
