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

// Clean X icon for reset
const XIcon = ({ className }: { className?: string }) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={className}>
        <path d="M18 6L6 18"></path>
        <path d="M6 6l12 12"></path>
    </svg>
);

interface AttendanceRowProps {
    date: string;
    record: DailyWorkRecord;
    index: number;
    globalIndex: number;
    updateRecord: (index: number, field: keyof DailyWorkRecord, value: string | number | boolean) => void;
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
            <div className="grid grid-cols-[0.8fr_1.3fr_1.3fr_0.9fr_1fr_1.3fr_0.9fr_0.7fr_1fr] gap-1 items-center w-full">
                {/* Date - Left aligned */}
                <div className="text-left pl-1">
                    <div className="text-[10px] font-bold text-gray-400 uppercase">{rec.dayName}</div>
                    <div className="text-sm font-bold text-gray-900">
                        {(() => {
                            const [, m, d] = rec.date.split('-');
                            const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
                            return `${d}.${months[parseInt(m) - 1]}`;
                        })()}
                    </div>
                </div>

                {/* In Time - Left */}
                <div className="flex justify-start pl-1">
                    <input
                        type="time"
                        list="time-options"
                        value={rec.startTime}
                        onChange={e => updateRecord(idx, 'startTime', e.target.value)}
                        disabled={isFinalized}
                        className="max-w-[85px] bg-white/50 border border-gray-200 rounded-md px-1 py-1 text-xs text-gray-900 text-center focus:ring-2 focus:ring-blue-100 focus:bg-white disabled:opacity-50 [color-scheme:light]"
                    />
                </div>

                {/* Out Time - Left */}
                <div className="flex justify-start pl-1">
                    <input
                        type="time"
                        list="time-options"
                        value={rec.endTime}
                        onChange={e => updateRecord(idx, 'endTime', e.target.value)}
                        disabled={isFinalized}
                        className="max-w-[85px] bg-white/50 border border-gray-200 rounded-md px-1 py-1 text-xs text-gray-900 text-center focus:ring-2 focus:ring-blue-100 focus:bg-white disabled:opacity-50 [color-scheme:light]"
                    />
                </div>

                {/* Break - Left */}
                <div className="flex justify-start pl-1">
                    <input
                        type="number"
                        value={rec.breakMinutes}
                        onChange={e => updateRecord(idx, 'breakMinutes', Number(e.target.value))}
                        disabled={isFinalized}
                        className="max-w-[50px] bg-white/50 border border-gray-200 rounded-md text-center text-xs text-gray-900 py-1 focus:ring-2 focus:ring-blue-100 focus:bg-white disabled:opacity-50"
                    />
                </div>

                {/* Actions (Visible) - Left */}
                <div className="flex justify-start gap-2 pl-1">
                    {!isFinalized && (
                        <>
                            <button
                                type="button"
                                onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleQuickFill(); }}
                                title="Quick Fill (9-6)"
                                className="p-2 text-amber-600 hover:bg-amber-100 rounded-lg transition-colors cursor-pointer"
                            >
                                <ZapIcon className="w-4 h-4" />
                            </button>
                            <button
                                type="button"
                                onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleReset(); }}
                                title="Reset"
                                className="p-2 text-gray-500 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                            >
                                <XIcon className="w-4 h-4" />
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
                        className={`max-w-[80px] px-2 py-1 rounded-lg text-[10px] font-bold transition-all disabled:opacity-50 flex items-center justify-center gap-1 ${rec.isTravel ? 'bg-blue-600 text-white shadow-sm ring-1 ring-blue-600' : 'bg-white/50 text-gray-400 hover:bg-white ring-1 ring-gray-200'}`}
                    >
                        <PlaneIcon className="w-3 h-3" />
                        {rec.isTravel ? 'Travel' : 'Normal'}
                    </button>
                </div>

                {/* Calculated Values */}
                <div className="text-center">
                    <div className="text-sm font-bold text-gray-700">{formatDisplayDuration(rec.normalHours)}</div>
                </div>
                <div className="text-center">
                    {rec.otHours > 0 ? (
                        <div className="text-sm font-bold text-amber-700 flex items-center justify-center gap-0.5">
                            {formatDisplayDuration(rec.otHours)}
                            <MoonIcon className="w-3 h-3 text-amber-500 ml-1" />
                        </div>
                    ) : (
                        <div className="text-xs text-gray-300">-</div>
                    )}
                </div>
                <div className="text-right pr-3">
                    <div className="text-sm font-bold text-gray-900">₹{Math.round(rec.dailyEarnings).toLocaleString()}</div>
                </div>
            </div>
        </div>
    );
};
