import React from 'react';
import { DailyWorkRecord } from './salary-utils';

// Local Icons to avoid dependency issues if lucide-react isn't fully set up
const MoonIcon = ({ className }: { className?: string }) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
        <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>
    </svg>
);

const PlaneIcon = ({ className }: { className?: string }) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
        <path d="M22 2L11 13"></path>
        <path d="M22 2l-7 20-4-9-9-4 20-7z"></path>
    </svg>
);

const ZapIcon = ({ className }: { className?: string }) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
        <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>
    </svg>
);

const RotateCcwIcon = ({ className }: { className?: string }) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
        <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 12"></path>
        <path d="M3 3v9h9"></path>
    </svg>
);

interface AttendanceRowProps {
    date: string;
    record: DailyWorkRecord;
    index: number;
    globalIndex: number;
    updateRecord: (index: number, field: keyof DailyWorkRecord, value: any) => void;
    isFinalized: boolean;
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
    isFinalized
}) => {
    const isSunday = rec.dayName === 'SUN';

    // Background Logic: Travel > OT > Sunday > Default
    let bgClass = 'bg-white border-gray-200';
    if (rec.isTravel) {
        bgClass = 'bg-blue-50 border-blue-200';
    } else if (rec.otHours > 0) {
        bgClass = 'bg-yellow-50 border-yellow-200';
    } else if (isSunday) {
        bgClass = 'bg-red-50 border-red-200';
    }

    const handleQuickFill = () => {
        updateRecord(idx, 'startTime', '09:00');
        updateRecord(idx, 'endTime', '18:00');
        updateRecord(idx, 'breakMinutes', 60);
    };

    const handleReset = () => {
        updateRecord(idx, 'startTime', '');
        updateRecord(idx, 'endTime', '');
        updateRecord(idx, 'breakMinutes', 60); // Default break? Or 0? Usually 60.
    };

    return (
        <div
            className={`
                rounded-lg border px-3 py-2 transition-all group
                ${bgClass}
            `}
        >
            <div className="flex items-center gap-4">
                {/* Date */}
                <div className="w-20 flex-shrink-0">
                    <div className="text-[10px] font-bold text-gray-400 uppercase">{rec.dayName}</div>
                    <div className="text-sm font-bold text-gray-900">{rec.date.split('-').reverse().slice(0, 2).join('/')}</div>
                </div>

                {/* Time Inputs */}
                <div className="flex items-center gap-2">
                    <div className="flex gap-2">
                        <div className="relative">
                            <input
                                type="time"
                                list="time-options"
                                value={rec.startTime}
                                onChange={e => updateRecord(idx, 'startTime', e.target.value)}
                                disabled={isFinalized}
                                className="w-24 bg-white/50 border border-gray-200 rounded-md px-2 py-1.5 text-xs text-gray-900 focus:ring-2 focus:ring-blue-100 focus:bg-white disabled:opacity-50"
                            />
                        </div>
                        <div className="relative">
                            <input
                                type="time"
                                list="time-options"
                                value={rec.endTime}
                                onChange={e => updateRecord(idx, 'endTime', e.target.value)}
                                disabled={isFinalized}
                                className="w-24 bg-white/50 border border-gray-200 rounded-md px-2 py-1.5 text-xs text-gray-900 focus:ring-2 focus:ring-blue-100 focus:bg-white disabled:opacity-50"
                            />
                        </div>
                        <input
                            type="number"
                            value={rec.breakMinutes}
                            onChange={e => updateRecord(idx, 'breakMinutes', Number(e.target.value))}
                            disabled={isFinalized}
                            className="w-16 bg-white/50 border border-gray-200 rounded-md text-center text-xs text-gray-900 py-1.5 focus:ring-2 focus:ring-blue-100 focus:bg-white disabled:opacity-50"
                        />
                    </div>

                    {/* Quick Actions (Visible on Hover or always?) - Let's keep them small/subtle */}
                    {!isFinalized && (
                        <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                                onClick={handleQuickFill}
                                title="Quick Fill (9-6)"
                                className="p-1.5 text-amber-500 hover:bg-amber-100 rounded-md transition-colors"
                            >
                                <ZapIcon className="w-3.5 h-3.5" />
                            </button>
                            <button
                                onClick={handleReset}
                                title="Reset"
                                className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-md transition-colors"
                            >
                                <RotateCcwIcon className="w-3.5 h-3.5" />
                            </button>
                        </div>
                    )}
                </div>

                {/* Travel Toggle */}
                {/* User asked for Plan Icon and Light Blue BG when Travel. 
                    I'll keep the toggle button but maybe make it just an icon toggle to save space?
                    Or keep standard button.
                */}
                <button
                    onClick={() => updateRecord(idx, 'isTravel', !rec.isTravel)}
                    disabled={isFinalized}
                    className={`ml-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all disabled:opacity-50 ${rec.isTravel ? 'bg-blue-600 text-white shadow-sm ring-1 ring-blue-600' : 'bg-white/50 text-gray-400 hover:bg-white ring-1 ring-gray-200'}`}
                >
                    <PlaneIcon className="w-3 h-3 inline mr-1" />
                    {rec.isTravel ? 'Travel' : 'Normal'}
                </button>

                {/* Calculated Values */}
                <div className="ml-auto flex items-center gap-4">
                    <div className="w-16 text-center">
                        <div className="text-sm font-bold text-gray-700">{formatDisplayDuration(rec.normalHours)}</div>
                    </div>
                    <div className="w-16 text-center">
                        {rec.otHours > 0 ? (
                            <div className="text-sm font-bold text-amber-700 flex items-center justify-center gap-0.5">
                                {formatDisplayDuration(rec.otHours)}
                                <MoonIcon className="w-3 h-3 text-amber-500 ml-1" />
                            </div>
                        ) : (
                            <div className="text-xs text-gray-300">-</div>
                        )}
                    </div>
                    <div className="w-20 text-right">
                        <div className="text-sm font-bold text-gray-900">₹{Math.round(rec.dailyEarnings).toLocaleString()}</div>
                    </div>
                </div>
            </div>
        </div>
    );
};
