'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { getEmployees, Employee } from '../employees/employee.service';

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
    return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
};

const getDayName = (date: Date): string => {
    return date.toLocaleDateString('en-IN', { weekday: 'short' });
};

const getWeekNumber = (date: Date): number => {
    const firstDayOfMonth = new Date(date.getFullYear(), date.getMonth(), 1);
    const dayOfMonth = date.getDate();
    const firstDayWeekday = firstDayOfMonth.getDay();
    return Math.ceil((dayOfMonth + firstDayWeekday) / 7);
};

const parseHolidayDates = (holidayString: string, year: number, month: number): Map<string, string> => {
    const holidays = new Map<string, string>();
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

// --- Main Component ---
export const TimesheetRegister: React.FC<TimesheetRegisterProps> = ({ isOpen, onClose }) => {
    const [employees, setEmployees] = useState<Employee[]>([]);
    const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>('');
    const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth());
    const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
    const [holidayInput, setHolidayInput] = useState<string>('');
    const [showAdvanceColumn, setShowAdvanceColumn] = useState<boolean>(true);

    // Fetch employees on component mount
    useEffect(() => {
        const fetchEmployees = async () => {
            try {
                const employeeData = await getEmployees();
                setEmployees(employeeData.filter((emp: Employee) => emp.status === 'ACTIVE'));
            } catch (error) {
                console.error('Failed to fetch employees:', error);
            }
        };
        if (isOpen) {
            fetchEmployees();
        }
    }, [isOpen]);

    // Selected employee
    const selectedEmployee = useMemo(() => {
        return employees.find(emp => emp.id === selectedEmployeeId);
    }, [employees, selectedEmployeeId]);

    // Generate month data
    const { weeks, totalWorkingDays, totalSundays, totalHolidays } = useMemo(() => {
        const days = getDaysInMonth(selectedYear, selectedMonth);
        const holidays = parseHolidayDates(holidayInput, selectedYear, selectedMonth);

        const weekMap: Map<number, DayData[]> = new Map();
        let workingDays = 0;
        let sundays = 0;
        let holidayCount = 0;

        days.forEach(date => {
            const weekNum = getWeekNumber(date);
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

            if (!weekMap.has(weekNum)) {
                weekMap.set(weekNum, []);
            }
            weekMap.get(weekNum)!.push(dayInfo);
        });

        const weeksArray: WeekData[] = [];
        weekMap.forEach((weekDays, weekNum) => {
            const startDate = formatDate(weekDays[0].date);
            const endDate = formatDate(weekDays[weekDays.length - 1].date);
            weeksArray.push({
                weekNum,
                startDate,
                endDate,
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

    // Print handler
    const handlePrint = () => {
        window.print();
    };

    // Month names
    const months = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'
    ];

    // Generate year options
    const years = Array.from({ length: 10 }, (_, i) => selectedYear - 5 + i);

    const generatedDate = new Date().toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    });

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm overflow-auto">
            {/* Modal Container */}
            <div className="min-h-screen flex items-start justify-center p-4 py-8">
                <div className="relative bg-[#0f172a] border border-white/10 rounded-2xl shadow-2xl max-w-7xl w-full">
                    {/* Screen-only Configuration Panel */}
                    <div className="no-print bg-[#1e293b] border-b border-white/10 p-4 rounded-t-2xl">
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="text-xl font-bold text-white">Monthly Timesheet Register</h2>
                            <div className="flex items-center gap-3">
                                <button
                                    onClick={handlePrint}
                                    className="px-5 py-2.5 rounded-xl font-semibold text-white bg-blue-500 hover:bg-blue-600 transition-colors flex items-center gap-2"
                                >
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                                    </svg>
                                    Print
                                </button>
                                <button
                                    onClick={onClose}
                                    className="w-10 h-10 flex items-center justify-center rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
                                >
                                    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                    </svg>
                                </button>
                            </div>
                        </div>

                        {/* Configuration Grid */}
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            <div className="col-span-2">
                                <label className="block text-xs font-semibold text-slate-400 mb-1.5 uppercase tracking-wider">Select Employee</label>
                                <select
                                    value={selectedEmployeeId}
                                    onChange={(e) => setSelectedEmployeeId(e.target.value)}
                                    className="w-full bg-slate-800/50 border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500/50"
                                >
                                    <option value="" className="bg-slate-800">-- Select Employee --</option>
                                    {employees.map((emp) => (
                                        <option key={emp.id} value={emp.id} className="bg-slate-800">
                                            {emp.first_name} {emp.last_name} ({emp.job_title || 'N/A'})
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-400 mb-1.5 uppercase tracking-wider">Month</label>
                                <select
                                    value={selectedMonth}
                                    onChange={(e) => setSelectedMonth(Number(e.target.value))}
                                    className="w-full bg-slate-800/50 border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500/50"
                                >
                                    {months.map((m, i) => (
                                        <option key={i} value={i} className="bg-slate-800">{m}</option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-400 mb-1.5 uppercase tracking-wider">Year</label>
                                <select
                                    value={selectedYear}
                                    onChange={(e) => setSelectedYear(Number(e.target.value))}
                                    className="w-full bg-slate-800/50 border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500/50"
                                >
                                    {years.map(y => (
                                        <option key={y} value={y} className="bg-slate-800">{y}</option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {/* Second Row */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                            <div>
                                <label className="block text-xs font-semibold text-slate-400 mb-1.5 uppercase tracking-wider">
                                    Public Holidays (format: day:name, e.g., "15:Independence Day, 26:Republic Day")
                                </label>
                                <input
                                    type="text"
                                    value={holidayInput}
                                    onChange={(e) => setHolidayInput(e.target.value)}
                                    placeholder="15:Independence Day, 26:Republic Day"
                                    className="w-full bg-slate-800/50 border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500/50"
                                />
                            </div>
                            <div className="flex items-end">
                                <label className="flex items-center gap-2 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={showAdvanceColumn}
                                        onChange={(e) => setShowAdvanceColumn(e.target.checked)}
                                        className="w-4 h-4 rounded border-white/20 bg-slate-800/50 text-blue-500 focus:ring-blue-500/30"
                                    />
                                    <span className="text-sm text-slate-300">Show Advance Salary Column</span>
                                </label>
                            </div>
                        </div>
                    </div>

                    {/* Printable Content */}
                    <div className="print-content bg-white text-black p-6">
                        {/* Print Styles */}
                        <style>{`
                            @media print {
                                @page {
                                    size: A4 portrait;
                                    margin: 10mm 10mm 10mm 20mm;
                                }
                                body {
                                    -webkit-print-color-adjust: exact !important;
                                    print-color-adjust: exact !important;
                                }
                                .no-print {
                                    display: none !important;
                                }
                                .print-content {
                                    padding: 0 !important;
                                    margin: 0 !important;
                                    background: white !important;
                                }
                                .sunday-row, .holiday-row {
                                    background-color: #FEE2E2 !important;
                                }
                            }
                        `}</style>

                        {/* Header */}
                        <div className="flex items-start justify-between border-b-2 border-gray-300 pb-2 mb-3">
                            <div className="flex items-center gap-3">
                                {selectedEmployee?.profile_picture ? (
                                    <img
                                        src={selectedEmployee.profile_picture}
                                        alt="Employee"
                                        className="w-12 h-12 rounded object-cover border border-gray-300"
                                    />
                                ) : (
                                    <div className="w-12 h-12 rounded bg-gray-200 flex items-center justify-center border border-gray-300">
                                        <svg className="w-6 h-6 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                        </svg>
                                    </div>
                                )}
                                <div>
                                    <h1 className="text-base font-bold text-gray-900">
                                        {selectedEmployee ? `${selectedEmployee.first_name} ${selectedEmployee.last_name}` : 'Employee Name'}
                                    </h1>
                                    {selectedEmployee?.job_title && <p className="text-xs text-gray-600">{selectedEmployee.job_title}</p>}
                                </div>
                            </div>
                            <div className="text-right">
                                <h2 className="text-base font-bold text-gray-900">{months[selectedMonth]} {selectedYear}</h2>
                                <p className="text-xs text-gray-600">Generated: {generatedDate}</p>
                            </div>
                        </div>

                        {/* Title */}
                        <h2 className="text-center text-sm font-bold text-gray-900 mb-2 uppercase tracking-wide">
                            Monthly Attendance Register
                        </h2>

                        {/* 4 Separate Week Tables */}
                        {weeks.map((week) => (
                            <div key={week.weekNum} className="mb-2">
                                <h3 className="text-xs font-semibold text-gray-700 mb-1 bg-gray-100 px-2 py-0.5">
                                    Week {week.weekNum} ({week.startDate} – {week.endDate})
                                </h3>
                                <table className="w-full border-collapse text-xs">
                                    <thead>
                                        <tr className="bg-gray-800 text-white">
                                            <th className="border border-gray-400 px-1 py-0.5 text-left w-10">Date</th>
                                            <th className="border border-gray-400 px-1 py-0.5 text-left w-10">Day</th>
                                            <th className="border border-gray-400 px-1 py-0.5 text-center w-16">Time In</th>
                                            <th className="border border-gray-400 px-1 py-0.5 text-center w-16">Time Out</th>
                                            {showAdvanceColumn && (
                                                <th className="border border-gray-400 px-1 py-0.5 text-center w-16">Advance</th>
                                            )}
                                            <th className="border border-gray-400 px-1 py-0.5 text-center">Signature</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {week.days.map((day) => {
                                            const rowClass = (day.isSunday || day.isHoliday)
                                                ? 'sunday-row bg-red-100'
                                                : 'bg-white';

                                            return (
                                                <tr key={day.dayNum} className={rowClass}>
                                                    <td className="border border-gray-400 px-1 py-0.5 font-medium text-center">
                                                        {day.dayNum}
                                                    </td>
                                                    <td className="border border-gray-400 px-1 py-0.5 text-xs">
                                                        {day.dayName}
                                                    </td>
                                                    <td className="border border-gray-400 px-1 py-0.5 text-center">
                                                        {day.isSunday ? (
                                                            <span className="text-red-600 text-xs font-medium">Sunday</span>
                                                        ) : day.isHoliday ? (
                                                            <span className="text-red-600 text-xs font-medium">{day.holidayName}</span>
                                                        ) : (
                                                            ''
                                                        )}
                                                    </td>
                                                    <td className="border border-gray-400 px-1 py-0.5 text-center">
                                                        {(day.isSunday || day.isHoliday) ? '' : ''}
                                                    </td>
                                                    {showAdvanceColumn && (
                                                        <td className="border border-gray-400 px-1 py-0.5 text-center">
                                                            {(day.isSunday || day.isHoliday) ? '' : ''}
                                                        </td>
                                                    )}
                                                    <td className="border border-gray-400 px-1 py-0.5">
                                                        {/* Empty signature space */}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        ))}

                        {/* Summary Section - No Signatures */}
                        <div className="mt-3 border-t border-gray-300 pt-2">
                            <div className="grid grid-cols-3 gap-2 text-xs">
                                <div className="text-center p-1.5 bg-gray-100 rounded">
                                    <div className="font-bold text-sm text-gray-900">{totalWorkingDays}</div>
                                    <div className="text-gray-600 text-xs">Working Days</div>
                                </div>
                                <div className="text-center p-1.5 bg-red-50 rounded">
                                    <div className="font-bold text-sm text-red-600">{totalSundays}</div>
                                    <div className="text-gray-600 text-xs">Sundays</div>
                                </div>
                                <div className="text-center p-1.5 bg-red-50 rounded">
                                    <div className="font-bold text-sm text-red-600">{totalHolidays}</div>
                                    <div className="text-gray-600 text-xs">Holidays</div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
