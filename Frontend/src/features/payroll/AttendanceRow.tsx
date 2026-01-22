import React from 'react';
import { DailyWorkRecord } from './salary-utils';
import { Icons } from '../../components/Icons';
import { getHolidayName } from './holiday-utils';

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

const formatDisplayDuration = (hours: number): string => {
    if (hours === 0) return '0:00min';
    const h = Math.floor(hours);
    const m = Math.round((hours - h) * 60);
    return `${h}:${m.toString().padStart(2, '0')}min`;
};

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

    // Background Logic: Travel > OT > Holiday > Sunday > Default
    let bgClass = 'bg-[#1e293b]/30 border-white/5 hover:bg-[#1e293b]/50';
    if (rec.isTravel) {
        bgClass = 'bg-blue-500/10 border-blue-500/20 hover:bg-blue-500/20';
    } else if (rec.otHours > 0) {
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
    };

    return (
        <div className={`rounded-xl border px-3 py-2.5 transition-all group ${bgClass}`}>
            <div className="grid grid-cols-[0.8fr_1.3fr_1.3fr_0.9fr_1fr_1.3fr_0.9fr_0.7fr_0.8fr_1fr] gap-2 items-center w-full">
                {/* Date - Left aligned */}
                <div className="text-left pl-1">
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

                {/* In Time - Left */}
                <div className="flex justify-start">
                    <div className="relative w-full">
                        <input
                            type="time"
                            value={rec.startTime}
                            onChange={e => updateRecord(idx, 'startTime', e.target.value)}
                            disabled={isFinalized}
                            className="w-full bg-[#0f172a] border border-white/10 rounded-lg px-2 py-2 text-sm text-white text-center focus:outline-none focus:ring-1 focus:ring-blue-500/50 focus:border-blue-500/50 disabled:opacity-50 [color-scheme:dark]"
                        />
                    </div>
                </div>

                {/* Out Time - Left */}
                <div className="flex justify-start">
                    <div className="relative w-full">
                        <input
                            type="time"
                            value={rec.endTime}
                            onChange={e => updateRecord(idx, 'endTime', e.target.value)}
                            disabled={isFinalized}
                            className="w-full bg-[#0f172a] border border-white/10 rounded-lg px-2 py-2 text-sm text-white text-center focus:outline-none focus:ring-1 focus:ring-blue-500/50 focus:border-blue-500/50 disabled:opacity-50 [color-scheme:dark]"
                        />
                    </div>
                </div>

                {/* Break - Left */}
                <div className="flex justify-start">
                    <input
                        type="number"
                        value={rec.breakMinutes}
                        onChange={e => updateRecord(idx, 'breakMinutes', Number(e.target.value))}
                        disabled={isFinalized}
                        className="w-16 bg-[#0f172a] border border-white/10 rounded-lg text-center text-sm text-slate-300 py-2 focus:outline-none focus:ring-1 focus:ring-blue-500/50 focus:border-blue-500/50 disabled:opacity-50 appearance-none m-0 [color-scheme:dark] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                </div>

                {/* Actions (Visible) - Left */}
                <div className="flex justify-start gap-1">
                    {!isFinalized && (
                        <>
                            <button
                                type="button"
                                onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleQuickFill(); }}
                                title="Quick Fill (9-6)"
                                className="p-3 text-amber-500 hover:bg-amber-500/10 rounded-lg transition-colors cursor-pointer"
                            >
                                <Icons.Zap className="w-5 h-5" />
                            </button>
                            <button
                                type="button"
                                onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleReset(); }}
                                title="Reset"
                                className="p-3 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors cursor-pointer"
                            >
                                <Icons.RotateCcw className="w-5 h-5" />
                            </button>
                        </>
                    )}
                </div>

                {/* Status Toggle - Centered */}
                <div className="flex justify-center">
                    <button
                        type="button"
                        onClick={() => updateRecord(idx, 'isTravel', !rec.isTravel)}
                        disabled={isFinalized}
                        className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all disabled:opacity-50 flex items-center justify-center gap-1.5 border ${rec.isTravel
                            ? 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20'
                            : 'bg-slate-800/50 text-slate-500 border-white/5 hover:bg-white/5 hover:text-slate-300'
                            }`}
                    >
                        {rec.isTravel && <Icons.Plane className="w-3.5 h-3.5" />}
                        {rec.isTravel ? 'Travel' : 'Regular'}
                    </button>
                </div>

                {/* Calculated Values */}
                <div className="text-center">
                    <div className="text-sm font-bold text-slate-300">{formatDisplayDuration(rec.normalHours)}</div>
                </div>
                <div className="text-center">
                    {rec.otHours > 0 ? (
                        <div className="text-sm font-bold text-amber-400 flex items-center justify-center gap-1">
                            {formatDisplayDuration(rec.otHours)}
                            <Icons.Moon className="w-4 h-4" />
                        </div>
                    ) : (
                        <div className="text-sm text-slate-600 font-medium">-</div>
                    )}
                </div>
                <div className="text-center">
                    {rec.normalHours > 0 || rec.otHours > 0 ? (
                        <div className="text-sm font-bold text-emerald-400 flex items-center justify-center gap-1">
                            +₹35
                        </div>
                    ) : (
                        <div className="text-sm text-slate-600 font-medium">-</div>
                    )}
                </div>
                <div className="text-right pr-2">
                    <div className="text-lg font-bold text-white tracking-tight">₹{Math.round(rec.dailyEarnings).toLocaleString()}</div>
                </div>
            </div>
        </div>
    );
};
