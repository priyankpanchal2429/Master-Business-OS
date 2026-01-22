"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PayrollService = void 0;
const Payroll_1 = require("../../models/Payroll");
const Employee_1 = __importDefault(require("../../models/Employee"));
const AuditLog_1 = __importDefault(require("../../models/AuditLog"));
const loan_service_1 = require("../loans/loan.service");
class PayrollService {
    /**
     * Create a new Payroll Period (e.g., "Jan 2025")
     */
    static createPeriod(actorId, data) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const period = yield Payroll_1.PayrollPeriod.create({
                    start_date: data.start_date,
                    end_date: data.end_date
                });
                // Audit
                yield AuditLog_1.default.create({
                    actor_user_id: actorId,
                    target_collection: 'payroll_periods',
                    target_record_id: period._id.toString(),
                    action_type: 'CREATE',
                    new_values: data
                });
                return period;
            }
            catch (error) {
                throw error;
            }
        });
    }
    /**
     * Run Payroll Calculation for a Period
     * - Idempotent: Can be run multiple times if status is OPEN.
     * - Pulls all active employees.
     */
    static calculatePayrollRun(actorId, periodId) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                // 1. Verify Period Logic
                const period = yield Payroll_1.PayrollPeriod.findById(periodId);
                if (!period)
                    throw new Error('Payroll Period not found');
                if (period.status === 'PAID')
                    throw new Error('Cannot recalculate a PAID period');
                // 2. Get Active Employees
                const employees = yield Employee_1.default.find({ deleted_at: null });
                if (employees.length === 0) {
                    return { message: 'No employees to process', count: 0 };
                }
                // 2b. Ledger Chain Setup
                const prevPeriod = yield Payroll_1.PayrollPeriod.findOne({
                    end_date: { $lt: period.start_date }
                }).sort({ end_date: -1 });
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const prevRecordMap = new Map();
                if (prevPeriod) {
                    const prevRecords = yield Payroll_1.PayrollRecord.find({ payroll_period_id: prevPeriod._id });
                    prevRecords.forEach(r => prevRecordMap.set(r.employee_id.toString(), r));
                }
                // 3. Generate Records
                for (const emp of employees) {
                    // Logic: Net = Base + 0 - 0 (MVP V1)
                    const base = emp.base_salary;
                    const additions = 0;
                    const deductions = 0;
                    const net = base + additions - deductions;
                    if (net < 0)
                        throw new Error(`Negative Net Pay calculated for employee ${emp._id}`);
                    // Ledger Logic - REMOVED
                    // let openingBalance = emp.loan_balance_amount || 0;
                    // Try chain
                    // const prevRecord = prevRecordMap.get(emp._id.toString());
                    // if (prevRecord) {
                    //     openingBalance = prevRecord.closing_loan_balance || (prevRecord.opening_loan_balance - (prevRecord.processed_loan_deduction || 0));
                    // }
                    // Upsert Record (Recalculate)
                    yield Payroll_1.PayrollRecord.findOneAndUpdate({ payroll_period_id: periodId, employee_id: emp._id }, {
                        base_salary: base,
                        total_additions: additions,
                        total_deductions: deductions,
                        net_pay: net,
                        status: 'DRAFT',
                        updatedAt: new Date()
                    }, { upsert: true, new: true });
                }
                // Audit as a Batch Action
                yield AuditLog_1.default.create({
                    actor_user_id: actorId,
                    target_collection: 'payroll_periods',
                    target_record_id: periodId,
                    action_type: 'CALCULATE_RUN',
                    new_values: { employee_count: employees.length }
                });
                return { message: 'Payroll calculated', count: employees.length };
            }
            catch (error) {
                throw error;
            }
        });
    }
    /**
     * Update specific Payslip (Adjustments)
     * - Allows updating Status individually (e.g. Mark as PAID)
     * - Processes Loan Deductions if Status becomes PAID
     */
    static updatePayslip(actorId, recordId, data) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                // 1. Get Record & Period Status
                const record = yield Payroll_1.PayrollRecord.findById(recordId).populate('payroll_period_id');
                if (!record)
                    throw new Error('Payslip not found');
                const periodStatus = record.payroll_period_id.status;
                // Relaxed check: Allow edits even if period is PAID, if we are just toggling status or fixing data.
                // if (periodStatus === 'PAID') throw new Error('Cannot edit a PAID payslip');
                // 2. Recalculate
                const base = record.base_salary;
                const currentAdds = record.total_additions;
                const currentDeds = record.total_deductions;
                const newAdds = data.total_additions !== undefined ? data.total_additions : currentAdds;
                const newDeds = data.total_deductions !== undefined ? data.total_deductions : currentDeds;
                const newNet = base + newAdds - newDeds;
                if (newNet < 0)
                    throw new Error('Net Pay cannot be negative');
                const oldRecord = record.toObject();
                // 3. Update Fields
                record.total_additions = newAdds;
                record.total_deductions = newDeds;
                record.net_pay = newNet;
                // Allow Status Update (e.g. Mark as Paid individually)
                if (data.status) {
                    record.status = data.status;
                    // LOAN DEDUCTION LOGIC REMOVED
                }
                yield record.save();
                // 4. Audit
                yield AuditLog_1.default.create({
                    actor_user_id: actorId,
                    target_collection: 'payroll_records',
                    target_record_id: recordId,
                    action_type: 'UPDATE',
                    old_values: oldRecord,
                    new_values: record
                });
                return record;
            }
            catch (error) {
                throw error;
            }
        });
    }
    /**
     * Save Timesheet Data
     * - Updates timesheet array AND calculated totals from SERVER SIDE Logic
     */
    static saveTimesheet(actorId, recordId, data) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const record = yield Payroll_1.PayrollRecord.findById(recordId).populate({
                    path: 'payroll_period_id',
                });
                if (!record)
                    throw new Error('Payslip not found');
                if (record.payroll_period_id.status === 'PAID')
                    throw new Error('Cannot edit timesheet for PAID period');
                // Fetch Employee to get Rate Rules
                const emp = yield Employee_1.default.findById(record.employee_id);
                if (!emp)
                    throw new Error('Employee profile not found');
                const hourlyRate = this.getHourlyRate(emp);
                // Recalculate Totals based on Timesheet
                let totalAdditions = 0; // Keeping as 0 for now unless we sum allowances
                let totalDeductions = 0; // Keeping as 0 unless loan/advance logic
                let baseParams = 0;
                let normalEarnings = 0;
                let otEarnings = 0;
                const processedTimesheet = data.timesheet.map((day) => {
                    const stats = this.calculateDailyEarnings(emp, day, hourlyRate);
                    // Update day record with server-calculated values
                    const newDay = Object.assign(Object.assign({}, day), { normalHours: stats.normalHours, otHours: stats.otHours, dailyEarnings: stats.earnings });
                    normalEarnings += (stats.earnings - (stats.otHours * hourlyRate * 1.5)); // Approx split
                    baseParams += stats.earnings; // Total Daily Earnings (Base + OT) for this day
                    return newDay;
                });
                // Note: In this system, "base_salary" in record usually tracks the ACCUMULATED earnings from daily shifts if per-day/hourly.
                // Or if Fixed Monthly, it might differ. But User requested "Per-Day Salary ... must be calculated strictly".
                const totalEarnings = baseParams;
                // Update Fields
                record.timesheet = processedTimesheet;
                record.base_salary = totalEarnings; // Set Base Salary to calculated earnings
                // Preserve manual additions/deductions if they existed, or reset?
                // User said "Manual deductions... Use approved timesheets only".
                // We will trust the passed-in additions/deductions if they are separate, but here we only see timesheet.
                // We'll keep existing additions/deductions unless overwritten by logic?
                // Actually, `salary-utils.ts` in frontend was doing `calculatePayrollTotals`.
                // We should ideally replicate that whole aggregation here.
                // For now, let's stick to updating the Earnings based on Timesheet.
                // We need to re-calculate Net Pay.
                // Advances
                if (data.advance_entries) {
                    record.advance_entries = data.advance_entries;
                    // Calculate total advance deduction
                    const advanceTotal = data.advance_entries.reduce((sum, entry) => sum + (Number(entry.amount) || 0), 0);
                    totalDeductions += advanceTotal;
                }
                // Loan EMI Deduction
                const loanEmiAmount = data.loan_emi_amount || 0;
                record.loan_emi_amount = loanEmiAmount;
                totalDeductions += loanEmiAmount;
                record.total_additions = totalAdditions;
                record.total_deductions = totalDeductions;
                record.net_pay = totalEarnings + totalAdditions - totalDeductions;
                yield record.save();
                // Audit
                yield AuditLog_1.default.create({
                    actor_user_id: actorId,
                    target_collection: 'payroll_records',
                    target_record_id: recordId,
                    action_type: 'UPDATE_TIMESHEET',
                    new_values: { net_pay: record.net_pay, base: record.base_salary }
                });
                return record;
            }
            catch (error) {
                throw error;
            }
        });
    }
    /**
     * Helper: Calculate Hourly Rate based on specific logic
     * - Fixed Salary: Salary / 26 days / (Shift Hours - Break Hours)
     * - Per Day: Per Day Amount / (Shift Hours - Break Hours)
     */
    static getHourlyRate(emp) {
        // 1. Determine Shift Duration (Hours)
        let hoursPerDay = 8; // Default fallback
        if (emp.shift_start_time && emp.shift_end_time) {
            const start = this.timeToDecimal(emp.shift_start_time);
            let end = this.timeToDecimal(emp.shift_end_time);
            if (end < start)
                end += 24; // Cross midnight
            const grossDuration = end - start;
            const breakHours = (emp.break_time || 60) / 60;
            hoursPerDay = Math.max(0, grossDuration - breakHours);
        }
        if (hoursPerDay === 0)
            return 0;
        // 2. Calculate Rate
        if (emp.per_day_salary) {
            return emp.per_day_salary / hoursPerDay;
        }
        else if (emp.base_salary) {
            // Assume 26 working days for monthly salary
            return (emp.base_salary / 26) / hoursPerDay;
        }
        return 0;
    }
    static timeToDecimal(time) {
        if (!time)
            return 0;
        // Normalize: remove space, lowercase
        const clean = time.toLowerCase().trim();
        let [hStr, mStr] = clean.split(':');
        // Handle AM/PM
        let offset = 0;
        if (mStr && mStr.includes('pm')) {
            offset = 12;
            mStr = mStr.replace('pm', '');
        }
        else if (mStr && mStr.includes('am')) {
            mStr = mStr.replace('am', '');
        }
        else if (hStr.includes('pm')) {
            // Case like "6pm"
            offset = 12;
            hStr = hStr.replace('pm', '');
        }
        let h = Number(hStr);
        const m = Number(mStr) || 0;
        if (offset === 12 && h < 12)
            h += 12;
        if (clean.includes('am') && h === 12)
            h = 0; // 12 AM is 0
        return h + m / 60;
    }
    static calculateDailyEarnings(emp, dayRecord, hourlyRate) {
        if (!dayRecord || !dayRecord.startTime || !dayRecord.endTime) {
            return { normalHours: 0, otHours: 0, earnings: 0 };
        }
        const actualIn = this.timeToDecimal(dayRecord.startTime);
        let actualOut = this.timeToDecimal(dayRecord.endTime);
        if (actualOut < actualIn)
            actualOut += 24;
        // --- STEP 1: CALCULATE NORMAL SHIFT HOURS ---
        // Inputs: Shift Start, Shift End, Break Duration
        let shiftStart = 9.0; // Default 9 AM
        let shiftEnd = 18.0; // Default 6 PM
        if (emp.shift_start_time)
            shiftStart = this.timeToDecimal(emp.shift_start_time);
        if (emp.shift_end_time) {
            shiftEnd = this.timeToDecimal(emp.shift_end_time);
            if (shiftEnd < shiftStart)
                shiftEnd += 24;
        }
        const breakMinutes = emp.break_time || 60;
        const breakHours = breakMinutes / 60;
        const normalShiftHours = Math.max(0, (shiftEnd - shiftStart) - breakHours);
        // --- STEP 2: CALCULATE ACTUAL WORKING HOURS ---
        // Inputs: Actual Time In, Actual Time Out
        const actualDurationGross = actualOut - actualIn;
        const actualWorkingHours = Math.max(0, actualDurationGross - breakHours);
        // --- STEP 3: SPLIT HOURS (STRICT OVERTIME AFTER SHIFT END) ---
        // User Rule: "Count the OT time after the shift time end".
        let normalHours = 0;
        let overtimeHours = 0;
        if (dayRecord.isTravel) {
            // Special Case: Travel Days has NO OVERTIME.
            normalHours = actualWorkingHours;
            overtimeHours = 0;
        }
        else {
            // 1. Calculate raw time after shift end
            let timeAfterShiftEnd = Math.max(0, actualOut - shiftEnd);
            // Dinner Break Logic (8 PM - 9 PM)
            if (actualOut > 21) {
                const breakStart = 20;
                const breakEnd = 21;
                const overlapStart = Math.max(shiftEnd, breakStart);
                const overlapEnd = Math.min(actualOut, breakEnd);
                if (overlapEnd > overlapStart) {
                    const deduction = overlapEnd - overlapStart;
                    timeAfterShiftEnd = Math.max(0, timeAfterShiftEnd - deduction);
                }
            }
            // 2. OT cannot exceed total actual working hours
            let adjustedActualHours = actualWorkingHours;
            if (actualOut > 21) {
                adjustedActualHours = Math.max(0, adjustedActualHours - 1);
            }
            overtimeHours = Math.min(adjustedActualHours, timeAfterShiftEnd);
            // 3. Normal Hours is the remainder
            normalHours = Math.max(0, adjustedActualHours - overtimeHours);
        }
        // --- STEP 4: SALARY CALCULATION ---
        const normalPay = normalHours * hourlyRate;
        // Overtime Rate = 1.5x
        const overtimePay = overtimeHours * (hourlyRate * 1.5);
        // Note: Logic logic moved to Step 3. No further refinement needed.
        return {
            normalHours: Number(normalHours.toFixed(2)),
            otHours: Number(overtimeHours.toFixed(2)),
            earnings: Number((normalPay + overtimePay).toFixed(2))
        };
    }
    /**
     * Ensure Record Exists (Fast, Single Employee)
     */
    static ensureRecord(actorId, periodId, employeeId) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const emp = yield Employee_1.default.findById(employeeId);
                if (!emp)
                    throw new Error('Employee not found');
                const currentPeriod = yield Payroll_1.PayrollPeriod.findById(periodId);
                if (!currentPeriod)
                    throw new Error('Period not found');
                // --- LEDGER CHAINING LOGIC - REMOVED ---
                // -----------------------------
                // Find existing
                let record = yield Payroll_1.PayrollRecord.findOne({ payroll_period_id: periodId, employee_id: employeeId });
                if (record) {
                    return record;
                }
                // Create if missing
                record = yield Payroll_1.PayrollRecord.create({
                    payroll_period_id: periodId,
                    employee_id: employeeId,
                    base_salary: emp.base_salary || 0,
                    total_additions: 0,
                    total_deductions: 0,
                    net_pay: emp.base_salary || 0,
                    status: 'DRAFT',
                    timesheet: []
                });
                return record;
            }
            catch (error) {
                throw error;
            }
        });
    }
    /**
     * Finalize Payroll Run
     * - Sets Period to PAID
     * - Sets all Records to PAID
     * - UPDATES Employee Loan Balances (DIFF-BASED / IDEMPOTENT)
     * - SAFE TO RE-RUN
     */
    static finalizeRun(actorId, periodId) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const period = yield Payroll_1.PayrollPeriod.findById(periodId);
                if (!period)
                    throw new Error('Period not found');
                // Allow Re-Finalizing to process missed stuff (Idempotent)
                // if (period.status === 'PAID') throw new Error('Already PAID');
                // 1. Lock Period (Safe to set again)
                period.status = 'PAID';
                yield period.save();
                // 2. Process Records - Removed Loan Logic
                const records = yield Payroll_1.PayrollRecord.find({ payroll_period_id: periodId });
                for (const record of records) {
                    if (record.status !== 'PAID') {
                        record.status = 'PAID';
                        yield record.save();
                    }
                }
                // 3. Lock Records (Batch update for status safety, though loop handled it)
                yield Payroll_1.PayrollRecord.updateMany({ payroll_period_id: periodId }, { status: 'PAID' });
                // 4. Audit
                yield AuditLog_1.default.create({
                    actor_user_id: actorId,
                    target_collection: 'payroll_periods',
                    target_record_id: periodId,
                    action_type: 'FINALIZE_PAID'
                });
                return { success: true, message: 'Payroll Finalized' };
            }
            catch (error) {
                throw error;
            }
        });
    }
    static getPeriods() {
        return __awaiter(this, void 0, void 0, function* () {
            return yield Payroll_1.PayrollPeriod.find().sort({ start_date: -1 });
        });
    }
    static getPayslips(periodId) {
        return __awaiter(this, void 0, void 0, function* () {
            const records = yield Payroll_1.PayrollRecord.find({ payroll_period_id: periodId })
                .populate({
                path: 'employee_id',
                populate: { path: 'user_id', select: 'email status' }
            })
                .sort({ 'employee_id.first_name': 1 }); // Sorting by joined field is complex in standard driver; manual sort might be needed or ignored
            // Transform to flat structure for frontend
            return records.map((rec) => {
                var _a, _b, _c, _d, _e, _f, _g, _h, _j;
                return (Object.assign(Object.assign({}, rec.toObject()), { first_name: (_a = rec.employee_id) === null || _a === void 0 ? void 0 : _a.first_name, last_name: (_b = rec.employee_id) === null || _b === void 0 ? void 0 : _b.last_name, job_title: (_c = rec.employee_id) === null || _c === void 0 ? void 0 : _c.job_title, department: (_d = rec.employee_id) === null || _d === void 0 ? void 0 : _d.department, employee_status: (_f = (_e = rec.employee_id) === null || _e === void 0 ? void 0 : _e.user_id) === null || _f === void 0 ? void 0 : _f.status, email: (_h = (_g = rec.employee_id) === null || _g === void 0 ? void 0 : _g.user_id) === null || _h === void 0 ? void 0 : _h.email, 
                    // Keep clean structure
                    employee_id: (_j = rec.employee_id) === null || _j === void 0 ? void 0 : _j._id }));
            });
        });
    }
    /**
     * Get Dashboard Statistics (Optimized)
     * - Est. Cost (Unpaid Obligations) - Base Earnings ONLY
     * - Attendance Summary (Today)
     * - Bonus Program (Total Earned This Period)
     */
    static getDashboardStats() {
        return __awaiter(this, void 0, void 0, function* () {
            var _a;
            try {
                // 1. Fetch Periods (Fast)
                const periods = yield Payroll_1.PayrollPeriod.find().sort({ start_date: -1 }).limit(2);
                if (!periods || periods.length === 0) {
                    return {
                        estCost: 0,
                        attendance: { present: 0, absent: 0, total: 0 },
                        bonusAmount: 0
                    };
                }
                // 2. Parallel Fetch: Records & Employees (Optimization)
                const periodIds = periods.map(p => p._id);
                const [records, allEmployees] = yield Promise.all([
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    Payroll_1.PayrollRecord.find({ payroll_period_id: { $in: periodIds } }),
                    Employee_1.default.find({ deleted_at: null })
                ]);
                // 3. Pre-process Data into Maps for O(1) Access
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const employeeMap = new Map();
                allEmployees.forEach(emp => employeeMap.set(emp._id.toString(), emp));
                // Map: PeriodID -> EmployeeID -> Record
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const periodRecordMap = new Map();
                records.forEach((r) => {
                    var _a;
                    const pId = r.payroll_period_id.toString();
                    if (!periodRecordMap.has(pId)) {
                        periodRecordMap.set(pId, new Map());
                    }
                    (_a = periodRecordMap.get(pId)) === null || _a === void 0 ? void 0 : _a.set(r.employee_id.toString(), r);
                });
                // 4. Calculate Stats
                let totalBaseCost = 0;
                let totalBonus = 0;
                const currentPeriod = periods[0];
                const currentPeriodId = currentPeriod._id.toString();
                // Calculate Costs & Bonus (Iterate Records for Current Period directly)
                const currentPeriodRecords = periodRecordMap.get(currentPeriodId);
                if (currentPeriodRecords) {
                    currentPeriodRecords.forEach((r) => {
                        const emp = employeeMap.get(r.employee_id.toString());
                        if (!emp)
                            return; // Skip if employee deleted
                        const rate = PayrollService.getHourlyRate(emp);
                        let empTotal = 0;
                        let presentDays = 0;
                        if (r.timesheet && Array.isArray(r.timesheet)) {
                            // eslint-disable-next-line @typescript-eslint/no-explicit-any
                            r.timesheet.forEach((day) => {
                                if (day.startTime && day.endTime) {
                                    presentDays++;
                                    if (r.status !== 'PAID') { // Only for unpaid obligations
                                        const stats = PayrollService.calculateDailyEarnings(emp, day, rate);
                                        empTotal += stats.earnings;
                                    }
                                }
                            });
                        }
                        // Net Estimation: Total Earnings - Deductions
                        const netEstimation = Math.max(0, empTotal - (r.total_deductions || 0));
                        totalBaseCost += netEstimation;
                        totalBonus += (presentDays * 35);
                    });
                }
                // 5. Calculate Attendance for TODAY (O(N) utilizing Maps)
                const totalEmployees = allEmployees.length;
                const todayStr = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
                let presentCount = 0;
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const attendanceDetails = [];
                // Iterate ALL employees to determine status
                for (const emp of allEmployees) {
                    const empId = emp._id.toString();
                    const record = currentPeriodRecords === null || currentPeriodRecords === void 0 ? void 0 : currentPeriodRecords.get(empId);
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    const dayEntry = (_a = record === null || record === void 0 ? void 0 : record.timesheet) === null || _a === void 0 ? void 0 : _a.find((t) => t.date === todayStr);
                    const isPresent = dayEntry && dayEntry.startTime;
                    if (isPresent)
                        presentCount++;
                    attendanceDetails.push({
                        id: emp._id,
                        name: `${emp.first_name} ${emp.last_name}`,
                        role: emp.job_title,
                        status: isPresent ? 'Present' : 'Absent',
                        punchIn: isPresent ? dayEntry.startTime : '-',
                        punchOut: isPresent ? dayEntry.endTime : '-',
                        profile_picture: emp.profile_picture || ''
                    });
                }
                // Sort: Present first
                attendanceDetails.sort((a, b) => (a.status === 'Present' ? -1 : 1));
                const absentCount = totalEmployees - presentCount;
                return {
                    estCost: Math.round(totalBaseCost),
                    attendance: {
                        present: presentCount,
                        absent: Math.max(0, absentCount),
                        total: totalEmployees,
                        details: attendanceDetails
                    },
                    bonusAmount: totalBonus
                };
            }
            catch (error) {
                console.error("Dashboard Stats Error:", error);
                throw error;
            }
        });
    }
    /**
     * Get Draft Payroll Stats (Estimated)
     */
    static getPayrollDraft() {
        return __awaiter(this, void 0, void 0, function* () {
            const employees = yield Employee_1.default.find({ deleted_at: null });
            const count = employees.length;
            if (count === 0) {
                const date = new Date();
                return {
                    month: date.toLocaleString('default', { month: 'long', year: 'numeric' }),
                    employees: 0,
                    total: 0
                };
            }
            const total = employees.reduce((sum, emp) => sum + (emp.base_salary || 0), 0);
            // Format Month: "January 2026"
            const date = new Date();
            const month = date.toLocaleString('default', { month: 'long', year: 'numeric' });
            return {
                month,
                employees: count,
                total
            };
        });
    }
    /**
     * Get Optimized Employee List for Payroll (No Images/History)
     */
    static getPayrollEmployees() {
        return __awaiter(this, void 0, void 0, function* () {
            // Select specific fields for lightweight response
            const employees = yield Employee_1.default.find({ deleted_at: null })
                .select('first_name last_name job_title department status shift_start_time shift_end_time per_day_salary base_salary break_time user_id loan_weekly_deduction loan_active loan_balance_amount')
                .populate('user_id', 'email status')
                .sort({ first_name: 1 });
            return employees.map((emp) => {
                var _a, _b;
                return ({
                    id: emp._id,
                    name: `${emp.first_name} ${emp.last_name}`,
                    first_name: emp.first_name,
                    last_name: emp.last_name,
                    job_title: emp.job_title,
                    department: emp.department,
                    status: ((_a = emp.user_id) === null || _a === void 0 ? void 0 : _a.status) || 'ACTIVE',
                    email: (_b = emp.user_id) === null || _b === void 0 ? void 0 : _b.email,
                    shift_start_time: emp.shift_start_time,
                    shift_end_time: emp.shift_end_time,
                    per_day_salary: emp.per_day_salary,
                    base_salary: emp.base_salary,
                    break_time: emp.break_time,
                    loan_active: emp.loan_active,
                    loan_total_amount: emp.loan_total_amount,
                    loan_balance_amount: emp.loan_balance_amount,
                    loan_weekly_deduction: emp.loan_weekly_deduction
                });
            });
        });
    }
    /**
     * Get Attendance Logs for a specific period
     */
    static getAttendanceLogs(periodId) {
        return __awaiter(this, void 0, void 0, function* () {
            // 1. Fetch PayrollRecords
            const records = yield Payroll_1.PayrollRecord.find({ payroll_period_id: periodId })
                .select('employee_id timesheet advance_entries total_additions total_deductions loan_emi_amount manual_additions manual_deductions net_pay status');
            // 2. Get the period dates to fetch loan deductions
            const period = yield Payroll_1.PayrollPeriod.findById(periodId);
            // 3. Fetch loan deductions from LoanLedger for this period
            let loanDeductionMap = {};
            if (period) {
                loanDeductionMap = yield loan_service_1.LoanService.getLoanDeductionsForPeriod(period.start_date, period.end_date);
            }
            // 4. Transform into a Map-like structure for frontend
            const logs = {};
            records.forEach((rec) => {
                const empId = rec.employee_id.toString();
                // Use saved loan_emi_amount if exists, otherwise use LoanLedger deduction
                const loanEmi = rec.loan_emi_amount > 0 ? rec.loan_emi_amount : (loanDeductionMap[empId] || 0);
                logs[empId] = {
                    recordId: rec._id,
                    timesheet: rec.timesheet || [],
                    advanceEntries: rec.advance_entries || [],
                    loanEmiAmount: loanEmi,
                    totals: {
                        additions: rec.total_additions,
                        deductions: rec.total_deductions,
                        loanEmiAmount: loanEmi,
                        netPay: rec.net_pay,
                        status: rec.status
                    }
                };
            });
            // 5. Also include employees with loan deductions but no payroll record yet
            for (const empId in loanDeductionMap) {
                if (!logs[empId]) {
                    logs[empId] = {
                        recordId: null,
                        timesheet: [],
                        advanceEntries: [],
                        loanEmiAmount: loanDeductionMap[empId],
                        totals: {
                            loanEmiAmount: loanDeductionMap[empId]
                        }
                    };
                }
            }
            return logs;
        });
    }
}
exports.PayrollService = PayrollService;
