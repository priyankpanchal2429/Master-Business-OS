'use client';

import React, { useState, useMemo } from 'react';

const isWeekend = (d: Date) => d.getDay() === 0 || d.getDay() === 6;

export const WorkingDaysCounter: React.FC = () => {
    const today = new Date().toISOString().split('T')[0];
    const [startDate, setStartDate] = useState(today);
    const [endDate, setEndDate] = useState(today);
    const [excludeHolidays, setExcludeHolidays] = useState('');

    const { workingDays, weekends, totalDays, holidayCount } = useMemo(() => {
        const start = new Date(startDate);
        const end = new Date(endDate);
        if (isNaN(start.getTime()) || isNaN(end.getTime()) || end < start) {
            return { workingDays: 0, weekends: 0, totalDays: 0, holidayCount: 0 };
        }

        const holidays = excludeHolidays
            .split(',')
            .map(s => s.trim())
            .filter(Boolean);

        let workingDays = 0;
        let weekends = 0;
        const current = new Date(start);

        while (current <= end) {
            if (!isWeekend(current)) {
                const dateStr = current.toISOString().split('T')[0];
                if (!holidays.includes(dateStr)) workingDays++;
            } else {
                weekends++;
            }
            current.setDate(current.getDate() + 1);
        }

        const totalDays = Math.round((end.getTime() - start.getTime()) / 86400000) + 1;
        return { workingDays, weekends, totalDays, holidayCount: holidays.filter(Boolean).length };
    }, [startDate, endDate, excludeHolidays]);

    const inputClass = "w-full bg-slate-800/50 border border-slate-700 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/30 transition-all";

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                    <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Start Date</label>
                    <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className={inputClass} />
                </div>
                <div>
                    <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">End Date</label>
                    <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className={inputClass} />
                </div>
            </div>

            <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                    Exclude Holidays <span className="text-slate-600 normal-case font-normal">(comma-separated dates: YYYY-MM-DD)</span>
                </label>
                <input
                    type="text"
                    value={excludeHolidays}
                    onChange={e => setExcludeHolidays(e.target.value)}
                    placeholder="e.g. 2024-01-26, 2024-08-15"
                    className={inputClass}
                />
            </div>

            {/* Results */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-blue-500/10 border border-blue-500/20 rounded-2xl p-5 text-center">
                    <p className="text-xs font-semibold text-blue-400 uppercase tracking-wider mb-2">Working Days</p>
                    <p className="text-3xl font-black text-white">{workingDays}</p>
                </div>
                <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-5 text-center">
                    <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Weekends</p>
                    <p className="text-3xl font-black text-slate-300">{weekends}</p>
                </div>
                <div className="bg-rose-500/10 border border-rose-500/20 rounded-2xl p-5 text-center">
                    <p className="text-xs font-semibold text-rose-400 uppercase tracking-wider mb-2">Holidays</p>
                    <p className="text-3xl font-black text-white">{holidayCount}</p>
                </div>
                <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-5 text-center">
                    <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Total Days</p>
                    <p className="text-3xl font-black text-slate-300">{totalDays}</p>
                </div>
            </div>
        </div>
    );
};
