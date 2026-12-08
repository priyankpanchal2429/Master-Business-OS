import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useToast } from '../../components/ui/Toast';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import {
    getPayrollPeriods,
    createPayrollPeriod,
    saveTimesheet,
    ensurePayrollRecord,
    getPayrollEmployees,
    getAttendanceLogs,
    updatePayrollRecord
} from './payroll.service';
import { calculateDailyStats, DailyWorkRecord, generateDateRange, calculatePayrollTotals, timeToDecimal } from './salary-utils';
import { TimesheetModal } from './TimesheetModal';
import { PayslipModal } from './PayslipModal';
import { DragEndEvent, useSensor, useSensors, PointerSensor } from '@dnd-kit/core';
import { arrayMove } from '@dnd-kit/sortable';
import { reorderEmployees as reorderEmployeesApi } from '../employees/employee.service';
import { addWeeks, getISOWeek, format, addDays, getYear, differenceInCalendarWeeks } from 'date-fns';
import { UIEmployee, AdvanceEntry, PayrollPeriodInfo, PayrollEmployeeData } from './types';
import { PayrollHeader } from './components/PayrollHeader';
import { PayrollStatsCards } from './components/PayrollStatsCards';
import { PayrollTable } from './components/PayrollTable';

// Helper: Format bi-weekly date range logic
const getBiWeeklyPeriod = (offset: number = 0): PayrollPeriodInfo => {
    const referenceDate = new Date('2026-01-05T00:00:00');
    const today = new Date();

    const diffWeeks = differenceInCalendarWeeks(today, referenceDate, { weekStartsOn: 1 });
    const currentPeriodIndex = Math.floor(diffWeeks / 2);
    const totalOffset = currentPeriodIndex + offset;

    const periodStart = addWeeks(referenceDate, totalOffset * 2);
    const periodEnd = addDays(periodStart, 13);
    const payDate = addDays(periodStart, 12);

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

    const CACHE_KEY_EMP = 'payroll_emp_cache_v2';
    const CACHE_KEY_DATA = 'payroll_data_cache_v2';
    const CACHE_KEY_PERIOD = 'payroll_period_cache_v2';
    const CACHE_KEY_PAID_IDS = 'payroll_paid_ids_v2';
    const CACHE_KEY_EMP_VERSION = 'payroll_emp_cache_version';
    const CACHE_KEY_EMP_VERSION_STORED = 'payroll_emp_cache_version_stored';

    const [periodOffset, setPeriodOffset] = useState(0);
    const period = useMemo(() => getBiWeeklyPeriod(periodOffset), [periodOffset]);

    // Pure initial cache read (side-effect cache busting handled in effect below)
    const isCacheVersionStale = () => {
        const currentVersion = localStorage.getItem(CACHE_KEY_EMP_VERSION) || '0';
        const storedVersion = localStorage.getItem(CACHE_KEY_EMP_VERSION_STORED) || '0';
        return Number(currentVersion) > Number(storedVersion);
    };

    const [cachedEmps] = useState<UIEmployee[]>(() => {
        try {
            if (isCacheVersionStale()) return [];
            return JSON.parse(localStorage.getItem(CACHE_KEY_EMP) || '[]');
        } catch {
            return [];
        }
    });
    const [cachedPeriod] = useState(() => localStorage.getItem(CACHE_KEY_PERIOD) || '');
    const [cachedData] = useState<Record<string, PayrollEmployeeData>>(() => {
        try {
            if (isCacheVersionStale()) return {};
            return JSON.parse(localStorage.getItem(CACHE_KEY_DATA) || '{}');
        } catch {
            return {};
        }
    });

    useEffect(() => {
        try {
            const currentVersion = localStorage.getItem(CACHE_KEY_EMP_VERSION) || '0';
            const storedVersion = localStorage.getItem(CACHE_KEY_EMP_VERSION_STORED) || '0';
            if (Number(currentVersion) > Number(storedVersion)) {
                localStorage.removeItem(CACHE_KEY_EMP);
                localStorage.setItem(CACHE_KEY_EMP_VERSION_STORED, currentVersion);
                Object.keys(localStorage)
                    .filter(k => k.startsWith('payroll_data_'))
                    .forEach(k => localStorage.removeItem(k));
                localStorage.removeItem(CACHE_KEY_DATA);
            }
        } catch {
            // ignore storage errors
        }
    }, []);

    const [backendPeriodId, setBackendPeriodId] = useState<string | null>(null);
    const [empRecordMap, setEmpRecordMap] = useState<Record<string, string>>({});

    const hasCacheForPeriod = cachedEmps.length > 0 && cachedPeriod === period.startStr;
    const [employees, setEmployees] = useState<UIEmployee[]>(cachedEmps.length > 0 ? cachedEmps : []);
    const [loading, setLoading] = useState(!hasCacheForPeriod);
    const [isFinalized] = useState(false);

    // In-memory periods cache to prevent re-fetching periods on every week change
    const periodsCacheRef = React.useRef<any[] | null>(null);

    // In-memory multi-period data cache keyed by period.startStr for instant 0ms week switches
    const periodDataCacheRef = React.useRef<Record<string, {
        payrollData: Record<string, PayrollEmployeeData>;
        empRecordMap: Record<string, string>;
        backendPeriodId: string | null;
        paidEmployeeIds: string[];
    }>>({});

    // Payroll Data Store
    const [payrollData, setPayrollData] = useState<Record<string, PayrollEmployeeData>>(hasCacheForPeriod ? cachedData : {});

    // Editing State
    const [editingEmployeeId, setEditingEmployeeId] = useState<string | null>(null);

    // DnD Sensors
    const sensors = useSensors(
        useSensor(PointerSensor, {
            activationConstraint: { distance: 8 }
        })
    );

    const handleDragEnd = async (event: DragEndEvent) => {
        const { active, over } = event;
        if (!over || active.id === over.id) return;

        const oldIndex = employees.findIndex(e => e.id === active.id);
        const newIndex = employees.findIndex(e => e.id === over.id);

        const newEmployees = arrayMove(employees, oldIndex, newIndex);
        setEmployees(newEmployees);

        try {
            await reorderEmployeesApi(newEmployees.map(e => e.id));
            try {
                localStorage.setItem(CACHE_KEY_EMP, JSON.stringify(newEmployees));
                localStorage.setItem(CACHE_KEY_EMP_VERSION_STORED, localStorage.getItem(CACHE_KEY_EMP_VERSION) || '0');
            } catch { /* ignore */ }
        } catch {
            showToast("Failed to save employee order", "error");
            setEmployees(employees);
        }
    };

    // Payslip Modal State
    const [viewingPayslip, setViewingPayslip] = useState<UIEmployee | null>(null);

    // Payment Status State
    const [paidEmployeeIds, setPaidEmployeeIds] = useState<Set<string>>(() => {
        try {
            const stored = localStorage.getItem(CACHE_KEY_PAID_IDS);
            return stored ? new Set(JSON.parse(stored)) : new Set();
        } catch {
            return new Set();
        }
    });

    const [confirmingAction, setConfirmingAction] = useState<{
        type: 'PAID' | 'UNPAID';
        empId: string;
        empName: string;
    } | null>(null);

    const togglePaidStatus = (empId: string) => {
        const isCurrentlyPaid = paidEmployeeIds.has(empId);
        const emp = employees.find(e => e.id === empId);
        if (!emp) return;

        if (isCurrentlyPaid) {
            setConfirmingAction({
                type: 'UNPAID',
                empId,
                empName: emp.name
            });
        } else {
            performStatusUpdate(empId, isCurrentlyPaid);
        }
    };

    const performStatusUpdate = async (empId: string, isCurrentlyPaid: boolean) => {
        const newStatus = isCurrentlyPaid ? 'DRAFT' : 'PAID';

        setPaidEmployeeIds(prev => {
            const next = new Set(prev);
            if (isCurrentlyPaid) next.delete(empId);
            else next.add(empId);
            return next;
        });

        const recordId = empRecordMap[empId];
        if (!recordId) {
            showToast("No payroll record found. Please save timesheet first.", "error");
            setPaidEmployeeIds(prev => {
                const next = new Set(prev);
                if (isCurrentlyPaid) next.add(empId);
                else next.delete(empId);
                return next;
            });
            return;
        }

        try {
            await updatePayrollRecord(recordId, { status: newStatus });
            showToast(isCurrentlyPaid ? "Marked as Unpaid" : "Marked as Paid", "success");

            try {
                const stored = localStorage.getItem(CACHE_KEY_PAID_IDS);
                const currentSet = stored ? new Set<string>(JSON.parse(stored)) : new Set<string>();
                if (isCurrentlyPaid) currentSet.delete(empId);
                else currentSet.add(empId);
                localStorage.setItem(CACHE_KEY_PAID_IDS, JSON.stringify(Array.from(currentSet)));
            } catch { /* ignore */ }
        } catch (error) {
            console.error("Failed to update status", error);
            showToast("Failed to update status", "error");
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
        const isCurrentlyPaid = confirmingAction.type === 'UNPAID';

        setConfirmingAction(null);
        performStatusUpdate(empId, isCurrentlyPaid);
    };

    const getHourlyRate = (emp: UIEmployee) => {
        let hoursPerDay = 8;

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

    // Synchronous instant 0ms restoration on period switch
    useEffect(() => {
        const startStr = period.startStr;
        const memoryCache = periodDataCacheRef.current[startStr];
        if (memoryCache) {
            setPayrollData(memoryCache.payrollData);
            setEmpRecordMap(memoryCache.empRecordMap);
            setBackendPeriodId(memoryCache.backendPeriodId);
            setPaidEmployeeIds(new Set(memoryCache.paidEmployeeIds));
            setLoading(false);
            return;
        }

        try {
            const raw = localStorage.getItem(`payroll_data_${startStr}`);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && parsed.payrollData) {
                    periodDataCacheRef.current[startStr] = parsed;
                    setPayrollData(parsed.payrollData);
                    setEmpRecordMap(parsed.empRecordMap || {});
                    setBackendPeriodId(parsed.backendPeriodId || null);
                    setPaidEmployeeIds(new Set(parsed.paidEmployeeIds || []));
                    setLoading(false);
                    return;
                }
            }
        } catch { /* ignore */ }

        // If this week is an unsaved / open week with no backend period, generate draft instantly!
        if (periodsCacheRef.current) {
            const match = periodsCacheRef.current.find((p: any) => p.start_date?.split('T')[0] === startStr);
            if (!match && employees.length > 0) {
                const dates = generateDateRange(period.startStr, period.endStr);
                const nextData: Record<string, PayrollEmployeeData> = {};
                employees.forEach((emp: UIEmployee) => {
                    const rate = getHourlyRate(emp);
                    const records = dates.map(date => calculateDailyStats(date, '', '', 0, false, rate, emp.shift_end_time, undefined, undefined, undefined, undefined, emp.shift_start_time));
                    nextData[emp.id] = { records, advanceEntries: [] };
                });
                setBackendPeriodId(null);
                setEmpRecordMap({});
                setPayrollData(nextData);
                setLoading(false);
                return;
            }
        }

        // Period exists on backend or periods not loaded yet -> show loading skeletons immediately
        setLoading(true);
    }, [period.startStr, period.endStr, employees]);

    // Load Initial Data
    const loadInitialData = useCallback(async (silent = false) => {
        const startStr = period.startStr;
        const endStr = period.endStr;

        const hasCache = Boolean(periodDataCacheRef.current[startStr] || (cachedPeriod === startStr && Object.keys(payrollData).length > 0));
        if (!silent && !hasCache && employees.length === 0) {
            setLoading(true);
        }

        try {
            // 1. Fetch periods if not yet cached in memory
            let periods = periodsCacheRef.current;
            if (!periods) {
                const periodsRes = await getPayrollPeriods();
                periods = Array.isArray(periodsRes) ? periodsRes : (periodsRes?.data || []);
                periodsCacheRef.current = periods;
            }

            const periodsList: any[] = periods || [];
            const match = periodsList.find((p: any) => p.start_date?.split('T')[0] === startStr);

            // 2. Parallel: fetch attendance logs (if period exists) and fresh employees for this period
            const logsPromise = match ? getAttendanceLogs(match._id) : Promise.resolve(null);
            const empPromise = getPayrollEmployees(startStr);

            const [logsRes, empRes] = await Promise.all([logsPromise, empPromise]);

            const list = Array.isArray(empRes) ? empRes : ((empRes as any)?.data || []);
            const mapped: UIEmployee[] = list.map((e: any) => ({
                id: String(e.id || e._id),
                name: e.name,
                first_name: e.first_name,
                last_name: e.last_name,
                role: e.job_title,
                status: e.status,
                department: e.department,
                per_day_salary: e.per_day_salary,
                base_salary: e.base_salary,
                shift_start_time: e.shift_start_time,
                shift_end_time: e.shift_end_time,
                break_time: e.break_time,
                loan_weekly_deduction: e.loan_weekly_deduction || 0,
                loan_balance_amount: e.loan_balance_amount || 0,
                loan_total_amount: e.loan_total_amount || 0,
                mobile_number: e.mobile_number,
            })).filter((e: UIEmployee) => e.status && (e.status as string).toUpperCase() === 'ACTIVE');

            if (mapped.length > 0) {
                setEmployees(mapped);
                try {
                    localStorage.setItem(CACHE_KEY_EMP, JSON.stringify(mapped));
                    localStorage.setItem(CACHE_KEY_EMP_VERSION_STORED, localStorage.getItem(CACHE_KEY_EMP_VERSION) || '0');
                } catch { /* ignore */ }
            }

            const dates = generateDateRange(startStr, endStr);
            const nextRecordMap: Record<string, string> = {};
            const nextData: Record<string, PayrollEmployeeData> = {};
            const loadedPaidIds = new Set<string>();

            if (match && logsRes) {
                const logs = (logsRes as any).data || logsRes || {};
                setBackendPeriodId(match._id);

                mapped.forEach((emp: UIEmployee) => {
                    const empLog = logs[emp.id];
                    if (empLog) {
                        nextRecordMap[emp.id] = empLog.recordId;

                        if (empLog.totals?.status === 'PAID' || empLog.status === 'PAID') {
                            loadedPaidIds.add(emp.id);
                        }

                        const rate = getHourlyRate(emp);
                        const savedTimesheet: any[] = empLog.timesheet || [];
                        const savedMap = new Map<string, any>(savedTimesheet.map((t: any) => [t.date, t]));

                        const records = dates.map(date => {
                            const saved = savedMap.get(date);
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
                                    saved.otEndTime,
                                    emp.shift_start_time
                                );
                            }
                            return calculateDailyStats(date, '', '', 0, false, rate, emp.shift_end_time, undefined, undefined, undefined, undefined, emp.shift_start_time);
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
                        const rate = getHourlyRate(emp);
                        const records = dates.map(date => calculateDailyStats(date, '', '', 0, false, rate, emp.shift_end_time, undefined, undefined, undefined, undefined, emp.shift_start_time));
                        nextData[emp.id] = { records, advanceEntries: [] };
                    }
                });

                setEmpRecordMap(nextRecordMap);
                setPayrollData(nextData);
                setPaidEmployeeIds(loadedPaidIds);

                const periodCacheEntry = {
                    payrollData: nextData,
                    empRecordMap: nextRecordMap,
                    backendPeriodId: match._id,
                    paidEmployeeIds: Array.from(loadedPaidIds)
                };
                periodDataCacheRef.current[startStr] = periodCacheEntry;
                try {
                    localStorage.setItem(`payroll_data_${startStr}`, JSON.stringify(periodCacheEntry));
                    localStorage.setItem(CACHE_KEY_DATA, JSON.stringify(nextData));
                    localStorage.setItem(CACHE_KEY_PERIOD, startStr);
                    localStorage.setItem(CACHE_KEY_PAID_IDS, JSON.stringify(Array.from(loadedPaidIds)));
                } catch { /* ignore */ }

            } else {
                setBackendPeriodId(null);
                setEmpRecordMap({});
                mapped.forEach((emp: UIEmployee) => {
                    const rate = getHourlyRate(emp);
                    const records = dates.map(date => calculateDailyStats(date, '', '', 0, false, rate, emp.shift_end_time, undefined, undefined, undefined, undefined, emp.shift_start_time));
                    nextData[emp.id] = { records, advanceEntries: [] };
                });
                setPayrollData(nextData);

                const draftCacheEntry = {
                    payrollData: nextData,
                    empRecordMap: {},
                    backendPeriodId: null,
                    paidEmployeeIds: []
                };
                periodDataCacheRef.current[startStr] = draftCacheEntry;
                try {
                    localStorage.setItem(`payroll_data_${startStr}`, JSON.stringify(draftCacheEntry));
                } catch { /* ignore */ }
            }

        } catch (err) {
            console.error("Failed to load payroll data", err);
            if (!silent) showToast('Failed to load data', 'error');
        } finally {
            if (!silent) setLoading(false);
        }
    }, [period.startStr, period.endStr, showToast]);

    const editingEmployeeIdRef = React.useRef(editingEmployeeId);
    useEffect(() => {
        editingEmployeeIdRef.current = editingEmployeeId;
    }, [editingEmployeeId]);

    useEffect(() => {
        loadInitialData(false);
        const interval = setInterval(() => {
            if (!editingEmployeeIdRef.current) {
                loadInitialData(true);
            }
        }, 10000);
        return () => clearInterval(interval);
    }, [loadInitialData]);

    // Memoize Table Rows
    const tableRows = useMemo(() => {
        return employees.map(emp => {
            const data = payrollData[emp.id];
            if (!data) return { emp, totals: null, isPaid: false };

            try {
                const rate = getHourlyRate(emp);
                const totals = calculatePayrollTotals(
                    data.records || [],
                    rate || 0,
                    (data.advanceEntries || []).reduce((sum, e) => sum + Math.max(0, e.amount || 0), 0),
                    data.loanEmiAmount || 0,
                    data.manualAdditions || 0,
                    data.manualDeductions || 0
                );

                return { emp, totals, isPaid: isFinalized || paidEmployeeIds.has(emp.id) };
            } catch (error) {
                console.error("Error calculating row for emp:", emp.id, error);
                return { emp, totals: null, isPaid: false };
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
                emp?.shift_end_time,
                newRec.travelStartTime,
                newRec.travelEndTime,
                newRec.otStartTime,
                newRec.otEndTime,
                emp?.shift_start_time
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
        setPayrollData(prev => {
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

    // Save Timesheet Handler
    const handleSaveTimesheet = async (empId: string) => {
        const data = payrollData[empId];
        const emp = employees.find(e => e.id === empId);
        if (!data || !emp) {
            console.error("Missing data or emp", { data, emp });
            showToast("Missing Employee Data", "error");
            return;
        }

        let currentPeriodId = backendPeriodId;

        try {
            if (!currentPeriodId) {
                try {
                    const newPeriod = await createPayrollPeriod(period.startStr, period.endStr);
                    currentPeriodId = (newPeriod as any).data?._id || (newPeriod as any)._id;
                    setBackendPeriodId(currentPeriodId);
                } catch (e: unknown) {
                    if ((e as any).response?.status === 409 || (e as any).message?.includes('duplicate')) {
                        const periodsRes = await getPayrollPeriods();
                        const periodsList = Array.isArray(periodsRes) ? periodsRes : (periodsRes?.data || []);
                        periodsCacheRef.current = periodsList;
                        const match = periodsList.find((p: any) => p.start_date?.split('T')[0] === period.startStr);
                        if (match) {
                            currentPeriodId = match._id;
                            setBackendPeriodId(match._id);
                        }
                    } else {
                        console.error("Failed to create/find period", e);
                        throw e;
                    }
                }
            }

            if (!currentPeriodId) throw new Error("Could not initialize payroll period");

            let currentRecordId = empRecordMap[empId];
            if (!currentRecordId) {
                const recordRes: any = await ensurePayrollRecord(currentPeriodId, empId);
                const record = recordRes.data || recordRes;

                if (record && record._id) {
                    currentRecordId = record._id;
                    setEmpRecordMap(prev => ({ ...prev, [empId]: record._id }));
                } else {
                    throw new Error("Could not generate payroll record");
                }
            }

            const rate = getHourlyRate(emp);
            const loanEmi = data.loanEmiAmount || (emp.loan_weekly_deduction || 0) * 2;
            const totals = calculatePayrollTotals(
                data.records,
                rate,
                data.advanceEntries.reduce((sum, e) => sum + Math.max(0, e.amount), 0),
                loanEmi
            );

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

            const authoritativeRecord = response.data || response;

            setPayrollData(prev => {
                const updated = {
                    ...prev,
                    [empId]: {
                        ...prev[empId],
                        loanEmiAmount: authoritativeRecord.loan_emi_amount,
                        total_present_days_till_date: authoritativeRecord.total_present_days_till_date,
                        bonus_amount_till_date: authoritativeRecord.bonus_amount_till_date
                    }
                };
                if (periodDataCacheRef.current[period.startStr]) {
                    periodDataCacheRef.current[period.startStr].payrollData = updated;
                    periodDataCacheRef.current[period.startStr].backendPeriodId = currentPeriodId;
                }
                return updated;
            });

            showToast("Timesheet saved successfully", "success");
            setEditingEmployeeId(null);
        } catch (error) {
            console.error("Save transaction failed:", error);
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

    const totalEstCost = React.useMemo(() => {
        return tableRows.reduce((sum, row) => {
            if (!row || row.isPaid) return sum;
            return sum + Math.max(0, row.totals?.netPay || 0);
        }, 0);
    }, [tableRows]);

    useEffect(() => {
        if (periodOffset === 0 && !loading) {
            try {
                localStorage.setItem('dashboard_totalSalary', Math.round(totalEstCost).toString());
            } catch { /* ignore */ }
        }
    }, [periodOffset, loading, totalEstCost]);

    return (
        <div className="min-h-screen flex flex-col gap-6 pb-10 text-slate-200">
            {/* Header & Metric Cards */}
            <div className="flex-shrink-0">
                <PayrollHeader
                    period={period}
                    onPrevPeriod={() => setPeriodOffset(p => p - 1)}
                    onNextPeriod={() => setPeriodOffset(p => p + 1)}
                />

                <div className="mt-6">
                    <PayrollStatsCards
                        loading={loading}
                        periodOffset={periodOffset}
                        totalEstCost={totalEstCost}
                        employees={employees}
                        paidEmployeeIds={paidEmployeeIds}
                        dashboardStats={dashboardStats}
                    />
                </div>
            </div>

            {/* Employee List Table */}
            <PayrollTable
                employees={employees}
                tableRows={tableRows}
                payrollData={payrollData}
                loading={loading}
                sensors={sensors}
                onDragEnd={handleDragEnd}
                onViewPayslip={(emp) => setViewingPayslip(emp)}
                onEditTimesheet={(empId) => setEditingEmployeeId(empId)}
                onTogglePaid={(empId) => togglePaidStatus(empId)}
            />

            {/* Confirmation Dialog */}
            <ConfirmDialog
                isOpen={!!confirmingAction}
                title={confirmingAction?.type === 'PAID' ? 'Mark as Paid?' : 'Revert to Unpaid?'}
                message={`Are you sure you want to ${confirmingAction?.type === 'PAID' ? 'mark' : 'revert'} "${confirmingAction?.empName}" ${confirmingAction?.type === 'PAID' ? 'as Paid' : 'to Unpaid status'}?`}
                confirmLabel="Confirm"
                variant={confirmingAction?.type === 'PAID' ? 'default' : 'danger'}
                onConfirm={executeTogglePaidStatus}
                onCancel={() => setConfirmingAction(null)}
            />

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
                    onClose={() => {
                        setEditingEmployeeId(null);
                        loadInitialData(true);
                    }}
                    onSave={() => handleSaveTimesheet(editingEmployee.id)}
                    onLoanDeductionChange={(amount, openingBalance) => {
                        setPayrollData(prev => ({
                            ...prev,
                            [editingEmployee.id]: {
                                ...prev[editingEmployee.id],
                                loanEmiAmount: amount,
                                loanOpeningBalance: openingBalance
                            }
                        }));
                    }}
                    manualAdditions={editingEmployeeData.manualAdditions || 0}
                    manualDeductions={editingEmployeeData.manualDeductions || 0}
                    manualReason={editingEmployeeData.manualReason || ''}
                    onUpdateManualAdjustment={(type, amount, reason) => {
                        setPayrollData(prev => ({
                            ...prev,
                            [editingEmployee.id]: {
                                ...prev[editingEmployee.id],
                                manualAdditions: type === 'add' ? amount : 0,
                                manualDeductions: type === 'subtract' ? amount : 0,
                                manualReason: reason
                            }
                        }));
                    }}
                    bonusAmount={editingEmployeeData.bonus_amount_till_date}
                    bonusDays={editingEmployeeData.total_present_days_till_date}
                    hourlyRate={getHourlyRate(editingEmployee)}
                />
            )}

            {/* Payslip View Modal */}
            {viewingPayslip && payrollData[viewingPayslip.id] && (() => {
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
                    base_salary: totals.totalBasicPay,
                    total_additions: totals.totalOTPay,
                    total_deductions: totals.advanceDeduction,
                    net_pay: totals.netPay,
                    status: (isFinalized || paidEmployeeIds.has(emp.id) ? 'PAID' : 'DRAFT') as 'PAID' | 'DRAFT',
                    payment_date: isFinalized || paidEmployeeIds.has(emp.id) ? new Date().toISOString() : undefined
                };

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
                        shiftStartTime={emp.shift_start_time}
                        shiftEndTime={emp.shift_end_time}
                    />
                );
            })()}
        </div>
    );
};
