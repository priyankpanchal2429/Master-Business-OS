
import React, { useState } from 'react';
import { format, addDays } from 'date-fns';
import { Icons } from '../../components/Icons';
import { IndianDateInput } from '../../components/ui/IndianDateInput';
import { toDateKey } from '../../utils/dateUtils';

export const AttendanceRegister: React.FC = () => {
    // Default start date to previous Monday or today if Monday
    const [startDate, setStartDate] = useState<string>(() => {
        const today = new Date();
        const day = today.getDay(); // 0 = Sun, 1 = Mon
        const diff = today.getDate() - day + (day === 0 ? -6 : 1); // adjust when day is sunday
        const monday = new Date(today.setDate(diff));
        return toDateKey(monday);
    });

    const [userHolidays, setUserHolidays] = useState<Set<string>>(new Set());
    const [isHolidayMode, setIsHolidayMode] = useState(false);

    // Generate 28 days
    const generateDates = () => {
        const start = new Date(startDate);
        const dates = [];
        for (let i = 0; i < 28; i++) {
            dates.push(addDays(start, i));
        }
        return dates;
    };

    const dates = generateDates();
    const weeks = [
        dates.slice(0, 7),
        dates.slice(7, 14),
        dates.slice(14, 21),
        dates.slice(21, 28)
    ];

    const toggleHoliday = (dateStr: string) => {
        if (!isHolidayMode) return;
        const newSet = new Set(userHolidays);
        if (newSet.has(dateStr)) {
            newSet.delete(dateStr);
        } else {
            newSet.add(dateStr);
        }
        setUserHolidays(newSet);
    };

    const isRedDay = (date: Date) => {
        const dateStr = format(date, 'yyyy-MM-dd');
        return date.getDay() === 0 || userHolidays.has(dateStr);
    };

    return (
        <div className="flex flex-col h-full bg-white dark:bg-dark-card relative">
            {/* NO PRINT CONTROLS */}
            <div className="no-print p-4 border-b border-gray-100 dark:border-dark-border flex flex-wrap items-center gap-4 bg-gray-50/50 dark:bg-dark-bg/40">
                <div className="flex flex-col gap-1">
                    <label className="text-xs font-bold text-gray-500 dark:text-dark-muted uppercase">Start Date</label>
                    <IndianDateInput
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className="border border-gray-300 dark:border-dark-border rounded-lg px-2.5 py-1 text-sm bg-white dark:bg-dark-card text-slate-900 dark:text-dark-text"
                    />
                </div>

                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => setIsHolidayMode(!isHolidayMode)}
                        className={`px-4 py-2 rounded text-sm font-bold flex items-center gap-2 transition-colors ${isHolidayMode ? 'bg-red-100 dark:bg-red-950/40 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-900/40' : 'bg-white dark:bg-dark-card border border-gray-300 dark:border-dark-border text-gray-600 dark:text-dark-muted hover:bg-gray-50 dark:hover:bg-dark-hover'}`}
                    >
                        {isHolidayMode ? <Icons.Alert width={16} /> : <Icons.Edit width={16} />}
                        {isHolidayMode ? 'Done Marking' : 'Mark Holidays'}
                    </button>
                    {isHolidayMode && <span className="text-xs text-red-500 font-medium">Click dates to mark Red</span>}
                </div>

                <div className="flex-1"></div>

                <button
                    onClick={() => window.print()}
                    className="px-6 py-2 bg-blue-600 text-white font-bold rounded shadow hover:bg-blue-700 flex items-center gap-2"
                >
                    <Icons.Tools width={16} /> Print Register
                </button>
            </div>

            {/* PRINT AREA (A4) */}
            <div className="print-area flex-1 p-8 mx-auto bg-white dark:bg-dark-card w-full max-w-[210mm] min-h-[297mm]">

                {/* Header */}
                <div className="text-center mb-6 border-b-2 border-black pb-4">
                    <h1 className="text-2xl font-black uppercase mb-1">4-Week Attendance Register</h1>
                    <p className="text-sm font-medium text-gray-600 italic">For Daily Manual Entry (Bi-Weekly Payroll Use)</p>
                </div>

                <div className="flex justify-between items-end mb-6 text-sm font-bold">
                    <div className="flex gap-2">
                        <span>Period:</span>
                        <span className="border-b border-black w-32 inline-block text-center">
                            {format(dates[0], 'dd/MM/yy')}
                        </span>
                        <span>To</span>
                        <span className="border-b border-black w-32 inline-block text-center">
                            {format(dates[dates.length - 1], 'dd/MM/yy')}
                        </span>
                    </div>
                    <div className="flex gap-2">
                        <span>Employee Name:</span>
                        <span className="border-b border-black w-64 inline-block"></span>
                    </div>
                </div>

                {/* Weeks Grid */}
                <div className="flex flex-col gap-8">
                    {weeks.map((week, idx) => (
                        <div key={idx} className={`${idx === 2 ? 'mt-8 border-t-4 border-black pt-8' : ''}`}> {/* Visual separation for bi-weekly */}
                            <div className="flex justify-between items-center mb-1 px-1">
                                <span className="font-bold text-xs uppercase bg-black text-white px-2 py-0.5 rounded-sm">Week {idx + 1}</span>
                                <span className="text-[10px] font-mono text-gray-500">
                                    {format(week[0], 'dd MMM')} – {format(week[6], 'dd MMM')}
                                </span>
                            </div>

                            <table className="w-full border-collapse border border-black text-xs">
                                <thead>
                                    <tr className="bg-gray-100">
                                        <th className="border border-black p-1 w-24 text-left">Date / Day</th>
                                        <th className="border border-black p-1 w-10 text-center">P / A</th>
                                        <th className="border border-black p-1 w-20 text-center">Time In</th>
                                        <th className="border border-black p-1 w-20 text-center">Time Out</th>
                                        <th className="border border-black p-1 w-20 text-center">Advance</th>
                                        <th className="border border-black p-1 text-left pl-2">Sign</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {week.map((date) => {
                                        const isRed = isRedDay(date);
                                        const dateStr = format(date, 'yyyy-MM-dd');
                                        return (
                                            <tr
                                                key={dateStr}
                                                className={`${isRed ? 'bg-red-50' : 'bg-white dark:bg-dark-card'} ${isHolidayMode ? 'cursor-pointer hover:opacity-80' : ''} h-[34px]`}
                                                onClick={() => toggleHoliday(dateStr)}
                                            >
                                                <td className={`border border-black px-2 ${isRed ? 'text-red-700 font-bold' : 'text-gray-900 font-medium'}`}>
                                                    {format(date, 'dd MMM (EEE)')}
                                                </td>
                                                <td className="border border-black"></td>
                                                <td className="border border-black"></td>
                                                <td className="border border-black"></td>
                                                <td className="border border-black"></td>
                                                <td className="border border-black">
                                                    {isRed && date.getDay() === 0 && <span className="text-[10px] text-red-400 pl-2 uppercase font-bold">Sunday</span>}
                                                    {isRed && date.getDay() !== 0 && <span className="text-[10px] text-red-400 pl-2 uppercase font-bold">Public Holiday</span>}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    ))}
                </div>

                {/* Footer Notes */}
                <div className="mt-8 border border-black p-2 h-24 relative">
                    <span className="absolute top-0 left-0 bg-white dark:bg-dark-card px-2 text-[10px] font-bold uppercase -mt-2 ml-2">Remarks / Notes</span>
                </div>

                <div className="mt-6 flex justify-between items-end">
                    <div className="text-center">
                        <div className="w-40 border-b border-black mb-1"></div>
                        <p className="text-[10px] uppercase font-bold">Employee Sign</p>
                    </div>
                    <div className="text-center">
                        <div className="w-40 border-b border-black mb-1"></div>
                        <p className="text-[10px] uppercase font-bold">Supervisor Sign</p>
                    </div>
                </div>

            </div>
        </div>
    );
};
