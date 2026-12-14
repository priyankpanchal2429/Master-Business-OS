import type { ComponentType } from 'react';
import {
    RiBox3Line,
    RiFireLine,
    RiHeartPulseLine,
    RiScales3Line,
    RiSettings3Line,
    RiShieldCheckLine,
    RiShipLine,
} from '@remixicon/react';
import type { ChipColor } from '@/components/base/badges/chip';
import { toDateKey } from '../../utils/dateUtils';
import {
    POLICY_CATEGORY_LABELS,
    type BusinessPolicyCategory,
} from './insurancePolicy.service';
import { calculateInsuranceStatus } from './vehicleInsurance.service';

export type CategoryIconComponent = ComponentType<{
    className?: string;
    'aria-hidden'?: boolean | 'true' | 'false';
}>;

export interface PolicyCategoryMeta {
    id: BusinessPolicyCategory;
    shortLabel: string;
    label: string;
    icon: CategoryIconComponent;
    chipColor: ChipColor;
    activePillClass: string;
    ribbonClass: string;
    progressClass: string;
}

export const POLICY_CATEGORY_META: Record<BusinessPolicyCategory, PolicyCategoryMeta> = {
    FIRE: {
        id: 'FIRE',
        shortLabel: 'Fire',
        label: POLICY_CATEGORY_LABELS.FIRE,
        icon: RiFireLine,
        chipColor: 'orange',
        activePillClass: 'bg-status-orange-background text-status-orange-text border-status-orange-text/25',
        ribbonClass: 'bg-status-orange-text',
        progressClass: 'bg-status-orange-text',
    },
    MACHINERY: {
        id: 'MACHINERY',
        shortLabel: 'Machinery',
        label: POLICY_CATEGORY_LABELS.MACHINERY,
        icon: RiSettings3Line,
        chipColor: 'blue',
        activePillClass: 'bg-status-blue-background text-status-blue-text border-status-blue-text/25',
        ribbonClass: 'bg-status-blue-text',
        progressClass: 'bg-status-blue-text',
    },
    STOCK: {
        id: 'STOCK',
        shortLabel: 'Stock',
        label: POLICY_CATEGORY_LABELS.STOCK,
        icon: RiBox3Line,
        chipColor: 'yellow',
        activePillClass: 'bg-status-yellow-background text-status-yellow-text border-status-yellow-text/25',
        ribbonClass: 'bg-status-yellow-text',
        progressClass: 'bg-status-yellow-text',
    },
    HEALTH: {
        id: 'HEALTH',
        shortLabel: 'Health / WC',
        label: POLICY_CATEGORY_LABELS.HEALTH,
        icon: RiHeartPulseLine,
        chipColor: 'rose',
        activePillClass: 'bg-status-rose-background text-status-rose-text border-status-rose-text/25',
        ribbonClass: 'bg-status-rose-text',
        progressClass: 'bg-status-rose-text',
    },
    MARINE: {
        id: 'MARINE',
        shortLabel: 'Marine',
        label: POLICY_CATEGORY_LABELS.MARINE,
        icon: RiShipLine,
        chipColor: 'cyan',
        activePillClass: 'bg-status-cyan-background text-status-cyan-text border-status-cyan-text/25',
        ribbonClass: 'bg-status-cyan-text',
        progressClass: 'bg-status-cyan-text',
    },
    LIABILITY: {
        id: 'LIABILITY',
        shortLabel: 'Liability',
        label: POLICY_CATEGORY_LABELS.LIABILITY,
        icon: RiScales3Line,
        chipColor: 'purple',
        activePillClass: 'bg-status-purple-background text-status-purple-text border-status-purple-text/25',
        ribbonClass: 'bg-status-purple-text',
        progressClass: 'bg-status-purple-text',
    },
    OTHER: {
        id: 'OTHER',
        shortLabel: 'Other',
        label: POLICY_CATEGORY_LABELS.OTHER,
        icon: RiShieldCheckLine,
        chipColor: 'blue',
        activePillClass: 'bg-status-blue-background text-status-blue-text border-status-blue-text/25',
        ribbonClass: 'bg-status-blue-text',
        progressClass: 'bg-status-blue-text',
    },
};

export const COMMON_INSURERS = [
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
];

export const MODAL_INPUT_CLASS =
    'w-full px-3.5 py-2.5 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500';

/**
 * Format ISO YYYY-MM-DD as readable "20 Nov 2027".
 */
export const formatReadableDate = (isoDate?: string): string => {
    if (!isoDate) return '—';
    const [y, m, d] = isoDate.split('-').map(Number);
    if (!y || !m || !d) return isoDate;
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    });
};

/**
 * Compute an expiry date N years after a YYYY-MM-DD start date in local calendar components.
 */
export const computeYearsLaterDate = (startDateStr: string, years: number): string => {
    try {
        const [y, m, d] = startDateStr.split('-').map(Number);
        if (!y || !m || !d) return '';
        return toDateKey(new Date(y + years, m - 1, d));
    } catch {
        return '';
    }
};

/**
 * Compute default expiry date = +1 year from a YYYY-MM-DD start date in local calendar components.
 */
export const computeNextYearDate = (startDateStr: string): string =>
    computeYearsLaterDate(startDateStr, 1);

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
export const getPolicyProgressPercent = (
    startDate: string | undefined,
    expiryDate: string | undefined,
    statusInfo: ReturnType<typeof calculateInsuranceStatus>,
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

export interface CountdownBannerTheme {
    numberText: string;
    unitText: string;
    sublabel: string;
    bannerClass: string;
    fillClass: string;
    ctaText: string;
    ctaClass: string;
}

export const getCountdownBannerTheme = (
    statusInfo: ReturnType<typeof calculateInsuranceStatus>,
    options?: {
        showNcbGrace?: boolean;
        expiredSublabel?: string;
    },
): CountdownBannerTheme => {
    if (statusInfo.status === 'EXPIRED') {
        const lapsedDays = Math.abs(statusInfo.daysLeft);
        const graceLeft = 90 - lapsedDays;
        const expiredSublabel = options?.showNcbGrace
            ? graceLeft > 0
                ? `${graceLeft}d NCB Grace`
                : 'Uninsured'
            : options?.expiredSublabel || 'Renewal Overdue';

        return {
            numberText: String(lapsedDays),
            unitText: lapsedDays === 1 ? 'Day Lapsed' : 'Days Lapsed',
            sublabel: expiredSublabel,
            bannerClass:
                'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300',
            fillClass: 'bg-rose-500',
            ctaText: 'Renew Immediately',
            ctaClass: 'bg-rose-600 hover:bg-rose-500 text-white',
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
            ctaClass: 'bg-amber-500 hover:bg-amber-400 text-slate-950',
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
            ctaClass: 'bg-primary hover:bg-primary-hover text-white',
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
        ctaClass: 'bg-primary hover:bg-primary-hover text-white',
    };
};
