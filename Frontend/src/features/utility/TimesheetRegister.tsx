'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { getEmployees, Employee } from '../employees/employee.service';
import { motion, AnimatePresence } from 'framer-motion';

// --- Types ---
interface DayData {
    date: Date;
    dayName: string;
    dayNum: number;
    isSunday: boolean;
    isHoliday: boolean;
    holidayName?: string;
}

interface WeekData {
    weekNum: number;
    startDate: string;
    endDate: string;
    days: DayData[];
}

interface TimesheetRegisterProps {
    isOpen: boolean;
    onClose: () => void;
}

// --- Icons ---
const Icons = {
    Print: () => <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" /></svg>,
    Close: () => <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>,
    User: () => <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>,
    Calendar: () => <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>,
};

// --- Helper Functions ---
const getDaysInMonth = (year: number, month: number): Date[] => {
    const days: Date[] = [];
    const date = new Date(year, month, 1);
    while (date.getMonth() === month) {
        days.push(new Date(date));
        date.setDate(date.getDate() + 1);
    }
    return days;
};

const formatDate = (date: Date): string => {
    // Print Format: 01-Jan-2024
    return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).split(' ').join('-');
};

const getDayName = (date: Date): string => {
    return date.toLocaleDateString('en-IN', { weekday: 'short' });
};

const parseHolidayDates = (holidayString: string, year: number, month: number): Map<string, string> => {
    const holidays = new Map<string, string>();
    const fixedHolidays: Record<string, string> = {
        '1-26': 'Republic Day',
        '8-15': 'Independence Day',
        '10-2': 'Gandhi Jayanti',
        '12-25': 'Christmas'
    };

    Object.entries(fixedHolidays).forEach(([key, name]) => {
        const [m, d] = key.split('-').map(Number);
        if (m === month + 1) {
            const dateKey = `${year}-${month}-${d}`;
            holidays.set(dateKey, name);
        }
    });

    if (!holidayString.trim()) return holidays;

    const entries = holidayString.split(',').map(s => s.trim());
    entries.forEach(entry => {
        const [datePart, ...nameParts] = entry.split(':');
        const day = parseInt(datePart.trim(), 10);
        if (!isNaN(day) && day >= 1 && day <= 31) {
            const dateKey = `${year}-${month}-${day}`;
            const name = nameParts.join(':').trim() || 'Holiday';
            holidays.set(dateKey, name);
        }
    });
    return holidays;
};

// --- Printable Content Component ---
const PrintableContent: React.FC<{
    selectedEmployee: Employee | null;
    selectedMonth: number;
    selectedYear: number;
    months: string[];
    weeks: WeekData[];
    workingDays: number;
    totalSundays: number;
    totalHolidays: number;
}> = ({ selectedEmployee, selectedMonth, selectedYear, months, weeks, workingDays, totalSundays, totalHolidays }) => {

    // Flatten weeks into a single array of days for a cleaner list view
    const allDays = weeks.flatMap(w => w.days);

    return (
        <div className="print-container">
            {/* Professional Header */}
            <div className="print-header">
                <div className="header-main-row">
                    {/* Left: Employee Info */}
                    <div className="employee-info">
                        <span className="label">EMPLOYEE NAME</span>
                        <span className="value">{selectedEmployee?.first_name} {selectedEmployee?.last_name}</span>
                    </div>

                    {/* Right: Period & Month */}
                    <div className="period-info">
                        <span className="period-month">{months[selectedMonth]} {selectedYear}</span>
                    </div>
                </div>

                {/* Week Ranges Row */}
                <div className="week-ranges">
                    {weeks.map((week) => {
                        const start = week.days[0].date.getDate();
                        const end = week.days[week.days.length - 1].date.getDate();
                        return (
                            <div key={week.weekNum} className="week-badge">
                                <span className="w-label">WEEK {week.weekNum}</span>
                                <span className="w-dates">{start} - {end}</span>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Main Register Table */}
            <table className="register-table">
                <thead>
                    <tr>
                        <th className="th-date">Date</th>
                        <th className="th-day">Day</th>
                        <th className="th-time">Time In</th>
                        <th className="th-time">Time Out</th>
                        <th className="th-adv">Advance</th>
                        <th className="th-sign">Remarks</th>
                    </tr>
                </thead>
                <tbody>
                    {allDays.map((day) => {
                        const isSunday = day.isSunday;
                        const isHoliday = day.isHoliday;

                        // Check if this is the last day of a week (Sunday) to draw a separator line
                        const isWeekDivider = day.dayName === 'Sun';

                        let rowClass = 'data-row';
                        if (isSunday) rowClass += ' row-sunday';
                        if (isHoliday) rowClass += ' row-holiday';
                        if (isWeekDivider) rowClass += ' week-divider';

                        return (
                            <tr key={day.date.toISOString()} className={rowClass}>
                                <td className="td-date">{day.date.getDate().toString().padStart(2, '0')}</td>
                                <td className="td-day">{day.dayName.toUpperCase()}</td>
                                <td className="td-time">
                                    {(isSunday || isHoliday) ? 'OFF' : ''}
                                </td>
                                <td className="td-time">
                                    {(isSunday || isHoliday) ? 'OFF' : ''}
                                </td>
                                <td className="td-adv"></td>
                                <td className="td-sign">
                                    {isHoliday && <span className="holiday-pill">{day.holidayName}</span>}
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>

            {/* Footer Summary */}
            <div className="print-footer">
                <div className="summary-block">
                    <div className="summary-item">
                        <span className="s-label">Working Days</span>
                        <span className="s-val">{workingDays}</span>
                    </div>
                    <div className="summary-item">
                        <span className="s-label">Sundays</span>
                        <span className="s-val text-red-600">{totalSundays}</span>
                    </div>
                    <div className="summary-item">
                        <span className="s-label">Holidays</span>
                        <span className="s-val text-red-600">{totalHolidays}</span>
                    </div>
                    <div className="summary-item highlighted">
                        <span className="s-label">Total Days</span>
                        <span className="s-val">{workingDays + totalSundays + totalHolidays}</span>
                    </div>
                </div>
            </div>
        </div>
    );
};

// --- Main Component ---
export const TimesheetRegister: React.FC<TimesheetRegisterProps> = ({ isOpen, onClose }) => {
    const [employees, setEmployees] = useState<Employee[]>([]);
    const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>('');
    const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth());
    const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
    const [holidayInput, setHolidayInput] = useState<string>('');
    const [showPreview, setShowPreview] = useState<boolean>(false);

    useEffect(() => {
        const fetchEmployees = async () => {
            try {
                const employeeData = await getEmployees();
                setEmployees(employeeData.filter((emp: Employee) => emp.status === 'ACTIVE'));
            } catch (error) {
                console.error('Failed to fetch employees:', error);
            }
        };
        if (isOpen) fetchEmployees();
    }, [isOpen]);

    const selectedEmployee = useMemo(() => employees.find(emp => emp.id === selectedEmployeeId), [employees, selectedEmployeeId]);

    const { weeks, totalWorkingDays, totalSundays, totalHolidays } = useMemo(() => {
        const days = getDaysInMonth(selectedYear, selectedMonth);
        const holidays = parseHolidayDates(holidayInput, selectedYear, selectedMonth);

        const weekMap: Map<number, DayData[]> = new Map();
        let currentWeekNum = 1;
        let workingDays = 0;
        let sundays = 0;
        let holidayCount = 0;

        days.forEach(date => {
            const isSunday = date.getDay() === 0;
            const dateKey = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
            const isHoliday = holidays.has(dateKey);
            const holidayName = holidays.get(dateKey);

            if (isSunday) sundays++;
            else if (isHoliday) holidayCount++;
            else workingDays++;

            const dayInfo: DayData = {
                date,
                dayName: getDayName(date),
                dayNum: date.getDate(),
                isSunday,
                isHoliday,
                holidayName,
            };

            // Start new week on Monday, unless it's the 1st of the month
            if (date.getDay() === 1 && date.getDate() !== 1) {
                currentWeekNum++;
            }

            if (!weekMap.has(currentWeekNum)) {
                weekMap.set(currentWeekNum, []);
            }
            weekMap.get(currentWeekNum)!.push(dayInfo);
        });

        const weeksArray: WeekData[] = [];
        weekMap.forEach((weekDays, weekNum) => {
            const startDay = weekDays[0].date.getDate().toString().padStart(2, '0');
            const endDay = weekDays[weekDays.length - 1].date.getDate().toString().padStart(2, '0');
            weeksArray.push({
                weekNum,
                startDate: startDay,
                endDate: endDay,
                days: weekDays,
            });
        });

        return {
            weeks: weeksArray.sort((a, b) => a.weekNum - b.weekNum),
            totalWorkingDays: workingDays,
            totalSundays: sundays,
            totalHolidays: holidayCount,
        };
    }, [selectedYear, selectedMonth, holidayInput]);

    const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const years = Array.from({ length: 10 }, (_, i) => selectedYear - 5 + i);

    const handlePrint = () => window.print();

    // Prevent scrolling background when modal is open
    useEffect(() => {
        if (isOpen) document.body.style.overflow = 'hidden';
        else document.body.style.overflow = 'unset';
        return () => { document.body.style.overflow = 'unset'; };
    }, [isOpen]);

    return (
        <AnimatePresence>
            {isOpen && (
                <div className="fixed inset-0 z-50 overflow-auto">
                    {/* Backdrop */}
                    <div
                        onClick={onClose}
                        className="fixed inset-0 bg-black/80 backdrop-blur-md no-print"
                    />

                    {/* Modal Content - CONFIG MODE */}
                    {!showPreview && (
                        <div className="relative min-h-screen flex items-center justify-center p-4 no-print">
                            <motion.div
                                initial={{ scale: 0.95, opacity: 0, y: 20 }}
                                animate={{ scale: 1, opacity: 1, y: 0 }}
                                exit={{ scale: 0.95, opacity: 0, y: 20 }}
                                className="relative bg-[#1e293b] border border-white/10 rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden"
                            >
                                {/* Premium Header */}
                                <div className="bg-gradient-to-r from-blue-600 to-indigo-600 p-6 relative overflow-hidden">
                                    <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full -translate-y-32 translate-x-32 blur-3xl"></div>
                                    <div className="relative z-10 flex justify-between items-start">
                                        <div>
                                            <h2 className="text-2xl font-bold text-white tracking-tight">Attendance Register</h2>
                                            <p className="text-blue-100 text-sm mt-1">Generate print-ready monthly timesheets.</p>
                                        </div>
                                        <button
                                            onClick={onClose}
                                            className="p-2 bg-white/10 hover:bg-white/20 rounded-xl text-white transition-colors"
                                        >
                                            <Icons.Close />
                                        </button>
                                    </div>
                                </div>

                                {/* Configuration Body */}
                                <div className="p-8 space-y-8">
                                    {/* Employee Selector */}
                                    <div className="space-y-3">
                                        <label className="flex items-center gap-2 text-sm font-semibold text-slate-300 uppercase tracking-wide">
                                            <Icons.User /> Select Employee
                                        </label>
                                        <select
                                            value={selectedEmployeeId}
                                            onChange={(e) => setSelectedEmployeeId(e.target.value)}
                                            className="w-full bg-slate-900/50 border border-slate-700/50 rounded-xl px-4 py-3 text-white text-base focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 outline-none transition-all"
                                        >
                                            <option value="" className="bg-slate-900 text-slate-400">-- Choose an Employee --</option>
                                            {employees.map((emp) => (
                                                <option key={emp.id} value={emp.id} className="bg-slate-900">
                                                    {emp.first_name} {emp.last_name} &bull; {emp.job_title || 'Staff'}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    {/* Date Selection */}
                                    <div className="grid grid-cols-2 gap-6">
                                        <div className="space-y-3">
                                            <label className="flex items-center gap-2 text-sm font-semibold text-slate-300 uppercase tracking-wide">
                                                <Icons.Calendar /> Month
                                            </label>
                                            <div className="relative">
                                                <select
                                                    value={selectedMonth}
                                                    onChange={(e) => setSelectedMonth(Number(e.target.value))}
                                                    className="w-full appearance-none bg-slate-900/50 border border-slate-700/50 rounded-xl px-4 py-3 text-white text-base focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 outline-none transition-all cursor-pointer"
                                                >
                                                    {months.map((m, i) => <option key={i} value={i} className="bg-slate-900">{m}</option>)}
                                                </select>
                                                <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="space-y-3">
                                            <label className="flex items-center gap-2 text-sm font-semibold text-slate-300 uppercase tracking-wide">
                                                <Icons.Calendar /> Year
                                            </label>
                                            <div className="relative">
                                                <select
                                                    value={selectedYear}
                                                    onChange={(e) => setSelectedYear(Number(e.target.value))}
                                                    className="w-full appearance-none bg-slate-900/50 border border-slate-700/50 rounded-xl px-4 py-3 text-white text-base focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 outline-none transition-all cursor-pointer"
                                                >
                                                    {years.map(y => <option key={y} value={y} className="bg-slate-900">{y}</option>)}
                                                </select>
                                                <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Holidays */}
                                    <div className="space-y-3">
                                        <label className="text-sm font-semibold text-slate-300 uppercase tracking-wide">
                                            Additional Holidays <span className="text-slate-500 normal-case ml-1">(Format: DD:Name)</span>
                                        </label>
                                        <input
                                            type="text"
                                            value={holidayInput}
                                            onChange={(e) => setHolidayInput(e.target.value)}
                                            placeholder="e.g. 15:Local Fest, 21:Company Event"
                                            className="w-full bg-slate-900/50 border border-slate-700/50 rounded-xl px-4 py-3 text-white text-base placeholder-slate-600 focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 outline-none transition-all"
                                        />
                                        <p className="text-xs text-slate-500 font-medium">* National holidays (26 Jan, 15 Aug, 2 Oct, 25 Dec) are included automatically.</p>
                                    </div>
                                </div>

                                {/* Footer Actions */}
                                <div className="p-6 bg-slate-900/50 border-t border-white/5 flex items-center justify-end gap-3">
                                    <button
                                        onClick={onClose}
                                        className="px-6 py-3 rounded-xl font-semibold text-slate-300 hover:text-white hover:bg-white/5 transition-all"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        onClick={() => setShowPreview(true)}
                                        disabled={!selectedEmployeeId}
                                        className={`px-6 py-3 rounded-xl font-bold text-white border border-blue-500/30 hover:bg-blue-500/10 transition-all ${!selectedEmployeeId ? 'opacity-50 cursor-not-allowed' : ''
                                            }`}
                                    >
                                        Preview
                                    </button>
                                    <button
                                        onClick={handlePrint}
                                        disabled={!selectedEmployeeId}
                                        className={`px-8 py-3 rounded-xl font-bold text-white shadow-lg shadow-blue-500/25 flex items-center gap-2 transition-all ${selectedEmployeeId
                                            ? 'bg-blue-600 hover:bg-blue-500 hover:scale-[1.02] active:scale-[0.98]'
                                            : 'bg-slate-700 cursor-not-allowed opacity-50'
                                            }`}
                                    >
                                        <Icons.Print />
                                        Print Now
                                    </button>
                                </div>
                            </motion.div>
                        </div>
                    )}

                    {/* PREVIEW MODE CONTAINER (Screen Only) */}
                    {showPreview && (
                        <div className="relative min-h-screen py-10 flex flex-col items-center justify-start no-print pointer-events-auto">
                            {/* Preview Controls */}
                            <div className="sticky top-4 z-50 flex items-center gap-4 bg-slate-900/90 backdrop-blur-xl p-2 pl-6 pr-2 rounded-full border border-white/10 shadow-2xl mb-8">
                                <span className="text-white font-medium text-sm">Print Preview (A4)</span>
                                <div className="h-6 w-px bg-white/10"></div>
                                <button
                                    onClick={() => setShowPreview(false)}
                                    className="px-4 py-2 rounded-full text-sm font-semibold text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
                                >
                                    Edit Config
                                </button>
                                <button
                                    onClick={handlePrint}
                                    className="px-5 py-2 rounded-full text-sm font-bold text-white bg-blue-600 hover:bg-blue-500 transition-colors flex items-center gap-2"
                                >
                                    <Icons.Print /> Print
                                </button>
                                <button
                                    onClick={onClose}
                                    className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
                                >
                                    <Icons.Close />
                                </button>
                            </div>

                            {/* The 'Paper' Visual */}
                            <div className="bg-white shadow-2xl overflow-hidden" style={{ width: '210mm', height: '297mm' }}>
                                {/* This visual container duplicates the structure of print-area but visible on screen */}
                                <PrintableContent
                                    selectedEmployee={selectedEmployee ?? null}
                                    selectedMonth={selectedMonth}
                                    selectedYear={selectedYear}
                                    months={months}
                                    weeks={weeks}
                                    workingDays={totalWorkingDays}
                                    totalSundays={totalSundays}
                                    totalHolidays={totalHolidays}
                                />
                            </div>
                        </div>
                    )}

                    {/* ACTUAL PRINT ELEMENT (Hidden on screen, Visible on Print) */}
                    <div className="print-area">
                        <style>{`
                            @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');

                            @media print {
                                @page {
                                    size: A4 portrait;
                                    margin: 0; /* Reset global margins, we control exact padding */
                                }
                                body {
                                    margin: 0;
                                    background: white;
                                    -webkit-print-color-adjust: exact !important;
                                    print-color-adjust: exact !important;
                                }
                                .no-print { display: none !important; }
                                .print-area { display: block !important; width: 210mm; height: 297mm; }
                            }
                            
                            @media screen {
                                .print-area { display: none; }
                            }

                            /* Container ensures perfect A4 spacing logic */
                            .print-container { 
                                width: 210mm; 
                                height: 297mm; 
                                padding: 12mm 15mm; /* Balanced Margins: Top/Bot 12mm, Side 15mm */
                                box-sizing: border-box;
                                font-family: 'Inter', sans-serif;
                                color: #1e293b;
                                background: white;
                                display: flex;
                                flex-direction: column;
                                justify-content: space-between; /* Header top, Footer bottom */
                            }

                            /* --- HEADER --- */
                            .print-header {
                                margin-bottom: 4mm;
                                border-bottom: 2px solid #0f172a;
                                padding-bottom: 2mm;
                            }
                            .header-main-row {
                                display: flex;
                                justify-content: space-between;
                                align-items: flex-end;
                                margin-bottom: 3mm;
                            }
                            
                            .employee-info {
                                display: flex;
                                flex-direction: column;
                            }
                            .employee-info .label {
                                font-size: 8pt;
                                font-weight: 700;
                                color: #64748b;
                                text-transform: uppercase;
                                letter-spacing: 1px;
                            }
                            .employee-info .value {
                                font-size: 24pt;
                                font-weight: 900;
                                color: #0f172a;
                                text-transform: uppercase;
                                line-height: 1;
                            }

                            .period-info {
                                text-align: right;
                            }
                            .period-month {
                                font-size: 20pt;
                                font-weight: 800;
                                color: #0f172a;
                                text-transform: uppercase;
                                line-height: 1;
                            }

                            .week-ranges {
                                display: flex;
                                gap: 4mm;
                                padding-top: 1mm;
                            }
                            .week-badge {
                                display: flex;
                                flex-direction: column;
                                background: #f1f5f9;
                                padding: 2px 8px;
                                border-radius: 4px;
                                border: 1px solid #e2e8f0;
                            }
                            .w-label {
                                font-size: 6pt;
                                font-weight: 700;
                                color: #64748b;
                                text-transform: uppercase;
                            }
                            .w-dates {
                                font-size: 8pt;
                                font-weight: 700;
                                color: #334155;
                            }

                            /* --- TABLE --- */
                            .register-table {
                                width: 100%;
                                border-collapse: collapse;
                                margin: 4mm 0 auto 0; /* Push against footer */
                                flex-grow: 1; /* Help fill space if needed */
                            }
                            .register-table th {
                                background: #0f172a;
                                color: white;
                                font-size: 9pt;
                                text-transform: uppercase;
                                font-weight: 700;
                                padding: 8px 4px;
                                text-align: center;
                                border: 1px solid #0f172a;
                            }
                            .register-table td {
                                border-left: 1px solid #cbd5e1;
                                border-right: 1px solid #cbd5e1;
                                border-bottom: 1px solid #cbd5e1;
                                font-size: 10pt; /* Larger readability */
                                height: 7mm; /* Taller rows to fill space */
                                vertical-align: middle;
                                padding: 0 4px;
                                color: #334155;
                                font-weight: 500;
                            }
                            
                            /* Column Specifics */
                            .th-date, .td-date { width: 8%; text-align: center; font-weight: 700; }
                            .th-day, .td-day { width: 10%; text-align: center; font-size: 9pt; text-transform: uppercase; font-weight: 600; color: #64748b; }
                            .th-time, .td-time { width: 18%; text-align: center; } 
                            .th-adv, .td-adv { width: 15%; text-align: center; }
                            .th-sign, .td-sign { width: 31%; text-align: center; } 

                            /* Row Styling */
                            .data-row:nth-child(even) { background-color: #f8fafc; }
                            
                            .week-divider td {
                                border-bottom: 2px solid #94a3b8 !important;
                            }

                            /* Status Highlighters */
                            .row-sunday { 
                                background-color: #fecaca !important;  /* Red background for Sunday */
                                color: #7f1d1d; /* Dark red text for contrast */
                                font-weight: 600;
                            }
                            .row-holiday { background-color: #fef2f2 !important; }

                            .sunday-pill {
                                display: none; /* Hide Sunday Pill */
                            }
                            .holiday-pill {
                                display: inline-block;
                                background: #fecdd3;
                                color: #be123c;
                                font-size: 8pt;
                                font-weight: 700;
                                padding: 3px 10px;
                                border-radius: 6px;
                                max-width: 95%;
                                white-space: nowrap;
                                overflow: hidden;
                                text-overflow: ellipsis;
                            }

                            /* --- FOOTER --- */
                            .print-footer {
                                margin-top: 3mm;
                            }
                            
                            .summary-block {
                                display: flex;
                                border: 1px solid #cbd5e1;
                                border-radius: 4px;
                                overflow: hidden;
                                margin-bottom: 0px;
                                background: #f8fafc;
                                max-width: 60%; /* Compact width */
                            }
                            .summary-item {
                                flex: 1;
                                display: flex;
                                flex-direction: column;
                                align-items: center;
                                padding: 2mm 0; /* Reduced padding */
                                border-right: 1px solid #cbd5e1;
                            }
                            .summary-item:last-child { border-right: none; }
                            .summary-item.highlighted { background: #e2e8f0; }
                            
                            .s-label {
                                font-size: 6pt; /* Smaller font */
                                text-transform: uppercase;
                                letter-spacing: 0.5px;
                                color: #64748b;
                                margin-bottom: 2px;
                                font-weight: 600;
                            }
                            .s-val {
                                font-size: 10pt; /* Smaller font */
                                font-weight: 700;
                                color: #0f172a;
                                line-height: 1;
                            }
                            .text-red-600 { color: #dc2626; }
                        `}</style>
                        <PrintableContent
                            selectedEmployee={selectedEmployee ?? null}
                            selectedMonth={selectedMonth}
                            selectedYear={selectedYear}
                            months={months}
                            weeks={weeks}
                            workingDays={totalWorkingDays}
                            totalSundays={totalSundays}
                            totalHolidays={totalHolidays}
                        />
                    </div>
                </div>
            )}
        </AnimatePresence>
    );
};
