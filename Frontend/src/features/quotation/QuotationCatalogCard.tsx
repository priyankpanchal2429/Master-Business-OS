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

interface QuotationCatalogCardProps {
    item: QuotationCatalogItem;
    isSelected?: boolean;
    extraTopLeftBadges?: React.ReactNode;
    topRightActions?: React.ReactNode;
    bottomRightAction?: React.ReactNode;
    onZoomImage?: (img: { url: string; title: string }) => void;
}

/**
 * Shared visual catalog card for Quotation items (used in both RE Quote Picker and Catalog Tab).
 * Maintains a compact 272px studio layout with separate Motor and Capacity spec boxes.
 */
export const QuotationCatalogCard: React.FC<QuotationCatalogCardProps> = ({
    item,
    isSelected = false,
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
    const zoomTitle = modelBadge ? `${item.name} (${modelBadge})` : item.name;

    return (
        <div
            className={`w-full max-w-[272px] bg-white dark:bg-dark-card rounded-[24px] p-3 border flex flex-col justify-between gap-3 transition-all ${
                isSelected
                    ? 'border-blue-500 ring-2 ring-blue-500/20 shadow-[0_12px_32px_rgba(37,99,235,0.12)] dark:shadow-none'
                    : 'border-slate-200/80 dark:border-dark-border shadow-[0_10px_28px_rgba(15,23,42,0.06)] dark:shadow-none'
            }`}
        >
            <div className="space-y-3">
                {/* Top Studio Showcase Box */}
                <div className="relative rounded-[18px] h-[184px] bg-gradient-to-b from-white via-[#eff4fc] to-[#e6eefb] dark:from-[#262b36] dark:via-[#22252d] dark:to-[#1d2028] border border-slate-200/60 dark:border-dark-border p-2.5 flex flex-col items-center justify-between overflow-hidden">
                    <div className="w-full flex items-center justify-between gap-1.5 z-10 min-h-[26px]">
                        <div className="flex items-center gap-1.5 min-w-0">
                            {modelBadge && (
                                <span className="px-2.5 py-0.5 rounded-full bg-blue-100/90 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 text-[10px] font-extrabold tracking-wide uppercase truncate">
                                    {modelBadge}
                                </span>
                            )}
                            {extraTopLeftBadges}
                        </div>

                        {topRightActions && (
                            <div className="flex items-center gap-1.5 shrink-0">{topRightActions}</div>
                        )}
                    </div>

                    {item.image_url ? (
                        onZoomImage ? (
                            <button
                                type="button"
                                onClick={() => onZoomImage({ url: item.image_url!, title: zoomTitle })}
                                className="flex-1 w-full flex items-center justify-center py-0.5 overflow-hidden"
                                title="Tap to zoom photo"
                            >
                                <img
                                    src={item.image_url}
                                    alt={item.name}
                                    className="max-h-[124px] max-w-full object-contain rounded-lg drop-shadow-[0_10px_14px_rgba(15,23,42,0.14)]"
                                />
                            </button>
                        ) : (
                            <div className="flex-1 w-full flex items-center justify-center py-0.5 overflow-hidden">
                                <img
                                    src={item.image_url}
                                    alt={item.name}
                                    className="max-h-[124px] max-w-full object-contain rounded-lg drop-shadow-[0_10px_14px_rgba(15,23,42,0.14)]"
                                />
                            </div>
                        )
                    ) : (
                        <div className="flex-1 flex flex-col items-center justify-center text-slate-300 dark:text-slate-600">
                            {item.item_type === 'machine' ? (
                                <Icons.Grinder className="w-12 h-12" />
                            ) : (
                                <Icons.Tools className="w-11 h-11" />
                            )}
                            <span className="text-[10px] font-bold uppercase tracking-wider mt-1">
                                No Photo
                            </span>
                        </div>
                    )}
                </div>

                {/* Title & Separate Spec Boxes */}
                <div className="px-0.5 space-y-2.5">
                    <h3 className="text-[19px] font-extrabold text-slate-900 dark:text-white tracking-tight leading-tight">
                        {item.name}
                    </h3>

                    {item.item_type === 'machine' && (
                        <div className="grid grid-cols-[0.88fr_1.12fr] gap-2">
                            {/* Separate Motor Box */}
                            <div className="rounded-xl bg-slate-50 dark:bg-[#1f222a] border border-slate-200/75 dark:border-dark-border px-2.5 py-2 flex flex-col justify-between gap-1 min-w-0">
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                                    <Icons.ElectricMotor className="w-3 h-3 shrink-0" />
                                    <span className="truncate">Motor</span>
                                </span>
                                <div className="leading-none min-w-0">
                                    <p className="text-[14px] font-black text-slate-900 dark:text-white tracking-tight break-words">
                                        {motorSpec.primary}
                                    </p>
                                    {motorSpec.secondary && (
                                        <p className="text-[10px] font-semibold text-slate-500 dark:text-dark-muted mt-0.5">
                                            {motorSpec.secondary}
                                        </p>
                                    )}
                                </div>
                            </div>

                            {/* Separate Capacity Box */}
                            <div className="rounded-xl bg-slate-50 dark:bg-[#1f222a] border border-slate-200/75 dark:border-dark-border px-2.5 py-2 flex flex-col justify-between gap-1 min-w-0">
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                                    <Icons.Grinder className="w-3 h-3 shrink-0" />
                                    <span className="truncate">Capacity</span>
                                </span>
                                <div className="space-y-1 min-w-0">
                                    <div className="flex items-baseline gap-1.5 text-slate-900 dark:text-white leading-none min-w-0">
                                        <Icons.Cow className="w-3.5 h-3.5 shrink-0 self-center text-slate-700 dark:text-slate-300" />
                                        <span className="text-[13px] font-black tracking-tight truncate">
                                            {cattleCap.numberPart}
                                        </span>
                                        {cattleCap.unitPart && (
                                            <span className="text-[10px] font-semibold text-slate-500 dark:text-dark-muted truncate">
                                                {cattleCap.unitPart}
                                            </span>
                                        )}
                                    </div>
                                    <div className="flex items-baseline gap-1.5 text-slate-900 dark:text-white leading-none min-w-0">
                                        <Icons.Chicken className="w-3.5 h-3.5 shrink-0 self-center text-slate-700 dark:text-slate-300" />
                                        <span className="text-[13px] font-black tracking-tight truncate">
                                            {poultryCap.numberPart}
                                        </span>
                                        {poultryCap.unitPart && (
                                            <span className="text-[10px] font-semibold text-slate-500 dark:text-dark-muted truncate">
                                                {poultryCap.unitPart}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {item.item_type === 'machine' && (
                        <div className="flex items-start gap-1.5 text-[11px] font-semibold pt-0.5 text-slate-600 dark:text-dark-muted">
                            <Icons.AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                            <span className="leading-snug">{DEFAULT_QUOTATION_NOTE}</span>
                        </div>
                    )}

                    {extraDescription && (
                        <p className="text-xs text-slate-500 dark:text-dark-muted whitespace-pre-line leading-snug">
                            {extraDescription}
                        </p>
                    )}
                </div>
            </div>

            {/* Bottom Row: Larger Price Left + Right Action/Meta */}
            <div className="px-0.5 pt-2.5 border-t border-slate-100 dark:border-dark-border flex items-center justify-between gap-4">
                <div className="min-w-0">
                    <p className="text-[26px] sm:text-[28px] font-black text-slate-900 dark:text-white tracking-tight leading-none">
                        ₹{formatInr(item.unit_price)}
                    </p>
                    <p className="text-[11px] font-extrabold text-blue-600 dark:text-blue-400 mt-1">
                        +{item.gst_rate}% GST
                    </p>
                </div>

                {bottomRightAction && <div className="shrink-0">{bottomRightAction}</div>}
            </div>
        </div>
    );
};
