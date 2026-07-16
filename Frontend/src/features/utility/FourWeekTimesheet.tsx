'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { getEmployees, Employee } from '../employees/employee.service';
import { motion, AnimatePresence } from 'framer-motion';
import { format, addDays, getWeek, startOfWeek, addWeeks } from 'date-fns';
import { Icons } from '../../components/Icons';

interface FourWeekTimesheetProps {
    isOpen: boolean;
    onClose: () => void;
}

// --- Printable Content Component ---
const PrintableContent: React.FC<{
    selectedEmployee: Employee;
    startDate: Date;
    dates: Date[];
    salaryDate: string;
    nextSalaryDate: string;
}> = ({ selectedEmployee, startDate, dates, salaryDate, nextSalaryDate }) => {

    return (
        <div className="print-container">
            {/* Premium Header */}
            <div className="doc-header">
                <div className="company-brand">
                    <div className="company-logo-placeholder">RE</div>
                    <div>
                        <h1 className="company-name">RAJESH ENGINEERING</h1>
                        <p className="company-sub">4-Week Timesheet Record</p>
                    </div>
                </div>
                
                <div className="meta-details">
                    <div className="meta-block">
                        <span className="meta-label">PERIOD</span>
                        <span className="meta-value text-blue">WEEK {getWeek(startDate)}-{getWeek(dates[7])} / {getWeek(dates[14])}-{getWeek(dates[21])}</span>
                    </div>
                    <div className="meta-divider"></div>
                    <div className="meta-block">
                        <span className="meta-label">EMPLOYEE</span>
                        <span className="meta-value-emp">{selectedEmployee.first_name} {selectedEmployee.last_name}</span>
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
                    {dates.map((date, idx) => {
                        const isSunday = date.getDay() === 0;
                        const dateNum = format(date, 'dd');
                        const dayName = format(date, 'EEE');
                        const dateKey = format(date, 'yyyy-MM-dd');
                        const isSalaryDay = salaryDate && dateKey === salaryDate;
                        const isNextSalaryDay = nextSalaryDate && dateKey === nextSalaryDate;

                        // Check if it's the start of a new week (every 7 days)
                        const isNewWeekStart = idx % 7 === 0;

                        if (isSunday) {
                            return (
                                <React.Fragment key={date.toISOString()}>
                                    {isNewWeekStart && (
                                        <tr><td colSpan={6} className="week-divider">Week {getWeek(date)}</td></tr>
                                    )}
                                    <tr className="data-row row-sunday">
                                        <td className="td-date-sunday">
                                            <span className="date-num">{dateNum}</span>
                                            <span className="date-day">{dayName}</span>
                                        </td>
                                        <td colSpan={5} className="td-sunday-banner">WEEKEND &bull; SUNDAY</td>
                                    </tr>
                                </React.Fragment>
                            );
                        }

                        return (
                            <React.Fragment key={date.toISOString()}>
                                {isNewWeekStart && (
                                    <tr><td colSpan={6} className="week-divider">Week {getWeek(date)}</td></tr>
                                )}
                                <tr className={`data-row${isSalaryDay ? ' row-salary' : isNextSalaryDay ? ' row-next-salary' : ''}`}>
                                    <td className={`td-date${isSalaryDay ? ' td-salary-date' : isNextSalaryDay ? ' td-next-salary-date' : ''}`}>
                                        <span className="date-num">{dateNum}</span>
                                        <span className="date-day">{dayName}</span>
                                    </td>
                                    <td className="td-att"></td>
                                    <td className="td-in"></td>
                                    <td className="td-out"></td>
                                    <td className="td-adv"></td>
                                    <td className="td-sign">
                                        {isSalaryDay && <span className="salary-watermark">SALARY DAY</span>}
                                        {isNextSalaryDay && <span className="next-salary-watermark">SALARY DAY</span>}
                                    </td>
                                </tr>
                            </React.Fragment>
                        );
                    })}
                </tbody>
            </table>

            {/* Footer Section to fill bottom gap */}
            <div className="doc-footer">
                <div className="footer-signatures">
                    <div className="sign-block">
                        <div className="sign-line"></div>
                        <span>Employee Signature</span>
                    </div>
                    <div className="sign-block">
                        <div className="sign-line"></div>
                        <span>Supervisor Signature</span>
                    </div>
                </div>
            </div>
        </div>
    );
};

export const FourWeekTimesheet: React.FC<FourWeekTimesheetProps> = ({ isOpen, onClose }) => {
    const [employees, setEmployees] = useState<Employee[]>([]);
    const [selectedEmployeeIds, setSelectedEmployeeIds] = useState<string[]>([]);
    const [startDate, setStartDate] = useState<string>(() => {
        const today = new Date();
        const currentWeekMonday = startOfWeek(today, { weekStartsOn: 1 });
        const nextWeekMonday = addWeeks(currentWeekMonday, 1);
        return format(nextWeekMonday, 'yyyy-MM-dd');
    });

    const salaryDate = useMemo(() => {
        const start = new Date(startDate);
        return format(addDays(start, 12), 'yyyy-MM-dd');
    }, [startDate]);

    const nextSalaryDate = useMemo(() => {
        const start = new Date(startDate);
        return format(addDays(start, 26), 'yyyy-MM-dd');
    }, [startDate]);

    const weekOptions = useMemo(() => {
        const today = new Date();
        const currentWeekMonday = startOfWeek(today, { weekStartsOn: 1 });
        const options = [];
        // Generate a calendar of 52 weeks centered around today (-12 weeks to +40 weeks)
        for (let i = -12; i <= 40; i++) {
            const monday = addWeeks(currentWeekMonday, i);
            const weekNum = getWeek(monday);
            const year = monday.getFullYear();
            const label = `Week ${weekNum} (${format(monday, 'dd MMM yyyy')} - ${format(addDays(monday, 27), 'dd MMM yyyy')}) ${year}`;
            const value = format(monday, 'yyyy-MM-dd');
            options.push({ value, label });
        }
        return options;
    }, []);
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
    const employeesToPrint = useMemo(() => employees.filter(emp => selectedEmployeeIds.includes(emp.id || (emp as { _id?: string })._id || '')), [employees, selectedEmployeeIds]);

    const toggleEmployee = (id: string) => {
        setSelectedEmployeeIds(prev => prev.includes(id) ? prev.filter(e => e !== id) : [...prev, id]);
    };

    const toggleAll = () => {
        if (isAllSelected) setSelectedEmployeeIds([]);
        else setSelectedEmployeeIds(employees.map(e => e.id || (e as { _id?: string })._id || ''));
    };

    const dates = useMemo(() => {
        const start = new Date(startDate);
        const arr = [];
        for (let i = 0; i < 28; i++) {
            arr.push(addDays(start, i));
        }
        return arr;
    }, [startDate]);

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
                <div className={`fixed inset-0 z-[60] p-4 print-wrapper-reset ${showPreview ? 'overflow-y-auto overflow-x-hidden' : 'flex items-center justify-center'}`}>
                    {/* Backdrop */}
                    <div
                        onClick={onClose}
                        className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm no-print"
                    />

                    {/* Modal Content - CONFIG MODE */}
                    {!showPreview && (
                        <div className="relative min-h-screen flex items-center justify-center p-4 no-print w-full">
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
                                            <h2 className="text-2xl font-bold text-slate-900 dark:text-dark-text tracking-tight">4-Week Timesheet</h2>
                                            <p className="text-slate-500 dark:text-dark-muted text-sm mt-1">Generate print-ready 4-week timesheets on a single page.</p>
                                        </div>
                                        <button
                                            onClick={onClose}
                                            className="p-2 hover:bg-slate-200/50 rounded-xl text-slate-400 hover:text-slate-700 transition-colors"
                                        >
                                            <Icons.X className="w-5 h-5" />
                                        </button>
                                    </div>
                                </div>

                                {/* Configuration Body */}
                                <div className="p-8 space-y-8">
                                    {/* Automatic Date Selection Selector */}
                                    <div className="space-y-4">
                                        <div className="space-y-3">
                                            <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 uppercase tracking-wide">
                                                <Icons.Calendar className="w-4 h-4" /> Timesheet Period
                                            </label>
                                            <div className="relative">
                                                <select
                                                    value={startDate}
                                                    onChange={(e) => setStartDate(e.target.value)}
                                                    className="w-full appearance-none bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-4 py-4 text-slate-900 dark:text-dark-text text-base focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400 outline-none transition-all cursor-pointer"
                                                >
                                                    {weekOptions.map((opt) => (
                                                        <option key={opt.value} value={opt.value}>
                                                            {opt.label}
                                                        </option>
                                                    ))}
                                                </select>
                                                <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                                    </svg>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Calculated Paydays Review Card */}
                                        <div className="grid grid-cols-2 gap-4 bg-slate-50 dark:bg-dark-bg border border-slate-100 dark:border-dark-card rounded-2xl p-4">
                                            <div className="space-y-1">
                                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Calculated Payday</span>
                                                <div className="flex items-center gap-2 text-slate-900 dark:text-dark-text font-bold text-sm">
                                                    <Icons.Rupee className="w-3.5 h-3.5 text-slate-500 dark:text-dark-muted" />
                                                    {format(new Date(salaryDate), 'dd MMM yyyy')}
                                                    <span className="text-[9px] bg-slate-200/50 px-1.5 py-0.5 rounded font-medium text-slate-600 dark:text-slate-300 uppercase tracking-wide">Week {getWeek(new Date(salaryDate))} Sat</span>
                                                </div>
                                            </div>
                                            <div className="space-y-1">
                                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Calculated Next Payday</span>
                                                <div className="flex items-center gap-2 text-slate-900 dark:text-dark-text font-bold text-sm">
                                                    <Icons.Rupee className="w-3.5 h-3.5 text-slate-500 dark:text-dark-muted" />
                                                    {format(new Date(nextSalaryDate), 'dd MMM yyyy')}
                                                    <span className="text-[9px] bg-slate-200/50 px-1.5 py-0.5 rounded font-medium text-slate-600 dark:text-slate-300 uppercase tracking-wide">Week {getWeek(new Date(nextSalaryDate))} Sat</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Employee Selector */}
                                    <div className="space-y-3">
                                        <div className="flex items-center justify-between">
                                            <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 uppercase tracking-wide">
                                                <Icons.Users className="w-4 h-4" /> Select Employees
                                            </label>
                                            <button 
                                                onClick={toggleAll}
                                                className="text-xs font-bold text-slate-500 dark:text-dark-muted hover:text-slate-900 uppercase tracking-wider"
                                            >
                                                {isAllSelected ? 'Deselect All' : 'Select All'}
                                            </button>
                                        </div>
                                        <div className="bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border/60 rounded-xl overflow-hidden flex flex-col">
                                            <div className="max-h-56 overflow-y-auto custom-scrollbar p-2 flex flex-col gap-1">
                                                {employees.length === 0 && <p className="text-slate-400 text-sm p-4 text-center">Loading employees...</p>}
                                                {employees.map((emp) => {
                                                    const empId = emp.id || (emp as { _id?: string })._id || '';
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
                                                            <span className="font-bold text-base">{emp.first_name} {emp.last_name}</span>
                                                            <span className="text-xs text-slate-450 ml-auto uppercase font-bold tracking-widest">{emp.job_title || 'Staff'}</span>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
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
                                        <Icons.Printer className="w-4 h-4" />
                                        Print Now
                                    </button>
                                </div>
                            </motion.div>
                        </div>
                    )}

                    {/* PREVIEW MODE CONTAINER (Screen Only) */}
                    {showPreview && (
                        <div className="relative min-h-screen py-10 flex flex-col items-center justify-start no-print pointer-events-auto w-full">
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
                                    className="px-5 py-2 rounded-full text-sm font-bold text-white bg-slate-700 hover:bg-slate-600 transition-colors flex items-center gap-2"
                                >
                                    <Icons.Printer className="w-4 h-4" /> Print All
                                </button>
                                <button
                                    onClick={onClose}
                                    className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
                                >
                                    <Icons.X className="w-5 h-5" />
                                </button>
                            </div>

                            {/* The 'Paper' Visuals */}
                            <div className="flex flex-col gap-8 pb-10">
                                {employeesToPrint.map((emp) => (
                                    <div key={emp.id || (emp as { _id?: string })._id} className="bg-white dark:bg-dark-card shadow-2xl overflow-hidden shrink-0" style={{ width: '210mm', height: '297mm' }}>
                                        <PrintableContent
                                            selectedEmployee={emp}
                                            startDate={new Date(startDate)}
                                            dates={dates}
                                            salaryDate={salaryDate}
                                            nextSalaryDate={nextSalaryDate}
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
                                    height: auto !important;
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
                                padding: 0.5cm 0.5cm 1cm 3cm; /* Margins for printing & binding */
                                box-sizing: border-box;
                                display: flex;
                                flex-direction: column;
                            }

                            /* --- PREMIUM HEADER --- */
                            .doc-header {
                                display: flex;
                                justify-content: space-between;
                                align-items: flex-end;
                                padding-bottom: 3mm;
                                margin-bottom: 2mm;
                                border-bottom: 2px solid #e2e8f0;
                            }
                            
                            .company-brand {
                                display: flex;
                                align-items: center;
                                gap: 4mm;
                            }
                            .company-logo-placeholder {
                                width: 10mm;
                                height: 10mm;
                                background: #0f172a;
                                color: white;
                                font-weight: 900;
                                font-size: 12pt;
                                display: flex;
                                align-items: center;
                                justify-content: center;
                                border-radius: 4px;
                                letter-spacing: -1px;
                            }
                            .company-name {
                                margin: 0;
                                font-size: 14pt;
                                font-weight: 900;
                                color: #0f172a;
                                letter-spacing: -0.5px;
                                line-height: 1.1;
                            }
                            .company-sub {
                                margin: 0;
                                font-size: 7pt;
                                font-weight: 600;
                                color: #64748b;
                                text-transform: uppercase;
                                letter-spacing: 1px;
                            }

                            .meta-details {
                                display: flex;
                                align-items: center;
                                gap: 4mm;
                                background: #f8fafc;
                                padding: 2mm 4mm;
                                border-radius: 6px;
                                border: 1px solid #e2e8f0;
                            }
                            .meta-block {
                                display: flex;
                                flex-direction: column;
                                align-items: flex-end;
                            }
                            .meta-divider {
                                width: 1px;
                                height: 6mm;
                                background: #cbd5e1;
                            }
                            .meta-label {
                                font-size: 5pt;
                                font-weight: 700;
                                color: #94a3b8;
                                text-transform: uppercase;
                                letter-spacing: 0.5px;
                                margin-bottom: 1px;
                            }
                            .meta-value {
                                font-size: 8pt;
                                font-weight: 800;
                            }
                            .meta-value-emp {
                                font-size: 13pt;
                                font-weight: 900;
                                color: #dc2626;
                                line-height: 1.15;
                                max-width: 85mm;
                                word-wrap: break-word;
                            }
                            .text-blue { color: #2563eb; }
                            .text-slate { color: #0f172a; }
                            .text-red-bold { color: #dc2626; font-weight: 900; }

                            /* --- TABLE DESIGN --- */
                            .register-table {
                                width: 100%;
                                border-collapse: collapse;
                                border: 1px solid #94a3b8;
                            }
                            .register-table th, .register-table td {
                                text-align: center;
                                border-right: 1px solid #94a3b8;
                                border-bottom: 1px solid #94a3b8;
                            }
                            .register-table th:last-child, .register-table td:last-child {
                                border-right: none;
                            }
                            
                            /* Header Cells */
                            .register-table th {
                                background-color: #f8fafc;
                                color: #475569;
                                font-weight: 700;
                                font-size: 7pt;
                                padding: 3px;
                                text-transform: uppercase;
                                letter-spacing: 0.5px;
                                border-bottom: 2px solid #94a3b8;
                            }

                             /* Column Widths & Highlights */
                             .th-date { width: 12%; }
                             .th-att { width: 15%; }
                             .th-in { width: 18%; }
                             .th-out { width: 18%; }
                             .th-adv { 
                                 width: 17%; 
                                 background-color: #dcfce7 !important; 
                             }
                             .td-adv { 
                                 background-color: #f0fdf4 !important; 
                             }
                             .th-sign { width: 20%; }

                            /* Week Divider Row */
                            .week-divider {
                                background-color: #cbd5e1 !important;
                                color: #0f172a;
                                font-size: 8pt;
                                font-weight: 900;
                                text-transform: uppercase;
                                letter-spacing: 2px;
                                text-align: left !important;
                                padding: 2px 6px !important;
                                height: 6.5mm !important;
                            }

                            /* Normal Cells */
                            .td-date {
                                background-color: #f1f5f9; 
                                display: flex;
                                flex-direction: row;
                                justify-content: center;
                                align-items: center;
                                gap: 5px;
                                height: 100%;
                            }
                            .date-num {
                                font-weight: 800;
                                font-size: 9pt;
                                color: #0f172a;
                                line-height: 1;
                            }
                            .date-day {
                                font-weight: 800;
                                font-size: 9pt;
                                color: #0f172a;
                                text-transform: uppercase;
                                line-height: 1;
                            }

                            /* Row Heights: Adjusting for 28 rows + 4 dividers */
                            .register-table td {
                                height: 8.5mm;
                                padding: 0;
                            }

                            /* SUNDAY ROW */
                            .row-sunday td {
                                border-bottom: 1px solid #fecaca;
                            }
                            .td-date-sunday {
                                background-color: #fef2f2 !important;
                                display: flex;
                                flex-direction: row;
                                justify-content: center;
                                align-items: center;
                                gap: 5px;
                                height: 100%;
                            }
                            .td-date-sunday .date-num { color: #dc2626; }
                            .td-date-sunday .date-day { color: #f87171; }
                            
                            .td-sunday-banner {
                                background-color: #fef2f2 !important;
                                color: #ef4444;
                                font-weight: 800;
                                font-size: 8pt;
                                letter-spacing: 4px;
                                text-transform: uppercase;
                            }

                            /* SALARY DAY ROW */
                            .row-salary td {
                                background-color: #f0fdf4 !important; /* Very light green */
                                border-bottom: 1px solid #86efac !important;
                            }
                            .td-salary-date {
                                background-color: #dcfce7 !important;
                            }
                            .td-salary-date .date-num,
                            .td-salary-date .date-day {
                                color: #0f172a !important;
                            }
                            
                            /* NEXT SALARY DAY ROW */
                            .row-next-salary td {
                                background-color: #f0fdf4 !important; /* Very light green */
                                border-bottom: 1px solid #86efac !important;
                            }
                            .td-next-salary-date {
                                background-color: #dcfce7 !important;
                            }
                            .td-next-salary-date .date-num,
                            .td-next-salary-date .date-day {
                                color: #0f172a !important;
                            }
                            
                            /* WATERMARKS */
                            .salary-watermark, .next-salary-watermark {
                                font-weight: 800;
                                font-size: 7pt;
                                opacity: 0.6;
                                display: flex;
                                justify-content: center;
                                align-items: center;
                                height: 100%;
                                width: 100%;
                            }
                            .salary-watermark {
                                color: #16a34a;
                            }
                            .next-salary-watermark {
                                color: #16a34a;
                            }

                            /* --- FOOTER DESIGN --- */
                            .doc-footer {
                                margin-top: auto;
                                padding-top: 4mm;
                                display: flex;
                                flex-direction: column;
                                gap: 4mm;
                            }

                            .footer-signatures {
                                display: flex;
                                justify-content: space-between;
                                align-items: flex-end;
                                margin-top: 6mm;
                                padding: 0 10mm;
                            }
                            .sign-block {
                                display: flex;
                                flex-direction: column;
                                align-items: center;
                                gap: 2mm;
                            }
                            .sign-line {
                                width: 40mm;
                                border-bottom: 1px solid #0f172a;
                            }
                            .sign-block span {
                                font-size: 7pt;
                                font-weight: 700;
                                text-transform: uppercase;
                                color: #0f172a;
                            }

                        `}</style>
                        {employeesToPrint.map((emp) => (
                            <div key={emp.id || (emp as { _id?: string })._id} className="print-page-wrapper">
                                <PrintableContent
                                    selectedEmployee={emp}
                                    startDate={new Date(startDate)}
                                    dates={dates}
                                    salaryDate={salaryDate}
                                    nextSalaryDate={nextSalaryDate}
                                />
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </AnimatePresence>
    );
};
