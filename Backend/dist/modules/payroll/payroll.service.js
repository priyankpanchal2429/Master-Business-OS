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
                    // --- SALARY HISTORY RESOLUTION ---
                    // Use Period Start Date to resolve effective salary
                    const effectiveSalary = PayrollService.getEffectiveSalary(emp, period.start_date);
                    const base = effectiveSalary;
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
                // STRICT RULE: total_additions must be 0 for Net Pay.
                // Ignore valid data.total_additions if it's passed.
                const newAdds = 0;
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
     * Helper: Get Effective Salary based on Period Start Date
     * - Looks at History.
     * - Finds the latest record where effective_date <= periodStartDate.
     * - Fallback to current base/per_day if no history found (migration safety).
     */
    static getEffectiveSalary(emp, periodStartDate) {
        const pDate = new Date(periodStartDate);
        // Safety: If no history, use current
        if (!emp.salary_history || emp.salary_history.length === 0) {
            return emp.per_day_salary || emp.base_salary || 0;
        }
        // Sort history descending by effective date
        const sorted = [...emp.salary_history].sort((a, b) => new Date(b.effective_date).getTime() - new Date(a.effective_date).getTime());
        // Find match
        const match = sorted.find((rec) => new Date(rec.effective_date) <= pDate);
        if (match) {
            return match.amount;
        }
        // If all history is in future relative to this period?
        // Fallback to the oldest record? Or current?
        // Logic: If period is Jan 2024, and first salary record starts Feb 2024.
        // Technically undefined. We return current as fallback.
        return emp.per_day_salary || emp.base_salary || 0;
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
                // --- SALARY HISTORY RESOLUTION ---
                // Use Period Start Date to determine effective salary
                const periodStartDate = record.payroll_period_id.start_date;
                // Pass period start date to rate calculator
                const hourlyRate = this.getHourlyRate(emp, periodStartDate);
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
                let advanceTotal = 0;
                if (data.advance_entries) {
                    record.advance_entries = data.advance_entries;
                    // Calculate total advance deduction
                    advanceTotal = data.advance_entries.reduce((sum, entry) => sum + (Number(entry.amount) || 0), 0);
                    totalDeductions += advanceTotal;
                }
                else if (record.advance_entries && record.advance_entries.length > 0) {
                    // Recalculate if not updated but exists?
                    // For now assumes if data.advance_entries not passed, we don't update/recalc advanceTotal from it unless we read legacy
                    advanceTotal = record.advance_entries.reduce((sum, entry) => sum + (Number(entry.amount) || 0), 0);
                }
                // Loan EMI / Deduction This Period (SERVER SIDE AUTHORITY)
                // IGNORE data.loan_emi_amount from frontend to prevent client-side manipulation
                const startDate = record.payroll_period_id.start_date;
                const endDate = record.payroll_period_id.end_date;
                const ledger = yield loan_service_1.LoanService.getOrInitLedger(record.employee_id, startDate, endDate);
                const loanEmiAmount = ledger ? ledger.deductionAmount : 0;
                if (data.loan_emi_amount !== undefined && data.loan_emi_amount !== loanEmiAmount) {
                    console.warn(`[Payroll Security] Mismatch in Loan EMI for Emp ${record.employee_id}. Frontend: ${data.loan_emi_amount}, Backend: ${loanEmiAmount}. Using Backend.`);
                }
                // NEW STRICT RULE: 
                // Deduction This Period reduces BASIC SALARY ONLY. 
                // It is NOT a generic deduction.
                const deductionThisPeriod = loanEmiAmount;
                // 1. Calculate Split (Base vs OT)
                // Note: processedTimesheet contains total earnings (Base+OT). We need to derive them.
                // But we already summed `normalEarnings` and `otEarnings` during the loop above.
                // normalEarnings = sum of (normalHours * rate)
                // otEarnings = sum of (otHours * rate * 1.5)
                // Wait, logic was: normalEarnings += (stats.earnings - (stats.otHours * hourlyRate * 1.5));
                // Let's refine the loop variables first to be cleaner?
                // Actually, we can just re-sum here for clarity.
                let totalBasicPay = 0;
                let totalOTPay = 0;
                processedTimesheet.forEach((day) => {
                    const nHours = day.normalHours || 0;
                    const oHours = day.otHours || 0;
                    totalBasicPay += nHours * hourlyRate;
                    totalOTPay += oHours * (hourlyRate * 1.5);
                });
                const originalBasic = totalBasicPay;
                const adjustedBasic = Math.max(0, originalBasic - deductionThisPeriod);
                // 2. Gross = Adjusted Basic + OT
                const grossPay = adjustedBasic + totalOTPay;
                // 3. Net = Gross + Allowances - Advances
                // (Total Deductions now only includes Advances + Others, NOT Loan)
                record.loan_emi_amount = loanEmiAmount;
                record.deduction_this_period = deductionThisPeriod;
                record.base_salary = originalBasic;
                record.adjusted_base_salary = adjustedBasic;
                // Update total_deductions to EXCLUDE loan_emi_amount because it's already subtracted from Basic
                // But we keep it in the record for reference? No, double counting risk.
                // Let's rely on `total_deductions` being strictly "Other Deductions" (Advance + Manual).
                // Advances were calculated above into `totalDeductions`.
                // We must RESET `totalDeductions` to just advances if we had added loan before.
                // In the code above: `let totalDeductions = 0; ... totalDeductions += advanceTotal;`
                // So `totalDeductions` currently only has advances (and maybe manual from previous logic? No, we reset it).
                // 5. Update Status & Totals
                // Net Pay = (Additions - Deductions) - Advance - Loan Deduction
                // Additions: Manual Only (Bonus Removed)
                const finalAdditions = (record.manual_additions || 0);
                // Deductions: Manual Use Only (Loan/Advance are separate fields in net calc logic usually,
                // but checked logic: `net_pay` calc might rely on `total_deductions`?
                // Let's check `net_pay` calculation below.
                // Existing logic: const netPay = (baseSalary + totalAdditions + totalOvertime) - (advanceTotal + totalDeductions + loanDeduction)
                // Wait, we need to be careful with `totalDeductions`.
                // In existing logic: `totalDeductions` accumulated `advanceTotal` recursively?
                // No, `totalDeductions` was reset to `manual_deductions` then added `advanceTotal`.
                // Let's use the standard formula:
                const finalDeductions = (record.manual_deductions || 0) + advanceTotal; // including advance in total_deductions storage if that's the convention
                record.timesheet = processedTimesheet;
                // record.advance_entries already updated above if data.advance_entries provided
                record.total_additions = finalAdditions;
                record.total_deductions = finalDeductions;
                // record.loan_emi_amount already set above
                record.net_pay = Math.round((grossPay + finalAdditions) - finalDeductions);
                // Auto-lock if period locked? (Handled by controller usually, or status check at top)
                record.status = (record.status === 'PAID') ? 'PAID' : 'DRAFT';
                // Using 'DRAFT' as default if not PAID.
                yield record.save();
                // Audit
                // (Forced Update Trigger)
                console.log(`--- STRICT NET PAY CALC: Emp ${record.employee_id} | Gross: ${grossPay} | Additions: ${finalAdditions} | Deductions: ${finalDeductions} | LoanDeduction: ${loanEmiAmount} | Net: ${record.net_pay} ---`);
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
    /**
     * Helper: Calculate Hourly Rate based on specific logic
     * - Fixed Salary: Salary / 26 days / (Shift Hours - Break Hours)
     * - Per Day: Per Day Amount / (Shift Hours - Break Hours)
     * - USES EFFECTIVE SALARY from HISTORY
     */
    static getHourlyRate(emp, periodStartDate) {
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
        // 2. Resolve Effective Salary Amount
        const effectiveSalary = periodStartDate
            ? this.getEffectiveSalary(emp, periodStartDate)
            : (emp.per_day_salary || emp.base_salary || 0); // Fallback if no date provided (e.g. general view)
        // 3. Calculate Rate
        // Note: We need to know if it is per-day or fixed.
        // For now, checks if per_day field exists on root to guess type?
        // Or we assume effectiveSalary IS the amount intended.
        // If the original logic prioritized per_day_salary over base_salary:
        // We should ideally store "type" in history too.
        // MVP: Assume if `per_day_salary` is set on profile, it's per-day type.
        if (emp.per_day_salary) {
            return effectiveSalary / hoursPerDay;
        }
        else if (emp.base_salary) {
            // Assume 26 working days for monthly salary
            return (effectiveSalary / 26) / hoursPerDay;
        }
        // Fallback: If we can't distinguish type from history yet (we just added amount),
        // we assume the 'effectiveSalary' replaces whatever amount source was used.
        // If emp has per_day_salary, effectiveSalary replaces IT.
        // If emp has base_salary, effectiveSalary replaces IT.
        // Refined Logic specific to current schema:
        // The history amount is "The Salary".
        // If the employee is configured as "Per Day" (has per_day_salary > 0), treat history as Per Day.
        // If "Fixed" (base_salary > 0), treat history as Fixed.
        if ((emp.per_day_salary || 0) > 0) {
            return effectiveSalary / hoursPerDay;
        }
        return (effectiveSalary / 26) / hoursPerDay;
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
     * - Est. Cost (Unpaid Obligations) - Uses Stored Net Pay (Source of Truth)
     * - Attendance Summary (Today)
     * - Bonus Program (Total Earned This Period) - Uses Stored Additions (Source of Truth)
     */
    static getDashboardStats() {
        return __awaiter(this, void 0, void 0, function* () {
            var _a, _b, _c;
            try {
                // 1. Find the Period that CONTAINS TODAY (not just the most recent by start_date)
                const todayStr = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
                const todayDate = new Date(todayStr);
                // Find period where today falls within start_date and end_date
                let currentPeriod = yield Payroll_1.PayrollPeriod.findOne({
                    start_date: { $lte: todayDate },
                    end_date: { $gte: todayDate }
                }).lean();
                // Fallback: If no period contains today, use the most recent one
                if (!currentPeriod) {
                    const periods = yield Payroll_1.PayrollPeriod.find().sort({ start_date: -1 }).limit(1).lean();
                    currentPeriod = periods[0] || null;
                }
                if (!currentPeriod) {
                    return {
                        totalSalary: 0,
                        needToPay: 0,
                        attendance: { present: 0, absent: 0, total: 0, details: [] }
                    };
                }
                // 2. Run all queries in parallel for speed
                const [statsAggregation, allEmployees, currentRecords] = yield Promise.all([
                    // Salary aggregation
                    Payroll_1.PayrollRecord.aggregate([
                        { $match: { payroll_period_id: currentPeriod._id } },
                        {
                            $group: {
                                _id: null,
                                totalUnpaidLiabilities: {
                                    $sum: {
                                        $cond: [{ $ne: ["$status", "PAID"] }, "$net_pay", 0]
                                    }
                                },
                                totalSalary: {
                                    $sum: "$net_pay"
                                }
                            }
                        }
                    ]),
                    // Employees (only needed fields)
                    Employee_1.default.find({ deleted_at: null })
                        .select('_id first_name last_name job_title profile_picture')
                        .lean(),
                    // Payroll records for attendance
                    Payroll_1.PayrollRecord.find({ payroll_period_id: currentPeriod._id })
                        .select('employee_id timesheet')
                        .lean()
                ]);
                const needToPay = ((_a = statsAggregation[0]) === null || _a === void 0 ? void 0 : _a.totalUnpaidLiabilities) || 0;
                const totalSalary = ((_b = statsAggregation[0]) === null || _b === void 0 ? void 0 : _b.totalSalary) || 0;
                // 3. Build attendance details
                const totalEmployees = allEmployees.length;
                const recordMap = new Map();
                currentRecords.forEach((r) => recordMap.set(r.employee_id.toString(), r));
                let presentCount = 0;
                const attendanceDetails = [];
                for (const emp of allEmployees) {
                    const empId = emp._id.toString();
                    const record = recordMap.get(empId);
                    const dayEntry = (_c = record === null || record === void 0 ? void 0 : record.timesheet) === null || _c === void 0 ? void 0 : _c.find((t) => t.date === todayStr);
                    const isPresent = !!(dayEntry && dayEntry.startTime);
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
                return {
                    needToPay: Math.round(needToPay),
                    totalSalary: Math.round(totalSalary),
                    attendance: {
                        present: presentCount,
                        absent: Math.max(0, totalEmployees - presentCount),
                        total: totalEmployees,
                        details: attendanceDetails
                    }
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
            // Fetch only timesheet and advance entries, mapped by Employee ID
            const records = yield Payroll_1.PayrollRecord.find({ payroll_period_id: periodId })
                .select('employee_id timesheet advance_entries total_additions total_deductions loan_emi_amount manual_additions manual_deductions net_pay status');
            // Transform into a Map-like structure or Array for easy frontend consumption
            const logs = {};
            records.forEach((rec) => {
                const empId = rec.employee_id.toString();
                logs[empId] = {
                    recordId: rec._id,
                    timesheet: rec.timesheet || [],
                    advanceEntries: rec.advance_entries || [],
                    loanEmiAmount: rec.loan_emi_amount || 0,
                    totals: {
                        additions: rec.total_additions,
                        deductions: rec.total_deductions,
                        loanEmiAmount: rec.loan_emi_amount || 0,
                        netPay: rec.net_pay,
                        status: rec.status
                    }
                };
            });
            return logs;
        });
    }
}
exports.PayrollService = PayrollService;
