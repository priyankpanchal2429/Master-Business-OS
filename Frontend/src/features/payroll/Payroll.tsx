import React, { useState, useEffect, useMemo } from 'react';
import { Icons } from '../../components/Icons';
import { PageHeader } from '../../components/ui/PageHeader';
import { GlassCard } from '../../components/ui/GlassCard';

import { useToast } from '../../components/ui/Toast';

import {
    getPayrollPeriods,
    createPayrollPeriod,
    saveTimesheet,
    ensurePayrollRecord,
    getPayrollEmployees,
    getAttendanceLogs,

    updatePayrollRecord
} from './payroll.service';
import { LazyAvatar } from '../../components/ui/LazyAvatar';
import { calculateDailyStats, DailyWorkRecord, generateDateRange, calculatePayrollTotals, timeToDecimal, formatDecimalAsTime } from './salary-utils';
import { TimesheetModal } from './TimesheetModal';
import { PayslipModal } from './PayslipModal';
import { DndContext, closestCenter, DragEndEvent, useSensor, useSensors, PointerSensor } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy, arrayMove } from '@dnd-kit/sortable';
import { SortableRow } from '../../components/ui/SortableRow';
import { reorderEmployees as reorderEmployeesApi } from '../employees/employee.service';





interface UIEmployee {
    id: string;
    name: string;
    first_name: string;
    last_name: string;
    email?: string;
    role: string;
    status: string;
    department: string;
    profile_picture?: string;
    mobile_number?: string; // Added mobile number
    per_day_salary?: number;
    base_salary?: number;
    shift_start_time?: string;
    shift_end_time?: string;
    break_time?: number;
    loan_weekly_deduction?: number;
    loan_balance_amount?: number;
    loan_total_amount?: number;
}

// Advance Entry interface for multiple advances
interface AdvanceEntry {
    id: string;
    amount: number;
    reason: string;
    date: string;
}

import { addWeeks, getISOWeek, format, addDays, getYear, differenceInCalendarWeeks } from 'date-fns';

// Helper: Format date range logic
const getBiWeeklyPeriod = (offset: number = 0) => {
    // Reference date: first monday of a known period (e.g., Jan 5, 2026)
    const referenceDate = new Date('2026-01-05T00:00:00');
    const today = new Date();

    // Calculate difference in weeks from anchor to today
    const diffWeeks = differenceInCalendarWeeks(today, referenceDate, { weekStartsOn: 1 });

    // Floor to nearest 2-week interval to find current period
    const currentPeriodIndex = Math.floor(diffWeeks / 2);

    // Apply User's manual offset (navigation)
    const totalOffset = currentPeriodIndex + offset;

    const periodStart = addWeeks(referenceDate, totalOffset * 2);
    const periodEnd = addDays(periodStart, 13); // 14 days total
    const payDate = addDays(periodStart, 12); // The second Saturday

    const startWeek = getISOWeek(periodStart);
    const endWeek = getISOWeek(periodEnd);

    const startStr = format(periodStart, 'yyyy-MM-dd');
    const endStr = format(periodEnd, 'yyyy-MM-dd');
    const payDateStr = format(payDate, 'yyyy-MM-dd');

    const monthName = format(periodStart, 'MMM');
    const year = getYear(periodStart);

    return {
        start: periodStart,
        end: periodEnd,
        payDate,
        label: `${monthName} ${year} • Week ${String(startWeek).padStart(2, '0')} - ${String(endWeek).padStart(2, '0')}`,
        startStr,
        endStr,
        payDateStr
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
        loanEmiAmount?: number;
        loanOpeningBalance?: number;
        manualAdditions?: number;
        manualDeductions?: number;
        manualReason?: string;
        accumulatedBonus?: number;
        pastBonusStats?: { days: number; paid: number };
        total_present_days_till_date?: number;
        bonus_amount_till_date?: number;
    }>>(hasCacheForPeriod ? cachedData : {});

    // Editing State
    const [editingEmployeeId, setEditingEmployeeId] = useState<string | null>(null);

    // DnD Logic
    const sensors = useSensors(
        useSensor(PointerSensor, {
            activationConstraint: {
                distance: 8,
            },
        })
    );

    const handleDragEnd = async (event: DragEndEvent) => {
        const { active, over } = event;
        if (!over || active.id === over.id || !employees) return;

        const oldIndex = employees.findIndex(e => e.id === active.id);
        const newIndex = employees.findIndex(e => e.id === over.id);

        const newEmployees = arrayMove(employees, oldIndex, newIndex);
        setEmployees(newEmployees);

        try {
            await reorderEmployeesApi(newEmployees.map(e => e.id));
        } catch (err) {
            console.error("Reorder failed", err);
            showToast("Failed to save order", "error");
        }
    };



    // Payslip View State
    const [viewingPayslip, setViewingPayslip] = useState<UIEmployee | null>(null);



    // Paid Status State (Load from cache for instant display)
    const cachedPaidIds = useMemo(() => {
        try {
            const stored = localStorage.getItem(CACHE_KEY_PAID_IDS);
            if (stored && cachedPeriod === period.startStr) {
                return new Set<string>(JSON.parse(stored));
            }
        } catch { /* ignore */ }
        return new Set<string>();
    }, [cachedPeriod, period.startStr]);
    const [paidEmployeeIds, setPaidEmployeeIds] = useState<Set<string>>(cachedPaidIds);

    // Confirmation Modal State
    const [confirmingAction, setConfirmingAction] = useState<{ type: 'PAID' | 'UNPAID'; empId: string; empName: string } | null>(null);

    const togglePaidStatus = (empId: string) => {
        const isCurrentlyPaid = paidEmployeeIds.has(empId);
        const emp = employees.find(e => e.id === empId);
        if (!emp) return;

        // If currently PAID, we are "Reverting" -> Show Confirmation
        if (isCurrentlyPaid) {
            // Reverting to Unpaid -> Show Confirmation
            setConfirmingAction({
                type: 'UNPAID',
                empId,
                empName: emp.name
            });
        }
        else {
            // Marking as Paid -> Execute Immediately
            performStatusUpdate(empId, isCurrentlyPaid);
        }
    };

    const performStatusUpdate = async (empId: string, isCurrentlyPaid: boolean) => {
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

            // Update Cache immediately for instant load on next mount
            try {
                // Re-reading from localStorage is safest for cache update consistency
                const stored = localStorage.getItem(CACHE_KEY_PAID_IDS);
                const currentSet = stored ? new Set<string>(JSON.parse(stored)) : new Set<string>();
                if (isCurrentlyPaid) currentSet.delete(empId);
                else currentSet.add(empId);
                localStorage.setItem(CACHE_KEY_PAID_IDS, JSON.stringify(Array.from(currentSet)));

            } catch { /* ignore */ }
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

    const executeTogglePaidStatus = async () => {
        if (!confirmingAction) return;
        const { empId } = confirmingAction;

        // Confirming 'UNPAID' action means we are reverting FROM Paid status
        const isCurrentlyPaid = confirmingAction.type === 'UNPAID';

        setConfirmingAction(null);
        performStatusUpdate(empId, isCurrentlyPaid);
    };

    // Load Initial Data (Optimized Parallel Loading)
    useEffect(() => {
        const loadInitialData = async () => {
            setLoading(true);

            try {
                // 1. Fetch Periods FIRST (to get periodStartDate for effective salary)
                const periodsRes = await getPayrollPeriods();
                const periods = Array.isArray(periodsRes) ? periodsRes : (periodsRes?.data || []);
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const match = periods.find((p: any) => p.start_date?.split('T')[0] === period.startStr);

                // 2. Now fetch employees WITH period start date (for effective salary)
                const periodStartDate = match?.start_date?.split('T')[0] || period.startStr;
                const empRes = await getPayrollEmployees(periodStartDate);

                // 3. Process Employees (Fast Render)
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
                    per_day_salary: e.per_day_salary, // NOW this is the EFFECTIVE salary for the period!
                    base_salary: e.base_salary,
                    shift_start_time: e.shift_start_time,
                    shift_end_time: e.shift_end_time,
                    break_time: e.break_time,
                    loan_weekly_deduction: e.loan_weekly_deduction || 0,
                    loan_balance_amount: e.loan_balance_amount || 0,
                    loan_total_amount: e.loan_total_amount || 0,
                    mobile_number: e.mobile_number,
                })).filter((e: UIEmployee) => e.status && (e.status as string).toUpperCase() === 'ACTIVE');

                setEmployees(mapped);

                // 4. Determine Period (reusing match from step 1)
                let currentPeriodId = null;
                if (match) {
                    currentPeriodId = match._id;
                    setBackendPeriodId(match._id);

                    // 4. Fetch Attendance Logs (Heavy Data) - Secondary Call
                    const logsRes = await getAttendanceLogs(currentPeriodId);
                    const logs = logsRes.data || logsRes || {};

                    const nextRecordMap: Record<string, string> = {};
                    const nextData: Record<string, { records: DailyWorkRecord[]; advanceEntries: AdvanceEntry[]; loanEmiAmount?: number; loanOpeningBalance?: number; manualAdditions?: number; manualDeductions?: number; manualReason?: string; accumulatedBonus?: number; pastBonusStats?: { days: number; paid: number }; total_present_days_till_date?: number; bonus_amount_till_date?: number }> = {};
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
                                        emp.shift_end_time,
                                        saved.travelStartTime,
                                        saved.travelEndTime,
                                        saved.otStartTime,
                                        saved.otEndTime
                                    );
                                }
                                return calculateDailyStats(date, '', '', 0, false, rate, emp.shift_end_time);
                            });

                            nextData[emp.id] = {
                                records,
                                advanceEntries: empLog.advanceEntries || [],
                                loanEmiAmount: empLog.loanEmiAmount || 0,
                                loanOpeningBalance: empLog.loanOpeningBalance,
                                accumulatedBonus: empLog.accumulatedBonus || 0,
                                pastBonusStats: empLog.pastBonusStats || { days: 0, paid: 0 },
                                total_present_days_till_date: empLog.total_present_days_till_date || 0,
                                bonus_amount_till_date: empLog.bonus_amount_till_date || 0,
                                manualAdditions: empLog.manualAdditions || 0,
                                manualDeductions: empLog.manualDeductions || 0,
                                manualReason: empLog.manualReason || '',
                            };
                        } else {
                            // Initialize Empty
                            const rate = getHourlyRate(emp);
                            const records = dates.map(date => calculateDailyStats(date, '', '', 0, false, rate, emp.shift_end_time));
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
                    const nextData: Record<string, {
                        records: DailyWorkRecord[];
                        advanceEntries: AdvanceEntry[];
                        loanEmiAmount?: number;
                        manualAdditions?: number;
                        manualDeductions?: number;
                        manualReason?: string;
                        accumulatedBonus?: number;
                        pastBonusStats?: { days: number; paid: number };
                        total_present_days_till_date?: number;
                        bonus_amount_till_date?: number;
                    }> = {};
                    mapped.forEach((emp: UIEmployee) => {
                        const rate = getHourlyRate(emp);
                        const records = dates.map(date => calculateDailyStats(date, '', '', 0, false, rate, emp.shift_end_time));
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
                const totals = calculatePayrollTotals(
                    data.records || [], // Safety check for records
                    rate || 0,
                    (data.advanceEntries || []).reduce((sum, e) => sum + Math.max(0, e.amount || 0), 0),
                    data.loanEmiAmount || 0, // Use saved loan EMI
                    data.manualAdditions || 0,
                    data.manualDeductions || 0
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
                // emp?.shift_start_time removed
                emp?.shift_end_time,
                newRec.travelStartTime,
                newRec.travelEndTime,
                newRec.otStartTime,
                newRec.otEndTime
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

    // handleUpdateLoanDeduction REMOVED

    // We no longer calculate single 'totals' here via useMemo.
    // Instead, we calculate aggregates for the Dashboard Cards below.

    // Save Timesheet Handler
    const handleSaveTimesheet = async (empId: string) => {
        console.log("Saving timesheet for:", empId);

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

            // 3. Prepare Stats - Use stored loan EMI or fallback to employee field
            const rate = getHourlyRate(emp);
            const loanEmi = data.loanEmiAmount || (emp.loan_weekly_deduction || 0) * 2;
            const totals = calculatePayrollTotals(
                data.records,
                rate,
                data.advanceEntries.reduce((sum, e) => sum + Math.max(0, e.amount), 0),
                loanEmi
            );

            // 4. Save
            console.log("Sending save request...", { currentRecordId, totals, records: data.records, loanEmi });
            const response = await saveTimesheet(currentRecordId, data.records, {
                base: totals.totalBasicPay,
                additions: totals.totalOTPay,
                deductions: totals.advanceDeduction + totals.loanDeduction,
                net: totals.netPay
            }, data.advanceEntries, {
                manual_additions: data.manualAdditions || 0,
                manual_deductions: data.manualDeductions || 0,
                manual_reason: data.manualReason || ''
            });

            // 5. Update local state with saved loan EMI from BACKEND (Authoritative)
            // Backend ignores what we sent and enforces its own ledger value. We must sync UI.
            const authoritativeRecord = response.data || response; // Handle wrapper or direct

            setPayrollData(prev => ({
                ...prev,
                [empId]: {
                    ...prev[empId],
                    loanEmiAmount: authoritativeRecord.loan_emi_amount,
                    // Sync Bonus Stats from Backend Response
                    total_present_days_till_date: authoritativeRecord.total_present_days_till_date,
                    bonus_amount_till_date: authoritativeRecord.bonus_amount_till_date
                }
            }));

            console.log("Save successful!");
            showToast("Timesheet saved successfully", "success");
            setEditingEmployeeId(null);

        } catch (error) {
            console.error("Save transaction failed:", error);
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            showToast("Failed to save: " + ((error as any).message || "Unknown error"), "error");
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
                const empTotals = calculatePayrollTotals(
                    data.records || [],
                    rate || 0,
                    (data.advanceEntries || []).reduce((sum, e) => sum + Math.max(0, e.amount || 0), 0),
                    data.loanEmiAmount || 0,
                    data.manualAdditions || 0,
                    data.manualDeductions || 0
                );

                const isPaid = isFinalized || paidEmployeeIds.has(emp.id);
                const netPay = isNaN(empTotals.netPay) ? 0 : empTotals.netPay;
                const advDed = isNaN(empTotals.advanceDeduction) ? 0 : empTotals.advanceDeduction;

                if (isPaid) {
                    totalPaid += Math.max(0, netPay); 
                } else {
                    totalUnpaid += Math.max(0, netPay);
                }

                totalAdvance += advDed;
                totalBonus += data.bonus_amount_till_date || 0;

            } catch (err) {
                console.error("Stats Calc Error for emp:", emp.id, err);
            }
        });

        return { totalUnpaid, totalPaid, totalAdvance, activeEmployees, totalBonus };
    }, [employees, payrollData, paidEmployeeIds, isFinalized]);

    // Editing Employee Logic
    const editingEmployee = editingEmployeeId ? employees.find(e => e.id === editingEmployeeId) : null;
    const editingEmployeeData = editingEmployeeId ? payrollData[editingEmployeeId] : null;

    // Calculate totals for the editing employee (passed to Modal)
    const editingEmployeeTotals = React.useMemo(() => {
        if (!editingEmployee || !editingEmployeeData) return null;
        const rate = getHourlyRate(editingEmployee);
        return calculatePayrollTotals(
            editingEmployeeData.records,
            rate,
            editingEmployeeData.advanceEntries.reduce((sum, e) => sum + Math.max(0, e.amount), 0),
            editingEmployeeData.loanEmiAmount || 0,
            editingEmployeeData.manualAdditions || 0,
            editingEmployeeData.manualDeductions || 0
        );
    }, [editingEmployee, editingEmployeeData]);

    // Calculate Total Est. Cost (Sum of Net Pay for UNPAID employees only)
    const totalEstCost = React.useMemo(() => {
        return tableRows.reduce((sum, row) => {
            if (!row || row.isPaid) return sum;
            // Only count positive amounts (don't subtract negative pay from the total needed)
            return sum + Math.max(0, row.totals?.netPay || 0);
        }, 0);
    }, [tableRows]);


    return (
        <div className="min-h-screen flex flex-col gap-6 pb-10 text-slate-200">
            {/* Header */}
            <div className="flex-shrink-0">
                <PageHeader
                    title="Payroll"
                    subtitle="Bi-weekly salary calculation and payslip generation"
                    actions={
                        <div className="flex items-center gap-4 p-2 rounded-2xl border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-card shadow-sm">
                            {/* Icon - Defensive Check */}
                            <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center text-blue-600 dark:text-blue-400">
                                {Icons && Icons.Calendar ? <Icons.Calendar className="w-6 h-6" /> : <span>📅</span>}
                            </div>

                            {/* Text Info - Defensive Date Parsing */}
                            <div className="flex flex-col mr-6">
                                <span className="text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-widest mb-0.5">
                                    {/* Subtitle: Actual Date Range */}
                                    {(function () {
                                        try {
                                            const s = new Date(period.startStr);
                                            const e = new Date(period.endStr);
                                            if (isNaN(s.getTime()) || isNaN(e.getTime())) return `${period.startStr} - ${period.endStr}`;
                                            const format = (d: Date) => `${d.getDate()} ${d.toLocaleString('en-GB', { month: 'short' })} ${d.getFullYear()}`;
                                            return `${format(s)} — ${format(e)}`
                                        } catch {
                                            return `${period.startStr} — ${period.endStr}`;
                                        }
                                    })()}
                                </span>
                                <span className="text-xl font-black text-slate-900 dark:text-dark-text tracking-tight tabular-nums">
                                    {/* Main Title: Week XX - YY */}
                                    {/* Extract just the Week part from the label I made: "MMM YYYY • Week X - Y" -> "Week X - Y" */}
                                    {period.label.split('• ')[1] || period.label}
                                </span>
                            </div>

                            {/* Navigation */}
                            <div className="flex items-center gap-3 pl-4 border-l border-slate-100 dark:border-dark-card">
                                <button
                                    onClick={() => setPeriodOffset(p => p - 1)}
                                    className="w-10 h-10 flex items-center justify-center rounded-xl bg-slate-50 dark:bg-dark-bg hover:bg-slate-100 dark:hover:bg-dark-hover border border-slate-200 dark:border-dark-border text-slate-500 dark:text-dark-muted hover:text-slate-900 dark:hover:text-white transition-all active:scale-95 group"
                                >
                                    {Icons && Icons.ChevronRight ?
                                        <Icons.ChevronRight className="w-5 h-5 rotate-180 group-hover:-translate-x-0.5 transition-transform" /> :
                                        <span>&lt;</span>
                                    }
                                </button>
                                <button
                                    onClick={() => setPeriodOffset(p => p + 1)}
                                    className="w-10 h-10 flex items-center justify-center rounded-xl bg-slate-50 dark:bg-dark-bg hover:bg-slate-100 dark:hover:bg-dark-hover border border-slate-200 dark:border-dark-border text-slate-500 dark:text-dark-muted hover:text-slate-900 dark:hover:text-white transition-all active:scale-95 group"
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
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 font-['DM_Sans',sans-serif]">
                        {/* Need to pay Card (Replaces Unpaid Obligations) */}
                        <div className="bg-white dark:bg-dark-card border border-slate-100 dark:border-dark-card rounded-3xl p-6 shadow-[0_4px_24px_rgba(0,0,0,0.02)] flex flex-col justify-between h-40">
                            <div className="flex justify-between items-start">
                                <h3 className="text-slate-500 dark:text-dark-muted font-bold text-[14px]">Need to pay</h3>
                                <Icons.Rupee className="w-4 h-4 text-slate-400" />
                            </div>
                            <div className="flex justify-between items-end relative">
                                <div className="z-10 flex flex-col justify-between w-full pr-28">
                                    <div className="py-1">
                                        {loading ? (
                                            periodOffset === 0 && localStorage.getItem('dashboard_totalSalary') ? (
                                                <p className="text-[32px] leading-none font-bold text-slate-900 dark:text-dark-text tracking-tight">
                                                    ₹{parseInt(localStorage.getItem('dashboard_totalSalary') || '0', 10).toLocaleString()}
                                                </p>
                                            ) : (
                                                <div className="h-8 w-24 bg-slate-200 animate-pulse rounded mt-1"></div>
                                            )
                                        ) : (
                                            <p className="text-[32px] leading-none font-bold text-slate-900 dark:text-dark-text tracking-tight">
                                                ₹{totalEstCost.toLocaleString()}
                                            </p>
                                        )}
                                    </div>

                                    {/* Apple Dock Style Profile Pics - Full Width Overlap */}
                                    <div className="flex justify-start items-center h-8 mt-2 relative w-full">
                                        {(() => {
                                            const unpaidEmps = employees.filter(emp => !paidEmployeeIds.has(emp.id));
                                            return (
                                                <>
                                                    {unpaidEmps.map((emp, idx, arr) => {
                                                        const isLast = idx === arr.length - 1;
                                                        return (
                                                            <div
                                                                key={emp.id}
                                                                className="relative group cursor-pointer hover:!z-50 h-full"
                                                                style={{ 
                                                                    flex: isLast ? '0 0 32px' : '0 1 24px', 
                                                                    minWidth: 0, 
                                                                    zIndex: 10 + idx 
                                                                }}
                                                            >
                                                                <div className="w-8 h-8 rounded-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border overflow-hidden shadow-sm group-hover:shadow-[0_4px_20px_rgba(15,23,42,0.15)] group-hover:border-slate-400 group-hover:scale-[1.8] group-hover:-translate-y-2 origin-bottom-left transition-all duration-200 absolute top-0 left-0">
                                                                    <LazyAvatar
                                                                        employeeId={emp.id}
                                                                        name={emp.first_name}
                                                                        size={32}
                                                                        className="w-full h-full"
                                                                        variant="simple"
                                                                    />
                                                                </div>
                                                                {/* Tooltip */}
                                                                <div className="absolute bottom-full mb-4 left-4 -translate-x-1/2 bg-white dark:bg-dark-card text-slate-900 dark:text-dark-text text-[8px] font-bold px-2 py-1 rounded-md whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none z-[60] shadow-xl border border-slate-100 dark:border-dark-card">
                                                                    {emp.first_name} {emp.last_name}
                                                                </div>
                                                            </div>
                                                        );
                                                    })}
                                                    {unpaidEmps.length === 0 && (
                                                        <div className="text-xs text-slate-400 font-bold italic pl-1 h-full flex items-center">All paid</div>
                                                    )}
                                                </>
                                            );
                                        })()}
                                    </div>
                                </div>

                                {/* Gauge SVG Chart */}
                                {loading && (periodOffset !== 0 || !localStorage.getItem('dashboard_totalSalary')) ? (
                                    <div className="absolute right-0 bottom-0 w-28 h-14 overflow-visible opacity-50 bg-slate-100 dark:bg-dark-hover rounded-tl-full rounded-tr-full animate-pulse"></div>
                                ) : (
                                    <div className="absolute right-0 bottom-0 w-28 h-14 overflow-visible opacity-80">
                                        <svg viewBox="0 0 100 50" className="w-full h-full overflow-visible">
                                            <path d="M 10 45 A 40 40 0 0 1 90 45" fill="none" stroke="currentColor" className="text-slate-100 dark:text-dark-border" strokeWidth="6" strokeLinecap="round" />
                                            {(() => {
                                                const value = loading ? parseInt(localStorage.getItem('dashboard_totalSalary') || '0', 10) : totalEstCost;
                                                const p = Math.max(Math.min(value / 30000, 1), 0.001);
                                                const angle = Math.PI * (1 - p);
                                                const endX = 50 + 40 * Math.cos(angle);
                                                const endY = 45 - 40 * Math.sin(angle);
                                                return (
                                                    <>
                                                        <path d={`M 10 45 A 40 40 0 0 1 ${endX} ${endY}`} fill="none" stroke="#3b82f6" strokeWidth="6" strokeLinecap="round" />
                                                        <circle cx={endX} cy={endY} r="4" fill="white" stroke="#3b82f6" strokeWidth="2" />
                                                    </>
                                                );
                                            })()}
                                        </svg>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Total Bonus Card */}
                        <div className="bg-white dark:bg-dark-card border border-slate-100 dark:border-dark-card rounded-3xl p-6 shadow-[0_4px_24px_rgba(0,0,0,0.02)] flex flex-col justify-between h-40">
                            <div className="flex justify-between items-start">
                                <h3 className="text-slate-500 dark:text-dark-muted font-bold text-[14px]">Total Bonus</h3>
                                <Icons.Star className="w-4 h-4 text-slate-400" />
                            </div>
                            <div className="flex justify-between items-end relative">
                                <div className="z-10 flex flex-col justify-between">
                                    <div className="py-1">
                                        {loading ? (
                                            periodOffset === 0 && localStorage.getItem('dashboard_totalBonus') ? (
                                                <p className="text-[32px] leading-none font-bold text-slate-900 dark:text-dark-text tracking-tight">
                                                    ₹{parseInt(localStorage.getItem('dashboard_totalBonus') || '0', 10).toLocaleString()}
                                                </p>
                                            ) : (
                                                <div className="h-8 w-24 bg-slate-200 animate-pulse rounded mt-1"></div>
                                            )
                                        ) : (
                                            <p className="text-[32px] leading-none font-bold text-slate-900 dark:text-dark-text tracking-tight">
                                                ₹{(dashboardStats.totalBonus || 0).toLocaleString()}
                                            </p>
                                        )}
                                    </div>
                                    <div className="text-[11px] font-bold text-slate-400 mt-2">
                                        accumulated till date
                                    </div>
                                </div>

                                {/* Dot Chart (Dot Waffle) */}
                                <div className="relative pb-1 pr-1 opacity-80">
                                    <div className="grid grid-cols-10 gap-1">
                                        {(() => {
                                            const totalBonus = dashboardStats.totalBonus || 0;
                                            // 1 dot per ₹250 of bonus, up to 40 dots
                                            const activeDots = Math.min(Math.floor(totalBonus / 250), 40);
                                            return Array.from({ length: 40 }).map((_, i) => (
                                                <div
                                                    key={i}
                                                    className={`w-1.5 h-1.5 rounded-[2px] ${
                                                        i < activeDots ? 'bg-emerald-400' : 'bg-slate-100 dark:bg-dark-border'
                                                    }`}
                                                ></div>
                                            ));
                                        })()}
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Paid This Period - Custom Card with Profile Pics */}
                        <div className="bg-white dark:bg-dark-card border border-slate-100 dark:border-dark-card rounded-3xl p-6 shadow-[0_4px_24px_rgba(0,0,0,0.02)] flex flex-col justify-between h-40">
                            <div className="flex justify-between items-start">
                                <h3 className="text-slate-500 dark:text-dark-muted font-bold text-[14px]">Paid This Period</h3>
                                <Icons.Check className="w-4 h-4 text-slate-400" />
                            </div>
                            <div className="flex justify-between items-end relative">
                                <div className="z-10 flex flex-col justify-between w-full pr-28">
                                    <div className="py-1">
                                        <p className="text-[32px] leading-none font-bold text-slate-900 dark:text-dark-text tracking-tight">{`₹${dashboardStats.totalPaid.toLocaleString()}`}</p>
                                    </div>

                                    {/* Apple Dock Style Profile Pics - Full Width Overlap */}
                                    <div className="flex justify-start items-center h-8 mt-2 relative w-full">
                                        {(() => {
                                            const paidEmps = employees.filter(emp => paidEmployeeIds.has(emp.id));
                                            return (
                                                <>
                                                    {paidEmps.map((emp, idx, arr) => {
                                                        const isLast = idx === arr.length - 1;
                                                        return (
                                                            <div
                                                                key={emp.id}
                                                                className="relative group cursor-pointer hover:!z-50 h-full"
                                                                style={{ 
                                                                    flex: isLast ? '0 0 32px' : '0 1 24px', 
                                                                    minWidth: 0, 
                                                                    zIndex: 10 + idx 
                                                                }}
                                                            >
                                                                <div className="w-8 h-8 rounded-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border overflow-hidden shadow-sm group-hover:shadow-[0_4px_20px_rgba(15,23,42,0.15)] group-hover:border-slate-400 group-hover:scale-[1.8] group-hover:-translate-y-2 origin-bottom-left transition-all duration-200 absolute top-0 left-0">
                                                                    <LazyAvatar
                                                                        employeeId={emp.id}
                                                                        name={emp.first_name}
                                                                        size={32}
                                                                        className="w-full h-full"
                                                                        variant="simple"
                                                                    />
                                                                </div>
                                                                {/* Tooltip */}
                                                                <div className="absolute bottom-full mb-4 left-4 -translate-x-1/2 bg-white dark:bg-dark-card text-slate-900 dark:text-dark-text text-[8px] font-bold px-2 py-1 rounded-md whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none z-[60] shadow-xl border border-slate-100 dark:border-dark-card">
                                                                    {emp.first_name} {emp.last_name}
                                                                </div>
                                                            </div>
                                                        );
                                                    })}
                                                    {paidEmps.length === 0 && (
                                                        <div className="text-xs text-slate-400 font-bold italic pl-1 h-full flex items-center">No payments yet</div>
                                                    )}
                                                </>
                                            );
                                        })()}
                                    </div>
                                </div>

                                {/* Sparkline Area Chart */}
                                <div className="absolute right-0 bottom-1 w-28 h-12 overflow-visible opacity-90">
                                    <svg viewBox="0 0 100 50" className="w-full h-full overflow-visible" preserveAspectRatio="none">
                                        <defs>
                                            <linearGradient id="emeraldGradient" x1="0" x2="0" y1="0" y2="1">
                                                <stop offset="0%" stopColor="#10b981" stopOpacity="0.4" />
                                                <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
                                            </linearGradient>
                                        </defs>
                                        <path d="M 0 50 L 0 35 C 20 35, 30 15, 50 25 C 70 35, 85 10, 100 20 L 100 50 Z" fill="url(#emeraldGradient)" />
                                        <path d="M 0 35 C 20 35, 30 15, 50 25 C 70 35, 85 10, 100 20" fill="none" stroke="#10b981" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                                        <circle cx="100" cy="20" r="4" fill="white" stroke="#10b981" strokeWidth="2" />
                                    </svg>
                                </div>
                            </div>
                        </div>

                        {/* Total Advance Salary - Custom Gradient Card */}
                        <div className="bg-white dark:bg-dark-card border border-slate-100 dark:border-dark-card rounded-3xl p-6 shadow-[0_4px_24px_rgba(0,0,0,0.02)] flex flex-col justify-between h-40">
                            <div className="flex justify-between items-start">
                                <h3 className="text-slate-500 dark:text-dark-muted font-bold text-[14px]">Total Advance Salary</h3>
                                <Icons.Rupee className="w-4 h-4 text-slate-400" />
                            </div>
                            <div className="flex justify-between items-end relative">
                                <div className="z-10 flex flex-col justify-between w-full pr-28">
                                    <div className="py-1">
                                        <p className="text-[32px] leading-none font-bold text-slate-900 dark:text-dark-text tracking-tight">
                                            ₹{dashboardStats.totalAdvance.toLocaleString()}
                                        </p>
                                    </div>
                                    <div className="text-[11px] font-bold text-slate-400 mt-2">
                                        Issued this Period
                                    </div>
                                </div>

                                {/* Radial Progress Ring */}
                                <div className="absolute right-4 bottom-1 w-14 h-14 opacity-90">
                                    <svg viewBox="0 0 36 36" className="w-full h-full transform -rotate-90">
                                        <path d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke="#f1f5f9" strokeWidth="3" />
                                        {(() => {
                                            const total = totalEstCost + dashboardStats.totalPaid;
                                            const p = total > 0 ? Math.max(Math.min(dashboardStats.totalAdvance / total, 1), 0.001) : 0.001;
                                            return (
                                                <path 
                                                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" 
                                                    fill="none" 
                                                    stroke="#f59e0b" 
                                                    strokeWidth="3" 
                                                    strokeLinecap="round"
                                                    strokeDasharray={`${p * 100}, 100`} 
                                                />
                                            );
                                        })()}
                                    </svg>
                                    <div className="absolute inset-0 flex items-center justify-center flex-col">
                                        {(() => {
                                            const total = totalEstCost + dashboardStats.totalPaid;
                                            const p = total > 0 ? Math.max(Math.min(dashboardStats.totalAdvance / total, 1), 0.001) : 0.001;
                                            return (
                                                <span className="text-[11px] font-bold text-amber-500 tracking-tighter">
                                                    {Math.round(p * 100)}%
                                                </span>
                                            );
                                        })()}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Employee List Table */}
            <div className="flex-1 overflow-hidden flex flex-col bg-white dark:bg-dark-card rounded-3xl border border-slate-200 dark:border-dark-border shadow-sm font-['DM_Sans',sans-serif]">
                <div className="p-5 border-b border-slate-100 dark:border-dark-card flex items-center justify-between">
                    <h3 className="font-bold text-slate-900 dark:text-dark-text flex items-center gap-2 text-lg">
                        <Icons.Users className="text-slate-400 w-5 h-5" /> Employee Payroll
                    </h3>
                    <div className="flex gap-2">
                        {/* Search or Filters could go here */}
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto bg-white dark:bg-dark-card">
                    <table className="w-full text-left border-collapse table-fixed">
                        <thead className="bg-slate-50 dark:bg-dark-bg sticky top-0 z-10 text-xs uppercase text-slate-500 dark:text-dark-muted font-bold tracking-wider backdrop-blur-sm border-b border-slate-200 dark:border-dark-border">
                            <tr>
                                <th className="px-4 py-4 w-[16%]">Employee</th>
                                <th className="px-2 py-4 text-center w-[9%]">Gross Pay</th>
                                <th className="px-2 py-4 text-center text-amber-500 w-[9%]">Over Time</th>
                                <th className="px-2 py-4 text-center w-[9%]">Advance</th>
                                <th className="px-2 py-4 text-center text-red-500 w-[9%]">Loan EMI</th>
                                <th className="px-2 py-4 text-center text-blue-500 w-[9%]">Misc</th>
                                <th className="px-2 py-4 text-center text-emerald-500 w-[9%]">Bonus</th>
                                <th className="px-2 py-4 text-center w-[10%]">Net Pay</th>
                                <th className="px-2 py-4 text-center w-[8%]">Status</th>
                                <th className="px-2 py-4 text-center w-[12%]">Actions</th>
                            </tr>
                        </thead>
                        <DndContext
                            sensors={sensors}
                            collisionDetection={closestCenter}
                            onDragEnd={handleDragEnd}
                        >
                            <tbody className="divide-y divide-slate-100 dark:divide-dark-border">
                                <SortableContext
                                    items={employees.map(e => e.id)}
                                    strategy={verticalListSortingStrategy}
                                >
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
                                                <td className="px-6 py-4 text-right"><div className="h-4 w-12 bg-slate-700/50 rounded ml-auto"></div></td>
                                                <td className="px-6 py-4 text-right"><div className="h-4 w-16 bg-slate-700/50 rounded ml-auto"></div></td>
                                                <td className="px-6 py-4 text-right"><div className="h-4 w-16 bg-slate-700/50 rounded ml-auto"></div></td>
                                                <td className="px-6 py-4 text-center"><div className="h-6 w-16 bg-slate-700/50 rounded mx-auto"></div></td>
                                                <td className="px-6 py-4 text-center"><div className="h-8 w-20 bg-slate-700/50 rounded mx-auto"></div></td>
                                            </tr>
                                        ))
                                    ) : tableRows.map((row) => {
                                        if (!row) return null;
                                        const { emp, totals, isPaid } = row;

                                        if (!totals) {
                                            return (
                                                <tr key={emp.id}>
                                                    <td colSpan={6} className="px-6 py-4 text-center text-slate-500 dark:text-dark-muted text-xs animate-pulse">
                                                        Loading payroll data...
                                                    </td>
                                                </tr>
                                            );
                                        }

                                        return (
                                            <SortableRow key={emp.id} id={emp.id}>
                                                <td className="px-4 py-5">
                                                    <div className="flex items-center gap-3">
                                                        <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-dark-hover text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold border border-blue-100 dark:border-dark-border overflow-hidden shadow-sm hover:scale-105 transition-transform duration-300 flex-shrink-0">
                                                            <LazyAvatar
                                                                employeeId={emp.id}
                                                                name={emp.first_name || emp.name}
                                                                size={48}
                                                                variant="simple"
                                                                className="w-full h-full object-cover"
                                                            />
                                                        </div>
                                                        <div className="min-w-0">
                                                            <div className="font-bold text-slate-900 dark:text-dark-text text-sm truncate">{emp.name}</div>
                                                            <div className="text-xs font-bold text-slate-500 dark:text-dark-muted mt-0.5 truncate">{emp.role}</div>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-2 py-4 text-center">
                                                    <div className="font-black text-slate-900 dark:text-dark-text text-sm">₹{totals.grossPay.toLocaleString()}</div>
                                                    <div className="text-[10px] font-bold text-slate-500 dark:text-dark-muted">{totals.presentDays} Days</div>
                                                </td>
                                                <td className="px-2 py-4 text-center">
                                                    <div className="font-black text-amber-600 text-sm">
                                                        {totals.totalOTPay > 0 ? `+₹${totals.totalOTPay.toLocaleString()}` : '-'}
                                                    </div>
                                                    <div className="text-[10px] font-bold text-slate-500 dark:text-dark-muted">{totals.totalOTHours > 0 ? `${formatDecimalAsTime(totals.totalOTHours)} Hrs` : ''}</div>
                                                </td>
                                                <td className="px-2 py-4 text-center">
                                                    <div className="font-black text-slate-700 dark:text-slate-300 text-sm">₹{totals.advanceDeduction.toLocaleString()}</div>
                                                </td>
                                                <td className="px-2 py-4 text-center">
                                                    <div className="font-black text-red-600 text-sm">
                                                        {totals.loanDeduction > 0 ? `-₹${totals.loanDeduction.toLocaleString()}` : '-'}
                                                    </div>
                                                </td>
                                                <td className="px-2 py-4 text-center">
                                                    {(totals.manualAdditions > 0 || totals.manualDeductions > 0) ? (
                                                        <div className="flex flex-col items-center">
                                                            <span className={`text-sm font-black ${totals.manualAdditions > 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                                                                {totals.manualAdditions > 0 ? '+' : '-'}₹{(totals.manualAdditions || totals.manualDeductions).toLocaleString()}
                                                            </span>
                                                            <span className="text-[10px] font-bold text-slate-500 dark:text-dark-muted max-w-[80px] truncate" title={payrollData[emp.id]?.manualReason}>
                                                                {payrollData[emp.id]?.manualReason || 'Misc'}
                                                            </span>
                                                        </div>
                                                    ) : '-'}
                                                </td>
                                                <td className="px-2 py-4 text-center">
                                                    <div className="font-black text-emerald-600 text-sm">
                                                        {payrollData[emp.id]?.bonus_amount_till_date ? `₹${payrollData[emp.id]?.bonus_amount_till_date?.toLocaleString()}` : '-'}
                                                    </div>
                                                    <div className="text-[10px] font-bold text-slate-500 dark:text-dark-muted">
                                                        {payrollData[emp.id]?.total_present_days_till_date || 0} days
                                                    </div>
                                                </td>
                                                <td className="px-2 py-4 text-center">
                                                    <div className="font-black text-blue-600 text-sm">₹{(Math.abs(totals.netPay) < 0.01 ? 0 : totals.netPay).toLocaleString()}</div>
                                                </td>
                                                <td className="px-2 py-4 text-center">
                                                    {isPaid ? (
                                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/30 shadow-sm">
                                                            Paid
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800/30 shadow-sm">
                                                            Unpaid
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="px-2 py-4 text-center">
                                                    <div className="grid grid-cols-2 gap-1.5 w-[120px] mx-auto">
                                                        <button
                                                            onClick={() => setViewingPayslip(emp)}
                                                            className="flex items-center justify-center gap-1 px-2 py-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-dark-hover hover:text-slate-900 rounded-lg transition-colors bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border shadow-sm"
                                                            title="View Payslip"
                                                        >
                                                            <Icons.Eye className="w-4 h-4" />
                                                            <span className="text-[10px] font-bold">View</span>
                                                        </button>
                                                        <button
                                                            onClick={() => setEditingEmployeeId(emp.id)}
                                                            className="flex items-center justify-center gap-1 px-2 py-1.5 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 hover:text-blue-700 dark:hover:text-blue-300 rounded-lg transition-colors bg-white dark:bg-dark-card border border-blue-200 dark:border-blue-800/30 shadow-sm"
                                                            title="Edit Timesheet"
                                                        >
                                                            <Icons.Calendar className="w-4 h-4 -mt-0.5" />
                                                            <span className="text-[10px] font-bold">Edit</span>
                                                        </button>

                                                        {!isPaid ? (
                                                            <button
                                                                onClick={() => togglePaidStatus(emp.id)}
                                                                className="col-span-2 flex items-center justify-center gap-1.5 px-2 py-1.5 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 hover:border-emerald-300 dark:hover:border-emerald-800/30 rounded-lg transition-all active:scale-95 bg-white dark:bg-dark-card border border-emerald-200 dark:border-emerald-800/30 shadow-sm"
                                                                title="Mark as Paid"
                                                            >
                                                                <Icons.Rupee className="w-4 h-4" />
                                                                <span className="text-[11px] font-bold uppercase tracking-wide">Pay Now</span>
                                                            </button>
                                                        ) : (
                                                            <button
                                                                onClick={() => togglePaidStatus(emp.id)}
                                                                className="col-span-2 flex items-center justify-center gap-1.5 px-2 py-1.5 text-slate-500 dark:text-dark-muted hover:bg-red-50 dark:hover:bg-red-900/20 hover:border-red-200 dark:hover:border-red-800/30 hover:text-red-600 dark:hover:text-red-400 rounded-lg transition-colors bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border shadow-sm group"
                                                                title="Revert to Unpaid"
                                                            >
                                                                <Icons.Check className="w-4 h-4 text-emerald-500 group-hover:hidden" />
                                                                <Icons.RotateCcw className="w-4 h-4 hidden group-hover:block" />
                                                                <span className="text-[11px] font-bold uppercase tracking-wide group-hover:hidden">Paid</span>
                                                                <span className="text-[11px] font-bold uppercase tracking-wide hidden group-hover:block">Revert</span>
                                                            </button>
                                                        )}
                                                    </div>
                                                </td>
                                            </SortableRow>
                                        );
                                    })}
                                </SortableContext>
                            </tbody>
                        </DndContext>
                    </table>

                    {employees.length === 0 && !loading && (
                        <div className="p-10 text-center font-bold text-slate-400">
                            No employees found.
                        </div>
                    )}
                </div>
            </div>

            {/* Confirmation Modal */}
            {
                confirmingAction && (
                    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[100] px-4 animate-in fade-in duration-200">
                        <div className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-3xl p-6 max-w-sm w-full shadow-2xl scale-100 animate-in zoom-in-95 duration-200">
                            <div className="flex flex-col items-center text-center gap-4">
                                <div className={`w-12 h-12 rounded-full flex items-center justify-center ${confirmingAction.type === 'PAID' ? 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400' : 'bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400'}`}>
                                    {confirmingAction.type === 'PAID' ? <Icons.Check className="w-6 h-6" /> : <Icons.RotateCcw className="w-6 h-6" />}
                                </div>

                                <div>
                                    <h3 className="text-lg font-bold text-slate-900 dark:text-dark-text mb-1">
                                        {confirmingAction.type === 'PAID' ? 'Mark as Paid?' : 'Revert to Unpaid?'}
                                    </h3>
                                    <p className="text-slate-500 dark:text-dark-muted font-medium text-sm leading-relaxed">
                                        Are you sure you want to {confirmingAction.type === 'PAID' ? 'mark' : 'revert'} <span className="text-slate-900 dark:text-dark-text font-bold">{confirmingAction.empName}</span> {confirmingAction.type === 'PAID' ? 'as Paid' : 'to Unpaid status'}?
                                    </p>
                                </div>

                                <div className="flex gap-3 w-full mt-2">
                                    <button
                                        onClick={() => setConfirmingAction(null)}
                                        className="flex-1 py-2.5 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border hover:bg-slate-50 dark:hover:bg-dark-hover text-slate-600 dark:text-slate-300 rounded-xl font-bold transition-colors text-sm shadow-sm"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        onClick={executeTogglePaidStatus}
                                        className={`flex-1 py-2.5 rounded-xl font-bold transition-all text-sm text-white shadow-sm flex items-center justify-center gap-2 ${confirmingAction.type === 'PAID'
                                            ? 'bg-emerald-600 hover:bg-emerald-700'
                                            : 'bg-amber-600 hover:bg-amber-700'
                                            }`}
                                    >
                                        Confirm
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )
            }

            {/* Timesheet Modal */}
            {
                editingEmployeeId && editingEmployeeData && editingEmployee && editingEmployeeTotals && (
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
                        onLoanDeductionChange={(amount, openingBalance) => {
                            console.log("Payroll.tsx: onLoanDeductionChange called with:", amount, openingBalance);
                            setPayrollData(prev => {
                                return {
                                    ...prev,
                                    [editingEmployee.id]: {
                                        ...prev[editingEmployee.id],
                                        loanEmiAmount: amount,
                                        loanOpeningBalance: openingBalance
                                    }
                                };
                            });
                        }}
                        manualAdditions={editingEmployeeData.manualAdditions || 0}
                        manualDeductions={editingEmployeeData.manualDeductions || 0}
                        manualReason={editingEmployeeData.manualReason || ''}
                        onUpdateManualAdjustment={(type, amount, reason) => {
                            setPayrollData(prev => {
                                return {
                                    ...prev,
                                    [editingEmployee.id]: {
                                        ...prev[editingEmployee.id],
                                        manualAdditions: type === 'add' ? amount : 0,
                                        manualDeductions: type === 'subtract' ? amount : 0,
                                        manualReason: reason
                                    }
                                };
                            });
                        }}
                        bonusAmount={editingEmployeeData.bonus_amount_till_date}
                        bonusDays={editingEmployeeData.total_present_days_till_date}
                        hourlyRate={getHourlyRate(editingEmployee)}
                    />
                )
            }

            {/* Payslip View Modal */}
            {
                viewingPayslip && payrollData[viewingPayslip.id] && (() => {
                    const emp = viewingPayslip;
                    const data = payrollData[emp.id];
                    const rate = getHourlyRate(emp);
                    const totals = calculatePayrollTotals(
                        data.records,
                        rate,
                        data.advanceEntries.reduce((sum, e) => sum + Math.max(0, e.amount), 0),
                        data.loanEmiAmount || 0,
                        data.manualAdditions || 0,
                        data.manualDeductions || 0
                    );

                    const mockRecord: {
                        id: string;
                        employee_id: string;
                        first_name: string;
                        last_name: string;
                        email: string;
                        job_title: string;
                        employee_status: 'ACTIVE' | 'INACTIVE' | 'RESIGNED';
                        department: string;
                        profile_picture: string | undefined;
                        mobile_number: string | undefined;
                        period_start: string;
                        period_end: string;
                        base_salary: number;
                        total_additions: number;
                        total_deductions: number;
                        net_pay: number;
                        status: 'PAID' | 'DRAFT';
                        payment_date: string | undefined;
                    } = {
                        id: '',
                        employee_id: emp.id,
                        first_name: emp.first_name,
                        last_name: emp.last_name,
                        email: emp.email || '',
                        job_title: emp.role || '',
                        employee_status: emp.status as 'ACTIVE' | 'INACTIVE' | 'RESIGNED',
                        department: emp.department || '',
                        profile_picture: emp.profile_picture,
                        mobile_number: emp.mobile_number,

                        period_start: period.startStr,
                        period_end: period.endStr,
                        base_salary: totals.grossPay,
                        total_additions: totals.totalOTPay,
                        total_deductions: totals.advanceDeduction,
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
                            employeeIndex={employees.findIndex(e => e.id === emp.id) + 1}
                            presentDays={totals.presentDays}
                            advanceDeduction={totals.advanceDeduction}
                            hourlyRate={rate}
                            otHours={totals.totalOTHours}
                            otAmount={totals.totalOTPay}
                            advanceEntries={data.advanceEntries}
                            perDaySalary={emp.per_day_salary || 0}
                            loanDeduction={totals.loanDeduction}
                            loanOpeningBalance={payrollData[emp.id]?.loanOpeningBalance || 0}
                            loanTotalAmount={emp.loan_total_amount || 0}
                            bonusDays={data.total_present_days_till_date}
                            bonusAmount={data.bonus_amount_till_date}
                            manualAdditions={data.manualAdditions}
                            manualDeductions={data.manualDeductions}
                            manualReason={data.manualReason}
                        />
                    );
                })()
            }
        </div >
    );
};
