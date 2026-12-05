import React from 'react';
import { Icons } from '../../components/Icons';
import {
    DEFAULT_QUOTATION_NOTE,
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

/**
 * Shared visual catalog card for Quotation items (used in both RE Quote Picker and Catalog Tab).
 * Supports 2-column compact mobile layout and flush-left desktop layout with cutout machinery rendering.
 */
const formatCompactCap = (cap: { numberPart: string; unitPart: string }): string =>
    cap.unitPart ? `${cap.numberPart} ${cap.unitPart}` : cap.numberPart;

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
    const displayTitle =
        modelBadge && modelBadge.toLowerCase() !== item.name.trim().toLowerCase()
            ? `${item.name} - ${modelBadge}`
            : item.name;
    const showcaseImageUrl = useTransparentShowcaseImage(item.image_url);

    if (compactCard) {
        const cardTitle = modelBadge || item.name;
        const cardSubtitle =
            modelBadge && modelBadge.toLowerCase() !== item.name.trim().toLowerCase()
                ? item.name
                : extraDescription;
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
                        ? 'border-[#1C47C5] ring-2 ring-blue-500/15'
                        : 'border-slate-200/80 dark:border-dark-border'
                }`}
            >
                <div>
                    {/* Spacious 4:3 Showcase Box adjusted to full machine photo */}
                    <div className="relative aspect-[4/3] w-full bg-gradient-to-b from-white via-[#f3f7fe] to-[#e9f0fb] dark:from-[#262b36] dark:via-[#22252d] dark:to-[#1d2028] border-b border-slate-200/60 dark:border-dark-border p-2 flex items-center justify-center overflow-hidden">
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

                    {/* Clean Minimal Body */}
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
                                <span className="text-[11px] font-bold text-[#1C47C5] dark:text-blue-400 shrink-0">
                                    +{item.gst_rate}%
                                </span>
                            </div>
                        </div>

                        {item.item_type === 'machine' ? (
                            <div className="rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200/75 dark:border-dark-border px-2 py-1.5 space-y-1 text-[11px] font-bold text-slate-700 dark:text-slate-200 tabular-nums">
                                <div className="flex items-start gap-1 min-w-0">
                                    <Icons.ElectricMotor className="w-3.5 h-3.5 text-[#1C47C5] dark:text-blue-400 shrink-0 mt-0.5" />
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

    return (
        <div
            className={`w-full sm:w-[268px] bg-white dark:bg-dark-card rounded-[20px] sm:rounded-[24px] p-2.5 sm:p-3 border flex flex-col justify-between gap-2.5 sm:gap-3 transition-all ${
                isSelected
                    ? 'border-blue-500 ring-2 ring-blue-500/20 shadow-[0_8px_24px_rgba(37,99,235,0.12)] dark:shadow-none'
                    : 'border-slate-200/80 dark:border-dark-border shadow-[0_4px_20px_rgba(15,23,42,0.04)] dark:shadow-none'
            }`}
        >
            <div className="space-y-2.5 sm:space-y-3">
                {/* Top Studio Showcase Box — machine cutout fills frame edge-to-edge */}
                <div className="relative rounded-[14px] sm:rounded-[18px] h-[144px] sm:h-[188px] bg-gradient-to-b from-white via-[#eff4fc] to-[#e6eefb] dark:from-[#262b36] dark:via-[#22252d] dark:to-[#1d2028] border border-slate-200/60 dark:border-dark-border p-1.5 sm:p-2 flex items-center justify-center overflow-hidden">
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
                                    className="w-full h-full object-contain drop-shadow-[0_10px_14px_rgba(15,23,42,0.16)]"
                                />
                            </button>
                        ) : (
                            <div className="w-full h-full flex items-center justify-center overflow-hidden">
                                <img
                                    src={showcaseImageUrl}
                                    alt={displayTitle}
                                    className="w-full h-full object-contain drop-shadow-[0_10px_14px_rgba(15,23,42,0.16)]"
                                />
                            </div>
                        )
                    ) : (
                        <div className="flex flex-col items-center justify-center text-slate-300 dark:text-slate-600">
                            {item.item_type === 'machine' ? (
                                <Icons.Grinder className="w-10 h-10 sm:w-12 sm:h-12" />
                            ) : (
                                <Icons.Tools className="w-9 h-9 sm:w-11 sm:h-11" />
                            )}
                            <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider mt-1">
                                No Photo
                            </span>
                        </div>
                    )}
                </div>

                {/* Title & Separate Spec Boxes */}
                <div className="px-0.5 space-y-2 sm:space-y-2.5">
                    <h3 className="text-[14px] sm:text-[18px] font-extrabold text-slate-900 dark:text-white tracking-tight leading-snug break-words">
                        {displayTitle}
                    </h3>

                    {item.item_type === 'machine' && (
                        <div className="grid grid-cols-1 sm:grid-cols-[0.88fr_1.12fr] gap-1.5 sm:gap-2">
                            {/* Separate Motor Box */}
                            <div className="rounded-xl bg-slate-50 dark:bg-[#1f222a] border border-slate-200/75 dark:border-dark-border px-2 py-1.5 sm:px-2.5 sm:py-2 flex flex-col justify-start gap-1 min-w-0">
                                <span className="inline-flex items-center gap-1 text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                                    <Icons.ElectricMotor className="w-3 h-3 shrink-0" />
                                    <span className="truncate">Motor</span>
                                </span>
                                <div className="leading-none min-w-0">
                                    <p className="text-[13px] sm:text-[14px] font-black text-slate-900 dark:text-white tracking-tight break-words">
                                        {motorSpec.primary}
                                    </p>
                                    {motorSpec.secondary && (
                                        <p className="text-[9px] sm:text-[10px] font-semibold text-slate-500 dark:text-dark-muted mt-0.5">
                                            {motorSpec.secondary}
                                        </p>
                                    )}
                                </div>
                            </div>

                            {/* Separate Capacity Box */}
                            <div className="rounded-xl bg-slate-50 dark:bg-[#1f222a] border border-slate-200/75 dark:border-dark-border px-2 py-1.5 sm:px-2.5 sm:py-2 flex flex-col justify-start gap-1 min-w-0">
                                <span className="inline-flex items-center gap-1 text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                                    <Icons.Grinder className="w-3 h-3 shrink-0" />
                                    <span className="truncate">Capacity</span>
                                </span>
                                <div className="flex sm:flex-col flex-wrap items-center sm:items-start gap-x-2.5 gap-y-1 min-w-0">
                                    <div className="flex items-baseline gap-1 text-slate-900 dark:text-white leading-none min-w-0">
                                        <Icons.Cow className="w-3.5 h-3.5 shrink-0 self-center text-slate-700 dark:text-slate-300" />
                                        <span className="text-[12px] sm:text-[13px] font-black tracking-tight">
                                            {cattleCap.numberPart}
                                        </span>
                                        {cattleCap.unitPart && (
                                            <span className="text-[9px] sm:text-[10px] font-semibold text-slate-500 dark:text-dark-muted">
                                                {cattleCap.unitPart}
                                            </span>
                                        )}
                                    </div>
                                    <div className="flex items-baseline gap-1 text-slate-900 dark:text-white leading-none min-w-0">
                                        <Icons.Chicken className="w-3.5 h-3.5 shrink-0 self-center text-slate-700 dark:text-slate-300" />
                                        <span className="text-[12px] sm:text-[13px] font-black tracking-tight">
                                            {poultryCap.numberPart}
                                        </span>
                                        {poultryCap.unitPart && (
                                            <span className="text-[9px] sm:text-[10px] font-semibold text-slate-500 dark:text-dark-muted">
                                                {poultryCap.unitPart}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {item.item_type === 'machine' && (
                        <div className="flex items-start gap-1 text-[10px] sm:text-[11px] font-semibold text-slate-600 dark:text-dark-muted">
                            <Icons.AlertTriangle className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-500 shrink-0 mt-0.5" />
                            <span className="leading-snug">{DEFAULT_QUOTATION_NOTE}</span>
                        </div>
                    )}

                    {extraDescription && (
                        <p className="text-[11px] sm:text-xs text-slate-500 dark:text-dark-muted whitespace-pre-line leading-snug">
                            {extraDescription}
                        </p>
                    )}
                </div>
            </div>

            {/* Bottom Row: Larger Price Left + Right Action/Meta */}
            <div className="px-0.5 pt-2 border-t border-slate-100 dark:border-dark-border flex items-center justify-between gap-2 sm:gap-4">
                <div className="min-w-0">
                    <p className="text-[19px] sm:text-[26px] font-black text-slate-900 dark:text-white tracking-tight leading-none truncate">
                        ₹{formatInr(item.unit_price)}
                    </p>
                    <p className="text-[10px] sm:text-[11px] font-extrabold text-blue-600 dark:text-blue-400 mt-0.5 sm:mt-1">
                        +{item.gst_rate}% GST
                    </p>
                </div>

                {bottomRightAction && <div className="shrink-0">{bottomRightAction}</div>}
            </div>
        </div>
    );
};
