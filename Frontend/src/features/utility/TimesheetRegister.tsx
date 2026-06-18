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
    employeeIndex: number;
}> = ({ selectedEmployee, selectedMonth, selectedYear, months, weeks, employeeIndex }) => {

    const allDays = weeks.flatMap(w => w.days);
    const indexStr = String(employeeIndex).padStart(2, '0');

    return (
        <div className="print-container">
            
            {/* Premium Header */}
            <div className="doc-header">
                <div className="company-brand">
                    <div className="company-logo-placeholder">RE</div>
                    <div>
                        <h1 className="company-name">RAJESH ENGINEERING</h1>
                        <p className="company-sub">Attendance Record</p>
                    </div>
                </div>
                
                <div className="meta-details">
                    <div className="meta-block">
                        <span className="meta-label">MONTH & YEAR</span>
                        <span className="meta-value text-blue">{months[selectedMonth].toUpperCase()} {selectedYear}</span>
                    </div>
                    <div className="meta-divider"></div>
                    <div className="meta-block">
                        <span className="meta-label">EMPLOYEE</span>
                        <span className="meta-value text-red-bold">{indexStr} &middot; {selectedEmployee?.first_name} {selectedEmployee?.last_name}</span>
                    </div>
                </div>
            </div>

            {/* Main Register Table */}
            <table className="register-table">
                <thead>
                    <tr>
                        <th className="th-date">Date</th>
                        <th className="th-att">Attendance</th>
                        <th className="th-in">In Time</th>
                        <th className="th-out">Out Time</th>
                        <th className="th-adv">Advance Salary</th>
                        <th className="th-sign">Signature</th>
                    </tr>
                </thead>
                <tbody>
                    {allDays.map((day) => {
                        const isSunday = day.isSunday;

                        if (isSunday) {
                            return (
                                <tr key={day.date.toISOString()} className="data-row row-sunday">
                                    <td className="td-date-sunday">
                                        <span className="date-num">{day.date.getDate().toString().padStart(2, '0')}</span>
                                        <span className="date-day">{day.dayName}</span>
                                    </td>
                                    <td colSpan={5} className="td-sunday-banner">WEEKEND &bull; SUNDAY</td>
                                </tr>
                            );
                        }

                        return (
                            <tr key={day.date.toISOString()} className="data-row">
                                <td className="td-date">
                                    <span className="date-num">{day.date.getDate().toString().padStart(2, '0')}</span>
                                    <span className="date-day">{day.dayName}</span>
                                </td>
                                <td className="td-att"></td>
                                <td className="td-in"></td>
                                <td className="td-out"></td>
                                <td className="td-adv"></td>
                                <td className="td-sign"></td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
};

// --- Main Component ---
export const TimesheetRegister: React.FC<TimesheetRegisterProps> = ({ isOpen, onClose }) => {
    const [employees, setEmployees] = useState<Employee[]>([]);
    const [selectedEmployeeIds, setSelectedEmployeeIds] = useState<string[]>([]);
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

    const isAllSelected = employees.length > 0 && selectedEmployeeIds.length === employees.length;
    const employeesToPrint = useMemo(() => employees.filter(emp => selectedEmployeeIds.includes(emp.id || (emp as any)._id)), [employees, selectedEmployeeIds]);

    const toggleEmployee = (id: string) => {
        setSelectedEmployeeIds(prev => prev.includes(id) ? prev.filter(e => e !== id) : [...prev, id]);
    };

    const toggleAll = () => {
        if (isAllSelected) setSelectedEmployeeIds([]);
        else setSelectedEmployeeIds(employees.map(e => e.id || (e as any)._id));
    };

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
                <div className={`fixed inset-0 z-50 p-4 print-wrapper-reset ${showPreview ? 'overflow-y-auto overflow-x-hidden' : 'flex items-center justify-center'}`}>
                    {/* Backdrop */}
                    <div
                        onClick={onClose}
                        className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm no-print"
                    />

                    {/* Modal Content - CONFIG MODE */}
                    {!showPreview && (
                        <div className="relative min-h-screen flex items-center justify-center p-4 no-print">
                            <motion.div
                                initial={{ scale: 0.95, opacity: 0, y: 20 }}
                                animate={{ scale: 1, opacity: 1, y: 0 }}
                                exit={{ scale: 0.95, opacity: 0, y: 20 }}
                                className="relative bg-white dark:bg-dark-card border border-slate-100 dark:border-dark-card rounded-3xl shadow-xl w-full max-w-2xl overflow-hidden"
                            >
                                {/* Premium Header */}
                                <div className="bg-slate-50 dark:bg-dark-bg border-b border-slate-100 dark:border-dark-card p-6 relative overflow-hidden">
                                    <div className="relative z-10 flex justify-between items-start">
                                        <div>
                                            <h2 className="text-2xl font-bold text-slate-900 dark:text-dark-text tracking-tight">Attendance Register</h2>
                                            <p className="text-slate-500 dark:text-dark-muted text-sm mt-1">Generate print-ready monthly timesheets.</p>
                                        </div>
                                        <button
                                            onClick={onClose}
                                            className="p-2 hover:bg-slate-200/50 rounded-xl text-slate-400 hover:text-slate-700 transition-colors"
                                        >
                                            <Icons.Close />
                                        </button>
                                    </div>
                                </div>

                                {/* Configuration Body */}
                                <div className="p-8 space-y-8">
                                    {/* Employee Selector */}
                                    <div className="space-y-3">
                                        <div className="flex items-center justify-between">
                                            <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 uppercase tracking-wide">
                                                <Icons.User /> Select Employees
                                            </label>
                                            <button 
                                                onClick={toggleAll}
                                                className="text-xs font-bold text-slate-500 dark:text-dark-muted hover:text-slate-955 uppercase tracking-wider"
                                            >
                                                {isAllSelected ? 'Deselect All' : 'Select All'}
                                            </button>
                                        </div>
                                        <div className="bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border/60 rounded-xl overflow-hidden flex flex-col">
                                            <div className="max-h-48 overflow-y-auto custom-scrollbar p-2 flex flex-col gap-1">
                                                {employees.length === 0 && <p className="text-slate-400 text-sm p-4 text-center">Loading employees...</p>}
                                                {employees.map((emp) => {
                                                    const empId = emp.id || (emp as any)._id;
                                                    const isSelected = selectedEmployeeIds.includes(empId);
                                                    return (
                                                        <div 
                                                            key={empId}
                                                            onClick={() => toggleEmployee(empId)}
                                                            className={`flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer transition-colors ${isSelected ? 'bg-slate-900/5 text-slate-900 dark:text-dark-text font-bold' : 'hover:bg-slate-100 dark:hover:bg-dark-hover text-slate-600 dark:text-slate-300'}`}
                                                        >
                                                            <div className={`w-5 h-5 rounded border flex items-center justify-center transition-colors ${isSelected ? 'bg-slate-900 border-slate-900 text-white' : 'border-slate-300 bg-transparent'}`}>
                                                                {isSelected && <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>}
                                                            </div>
                                                            <span className="font-medium text-sm">{emp.first_name} {emp.last_name}</span>
                                                            <span className="text-xs text-slate-400 ml-auto uppercase font-bold tracking-widest">{emp.job_title || 'Staff'}</span>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Date Selection */}
                                    <div className="grid grid-cols-2 gap-6">
                                        <div className="space-y-3">
                                            <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 uppercase tracking-wide">
                                                <Icons.Calendar /> Month
                                            </label>
                                            <div className="relative">
                                                <select
                                                    value={selectedMonth}
                                                    onChange={(e) => setSelectedMonth(Number(e.target.value))}
                                                    className="w-full appearance-none bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-4 py-3 text-slate-900 dark:text-dark-text text-base focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400 outline-none transition-all cursor-pointer"
                                                >
                                                    {months.map((m, i) => <option key={i} value={i}>{m}</option>)}
                                                </select>
                                                <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="space-y-3">
                                            <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 uppercase tracking-wide">
                                                <Icons.Calendar /> Year
                                            </label>
                                            <div className="relative">
                                                <select
                                                    value={selectedYear}
                                                    onChange={(e) => setSelectedYear(Number(e.target.value))}
                                                    className="w-full appearance-none bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-4 py-3 text-slate-900 dark:text-dark-text text-base focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400 outline-none transition-all cursor-pointer"
                                                >
                                                    {years.map(y => <option key={y} value={y}>{y}</option>)}
                                                </select>
                                                <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Holidays */}
                                    <div className="space-y-3">
                                        <label className="text-sm font-semibold text-slate-700 uppercase tracking-wide">
                                            Additional Holidays <span className="text-slate-450 normal-case ml-1">(Format: DD:Name)</span>
                                        </label>
                                        <input
                                            type="text"
                                            value={holidayInput}
                                            onChange={(e) => setHolidayInput(e.target.value)}
                                            placeholder="e.g. 15:Local Fest, 21:Company Event"
                                            className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-4 py-3 text-slate-900 dark:text-dark-text text-base placeholder-slate-400 focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400 outline-none transition-all"
                                        />
                                        <p className="text-xs text-slate-450 font-medium">* National holidays (26 Jan, 15 Aug, 2 Oct, 25 Dec) are included automatically.</p>
                                    </div>
                                </div>

                                {/* Footer Actions */}
                                <div className="p-6 bg-slate-50 dark:bg-dark-bg border-t border-slate-100 dark:border-dark-card flex items-center justify-end gap-3">
                                    <button
                                        onClick={onClose}
                                        className="px-6 py-3 rounded-xl font-semibold text-slate-500 dark:text-dark-muted hover:text-slate-900 hover:bg-slate-100 dark:hover:bg-dark-hover/50 transition-all"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        onClick={() => setShowPreview(true)}
                                        disabled={selectedEmployeeIds.length === 0}
                                        className={`px-6 py-3 rounded-xl font-bold text-slate-700 border border-slate-200 dark:border-dark-border hover:bg-slate-50 dark:hover:bg-dark-hover transition-all ${selectedEmployeeIds.length === 0 ? 'opacity-50 cursor-not-allowed' : ''
                                            }`}
                                    >
                                        Preview ({selectedEmployeeIds.length})
                                    </button>
                                    <button
                                        onClick={handlePrint}
                                        disabled={selectedEmployeeIds.length === 0}
                                        className={`px-8 py-3 rounded-xl font-bold text-white flex items-center gap-2 transition-all ${selectedEmployeeIds.length > 0
                                            ? 'bg-slate-900 hover:bg-slate-800 hover:scale-[1.02] active:scale-[0.98] shadow-sm'
                                            : 'bg-slate-300 cursor-not-allowed opacity-50'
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
                                <div className="h-6 w-px bg-white dark:bg-dark-card/10"></div>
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

                            {/* The 'Paper' Visuals */}
                            <div className="flex flex-col gap-8 pb-10">
                                {employeesToPrint.map((emp) => (
                                    <div key={emp.id || (emp as any)._id} className="bg-white dark:bg-dark-card shadow-2xl overflow-hidden shrink-0" style={{ width: '210mm', height: '297mm' }}>
                                        <PrintableContent
                                            selectedEmployee={emp}
                                            selectedMonth={selectedMonth}
                                            selectedYear={selectedYear}
                                            months={months}
                                            weeks={weeks}
                                            employeeIndex={employees.findIndex(e => (e.id || (e as any)._id) === (emp.id || (emp as any)._id)) + 1}
                                        />
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* ACTUAL PRINT ELEMENT (Hidden on screen, Visible on Print) */}
                    <div className="print-area">
                        <style>{`
                            @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap');

                            @media print {
                                @page {
                                    size: A4 portrait;
                                    margin: 0; 
                                }
                                html, body {
                                    margin: 0 !important;
                                    padding: 0 !important;
                                    background: white !important;
                                    background-color: white !important;
                                    height: auto !important;
                                    -webkit-print-color-adjust: exact !important;
                                    print-color-adjust: exact !important;
                                }
                                #root {
                                    background: white !important;
                                    background-color: white !important;
                                }
                                .no-print { display: none !important; }
                                .print-wrapper-reset {
                                    position: static !important;
                                    display: block !important;
                                    height: auto !important;
                                    overflow: visible !important;
                                }
                                .print-area { 
                                    display: block !important; 
                                    position: absolute !important;
                                    top: 0 !important;
                                    left: 0 !important;
                                    width: 100% !important; 
                                    height: auto !important; /* Allow multi-page growth */
                                    background: white !important;
                                    z-index: 999999 !important;
                                    margin: 0 !important;
                                    padding: 0 !important;
                                }
                                .print-page-wrapper {
                                    width: 100vw !important;
                                    height: 100vh !important;
                                    page-break-after: always;
                                    break-after: page;
                                    overflow: hidden;
                                }
                                .print-page-wrapper:last-child {
                                    page-break-after: auto;
                                    break-after: auto;
                                }
                            }
                            
                            @media screen {
                                .print-area { display: none; }
                            }

                            .print-container { 
                                width: 100%; 
                                height: 100%;
                                font-family: 'Inter', sans-serif;
                                color: #0f172a;
                                background: white;
                                padding: 0.5cm 0.5cm 1cm 3cm; /* Constraints: Top/Right 0.5cm, Bottom 1cm, Left 3cm */
                                box-sizing: border-box;
                                display: flex;
                                flex-direction: column;
                            }

                            /* --- PREMIUM HEADER --- */
                            .doc-header {
                                display: flex;
                                justify-content: space-between;
                                align-items: flex-end;
                                padding-bottom: 4mm;
                                margin-bottom: 2mm;
                                border-bottom: 2px solid #e2e8f0;
                            }
                            
                            .company-brand {
                                display: flex;
                                align-items: center;
                                gap: 4mm;
                            }
                            .company-logo-placeholder {
                                width: 12mm;
                                height: 12mm;
                                background: #0f172a;
                                color: white;
                                font-weight: 900;
                                font-size: 14pt;
                                display: flex;
                                align-items: center;
                                justify-content: center;
                                border-radius: 4px;
                                letter-spacing: -1px;
                            }
                            .company-name {
                                margin: 0;
                                font-size: 16pt;
                                font-weight: 900;
                                color: #0f172a;
                                letter-spacing: -0.5px;
                                line-height: 1.1;
                            }
                            .company-sub {
                                margin: 0;
                                font-size: 8pt;
                                font-weight: 600;
                                color: #64748b;
                                text-transform: uppercase;
                                letter-spacing: 1px;
                            }

                            .meta-details {
                                display: flex;
                                align-items: center;
                                gap: 6mm;
                                background: #f8fafc;
                                padding: 3mm 5mm;
                                border-radius: 8px;
                                border: 1px solid #e2e8f0;
                            }
                            .meta-block {
                                display: flex;
                                flex-direction: column;
                                align-items: flex-end;
                            }
                            .meta-divider {
                                width: 1px;
                                height: 8mm;
                                background: #cbd5e1;
                            }
                            .meta-label {
                                font-size: 6pt;
                                font-weight: 700;
                                color: #94a3b8;
                                text-transform: uppercase;
                                letter-spacing: 0.5px;
                                margin-bottom: 1px;
                            }
                            .meta-value {
                                font-size: 10pt;
                                font-weight: 800;
                            }
                            .text-blue { color: #2563eb; }
                            .text-slate { color: #0f172a; }
                            .text-red-bold { color: #dc2626; font-weight: 900; }

                            /* --- TABLE DESIGN --- */
                            .register-table {
                                width: 100%;
                                border-collapse: collapse; /* Changed to collapse for strict printing borders */
                                border: 1px solid #94a3b8; /* Darker border */
                            }
                            .register-table th, .register-table td {
                                text-align: center;
                                border-right: 1px solid #94a3b8; /* Darker border */
                                border-bottom: 1px solid #94a3b8; /* Darker border */
                            }
                            .register-table th:last-child, .register-table td:last-child {
                                border-right: none;
                            }
                            
                            /* Header Cells */
                            .register-table th {
                                background-color: #f8fafc;
                                color: #475569;
                                font-weight: 700;
                                font-size: 8pt;
                                padding: 4px;
                                text-transform: uppercase;
                                letter-spacing: 0.5px;
                                border-bottom: 2px solid #94a3b8; /* Darker border */
                            }

                            /* Column Widths */
                            .th-date { width: 10%; }
                            .th-att { width: 16%; }
                            .th-in { width: 18%; }
                            .th-out { width: 18%; }
                            .th-adv { width: 18%; }
                            .th-sign { width: 20%; }

                            /* Normal Cells */
                            .td-date {
                                background-color: #f1f5f9; 
                                display: flex;
                                flex-direction: column;
                                justify-content: center;
                                align-items: center;
                                height: 100%;
                            }
                            .date-num {
                                font-weight: 800;
                                font-size: 10pt;
                                color: #0f172a;
                                line-height: 1;
                            }
                            .date-day {
                                font-weight: 600;
                                font-size: 6pt;
                                color: #64748b;
                                text-transform: uppercase;
                                margin-top: 1px;
                            }

                            .td-adv {
                                background-color: #ecfccb; /* More visible light green */
                                border-left: 1px solid #bef264 !important;
                                border-right: 1px solid #bef264 !important;
                            }

                            /* Row Heights */
                            .register-table td {
                                height: 8.1mm; /* Forces rows to perfectly reach the 1cm bottom margin across all print engines */
                                padding: 0;
                            }

                            /* SUNDAY ROW */
                            .row-sunday td {
                                border-bottom: 1px solid #fecaca;
                            }
                            .td-date-sunday {
                                background-color: #fef2f2 !important;
                                display: flex;
                                flex-direction: column;
                                justify-content: center;
                                align-items: center;
                                height: 100%;
                            }
                            .td-date-sunday .date-num { color: #dc2626; }
                            .td-date-sunday .date-day { color: #f87171; }
                            
                            .td-sunday-banner {
                                background-color: #fef2f2 !important;
                                color: #ef4444;
                                font-weight: 800;
                                font-size: 9pt;
                                letter-spacing: 4px;
                                text-transform: uppercase;
                            }

                        `}</style>
                        {employeesToPrint.map((emp) => (
                            <div key={emp.id || (emp as any)._id} className="print-page-wrapper">
                                <PrintableContent
                                    selectedEmployee={emp}
                                    selectedMonth={selectedMonth}
                                    selectedYear={selectedYear}
                                    months={months}
                                    weeks={weeks}
                                    employeeIndex={employees.findIndex(e => (e.id || (e as any)._id) === (emp.id || (emp as any)._id)) + 1}
                                />
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </AnimatePresence>
    );
};
