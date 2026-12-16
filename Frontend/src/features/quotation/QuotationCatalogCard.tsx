import React from 'react';
import { Icons } from '../../components/Icons';
import {
    filterNonDuplicateDescription,
    formatInr,
    QuotationCatalogItem,
    splitCapacityMetric,
    splitMotorSpec,
} from './quotation.types';
import { useTransparentShowcaseImage } from './useTransparentShowcaseImage';

interface QuotationCatalogCardProps {
    item: QuotationCatalogItem;
    isSelected?: boolean;
    compactCard?: boolean;
    extraTopLeftBadges?: React.ReactNode;
    topRightActions?: React.ReactNode;
    bottomRightAction?: React.ReactNode;
    onZoomImage?: (img: { url: string; title: string }) => void;
}

const formatCompactCap = (cap: { numberPart: string; unitPart: string }): string =>
    cap.unitPart ? `${cap.numberPart} ${cap.unitPart}` : cap.numberPart;

/**
 * Shared visual catalog card for Quotation items:
 * - Compact 2-column mobile picker layout when `compactCard` is true.
 * - Full-width MasterOS responsive card with Option 1 (3-column Motor | Cattle | Poultry strip) on desktop.
 */
export const QuotationCatalogCard: React.FC<QuotationCatalogCardProps> = ({
    item,
    isSelected = false,
    compactCard = false,
    extraTopLeftBadges,
    topRightActions,
    bottomRightAction,
    onZoomImage,
}) => {
    const motorSpec = splitMotorSpec(item.motor_need);
    const cattleCap = splitCapacityMetric(item.capacity_cattle);
    const poultryCap = splitCapacityMetric(item.capacity_poultry);
    const extraDescription = filterNonDuplicateDescription(item.description);
    const modelBadge = (item.model_number || '').trim();
    const showDistinctModel =
        Boolean(modelBadge) && modelBadge.toLowerCase() !== item.name.trim().toLowerCase();
    const displayTitle = showDistinctModel ? `${item.name} - ${modelBadge}` : item.name;
    const showcaseImageUrl = useTransparentShowcaseImage(item.image_url);

    if (compactCard) {
        const cardTitle = modelBadge || item.name;
        const cardSubtitle = showDistinctModel ? item.name : extraDescription;
        const cattleText = formatCompactCap(cattleCap);
        const poultryText = formatCompactCap(poultryCap);
        const isSharedDescriptiveCapacity =
            cattleText !== '-' &&
            cattleText.toLowerCase() === poultryText.toLowerCase() &&
            !/^\d/.test(cattleText);

        return (
            <div
                className={`w-full sm:w-[240px] bg-white dark:bg-dark-card rounded-2xl border overflow-hidden flex flex-col justify-between transition-all shadow-2xs ${
                    isSelected
                        ? 'border-primary ring-2 ring-blue-500/15'
                        : 'border-slate-200/80 dark:border-dark-border'
                }`}
            >
                <div>
                    <div className="relative aspect-[4/3] w-full bg-gradient-to-b from-showcase-from via-showcase-via to-showcase-to border-b border-slate-200/60 dark:border-dark-border p-2 flex items-center justify-center overflow-hidden">
                        {extraTopLeftBadges && (
                            <div className="absolute top-2 left-2 z-10 flex items-center gap-1">
                                {extraTopLeftBadges}
                            </div>
                        )}
                        {topRightActions && (
                            <div className="absolute top-2 right-2 z-10 flex items-center gap-1">
                                {topRightActions}
                            </div>
                        )}
                        {showcaseImageUrl ? (
                            onZoomImage ? (
                                <button
                                    type="button"
                                    onClick={() => onZoomImage({ url: showcaseImageUrl, title: displayTitle })}
                                    className="w-full h-full flex items-center justify-center overflow-hidden"
                                    title="Tap to zoom photo"
                                >
                                    <img
                                        src={showcaseImageUrl}
                                        alt={displayTitle}
                                        className="w-full h-full object-contain drop-shadow-[0_6px_12px_rgba(15,23,42,0.14)]"
                                    />
                                </button>
                            ) : (
                                <img
                                    src={showcaseImageUrl}
                                    alt={displayTitle}
                                    className="w-full h-full object-contain drop-shadow-[0_6px_12px_rgba(15,23,42,0.14)]"
                                />
                            )
                        ) : (
                            <div className="flex flex-col items-center justify-center text-slate-300 dark:text-slate-600">
                                {item.item_type === 'machine' ? (
                                    <Icons.Grinder className="w-10 h-10" />
                                ) : (
                                    <Icons.Tools className="w-8 h-8" />
                                )}
                            </div>
                        )}
                    </div>

                    <div className="p-2.5 space-y-2">
                        <div>
                            <div className="flex items-baseline justify-between gap-1">
                                <h3 className="text-sm font-black text-slate-900 dark:text-white tracking-tight truncate">
                                    {cardTitle}
                                </h3>
                                <span className="text-xs font-black tabular-nums text-slate-900 dark:text-white shrink-0">
                                    ₹{formatInr(item.unit_price)}
                                </span>
                            </div>
                            <div className="flex items-center justify-between gap-1 mt-0.5">
                                <span className="text-[11px] font-medium text-slate-500 dark:text-dark-muted truncate">
                                    {cardSubtitle || (item.item_type === 'machine' ? 'Machine' : 'Accessory')}
                                </span>
                                <span className="text-[11px] font-bold text-primary dark:text-blue-400 shrink-0">
                                    +{item.gst_rate}%
                                </span>
                            </div>
                        </div>

                        {item.item_type === 'machine' ? (
                            <div className="rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200/75 dark:border-dark-border px-2 py-1.5 space-y-1 text-[11px] font-bold text-slate-700 dark:text-slate-200 tabular-nums">
                                <div className="flex items-start gap-1 min-w-0">
                                    <Icons.ElectricMotor className="w-3.5 h-3.5 text-primary dark:text-blue-400 shrink-0 mt-0.5" />
                                    <span className="min-w-0 leading-tight break-words">
                                        {motorSpec.primary}
                                        {motorSpec.secondary ? ` · ${motorSpec.secondary}` : ''}
                                    </span>
                                </div>
                                {isSharedDescriptiveCapacity ? (
                                    <div
                                        className="flex items-center gap-1 min-w-0"
                                        title="Cattle & Poultry Feed Capacity"
                                    >
                                        <Icons.Cow className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                                        <Icons.Chicken className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                                        <span className="truncate">{cattleText}</span>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-2 gap-1">
                                        <span
                                            className="flex items-center gap-1 min-w-0"
                                            title="Cattle Feed Capacity"
                                        >
                                            <Icons.Cow className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                                            <span className="truncate">{cattleText}</span>
                                        </span>
                                        <span
                                            className="flex items-center gap-1 min-w-0"
                                            title="Poultry Feed Capacity"
                                        >
                                            <Icons.Chicken className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                                            <span className="truncate">{poultryText}</span>
                                        </span>
                                    </div>
                                )}
                            </div>
                        ) : (
                            extraDescription && (
                                <div className="rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200/75 dark:border-dark-border px-2 py-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 truncate">
                                    {extraDescription}
                                </div>
                            )
                        )}
                    </div>
                </div>

                {bottomRightAction && <div className="px-2.5 pb-2.5">{bottomRightAction}</div>}
            </div>
        );
    }

    const isMachine = item.item_type === 'machine';
    const footSubMeta = isMachine
        ? item.grinder_nets_included?.trim()
            ? `+${item.gst_rate}% GST · ${item.grinder_nets_included.trim()}`
            : `+${item.gst_rate}% GST`
        : `+${item.gst_rate}% GST · ${item.machine_category || 'General'}`;

    return (
        <div
            className={`w-full bg-white dark:bg-dark-card rounded-2xl border overflow-hidden flex flex-col justify-between transition-all shadow-2xs ${
                isSelected
                    ? 'border-primary ring-2 ring-primary/15'
                    : 'border-slate-200/80 dark:border-dark-border hover:border-slate-300 dark:hover:border-slate-600'
            }`}
        >
            <div>
                {/* Showcase Stage */}
                <div className="relative h-36 sm:h-40 w-full bg-gradient-to-b from-showcase-from via-showcase-via to-showcase-to border-b border-slate-200/70 dark:border-dark-border p-2.5 flex items-center justify-center overflow-hidden">
                    <div className="absolute top-2.5 left-2.5 z-10 flex items-center gap-1">
                        {extraTopLeftBadges || (
                            <span
                                className={`px-2 py-0.5 rounded-md text-[10.5px] font-bold border ${
                                    isMachine
                                        ? 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30'
                                        : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
                                }`}
                            >
                                {isMachine ? 'Machine' : 'Accessory'}
                            </span>
                        )}
                    </div>

                    {topRightActions && (
                        <div className="absolute top-2.5 right-2.5 z-10 flex items-center gap-1">
                            {topRightActions}
                        </div>
                    )}

                    {showcaseImageUrl ? (
                        onZoomImage ? (
                            <button
                                type="button"
                                onClick={() => onZoomImage({ url: showcaseImageUrl, title: displayTitle })}
                                className="w-full h-full flex items-center justify-center overflow-hidden"
                                title="Click to zoom photo"
                            >
                                <img
                                    src={showcaseImageUrl}
                                    alt={displayTitle}
                                    className="max-h-full max-w-full object-contain drop-shadow-[0_8px_14px_rgba(15,23,42,0.14)]"
                                />
                            </button>
                        ) : (
                            <img
                                src={showcaseImageUrl}
                                alt={displayTitle}
                                className="max-h-full max-w-full object-contain drop-shadow-[0_8px_14px_rgba(15,23,42,0.14)]"
                            />
                        )
                    ) : (
                        <div className="flex flex-col items-center justify-center text-slate-300 dark:text-slate-600">
                            {isMachine ? (
                                <Icons.Grinder className="w-10 h-10" />
                            ) : (
                                <Icons.Tools className="w-9 h-9" />
                            )}
                            <span className="text-[10px] font-semibold mt-1">No photo</span>
                        </div>
                    )}
                </div>

                {/* Card Body */}
                <div className="p-3 space-y-2">
                    <div className="flex items-start justify-between gap-1.5">
                        <h3 className="text-[13px] sm:text-sm font-extrabold text-slate-900 dark:text-white leading-snug line-clamp-2">
                            {item.name}
                        </h3>
                        {showDistinctModel && (
                            <span className="font-mono text-[10.5px] font-semibold text-slate-600 dark:text-dark-muted bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-md px-1.5 py-0.5 shrink-0">
                                {modelBadge}
                            </span>
                        )}
                    </div>

                    {/* Option 1: 3-Column Equal Metric Bar (Motor | Cattle | Poultry) */}
                    {isMachine && (
                        <div className="grid grid-cols-3 border border-slate-200 dark:border-dark-border rounded-xl bg-slate-50 dark:bg-dark-bg divide-x divide-slate-200 dark:divide-dark-border overflow-hidden">
                            <div className="px-1.5 py-1.5 min-w-0">
                                <span className="block text-[10px] font-semibold text-slate-500 dark:text-dark-muted">
                                    Motor
                                </span>
                                <span
                                    className="block text-[11px] font-extrabold text-slate-900 dark:text-white tabular-nums truncate mt-0.5"
                                    title={item.motor_need || undefined}
                                >
                                    {motorSpec.primary}
                                </span>
                                {motorSpec.secondary && (
                                    <span className="block text-[10px] font-medium text-slate-500 dark:text-dark-muted truncate">
                                        {motorSpec.secondary}
                                    </span>
                                )}
                            </div>

                            <div className="px-1.5 py-1.5 min-w-0">
                                <span className="block text-[10px] font-semibold text-slate-500 dark:text-dark-muted">
                                    Cattle
                                </span>
                                <span
                                    className="block text-[11px] font-extrabold text-slate-900 dark:text-white tabular-nums truncate mt-0.5"
                                    title={item.capacity_cattle || undefined}
                                >
                                    {cattleCap.numberPart}
                                </span>
                                {cattleCap.unitPart && (
                                    <span className="block text-[10px] font-medium text-slate-500 dark:text-dark-muted truncate">
                                        {cattleCap.unitPart}
                                    </span>
                                )}
                            </div>

                            <div className="px-1.5 py-1.5 min-w-0">
                                <span className="block text-[10px] font-semibold text-slate-500 dark:text-dark-muted">
                                    Poultry
                                </span>
                                <span
                                    className="block text-[11px] font-extrabold text-slate-900 dark:text-white tabular-nums truncate mt-0.5"
                                    title={item.capacity_poultry || undefined}
                                >
                                    {poultryCap.numberPart}
                                </span>
                                {poultryCap.unitPart && (
                                    <span className="block text-[10px] font-medium text-slate-500 dark:text-dark-muted truncate">
                                        {poultryCap.unitPart}
                                    </span>
                                )}
                            </div>
                        </div>
                    )}

                    {extraDescription && (
                        <p className="text-[11.5px] text-slate-500 dark:text-dark-muted line-clamp-2 leading-relaxed">
                            {extraDescription}
                        </p>
                    )}
                </div>
            </div>

            {/* Price & Action Footer */}
            <div className="px-2.5 xl:px-3 py-2 border-t border-slate-100 dark:border-dark-border bg-slate-50/70 dark:bg-dark-bg/60 flex items-center justify-between gap-1.5">
                <div className="min-w-0">
                    <p className="text-sm xl:text-base font-black text-slate-900 dark:text-white tabular-nums leading-none whitespace-nowrap">
                        ₹{formatInr(item.unit_price)}
                    </p>
                    <p className="text-[10px] font-bold text-primary dark:text-blue-400 mt-1 truncate">
                        {footSubMeta}
                    </p>
                </div>

                {bottomRightAction && <div className="shrink-0">{bottomRightAction}</div>}
            </div>
        </div>
    );
};
