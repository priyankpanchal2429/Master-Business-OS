import React from 'react';
import { DailyWorkRecord, calculateMorningGraceMinutes, formatDecimalAsTime } from '../../salary-utils';
import { getHolidayName } from '../../holiday-utils';

interface PayslipAttendanceTableProps {
    dailyRecords: DailyWorkRecord[];
    shiftStartTime?: string;
    shiftEndTime?: string;
}

// Compute ISO week number from a date string
const getISOWeekNumber = (dateStr: string): string => {
    const date = new Date(dateStr);
    const temp = new Date(date.valueOf());
    temp.setDate(temp.getDate() + 3 - ((temp.getDay() + 6) % 7));
    const week1Jan = new Date(temp.getFullYear(), 0, 4);
    const weekNum = 1 + Math.round(((temp.getTime() - week1Jan.getTime()) / 86400000 - 3 + ((week1Jan.getDay() + 6) % 7)) / 7);
    return String(weekNum).padStart(2, '0');
};

// Helper: Convert 24-hour to 12-hour format
const formatTo12Hr = (time: string): string => {
    if (!time) return '–';
    const [hours, minutes] = time.split(':').map(Number);
    const period = hours >= 12 ? 'PM' : 'AM';
    const hour12 = hours % 12 || 12;
    return `${hour12}:${minutes.toString().padStart(2, '0')} ${period}`;
};

export const PayslipAttendanceTable: React.FC<PayslipAttendanceTableProps> = ({
    dailyRecords,
    shiftStartTime,
    shiftEndTime
}) => {
    const week1 = dailyRecords.slice(0, 7);
    const week2 = dailyRecords.slice(7, 14);

    const week1Num = week1.length > 0 ? getISOWeekNumber(week1[0].date) : '01';
    const week2Num = week2.length > 0 ? getISOWeekNumber(week2[0].date) : '02';

    const renderTimeEntries = (day: DailyWorkRecord, field: 'start' | 'end') => {
        const times: Array<{ start: string; end: string; type: 'reg' | 'travel' | 'ot' }> = [];
        if (day.startTime && day.endTime) times.push({ start: day.startTime, end: day.endTime, type: 'reg' });
        if (day.travelStartTime && day.travelEndTime) times.push({ start: day.travelStartTime, end: day.travelEndTime, type: 'travel' });
        if (day.otStartTime && day.otEndTime) times.push({ start: day.otStartTime, end: day.otEndTime, type: 'ot' });

        if (times.length === 0) return <span className="text-slate-400">–</span>;

        return (
            <div className="flex flex-col gap-0.5 leading-tight">
                {times.map((t, idx) => {
                    const graceMins =
                        t.type === 'reg' && field === 'start' && day.startTime !== day.endTime
                            ? (day.graceMinutes !== undefined
                                  ? day.graceMinutes
                                  : calculateMorningGraceMinutes(day.startTime, shiftStartTime, shiftEndTime))
                            : 0;
                    return (
                        <div
                            key={idx}
                            className={
                                t.type === 'travel'
                                    ? 'text-blue-600 dark:text-blue-400'
                                    : t.type === 'ot'
                                      ? 'text-amber-600 dark:text-amber-400'
                                      : 'text-slate-700 dark:text-slate-200'
                            }
                        >
                            <span className="inline-flex items-baseline whitespace-nowrap">
                                <span>{formatTo12Hr(t[field])}</span>
                                {graceMins > 0 && (
                                    <span className="relative -top-1.5 ml-0.5 text-[9px] font-extrabold leading-none text-emerald-700 dark:text-emerald-400 tabular-nums">
                                        +{graceMins}
                                    </span>
                                )}
                            </span>
                        </div>
                    );
                })}
            </div>
        );
    };

    const renderRow = (day: DailyWorkRecord, i: number) => {
        const hasTime = !!day.startTime && !!day.endTime;
        const hasOT = day.otHours > 0;
        const isTravel = day.isTravel;
        const isSunday = day.dayName === 'Sun';
        const holidayName = getHolidayName(day.date);
        const isHolidayDate = !!holidayName;

        let displayStart = day.startTime;
        let displayEnd = day.endTime;

        if (!displayStart && isTravel && day.travelStartTime) {
            displayStart = day.travelStartTime;
            displayEnd = day.travelEndTime || '';
        } else if (!displayStart && hasOT && day.otStartTime) {
            displayStart = day.otStartTime;
            displayEnd = day.otEndTime || '';
        }

        const hasDisplayTime = !!(displayStart && displayEnd);

        let bg = 'bg-white dark:bg-dark-card';
        if (isHolidayDate) bg = 'bg-emerald-50/50 dark:bg-emerald-900/20';
        else if (isSunday) bg = 'bg-red-50/40 dark:bg-red-900/20';
        else if (isTravel) bg = 'bg-blue-50/50 dark:bg-blue-900/20';
        else if (hasOT) bg = 'bg-amber-50/50 dark:bg-amber-900/20';
        else if (!hasTime && !hasDisplayTime) bg = 'bg-slate-50 dark:bg-dark-bg/50';

        return (
            <tr key={i} className={`border-b border-slate-200 dark:border-dark-border last:border-0 ${bg}`}>
                {/* DATE */}
                <td className="px-2 py-1 text-left whitespace-nowrap border-r border-slate-200 dark:border-dark-border align-top">
                    <span className={`font-bold font-mono text-sm ${isSunday || isHolidayDate ? 'text-red-600' : 'text-slate-700 dark:text-slate-200'}`}>
                        {new Date(day.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}, {day.dayName?.slice(0, 3)}
                    </span>
                </td>
                {/* IN */}
                <td className="px-1.5 py-1 text-center font-mono text-sm font-semibold whitespace-nowrap border-r border-slate-200 dark:border-dark-border align-top">
                    {renderTimeEntries(day, 'start')}
                </td>
                {/* OUT */}
                <td className="px-1.5 py-1 text-center font-mono text-sm font-semibold whitespace-nowrap border-r border-slate-200 dark:border-dark-border align-top">
                    {renderTimeEntries(day, 'end')}
                </td>
                {/* BRK */}
                <td className="px-1.5 py-1 text-center font-mono text-sm font-semibold whitespace-nowrap text-slate-700 dark:text-slate-200 border-r border-slate-200 dark:border-dark-border align-top">
                    {day.breakMinutes > 0 ? `${day.breakMinutes}m` : <span className="text-slate-400">–</span>}
                </td>
                {/* HRS */}
                <td className="px-1.5 py-1 text-center font-mono text-sm font-bold whitespace-nowrap text-slate-700 dark:text-slate-200 border-r border-slate-200 dark:border-dark-border align-top">
                    {(hasTime || day.travelStartTime || day.otStartTime) ? formatDecimalAsTime(day.normalHours + day.otHours) : '–'}
                </td>
                {/* OT */}
                <td className="px-1.5 py-1 text-center font-mono text-sm font-bold whitespace-nowrap text-amber-600 border-r border-slate-200 dark:border-dark-border align-top">
                    {hasOT ? formatDecimalAsTime(day.otHours) : <span className="text-amber-400">–</span>}
                </td>
                {/* PAY */}
                <td className="px-2 py-1 text-right font-mono text-sm font-bold whitespace-nowrap text-slate-700 dark:text-slate-200 align-top">
                    {(hasTime || day.travelStartTime || day.otStartTime) ? `₹${Math.round(day.dailyEarnings).toLocaleString()}` : '–'}
                </td>
            </tr>
        );
    };

    const renderTable = (weekDays: DailyWorkRecord[], weekNum: string) => (
        <div className="flex-1 border border-slate-200 dark:border-dark-border rounded-lg px-2 pt-1.5 pb-0.5 bg-slate-50 dark:bg-dark-bg/30 flex flex-col">
            <div className="text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-widest mb-1.5 flex items-center gap-1">
                <span className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded font-black shadow-sm text-[10px]">
                    Week {weekNum}
                </span>
            </div>
            <table className="w-full text-xs border-collapse border border-slate-200 dark:border-dark-border rounded-lg overflow-hidden bg-white dark:bg-dark-card flex-1 table-fixed">
                <thead>
                    <tr className="bg-slate-100 dark:bg-dark-hover text-slate-500 dark:text-dark-muted">
                        <th className="px-2 py-1.5 text-left text-[11px] font-bold uppercase tracking-wider border-b border-r border-slate-200 dark:border-dark-border w-[19%]">Date</th>
                        <th className="px-1.5 py-1.5 text-center text-[11px] font-bold uppercase tracking-wider border-b border-r border-slate-200 dark:border-dark-border w-[16%]">In</th>
                        <th className="px-1.5 py-1.5 text-center text-[11px] font-bold uppercase tracking-wider border-b border-r border-slate-200 dark:border-dark-border w-[16%]">Out</th>
                        <th className="px-1.5 py-1.5 text-center text-[11px] font-bold uppercase tracking-wider border-b border-r border-slate-200 dark:border-dark-border w-[10%]">Brk</th>
                        <th className="px-1.5 py-1.5 text-center text-[11px] font-bold uppercase tracking-wider border-b border-r border-slate-200 dark:border-dark-border w-[13%]">Hrs</th>
                        <th className="px-1.5 py-1.5 text-center text-[11px] font-bold uppercase tracking-wider text-amber-600 border-b border-r border-slate-200 dark:border-dark-border w-[12%]">OT</th>
                        <th className="px-2 py-1.5 text-right text-[11px] font-bold uppercase tracking-wider border-b border-slate-200 dark:border-dark-border w-[14%]">Pay</th>
                    </tr>
                </thead>
                <tbody>{weekDays.map(renderRow)}</tbody>
            </table>
        </div>
    );

    return (
        <div className="mb-2 flex-grow flex flex-col gap-2">
            {renderTable(week1, week1Num)}
            {renderTable(week2, week2Num)}
        </div>
    );
};
