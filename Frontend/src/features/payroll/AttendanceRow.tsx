import React from 'react';
import { DailyWorkRecord, formatDecimalAsTime } from './salary-utils';
import { Icons } from '../../components/Icons';
import { getHolidayName } from './holiday-utils';
import { TimeInput } from '../../components/ui/TimeInput';

interface AttendanceRowProps {
    date: string;
    record: DailyWorkRecord;
    index: number;
    globalIndex: number;
    updateRecord: (index: number, field: keyof DailyWorkRecord, value: string | number | boolean) => void;
    isFinalized: boolean;
    defaultStartTime?: string;
    defaultEndTime?: string;
    defaultBreakMinutes?: number;
}



export const AttendanceRow: React.FC<AttendanceRowProps> = ({
    record: rec,
    globalIndex: idx,
    updateRecord,
    isFinalized,
    defaultStartTime,
    defaultEndTime,
    defaultBreakMinutes
}) => {
    const isSunday = rec.dayName.toUpperCase() === 'SUN';
    const holidayName = getHolidayName(rec.date);
    const isHolidayDate = !!holidayName;

    // --- Local State for Visibility ---
    // We need local state to allow opening the inputs even if they are empty (value='').
    // If we only relied on `rec.travelStartTime`, we couldn't ever open an empty input to type in.
    const [isTravelOpen, setIsTravelOpen] = React.useState(!!(rec.travelStartTime || rec.travelEndTime));
    const [isOTOpen, setIsOTOpen] = React.useState(!!(rec.otStartTime || rec.otEndTime));

    // Sync state with prop updates (e.g. if data loads asynchronously)
    // Only auto-open if data exists. Don't auto-close if data is removed by user typing backspace.
    React.useEffect(() => {
        if (rec.travelStartTime || rec.travelEndTime) {
            setIsTravelOpen(true);
        }
    }, [rec.travelStartTime, rec.travelEndTime]);

    React.useEffect(() => {
        if (rec.otStartTime || rec.otEndTime) {
            setIsOTOpen(true);
        }
    }, [rec.otStartTime, rec.otEndTime]);

    // Derived active state
    const hasTravel = isTravelOpen;
    const hasOT = isOTOpen;

    // Background Logic: Travel > OT > Holiday > Sunday > Default
    let bgClass = 'bg-[#1e293b]/30 border-white/5 hover:bg-[#1e293b]/50';
    if (hasTravel) {
        bgClass = 'bg-blue-500/10 border-blue-500/20 hover:bg-blue-500/20';
    } else if (rec.otHours > 0 || hasOT) {
        bgClass = 'bg-amber-500/10 border-amber-500/20 hover:bg-amber-500/20';
    } else if (isHolidayDate) {
        bgClass = 'bg-emerald-500/10 border-emerald-500/20 hover:bg-emerald-500/20';
    } else if (isSunday) {
        bgClass = 'bg-red-500/20 border-red-500/30 hover:bg-red-500/30';
    }

    const handleQuickFill = () => {
        updateRecord(idx, 'startTime', defaultStartTime || '09:00');
        updateRecord(idx, 'endTime', defaultEndTime || '18:00');
        updateRecord(idx, 'breakMinutes', defaultBreakMinutes ?? 60);
    };

    const handleReset = () => {
        updateRecord(idx, 'startTime', '');
        updateRecord(idx, 'endTime', '');
        updateRecord(idx, 'breakMinutes', 60);

        // Also clear and close sections
        updateRecord(idx, 'travelStartTime', '');
        updateRecord(idx, 'travelEndTime', '');
        setIsTravelOpen(false);

        updateRecord(idx, 'otStartTime', '');
        updateRecord(idx, 'otEndTime', '');
        setIsOTOpen(false);
    };

    // Toggle Handlers
    const toggleTravel = () => {
        if (hasTravel) {
            // User wants to CLOSE.
            // Clear data
            updateRecord(idx, 'travelStartTime', '');
            updateRecord(idx, 'travelEndTime', '');
            // Close UI
            setIsTravelOpen(false);
        } else {
            // User wants to OPEN.
            setIsTravelOpen(true);
        }
    };

    const toggleOT = () => {
        if (hasOT) {
            // User wants to CLOSE.
            updateRecord(idx, 'otStartTime', '');
            updateRecord(idx, 'otEndTime', '');
            setIsOTOpen(false);
        } else {
            // User wants to OPEN.
            setIsOTOpen(true);
        }
    };

    return (
        <div className={`rounded-xl border px-2 py-2 transition-all group ${bgClass}`}>
            <div className="grid grid-cols-[0.8fr_1.15fr_1.15fr_0.7fr_0.8fr_1.6fr_0.7fr_0.6fr_1fr] gap-2 items-center w-full">
                {/* Date - Left aligned */}
                <div className="text-left pl-1 self-center">
                    <div className={`text-[10px] font-bold uppercase tracking-widest flex flex-col p-1.5 rounded-lg ${isSunday ? 'bg-red-600/40 text-red-50 border border-red-500/50' : 'text-slate-500'}`}>
                        <span className={isSunday || isHolidayDate ? (isSunday ? 'text-red-100' : 'text-red-400') : ''}>{rec.dayName}</span>
                        {holidayName && <span className="text-[8px] text-emerald-400 font-extrabold normal-case tracking-normal">{holidayName}</span>}
                        <div className={`text-sm font-bold ${isSunday ? 'text-white' : 'text-slate-200'}`}>
                            {(() => {
                                const [, m, d] = rec.date.split('-');
                                const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
                                return `${d}.${months[parseInt(m) - 1]}`;
                            })()}
                        </div>
                    </div>
                </div>

                {/* --- INPUTS COLUMN WRAPPERS --- */}

                {/* In Times Container */}
                <div className="flex flex-col gap-1">
                    {/* Regular In */}
                    <div className="w-[94px] mx-auto pt-0.5">
                        <TimeInput
                            value={rec.startTime}
                            onChange={(val) => updateRecord(idx, 'startTime', val)}
                            disabled={isFinalized}
                            placeholder="In"
                            className="w-full bg-[#0f172a] border border-white/10 rounded-lg pl-2 pr-6 h-8 py-0 leading-8 text-xs text-white text-center focus:outline-none focus:ring-1 focus:ring-blue-500/50 focus:border-blue-500/50 disabled:opacity-50 [color-scheme:dark]"
                        />
                    </div>
                    {/* Travel In */}
                    {hasTravel && (
                        <div className="w-[94px] mx-auto">
                            <TimeInput
                                value={rec.travelStartTime || ''}
                                onChange={(val) => updateRecord(idx, 'travelStartTime', val)}
                                disabled={isFinalized}
                                placeholder="Travel"
                                className="w-full bg-cyan-950/20 border border-cyan-500/30 rounded-lg pl-2 pr-6 h-8 py-0 leading-8 text-xs text-cyan-200 text-center focus:outline-none focus:ring-1 focus:ring-cyan-500/50 focus:border-cyan-500/50 [color-scheme:dark]"
                            />
                        </div>
                    )}
                    {/* OT In */}
                    {hasOT && (
                        <div className="w-[94px] mx-auto">
                            <TimeInput
                                value={rec.otStartTime || ''}
                                onChange={(val) => updateRecord(idx, 'otStartTime', val)}
                                disabled={isFinalized}
                                placeholder="OT"
                                className="w-full bg-amber-950/20 border border-amber-500/30 rounded-lg pl-2 pr-6 h-8 py-0 leading-8 text-xs text-amber-200 text-center focus:outline-none focus:ring-1 focus:ring-amber-500/50 focus:border-amber-500/50 [color-scheme:dark]"
                            />
                        </div>
                    )}
                </div>

                {/* Out Times Container */}
                <div className="flex flex-col gap-1">
                    {/* Regular Out */}
                    <div className="w-[94px] mx-auto pt-0.5">
                        <TimeInput
                            value={rec.endTime}
                            onChange={(val) => updateRecord(idx, 'endTime', val)}
                            disabled={isFinalized}
                            placeholder="Out"
                            className="w-full bg-[#0f172a] border border-white/10 rounded-lg pl-2 pr-6 h-8 py-0 leading-8 text-xs text-white text-center focus:outline-none focus:ring-1 focus:ring-blue-500/50 focus:border-blue-500/50 disabled:opacity-50 [color-scheme:dark]"
                        />
                    </div>
                    {/* Travel Out */}
                    {hasTravel && (
                        <div className="w-[94px] mx-auto">
                            <TimeInput
                                value={rec.travelEndTime || ''}
                                onChange={(val) => updateRecord(idx, 'travelEndTime', val)}
                                disabled={isFinalized}
                                placeholder="Travel"
                                className="w-full bg-cyan-950/20 border border-cyan-500/30 rounded-lg pl-2 pr-6 h-8 py-0 leading-8 text-xs text-cyan-200 text-center focus:outline-none focus:ring-1 focus:ring-cyan-500/50 focus:border-cyan-500/50 [color-scheme:dark]"
                            />
                        </div>
                    )}
                    {/* OT Out */}
                    {hasOT && (
                        <div className="w-[94px] mx-auto">
                            <TimeInput
                                value={rec.otEndTime || ''}
                                onChange={(val) => updateRecord(idx, 'otEndTime', val)}
                                disabled={isFinalized}
                                placeholder="OT"
                                className="w-full bg-amber-950/20 border border-amber-500/30 rounded-lg pl-2 pr-6 h-8 py-0 leading-8 text-xs text-amber-200 text-center focus:outline-none focus:ring-1 focus:ring-amber-500/50 focus:border-amber-500/50 [color-scheme:dark]"
                            />
                        </div>
                    )}
                </div>

                {/* Break - Manual Input */}
                <div className="flex items-center justify-center pt-0.5">
                    <div className="relative w-full">
                        <input
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            value={rec.breakMinutes || ''}
                            onChange={(e) => {
                                const val = e.target.value.replace(/[^0-9]/g, '');
                                updateRecord(idx, 'breakMinutes', val === '' ? 0 : parseInt(val));
                            }}
                            disabled={isFinalized}
                            placeholder="60"
                            className="w-full bg-[#0f172a] border border-white/10 rounded-lg pl-3 pr-7 h-8 py-0 leading-8 text-xs text-white text-center focus:outline-none focus:ring-1 focus:ring-blue-500/50 focus:border-blue-500/50 disabled:opacity-50"
                        />
                        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-500 pointer-events-none">
                            min
                        </span>
                    </div>
                </div>

                {/* Actions (Visible) - Centered */}
                <div className="flex justify-center gap-2 self-center">
                    {!isFinalized && (
                        <>
                            <button
                                type="button"
                                onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleQuickFill(); }}
                                title="Quick Fill (9-6)"
                                className="w-7 h-7 flex items-center justify-center text-violet-400 hover:text-white bg-violet-500/10 hover:bg-violet-500/30 border border-violet-500/20 hover:border-violet-500/50 rounded-lg transition-all cursor-pointer"
                            >
                                <Icons.Zap className="w-4 h-4" />
                            </button>
                            <button
                                type="button"
                                onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleReset(); }}
                                title="Reset"
                                className="w-7 h-7 flex items-center justify-center text-slate-500 hover:text-red-400 bg-[#1e293b]/50 hover:bg-red-500/10 border border-white/5 hover:border-red-500/20 rounded-lg transition-all cursor-pointer"
                            >
                                <Icons.RotateCcw className="w-3.5 h-3.5" />
                            </button>
                        </>
                    )}
                </div>

                {/* Add/Remove Toggles - Centered Column */}
                <div className="flex flex-col gap-1.5 items-center self-center w-full">
                    {/* Travel Toggle */}
                    <button
                        type="button"
                        onClick={toggleTravel}
                        disabled={isFinalized}
                        className={`w-[94px] mx-auto h-[24px] rounded px-0 flex items-center justify-center text-[10px] font-bold uppercase tracking-wider transition-all border ${hasTravel
                            ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30'
                            : 'bg-slate-800/40 text-slate-500 border-white/5 hover:bg-cyan-500/10 hover:text-cyan-400 hover:border-cyan-500/20'
                            }`}
                        title={hasTravel ? "Remove Travel Time" : "Add Travel Time"}
                    >
                        <Icons.Plane className="w-3 h-3 mr-1.5" />
                        {hasTravel ? 'Remove' : 'Travel'}
                    </button>

                    {/* OT Toggle */}
                    <button
                        type="button"
                        onClick={toggleOT}
                        disabled={isFinalized}
                        className={`w-[94px] mx-auto h-[24px] rounded px-0 flex items-center justify-center text-[10px] font-bold uppercase tracking-wider transition-all border ${hasOT
                            ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                            : 'bg-slate-800/40 text-slate-500 border-white/5 hover:bg-amber-500/10 hover:text-amber-400 hover:border-amber-500/20'
                            }`}
                        title={hasOT ? "Remove Overtime" : "Add Overtime"}
                    >
                        <Icons.Clock className="w-3 h-3 mr-1.5" />
                        {hasOT ? 'Remove' : 'Overtime'}
                    </button>
                </div>

                {/* Calculated Values */}
                <div className="text-center self-center">
                    <div className="text-sm font-bold text-slate-300">
                        {formatDecimalAsTime(rec.normalHours + rec.otHours)}
                        <span className="text-[10px] text-slate-500 font-normal ml-0.5">h</span>
                    </div>
                </div>
                <div className="text-right pr-2 self-center">
                    {rec.otHours > 0 ? (
                        <div className="text-sm font-bold text-amber-400 inline-flex items-center gap-1">
                            {formatDecimalAsTime(rec.otHours)}
                            <span className="text-[10px] text-amber-500/80 font-normal">h</span>
                        </div>
                    ) : (
                        <div className="text-sm text-slate-600 font-medium">-</div>
                    )}
                </div>
                <div className="text-right pr-2 self-center">
                    <div className="text-lg font-bold text-white tracking-tight">₹{Math.round(rec.dailyEarnings).toLocaleString()}</div>
                </div>
            </div>
        </div>
    );
};
