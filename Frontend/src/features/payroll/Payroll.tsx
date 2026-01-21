import React, { useState, useEffect, useMemo } from 'react';
import { Icons } from '../../components/Icons';
import { PageHeader } from '../../components/ui/PageHeader';
import { GlassCard } from '../../components/ui/GlassCard';
import { StatWidget } from '../../components/ui/StatWidget';
import { useToast } from '../../components/ui/Toast';
import { updateEmployee } from '../employees/employee.service';
import {
    getPayrollPeriods,
    createPayrollPeriod,
    saveTimesheet,
    ensurePayrollRecord,
    getPayrollEmployees,
    getAttendanceLogs,
    updatePayrollRecord,
    finalizePayroll
} from './payroll.service';
import { LazyAvatar } from '../../components/ui/LazyAvatar';
import { calculateDailyStats, DailyWorkRecord, generateDateRange, calculatePayrollTotals, timeToDecimal } from './salary-utils';
import { TimesheetModal } from './TimesheetModal';
import { PayslipModal } from './PayslipModal';


// Icons for visual indicators

// Icons for visual indicators


interface UIEmployee {
    id: string;
    name: string;
    first_name: string;
    last_name: string;
    role: string;
    status: string;
    department: string;
    profile_picture?: string;
    per_day_salary?: number;
    base_salary?: number;
    shift_start_time?: string;
    shift_end_time?: string;
    break_time?: number;
    loan_active?: boolean;
    loan_total_amount?: number;
    loan_balance_amount?: number;
    loan_weekly_deduction?: number;
    loan_start_date?: string;
}

// Advance Entry interface for multiple advances
interface AdvanceEntry {
    id: string;
    amount: number;
    reason: string;
    date: string;
}

// Helper: Calculate 2nd Saturday of the period
const getSecondSaturday = (periodStart: Date): Date => {
    let saturdayCount = 0;
    const currentDate = new Date(periodStart);

    while (saturdayCount < 2) {
        if (currentDate.getDay() === 6) { // Saturday
            saturdayCount++;
            if (saturdayCount === 2) {
                return new Date(currentDate);
            }
        }
        currentDate.setDate(currentDate.getDate() + 1);
    }
    return currentDate;
};

// Helper to format local date as YYYY-MM-DD
const toLocalISO = (d: Date) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

// Helper: Get bi-weekly period
const getBiWeeklyPeriod = (offset: number = 0) => {
    const today = new Date();
    const dayOfMonth = today.getDate();
    let periodStart: Date;

    // Current period: 5th to 18th
    if (dayOfMonth >= 5 && dayOfMonth <= 18) {
        periodStart = new Date(today.getFullYear(), today.getMonth(), 5);
    } else if (dayOfMonth < 5) {
        // Before 5th - show previous month's 19th onwards period
        periodStart = new Date(today.getFullYear(), today.getMonth() - 1, 19);
    } else {
        // After 18th - show 19th onwards period
        periodStart = new Date(today.getFullYear(), today.getMonth(), 19);
    }

    // Apply offset
    periodStart.setDate(periodStart.getDate() + (offset * 14));

    const periodEnd = new Date(periodStart);
    periodEnd.setDate(periodStart.getDate() + 13);

    const payDate = getSecondSaturday(periodStart);

    const weekNum = periodStart.getDate() <= 15 ? 'Week 1-2' : 'Week 3-4';
    const monthName = periodStart.toLocaleString('default', { month: 'short' });

    return {
        start: periodStart,
        end: periodEnd,
        payDate,
        label: `${weekNum} • ${monthName} ${periodStart.getFullYear()}`,
        startStr: toLocalISO(periodStart),
        endStr: toLocalISO(periodEnd),
        payDateStr: toLocalISO(payDate)
    };
};

export const Payroll: React.FC = () => {
    const { showToast } = useToast();

    // Cache keys for instant loading
    const CACHE_KEY_EMP = 'payroll_emp_cache';
    const CACHE_KEY_DATA = 'payroll_data_cache';
    const CACHE_KEY_PERIOD = 'payroll_period_cache';
    const CACHE_KEY_PAID_IDS = 'payroll_paid_ids';

    // Period Navigation
    const [periodOffset, setPeriodOffset] = useState(0);
    const period = useMemo(() => getBiWeeklyPeriod(periodOffset), [periodOffset]);

    // Try to load from cache for INSTANT display
    const cachedEmps = useMemo(() => {
        try { return JSON.parse(localStorage.getItem(CACHE_KEY_EMP) || '[]'); } catch { return []; }
    }, []);
    const cachedPeriod = useMemo(() => localStorage.getItem(CACHE_KEY_PERIOD) || '', []);
    const cachedData = useMemo(() => {
        try { return JSON.parse(localStorage.getItem(CACHE_KEY_DATA) || '{}'); } catch { return {}; }
    }, []);

    const [backendPeriodId, setBackendPeriodId] = useState<string | null>(null);
    const [empRecordMap, setEmpRecordMap] = useState<Record<string, string>>({});

    // Use cache if available AND period matches (instant load)
    const hasCacheForPeriod = cachedEmps.length > 0 && cachedPeriod === period.startStr;
    const [employees, setEmployees] = useState<UIEmployee[]>(hasCacheForPeriod ? cachedEmps : []);
    const [loading, setLoading] = useState(!hasCacheForPeriod);
    const [isFinalized] = useState(false);

    // Payroll Data Store
    const [payrollData, setPayrollData] = useState<Record<string, {
        records: DailyWorkRecord[];
        advanceEntries: AdvanceEntry[];
        manualLoanDeduction?: number;    // Store manual deduction here
        opening_loan_balance?: number;   // Store snapshot loan balance
    }>>(hasCacheForPeriod ? cachedData : {});

    // Editing State
    const [editingEmployeeId, setEditingEmployeeId] = useState<string | null>(null);

    // Old single-employee states (keeping some for compatibility or cleaning up?)
    // We will derive 'dailyRecords' from payrollData[editingEmployeeId] when needed.
    // We can remove: dailyRecords, advanceEntries, bonusAmount (single) from top-level state
    // but might need them if I don't fully refactor everything at once. 
    // ideally, remove them to avoid confusion.

    // New Loan Form State (if needed globally, otherwise remove)
    const [showLoanForm, setShowLoanForm] = useState(false);

    // Payslip View State
    const [viewingPayslip, setViewingPayslip] = useState<UIEmployee | null>(null);

    // Paid Status State (Local for now)
    const [paidEmployeeIds, setPaidEmployeeIds] = useState<Set<string>>(new Set());

    const togglePaidStatus = async (empId: string) => {
        const isCurrentlyPaid = paidEmployeeIds.has(empId);
        const newStatus = isCurrentlyPaid ? 'DRAFT' : 'PAID';

        // Optimistic Update
        setPaidEmployeeIds(prev => {
            const next = new Set(prev);
            if (isCurrentlyPaid) next.delete(empId);
            else next.add(empId);
            return next;
        });

        const recordId = empRecordMap[empId];
        if (!recordId) {
            showToast("No payroll record found. Please save timesheet first.", "error");
            // Revert
            setPaidEmployeeIds(prev => {
                const next = new Set(prev);
                if (isCurrentlyPaid) next.add(empId); // Re-add if was paid
                else next.delete(empId);
                return next;
            });
            return;
        }

        try {
            await updatePayrollRecord(recordId, { status: newStatus });
            showToast(isCurrentlyPaid ? "Marked as Unpaid" : "Marked as Paid", "success");
        } catch (error) {
            console.error("Failed to update status", error);
            showToast("Failed to update status", "error");
            // Revert on failure
            setPaidEmployeeIds(prev => {
                const next = new Set(prev);
                if (isCurrentlyPaid) next.add(empId);
                else next.delete(empId);
                return next;
            });
        }
    };

    // Load Initial Data (Optimized Parallel Loading)
    useEffect(() => {
        const loadInitialData = async () => {
            setLoading(true);

            try {
                // 1. Fetch Lightweight Employees & Periods Parallely
                const [empRes, periodsRes] = await Promise.all([
                    getPayrollEmployees(),
                    getPayrollPeriods()
                ]);

                // 2. Process Employees (Fast Render)
                const list = Array.isArray(empRes) ? empRes : (empRes.data || []);
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const mapped = list.map((e: any) => ({
                    id: String(e.id || e._id),
                    name: e.name, // Pre-formatted in backend now
                    first_name: e.first_name,
                    last_name: e.last_name,
                    role: e.job_title,
                    status: e.status,
                    department: e.department,
                    // profile_picture: REMOVED (Lazy Loaded)
                    per_day_salary: e.per_day_salary,
                    base_salary: e.base_salary,
                    shift_start_time: e.shift_start_time,
                    shift_end_time: e.shift_end_time,
                    break_time: e.break_time,
                    loan_active: e.loan_active,
                    loan_total_amount: e.loan_total_amount,
                    loan_balance_amount: e.loan_balance_amount,
                    loan_weekly_deduction: e.loan_weekly_deduction
                })).filter((e: UIEmployee) => e.status && (e.status as string).toUpperCase() === 'ACTIVE');

                setEmployees(mapped);

                // 3. Determine Period
                const periods = Array.isArray(periodsRes) ? periodsRes : (periodsRes?.data || []);
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const match = periods.find((p: any) => p.start_date?.split('T')[0] === period.startStr);

                let currentPeriodId = null;
                if (match) {
                    currentPeriodId = match._id;
                    setBackendPeriodId(match._id);

                    // 4. Fetch Attendance Logs (Heavy Data) - Secondary Call
                    const logsRes = await getAttendanceLogs(currentPeriodId);
                    const logs = logsRes.data || logsRes || {};

                    const nextRecordMap: Record<string, string> = {};
                    const nextData: Record<string, { records: DailyWorkRecord[]; advanceEntries: AdvanceEntry[]; manualLoanDeduction?: number; opening_loan_balance?: number }> = {};
                    const dates = generateDateRange(period.startStr, period.endStr);
                    const loadedPaidIds = new Set<string>();

                    mapped.forEach((emp: UIEmployee) => {
                        const empLog = logs[emp.id];
                        if (empLog) {
                            nextRecordMap[emp.id] = empLog.recordId;

                            // Load Paid Status
                            if (empLog.totals?.status === 'PAID' || empLog.status === 'PAID') {
                                loadedPaidIds.add(emp.id);
                            }

                            // Reconstruct Daily Records from Log
                            const rate = getHourlyRate(emp);
                            const savedTimesheet = empLog.timesheet || [];

                            const records = dates.map(date => {
                                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                                const saved = savedTimesheet.find((t: any) => t.date === date);
                                if (saved) {
                                    return calculateDailyStats(
                                        saved.date,
                                        saved.startTime || '',
                                        saved.endTime || '',
                                        saved.breakMinutes ?? 0,
                                        saved.isTravel || false,
                                        rate,
                                        emp.shift_start_time,
                                        emp.shift_end_time
                                    );
                                }
                                return calculateDailyStats(date, '', '', 0, false, rate, emp.shift_start_time, emp.shift_end_time);
                            });

                            nextData[emp.id] = {
                                records,
                                advanceEntries: empLog.advanceEntries || [],
                                manualLoanDeduction: empLog.totals?.deductions, // approximate if not manual specific
                                opening_loan_balance: empLog.opening_loan_balance
                            };
                        } else {
                            // Initialize Empty
                            const rate = getHourlyRate(emp);
                            const records = dates.map(date => calculateDailyStats(date, '', '', 0, false, rate, emp.shift_start_time, emp.shift_end_time));
                            nextData[emp.id] = { records, advanceEntries: [] };
                        }
                    });

                    setEmpRecordMap(nextRecordMap);
                    setPayrollData(nextData);
                    setPaidEmployeeIds(loadedPaidIds); // Set the loaded paid IDs

                    // Update Cache
                    try {
                        localStorage.setItem(CACHE_KEY_EMP, JSON.stringify(mapped));
                        localStorage.setItem(CACHE_KEY_DATA, JSON.stringify(nextData));
                        localStorage.setItem(CACHE_KEY_PERIOD, period.startStr);
                        localStorage.setItem(CACHE_KEY_PAID_IDS, JSON.stringify(Array.from(loadedPaidIds))); // Store paid IDs
                    } catch { /* Ignore */ }

                } else {
                    // New/Uncreated Period
                    setBackendPeriodId(null);
                    setEmpRecordMap({});
                    const dates = generateDateRange(period.startStr, period.endStr);
                    const nextData: Record<string, { records: DailyWorkRecord[]; advanceEntries: AdvanceEntry[] }> = {};
                    mapped.forEach((emp: UIEmployee) => {
                        const rate = getHourlyRate(emp);
                        const records = dates.map(date => calculateDailyStats(date, '', '', 0, false, rate, emp.shift_start_time, emp.shift_end_time));
                        nextData[emp.id] = { records, advanceEntries: [] };
                    });
                    setPayrollData(nextData);
                }

            } catch (err) {
                console.error("Failed to load payroll data", err);
                showToast('Failed to load data', 'error');
            } finally {
                setLoading(false);
            }
        };
        loadInitialData();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [period.startStr, showToast]); // Only run when period changes (or mount)

    // Helper function - MUST be defined before use in useMemo
    const getHourlyRate = (emp: UIEmployee) => {
        let hoursPerDay = 8; // Default fallback

        if (emp.shift_start_time && emp.shift_end_time) {
            const start = timeToDecimal(emp.shift_start_time);
            let end = timeToDecimal(emp.shift_end_time);
            if (end < start) end += 24;

            const grossDuration = end - start;
            const breakHours = (emp.break_time || 60) / 60;
            hoursPerDay = Math.max(0, grossDuration - breakHours);
        }

        if (hoursPerDay === 0) return 0;

        if (emp.per_day_salary) {
            return Number(emp.per_day_salary) / hoursPerDay;
        } else if (emp.base_salary) {
            return (Number(emp.base_salary) / 26) / hoursPerDay;
        }
        return 0;
    };

    // Memoize Table Rows
    const tableRows = useMemo(() => {
        return employees.map(emp => {
            const data = payrollData[emp.id];
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            if (!data) return { emp, totals: null, isPaid: false } as any;

            try {
                const rate = getHourlyRate(emp);
                const loanDeduction = emp.loan_active ? (emp.loan_weekly_deduction || 500) * 2 : 0;
                const currentLoanBalance = emp.loan_active ? (emp.loan_balance_amount || 0) : 0;

                const totals = calculatePayrollTotals(
                    data.records || [], // Safety check for records
                    rate || 0,
                    (data.advanceEntries || []).reduce((sum, e) => sum + (e.amount || 0), 0),
                    loanDeduction,
                    currentLoanBalance,
                    0,
                    data.manualLoanDeduction
                );
                return { emp, totals, isPaid: isFinalized || paidEmployeeIds.has(emp.id) };
            } catch (error) {
                console.error("Error calculating row for emp:", emp.id, error);
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                return { emp, totals: null, isPaid: false } as any;
            }
        });
    }, [employees, payrollData, isFinalized, paidEmployeeIds]);

    const updateRecord = (empId: string, index: number, field: keyof DailyWorkRecord, value: string | number | boolean) => {
        setPayrollData(prev => {
            const empData = prev[empId];
            if (!empData) return prev;

            const updatedRecords = [...empData.records];
            const oldRec = updatedRecords[index];
            const newRec = { ...oldRec, [field]: value };

            const emp = employees.find(e => e.id === empId);
            const rate = emp ? getHourlyRate(emp) : 0;

            const stats = calculateDailyStats(
                newRec.date,
                newRec.startTime,
                newRec.endTime,
                newRec.breakMinutes,
                newRec.isTravel,
                rate,
                emp?.shift_start_time,
                emp?.shift_end_time
            );
            updatedRecords[index] = stats;

            return {
                ...prev,
                [empId]: {
                    ...empData,
                    records: updatedRecords
                }
            };
        });
    };

    const handleUpdateAdvances = (empId: string, getNewAdvances: (prev: AdvanceEntry[]) => AdvanceEntry[]) => {
        setPayrollData(prev => { // prev is inferred correct type
            const empData = prev[empId];
            if (!empData) return prev;

            return {
                ...prev,
                [empId]: {
                    ...empData,
                    advanceEntries: getNewAdvances(empData.advanceEntries)
                }
            };
        });
    };

    const handleUpdateLoanDeduction = (empId: string, amount: number) => {
        setPayrollData(prev => {
            const empData = prev[empId];
            if (!empData) return prev;
            return {
                ...prev,
                [empId]: { ...empData, manualLoanDeduction: amount }
            };
        });
    };

    // We no longer calculate single 'totals' here via useMemo.
    // Instead, we calculate aggregates for the Dashboard Cards below.

    // Save Timesheet Handler
    const handleSaveTimesheet = async (empId: string) => {
        console.log("Saving timesheet for:", empId);
        showToast("Saving...", "info");

        const data = payrollData[empId];
        const emp = employees.find(e => e.id === empId);
        if (!data || !emp) {
            console.error("Missing data or emp", { data, emp });
            showToast("Missing Employee Data", "error");
            return;
        }

        let currentPeriodId = backendPeriodId;
        console.log("Current Backend Period ID:", currentPeriodId);

        try {
            // 1. Ensure Period Exists
            if (!currentPeriodId) {
                console.log("Period ID missing, attempting creation...");
                try {
                    // Try create
                    const newPeriod = await createPayrollPeriod(period.startStr, period.endStr);
                    console.log("Create Period Response:", newPeriod);
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    currentPeriodId = (newPeriod as any).data?._id || (newPeriod as any)._id;
                    setBackendPeriodId(currentPeriodId);
                } catch (e: unknown) {
                    console.error("Create Period Failed:", e);
                    // If conflict (409), try fetching periods again to find the match
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    if ((e as any).response?.status === 409 || (e as any).message?.includes('duplicate')) {
                        console.log("Duplicate period, fetching existing...");
                        const periodsRes = await getPayrollPeriods();
                        // eslint-disable-next-line @typescript-eslint/no-explicit-any
                        const match = (periodsRes.data || []).find((p: any) => p.start_date.split('T')[0] === period.startStr);
                        if (match) {
                            currentPeriodId = match._id;
                            console.log("Found matching period:", currentPeriodId);
                        }
                    } else {
                        console.error("Failed to create/find period", e);
                        throw e;
                    }
                }
            }

            if (!currentPeriodId) throw new Error("Could not initialize payroll period");

            // 2. Ensure Record Exists (Fast Method)
            let currentRecordId = empRecordMap[empId];
            console.log("Current Record ID:", currentRecordId);

            if (!currentRecordId) {
                console.log("Record missing, calling ensurePayrollRecord...");
                // Call optimized backend endpoint
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const recordRes: any = await ensurePayrollRecord(currentPeriodId, empId);
                const record = recordRes.data || recordRes;

                if (record && record._id) {
                    currentRecordId = record._id;
                    setEmpRecordMap(prev => ({ ...prev, [empId]: record._id }));
                    console.log("Ensured Record ID:", currentRecordId);
                } else {
                    throw new Error("Could not generate payroll record");
                }
            }

            // 3. Prepare Stats
            const rate = getHourlyRate(emp);
            const loanDeduction = emp.loan_active ? (emp.loan_weekly_deduction || 500) * 2 : 0;
            const currentLoanBalance = emp.loan_active ? (emp.loan_balance_amount || 0) : 0;
            const totals = calculatePayrollTotals(
                data.records,
                rate,
                data.advanceEntries.reduce((sum, e) => sum + e.amount, 0),
                loanDeduction,
                currentLoanBalance,
                0,
                data.manualLoanDeduction
            );

            // 4. Save
            console.log("Sending save request...", { currentRecordId, totals, records: data.records });
            await saveTimesheet(currentRecordId, data.records, {
                base: totals.totalBasicPay,
                additions: totals.totalOTPay + totals.attendanceBonus,
                deductions: totals.advanceDeduction + totals.loanDeduction,
                net: totals.netPay,
                loanDeduction: totals.loanDeduction // Pass explicitly for backend
            }, data.advanceEntries);

            console.log("Save successful!");
            showToast("Timesheet saved successfully", "success");
            setEditingEmployeeId(null);

        } catch (error) {
            console.error("Save transaction failed:", error);
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            showToast("Failed to save: " + ((error as any).message || "Unknown error"), "error");
        }
    };

    const handleFinalize = async () => {
        if (!backendPeriodId) {
            showToast("No active period to finalize", "error");
            return;
        }
        if (!confirm('Finalize this payroll period? This will lock the period and PROCESS LOAN DEDUCTIONS against employee balances. You can run this again if needed.')) return;

        try {
            showToast("Finalizing...", "info");
            await finalizePayroll(backendPeriodId);
            showToast('Payroll finalized and Loans updated successfully!', 'success');
            setTimeout(() => window.location.reload(), 1500); // Reload to reflect loan balance updates
        } catch (error) {
            console.error(error);
            showToast("Finalization failed", "error");
        }
    };

    // Loan Creation (Global or per employee?)
    // This looks like it writes to backend directly, so it persists.
    const handleCreateLoan = async (amount: number, deduction: number, date: string) => {
        if (!editingEmployeeId) return;

        try {
            await updateEmployee(editingEmployeeId, {
                loan_total_amount: amount,
                loan_balance_amount: amount,
                loan_weekly_deduction: deduction,
                loan_active: true,
                loan_start_date: date
            });

            showToast('Loan created successfully', 'success');
            setShowLoanForm(false);
            window.location.reload();
        } catch (error) {
            console.error(error);
            showToast('Failed to create loan', 'error');
        }
    };

    // Calculate Dashboard Stats
    const dashboardStats = React.useMemo(() => {
        let totalUnpaid = 0;
        let totalPaid = 0;
        let totalAdvance = 0;
        let totalBonus = 0;
        let activeEmployees = 0;

        employees.forEach(emp => {
            try {
                const data = payrollData[emp.id];
                if (!data) return;

                activeEmployees++;
                const rate = getHourlyRate(emp);
                const loanDeduction = emp.loan_active ? (emp.loan_weekly_deduction || 500) * 2 : 0;
                const currentLoanBalance = emp.loan_active ? (emp.loan_balance_amount || 0) : 0;

                const empTotals = calculatePayrollTotals(
                    data.records || [],
                    rate || 0,
                    (data.advanceEntries || []).reduce((sum, e) => sum + (e.amount || 0), 0),
                    loanDeduction,
                    currentLoanBalance,
                    0,
                    data.manualLoanDeduction
                );

                const isPaid = isFinalized || paidEmployeeIds.has(emp.id);
                const netPay = isNaN(empTotals.netPay) ? 0 : empTotals.netPay;
                const advDed = isNaN(empTotals.advanceDeduction) ? 0 : empTotals.advanceDeduction;
                const bonus = isNaN(empTotals.attendanceBonus) ? 0 : empTotals.attendanceBonus;

                if (isPaid) {
                    totalPaid += netPay;
                } else {
                    totalUnpaid += netPay;
                }

                totalAdvance += advDed;
                totalBonus += bonus;
            } catch (err) {
                console.error("Stats Calc Error for emp:", emp.id, err);
            }
        });

        return { totalUnpaid, totalPaid, totalAdvance, totalBonus, activeEmployees };
    }, [employees, payrollData, paidEmployeeIds, isFinalized]);

    // Editing Employee Logic
    const editingEmployee = editingEmployeeId ? employees.find(e => e.id === editingEmployeeId) : null;
    const editingEmployeeData = editingEmployeeId ? payrollData[editingEmployeeId] : null;

    // Calculate totals for the editing employee (passed to Modal)
    const editingEmployeeTotals = React.useMemo(() => {
        if (!editingEmployee || !editingEmployeeData) return null;
        const rate = getHourlyRate(editingEmployee);
        const loanDeduction = editingEmployee.loan_active ? (editingEmployee.loan_weekly_deduction || 500) * 2 : 0;
        // Loan Balance Logic:
        // 1. Use Snapshot from Record (if available) - Correct for historical accuracy.
        // 2. Fallback to Current Employee Balance.
        // 3. HEURISTIC: If record is PAID and using Current Balance, add back the deduction to show "Opening" state.
        //    (Only works if no future deductions yet, but fixes immediate user confusing).
        let currentLoanBalance = editingEmployeeData.opening_loan_balance;

        if (currentLoanBalance === undefined) {
            currentLoanBalance = editingEmployee.loan_active ? (editingEmployee.loan_balance_amount || 0) : 0;
            // If Paid and no snapshot, assume Current Balance has this deduction applied. Add it back for "Opening".
            if ((isFinalized || paidEmployeeIds.has(editingEmployee.id)) && loanDeduction > 0) {
                const appliedDeduction = editingEmployeeData.manualLoanDeduction !== undefined
                    ? editingEmployeeData.manualLoanDeduction
                    : loanDeduction;
                currentLoanBalance += appliedDeduction;
            }
        }

        return calculatePayrollTotals(
            editingEmployeeData.records,
            rate,
            editingEmployeeData.advanceEntries.reduce((sum, e) => sum + e.amount, 0),
            loanDeduction,
            currentLoanBalance,
            0,
            editingEmployeeData.manualLoanDeduction
        );
    }, [editingEmployee, editingEmployeeData]);


    return (
        <div className="min-h-screen flex flex-col gap-6 pb-10 text-slate-200">
            {/* Header */}
            <div className="flex-shrink-0">
                <PageHeader
                    title="Payroll"
                    subtitle="Bi-weekly salary calculation and payslip generation"
                    actions={
                        <div className="flex items-center gap-4 p-2 rounded-2xl border-2 border-blue-600 bg-[#0f172a] shadow-xl shadow-blue-900/10">
                            {/* Icon - Defensive Check */}
                            <div className="w-12 h-12 rounded-xl bg-blue-500/10 flex items-center justify-center text-blue-500">
                                {Icons && Icons.Calendar ? <Icons.Calendar className="w-6 h-6" /> : <span>📅</span>}
                            </div>

                            {/* Text Info - Defensive Date Parsing */}
                            <div className="flex flex-col mr-6">
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">
                                    Current Period
                                </span>
                                <span className="text-xl font-black text-white tracking-tight tabular-nums">
                                    {(function () {
                                        try {
                                            const s = new Date(period.startStr);
                                            const e = new Date(period.endStr);
                                            // Fallback if Invalid Date
                                            if (isNaN(s.getTime()) || isNaN(e.getTime())) return `${period.startStr} - ${period.endStr}`;

                                            return `${s.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' })} — ${e.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' })}`
                                        } catch {
                                            return `${period.startStr} — ${period.endStr}`;
                                        }
                                    })()}
                                </span>
                            </div>

                            {/* Navigation */}
                            <div className="flex items-center gap-3 pl-4 border-l border-white/10">
                                <button
                                    onClick={() => setPeriodOffset(p => p - 1)}
                                    className="w-10 h-10 flex items-center justify-center rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-all active:scale-95 group"
                                >
                                    {Icons && Icons.ChevronRight ?
                                        <Icons.ChevronRight className="w-5 h-5 rotate-180 group-hover:-translate-x-0.5 transition-transform" /> :
                                        <span>&lt;</span>
                                    }
                                </button>
                                <button
                                    onClick={() => setPeriodOffset(p => p + 1)}
                                    className="w-10 h-10 flex items-center justify-center rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-all active:scale-95 group"
                                >
                                    {Icons && Icons.ChevronRight ?
                                        <Icons.ChevronRight className="w-5 h-5 group-hover:translate-x-0.5 transition-transform" /> :
                                        <span>&gt;</span>
                                    }
                                </button>
                            </div>
                        </div>
                    }
                />

                {/* Period Selector & Dashboard Cards */}
                <div className="mt-6 flex flex-col gap-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                        <StatWidget
                            label="Unpaid Obligations"
                            value={`₹${dashboardStats.totalUnpaid.toLocaleString()}`}
                            subtext={`${dashboardStats.activeEmployees} Employees Pending`}
                            icon={Icons.Clock}
                            theme="red"
                        />
                        {/* Paid This Period - Custom Card with Profile Pics */}
                        <div className="bg-gradient-to-br from-emerald-600/20 to-emerald-800/30 border border-emerald-500/20 rounded-2xl p-4 relative overflow-hidden">
                            <div className="absolute top-3 right-3 w-10 h-10 rounded-xl bg-emerald-500/20 flex items-center justify-center">
                                <Icons.Check className="w-5 h-5 text-emerald-400" />
                            </div>
                            <div className="text-xs font-medium text-emerald-300/70 uppercase tracking-wide mb-1">Paid This Period</div>
                            <div className="text-3xl font-black text-white mb-1">{`₹${dashboardStats.totalPaid.toLocaleString()}`}</div>
                            <div className="text-xs text-emerald-300/60 mb-3">Successfully Disbursed</div>

                            {/* Apple Dock Style Profile Pics */}
                            <div className="flex items-end gap-1 h-10">
                                {employees
                                    .filter(emp => paidEmployeeIds.has(emp.id))
                                    .slice(0, 8)
                                    .map((emp, idx) => (
                                        <div
                                            key={emp.id}
                                            className="relative group cursor-pointer"
                                            style={{ zIndex: 10 + idx }}
                                        >
                                            <div className="w-8 h-8 rounded-full bg-slate-700 border-2 border-emerald-500/50 overflow-hidden transition-all duration-200 ease-out group-hover:scale-[1.8] group-hover:-translate-y-3 group-hover:border-emerald-400 group-hover:shadow-lg group-hover:shadow-emerald-500/30">
                                                <LazyAvatar
                                                    employeeId={emp.id}
                                                    name={emp.first_name}
                                                    size={32}
                                                    className="w-full h-full"
                                                    variant="simple"
                                                />
                                            </div>
                                            {/* Tooltip */}
                                            <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-slate-900 text-white text-[10px] px-2 py-1 rounded whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                                                {emp.first_name} {emp.last_name}
                                            </div>
                                        </div>
                                    ))
                                }
                                {employees.filter(emp => paidEmployeeIds.has(emp.id)).length > 8 && (
                                    <div className="w-8 h-8 rounded-full bg-emerald-700/50 border-2 border-emerald-500/30 flex items-center justify-center text-[10px] font-bold text-emerald-300">
                                        +{employees.filter(emp => paidEmployeeIds.has(emp.id)).length - 8}
                                    </div>
                                )}
                                {employees.filter(emp => paidEmployeeIds.has(emp.id)).length === 0 && (
                                    <div className="text-xs text-emerald-300/40 italic">No payments yet</div>
                                )}
                            </div>
                        </div>
                        <StatWidget
                            label="Total Advance Salary"
                            value={`₹${dashboardStats.totalAdvance.toLocaleString()}`}
                            subtext="Issued this Period"
                            icon={Icons.Rupee}
                            theme="blue"
                        />
                        <StatWidget
                            label="Bonus Program"
                            value={`₹${dashboardStats.totalBonus.toLocaleString()}`}
                            subtext="Attendance Bonus This Period"
                            icon={Icons.Wallet}
                            theme="purple"
                        />
                    </div>
                </div>
            </div>

            {/* Employee List Table */}
            <GlassCard className="flex-1 overflow-hidden flex flex-col !bg-[#151e32]/80 backdrop-blur-2xl !border-white/5">
                <div className="p-5 border-b border-white/5 flex items-center justify-between">
                    <h3 className="font-bold text-white flex items-center gap-2">
                        <Icons.Users className="text-slate-400 w-5 h-5" /> Employee Payroll
                    </h3>
                    <div className="flex gap-2">
                        {/* Search or Filters could go here */}
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto bg-[#0f172a]/20">
                    <table className="w-full text-left border-collapse">
                        <thead className="bg-[#1e293b]/50 sticky top-0 z-10 text-xs uppercase text-slate-400 font-bold tracking-wider backdrop-blur-sm border-b border-white/5">
                            <tr>
                                <th className="px-6 py-4">Employee</th>
                                <th className="px-6 py-4 text-right">Gross Pay</th>
                                <th className="px-6 py-4 text-right">Advance</th>
                                <th className="px-6 py-4 text-right">Deductions</th>
                                <th className="px-6 py-4 text-right">Net Pay</th>
                                <th className="px-6 py-4 text-center">Status</th>
                                <th className="px-6 py-4 text-center">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                            {loading ? (
                                // Skeleton loading rows for instant visual feedback
                                [...Array(5)].map((_, i) => (
                                    <tr key={`skeleton-${i}`} className="animate-pulse">
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-4">
                                                <div className="w-10 h-10 rounded-full bg-slate-700/50"></div>
                                                <div className="space-y-2">
                                                    <div className="h-4 w-32 bg-slate-700/50 rounded"></div>
                                                    <div className="h-3 w-20 bg-slate-700/30 rounded"></div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 text-right"><div className="h-4 w-16 bg-slate-700/50 rounded ml-auto"></div></td>
                                        <td className="px-6 py-4 text-right"><div className="h-4 w-12 bg-slate-700/50 rounded ml-auto"></div></td>
                                        <td className="px-6 py-4 text-right"><div className="h-4 w-14 bg-slate-700/50 rounded ml-auto"></div></td>
                                        <td className="px-6 py-4 text-right"><div className="h-4 w-16 bg-slate-700/50 rounded ml-auto"></div></td>
                                        <td className="px-6 py-4 text-center"><div className="h-6 w-16 bg-slate-700/50 rounded mx-auto"></div></td>
                                        <td className="px-6 py-4 text-center"><div className="h-8 w-20 bg-slate-700/50 rounded mx-auto"></div></td>
                                    </tr>
                                ))
                            ) : tableRows.map((row) => {
                                if (!row) {
                                    // Fallback for loading state of individual rows if needed, though 'loading' covers mostly.
                                    return null;
                                }
                                const { emp, totals, isPaid } = row;

                                if (!totals) {
                                    // Should handle data loading per row if logic allows, but currently we block on global loading
                                    return (
                                        <tr key={emp.id}>
                                            <td colSpan={6} className="px-6 py-4 text-center text-slate-500 text-xs animate-pulse">
                                                Loading payroll data...
                                            </td>
                                        </tr>
                                    );
                                }

                                return (
                                    <tr key={emp.id} className="hover:bg-white/5 transition-colors group">
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center font-bold border border-blue-500/20 overflow-hidden">
                                                    <LazyAvatar
                                                        employeeId={emp.id}
                                                        name={emp.first_name || emp.name}
                                                        size={40}
                                                        variant="simple"
                                                        className="w-full h-full object-cover"
                                                    />
                                                </div>
                                                <div>
                                                    <div className="font-bold text-white">{emp.name}</div>
                                                    <div className="text-xs text-slate-500">{emp.role}</div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <div className="font-bold text-white">₹{totals.grossPay.toLocaleString()}</div>
                                            <div className="text-[10px] text-slate-500">{totals.presentDays} Days</div>
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <div className="font-bold text-slate-400">₹{totals.advanceDeduction.toLocaleString()}</div>
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <div className="font-bold text-red-400">₹{totals.loanDeduction.toLocaleString()}</div>
                                            {totals.loanDeduction > 0 && <div className="text-[10px] text-slate-500">Loan EMI</div>}
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <div className="font-black text-blue-400 text-base">₹{totals.netPay.toLocaleString()}</div>
                                        </td>
                                        <td className="px-6 py-4 text-center">
                                            {isPaid ? (
                                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shadow-sm shadow-emerald-900/10">
                                                    Paid
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20 shadow-sm shadow-amber-900/10">
                                                    Unpaid
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-6 py-4 text-center">
                                            <div className="flex items-center justify-center gap-2">
                                                <button
                                                    onClick={() => setEditingEmployeeId(emp.id)}
                                                    className="p-2 text-slate-400 hover:bg-blue-500/10 hover:text-blue-400 rounded-lg transition-colors"
                                                    title="Edit Timesheet"
                                                >
                                                    <Icons.Calendar className="w-4 h-4" />
                                                </button>
                                                <button
                                                    onClick={() => setViewingPayslip(emp)}
                                                    className="p-2 text-slate-400 hover:bg-white/10 hover:text-white rounded-lg transition-colors"
                                                    title="View Payslip"
                                                >
                                                    <Icons.Eye className="w-4 h-4" />
                                                </button>
                                                {!isPaid ? (
                                                    <button
                                                        onClick={() => togglePaidStatus(emp.id)}
                                                        className="p-2 text-emerald-400 hover:bg-emerald-500/10 rounded-lg transition-colors"
                                                        title="Mark as Paid"
                                                    >
                                                        <Icons.Rupee className="w-4 h-4" />
                                                    </button>
                                                ) : (
                                                    <button
                                                        onClick={() => togglePaidStatus(emp.id)} // Allow toggling back to unpaid?
                                                        className="p-2 text-slate-600 hover:text-red-400 transition-colors"
                                                        title="Paid (Click to undo)"
                                                    >
                                                        <Icons.Check className="w-4 h-4" />
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>

                    {employees.length === 0 && !loading && (
                        <div className="p-10 text-center text-slate-500">
                            No employees found.
                        </div>
                    )}
                </div>
            </GlassCard>

            {/* Timesheet Modal */}
            {editingEmployeeId && editingEmployeeData && editingEmployee && editingEmployeeTotals && (
                <TimesheetModal
                    employee={editingEmployee}
                    dailyRecords={editingEmployeeData.records}
                    updateRecord={(index, field, value) => updateRecord(editingEmployee.id, index, field, value)}
                    advanceEntries={editingEmployeeData.advanceEntries}
                    setAdvanceEntries={(newEntries) => {
                        if (typeof newEntries === 'function') {
                            handleUpdateAdvances(editingEmployee.id, newEntries);
                        } else {
                            handleUpdateAdvances(editingEmployee.id, () => newEntries);
                        }
                    }}
                    totals={editingEmployeeTotals}
                    isFinalized={isFinalized}
                    onClose={() => setEditingEmployeeId(null)}
                    onSave={() => handleSaveTimesheet(editingEmployee.id)}
                    currentLoanBalance={editingEmployee.loan_active ? (editingEmployee.loan_balance_amount || 0) : 0}
                    showLoanForm={showLoanForm}
                    setShowLoanForm={setShowLoanForm}
                    handleCreateLoan={handleCreateLoan}
                    onUpdateLoanDeduction={(amount) => handleUpdateLoanDeduction(editingEmployee.id, amount)}
                />
            )}

            {/* Payslip View Modal */}
            {viewingPayslip && payrollData[viewingPayslip.id] && (() => {
                const emp = viewingPayslip;
                const data = payrollData[emp.id];
                const rate = getHourlyRate(emp);
                const loanDeduction = emp.loan_active ? (emp.loan_weekly_deduction || 500) * 2 : 0;
                const currentLoanBalance = emp.loan_active ? (emp.loan_balance_amount || 0) : 0;

                const totals = calculatePayrollTotals(
                    data.records,
                    rate,
                    data.advanceEntries.reduce((sum, e) => sum + e.amount, 0),
                    loanDeduction,
                    currentLoanBalance,
                    0,
                    data.manualLoanDeduction
                );

                const mockRecord: {
                    id: string;
                    employee_id: string;
                    first_name: string;
                    last_name: string;
                    email?: string;
                    job_title?: string;
                    department?: string;
                    employee_status?: 'ACTIVE' | 'INACTIVE' | 'RESIGNED';
                    period_start: string;
                    period_end: string;
                    base_salary: number;
                    total_additions: number;
                    total_deductions: number;
                    net_pay: number;
                    status: 'PAID' | 'DRAFT';
                    payment_date?: string;
                    profile_picture?: string;
                } = {
                    id: 'preview',
                    employee_id: emp.id,
                    first_name: emp.first_name,
                    last_name: emp.last_name,
                    email: '',
                    job_title: emp.role,
                    employee_status: emp.status as 'ACTIVE' | 'INACTIVE' | 'RESIGNED',
                    department: emp.department,
                    profile_picture: emp.profile_picture,

                    period_start: period.startStr,
                    period_end: period.endStr,
                    base_salary: totals.grossPay,
                    total_additions: totals.totalOTPay + totals.attendanceBonus,
                    total_deductions: totals.advanceDeduction + totals.loanDeduction,
                    net_pay: totals.netPay,
                    status: (isFinalized || paidEmployeeIds.has(emp.id) ? 'PAID' : 'DRAFT') as 'PAID' | 'DRAFT',
                    payment_date: isFinalized || paidEmployeeIds.has(emp.id) ? new Date().toISOString() : undefined
                };

                // PayslipModal uses: record.base_salary, record.total_additions, record.total_deductions
                mockRecord.base_salary = totals.totalBasicPay;
                mockRecord.total_additions = totals.totalOTPay; // STRICTLY OT ONLY

                return (
                    <PayslipModal
                        record={mockRecord}
                        dailyRecords={data.records}
                        periodLabel={period.label}
                        onClose={() => setViewingPayslip(null)}
                        attendanceBonus={totals.attendanceBonus}
                        presentDays={totals.presentDays}
                        advanceDeduction={totals.advanceDeduction}
                        loanDeduction={totals.loanDeduction}
                        loanBalance={totals.loanBalanceForward}
                        hourlyRate={rate}
                        otHours={totals.totalOTHours}
                        otAmount={totals.totalOTPay}
                        advanceEntries={data.advanceEntries}
                        perDaySalary={emp.per_day_salary || 0}
                    />
                );
            })()}
        </div>
    );
};
