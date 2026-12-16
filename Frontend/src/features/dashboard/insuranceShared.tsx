import React, { useState } from 'react';
import {
    Check,
    Copy,
    ArrowUpRight,
    ArrowDownRight,
    Minus,
} from 'lucide-react';
import { resolveInsurerLogo } from './vehicleAssets';
import { YoYComparisonResult } from './vehicleInsurance.service';

export const InsurerLogoBadge: React.FC<{ companyName?: string }> = ({ companyName }) => {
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

export const PolicyNumberCopyButton: React.FC<{
    policyNumber?: string;
    copiedId: string | null;
    onCopy: (policyNumber: string) => void;
}> = ({ policyNumber, copiedId, onCopy }) => {
    if (!policyNumber) {
        return <span className="text-xs text-slate-400 font-medium">No policy #</span>;
    }

    return (
        <button
            type="button"
            onClick={() => onCopy(policyNumber)}
            className="font-mono font-bold text-xs text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 group/btn text-left"
            title="Click to copy policy number"
        >
            <span>{policyNumber}</span>
            {copiedId === policyNumber ? (
                <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            ) : (
                <Copy className="w-3.5 h-3.5 text-slate-400 opacity-70 group-hover/btn:opacity-100 shrink-0" />
            )}
        </button>
    );
};

export const YoYComparisonDelta: React.FC<{
    yoy: YoYComparisonResult;
    compact?: boolean;
}> = ({ yoy, compact = false }) => {
    if (!yoy.hasPriorHistory || yoy.lastYearPaid === null) {
        return null;
    }

    return (
        <span
            className={
                compact
                    ? 'inline-flex items-center justify-end gap-1 text-[10.5px] font-semibold tabular-nums'
                    : 'mt-1 flex items-center justify-end gap-1.5 text-xs font-semibold'
            }
        >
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
        </span>
    );
};
