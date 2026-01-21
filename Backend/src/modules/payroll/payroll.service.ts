import { PayrollPeriod, PayrollRecord } from '../../models/Payroll';
import Employee from '../../models/Employee';
import AuditLog from '../../models/AuditLog';
import { CreatePeriodDTO, UpdateRecordDTO } from './payroll.types';

export class PayrollService {
    /**
     * Create a new Payroll Period (e.g., "Jan 2025")
     */
    static async createPeriod(actorId: string, data: CreatePeriodDTO) {
        try {
            const period = await PayrollPeriod.create({
                start_date: data.start_date,
                end_date: data.end_date
            });

            // Audit
            await AuditLog.create({
                actor_user_id: actorId,
                target_collection: 'payroll_periods',
                target_record_id: period._id.toString(),
                action_type: 'CREATE',
                new_values: data
            });

            return period;
        } catch (error) {
            throw error;
        }
    }

    /**
     * Run Payroll Calculation for a Period
     * - Idempotent: Can be run multiple times if status is OPEN.
     * - Pulls all active employees.
     */
    static async calculatePayrollRun(actorId: string, periodId: string) {
        try {
            // 1. Verify Period Logic
            const period = await PayrollPeriod.findById(periodId);
            if (!period) throw new Error('Payroll Period not found');

            if (period.status === 'PAID') throw new Error('Cannot recalculate a PAID period');

            // 2. Get Active Employees
            const employees = await Employee.find({ deleted_at: null });

            if (employees.length === 0) {
                return { message: 'No employees to process', count: 0 };
            }

            // 2b. Ledger Chain Setup
            const prevPeriod = await PayrollPeriod.findOne({
                end_date: { $lt: period.start_date }
            }).sort({ end_date: -1 });

            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const prevRecordMap = new Map<string, any>();
            if (prevPeriod) {
                const prevRecords = await PayrollRecord.find({ payroll_period_id: prevPeriod._id });
                prevRecords.forEach(r => prevRecordMap.set(r.employee_id.toString(), r));
            }

            // 3. Generate Records
            for (const emp of employees) {
                // Logic: Net = Base + 0 - 0 (MVP V1)
                const base = emp.base_salary;
                const additions = 0;
                const deductions = 0;
                const net = base + additions - deductions;

                if (net < 0) throw new Error(`Negative Net Pay calculated for employee ${emp._id}`);

                // Ledger Logic
                let openingBalance = emp.loan_balance_amount || 0;
                // Try chain
                const prevRecord = prevRecordMap.get(emp._id.toString());
                if (prevRecord) {
                    openingBalance = prevRecord.closing_loan_balance || (prevRecord.opening_loan_balance - (prevRecord.processed_loan_deduction || 0));
                }

                // Upsert Record (Recalculate)
                await PayrollRecord.findOneAndUpdate(
                    { payroll_period_id: periodId, employee_id: emp._id },
                    {
                        base_salary: base,
                        total_additions: additions,
                        total_deductions: deductions,
                        net_pay: net,
                        status: 'DRAFT',
                        opening_loan_balance: openingBalance,
                        closing_loan_balance: openingBalance, // Initial closing = opening
                        updatedAt: new Date()
                    },
                    { upsert: true, new: true }
                );
            }

            // Audit as a Batch Action
            await AuditLog.create({
                actor_user_id: actorId,
                target_collection: 'payroll_periods',
                target_record_id: periodId,
                action_type: 'CALCULATE_RUN',
                new_values: { employee_count: employees.length }
            });

            return { message: 'Payroll calculated', count: employees.length };
        } catch (error) {
            throw error;
        }
    }

    /**
     * Update specific Payslip (Adjustments)
     * - Allows updating Status individually (e.g. Mark as PAID)
     * - Processes Loan Deductions if Status becomes PAID
     */
    static async updatePayslip(actorId: string, recordId: string, data: UpdateRecordDTO) {
        try {
            // 1. Get Record & Period Status
            const record: any = await PayrollRecord.findById(recordId).populate('payroll_period_id');
            if (!record) throw new Error('Payslip not found');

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

            if (newNet < 0) throw new Error('Net Pay cannot be negative');

            const oldRecord = record.toObject();

            // 3. Update Fields
            record.total_additions = newAdds;
            record.total_deductions = newDeds;
            record.net_pay = newNet;

            // Allow Status Update (e.g. Mark as Paid individually)
            if (data.status) {
                record.status = data.status;

                // IF MARKING AS PAID: PROCESS LOAN DEDUCTION (Idempotent Diff Logic)
                if (record.status === 'PAID') {
                    const totalDeds = record.total_deductions || 0;
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    const advanceTotal = (record.advance_entries || []).reduce((sum: number, e: any) => sum + (Number(e.amount) || 0), 0);
                    const currentLoanDeduction = Math.max(0, totalDeds - advanceTotal);
                    const alreadyProcessed = record.processed_loan_deduction || 0;
                    const diff = currentLoanDeduction - alreadyProcessed;

                    if (diff !== 0) {
                        await Employee.findByIdAndUpdate(record.employee_id, {
                            $inc: { loan_balance_amount: -diff }
                        });

                        // Check closing
                        const updatedEmp = await Employee.findById(record.employee_id);
                        if (updatedEmp && (updatedEmp.loan_balance_amount || 0) <= 0) {
                            updatedEmp.loan_active = false;
                            updatedEmp.loan_balance_amount = 0;
                            await updatedEmp.save();
                        }

                        record.processed_loan_deduction = currentLoanDeduction;
                    }
                    // Ensure flag is set even if diff 0 (consistency)
                    if (!record.processed_loan_deduction) {
                        record.processed_loan_deduction = currentLoanDeduction;
                    }
                    // Always update closing balance
                    record.closing_loan_balance = (record.opening_loan_balance || 0) - record.processed_loan_deduction;
                }
            }

            await record.save();

            // 4. Audit
            await AuditLog.create({
                actor_user_id: actorId,
                target_collection: 'payroll_records',
                target_record_id: recordId,
                action_type: 'UPDATE',
                old_values: oldRecord,
                new_values: record
            });

            return record;
        } catch (error) {
            throw error;
        }
    }

    /**
     * Save Timesheet Data
     * - Updates timesheet array AND calculated totals from SERVER SIDE Logic
     */
    static async saveTimesheet(actorId: string, recordId: string, data: { timesheet: any[], advance_entries?: any[], stats?: any }) {
        try {
            const record: any = await PayrollRecord.findById(recordId).populate({
                path: 'payroll_period_id',
            });

            if (!record) throw new Error('Payslip not found');
            if (record.payroll_period_id.status === 'PAID') throw new Error('Cannot edit timesheet for PAID period');

            // Fetch Employee to get Rate Rules
            const emp: any = await Employee.findById(record.employee_id);
            if (!emp) throw new Error('Employee profile not found');

            const hourlyRate = this.getHourlyRate(emp);

            // Recalculate Totals based on Timesheet
            let totalAdditions = 0; // Keeping as 0 for now unless we sum allowances
            let totalDeductions = 0; // Keeping as 0 unless loan/advance logic
            let baseParams = 0;
            let normalEarnings = 0;
            let otEarnings = 0;

            const processedTimesheet = data.timesheet.map((day: any) => {
                const stats = this.calculateDailyEarnings(emp, day, hourlyRate);

                // Update day record with server-calculated values
                const newDay = {
                    ...day,
                    normalHours: stats.normalHours,
                    otHours: stats.otHours,
                    dailyEarnings: stats.earnings
                };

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
                const advanceTotal = data.advance_entries.reduce((sum: number, entry: any) => sum + (Number(entry.amount) || 0), 0);
                totalDeductions += advanceTotal;
            }

            // Manual Loan Deduction (From Frontend Stats)
            if (data.stats && data.stats.loanDeduction !== undefined) {
                totalDeductions += Number(data.stats.loanDeduction);
                // Also store it for reference if we had a specific field, but total_deductions is enough for net pay
                // Maybe store in manual_deductions? Or just total.
                // Assuming total is fine. 
                // Wait, if we ever edit this again, how do we know?
                // `record.manual_deductions` field exists in schema? 
                // Let's stick to accumulating into total_deductions for now as requested.
            }

            // Loan Deduction (Simplified check)
            if (emp.loan_active && emp.loan_weekly_deduction > 0) {
                // DISABLED AUTO-DEDUCTION as per user request (Use Manual Deduction Input)
                // Check if weekly deduction applies? 
                // For now, we might need to fetch this from Frontend stats or recalculate. 
                // To be safe, let's use the current record's deduction if not updating it, 
                // but since we are "Saving Timesheet", we should probably recalculate.
            }

            record.total_additions = totalAdditions; // Reset or Calc
            record.total_deductions = totalDeductions; // Reset or Calc
            record.net_pay = totalEarnings + totalAdditions - totalDeductions;

            await record.save();

            // Audit
            await AuditLog.create({
                actor_user_id: actorId,
                target_collection: 'payroll_records',
                target_record_id: recordId,
                action_type: 'UPDATE_TIMESHEET',
                new_values: { net_pay: record.net_pay, base: record.base_salary }
            });

            return record;
        } catch (error) {
            throw error;
        }
    }

    /**
     * Helper: Calculate Hourly Rate based on specific logic
     * - Fixed Salary: Salary / 26 days / (Shift Hours - Break Hours)
     * - Per Day: Per Day Amount / (Shift Hours - Break Hours)
     */
    private static getHourlyRate(emp: any): number {
        // 1. Determine Shift Duration (Hours)
        let hoursPerDay = 8; // Default fallback

        if (emp.shift_start_time && emp.shift_end_time) {
            const start = this.timeToDecimal(emp.shift_start_time);
            let end = this.timeToDecimal(emp.shift_end_time);
            if (end < start) end += 24; // Cross midnight

            const grossDuration = end - start;
            const breakHours = (emp.break_time || 60) / 60;

            hoursPerDay = Math.max(0, grossDuration - breakHours);
        }

        if (hoursPerDay === 0) return 0;

        // 2. Calculate Rate
        if (emp.per_day_salary) {
            return emp.per_day_salary / hoursPerDay;
        } else if (emp.base_salary) {
            // Assume 26 working days for monthly salary
            return (emp.base_salary / 26) / hoursPerDay;
        }

        return 0;
    }

    private static timeToDecimal(time: string): number {
        if (!time) return 0;
        // Normalize: remove space, lowercase
        const clean = time.toLowerCase().trim();
        let [hStr, mStr] = clean.split(':');

        // Handle AM/PM
        let offset = 0;
        if (mStr && mStr.includes('pm')) {
            offset = 12;
            mStr = mStr.replace('pm', '');
        } else if (mStr && mStr.includes('am')) {
            mStr = mStr.replace('am', '');
        } else if (hStr.includes('pm')) {
            // Case like "6pm"
            offset = 12;
            hStr = hStr.replace('pm', '');
        }

        let h = Number(hStr);
        const m = Number(mStr) || 0;

        if (offset === 12 && h < 12) h += 12;
        if (clean.includes('am') && h === 12) h = 0; // 12 AM is 0

        return h + m / 60;
    }

    public static calculateDailyEarnings(emp: any, dayRecord: any, hourlyRate: number) {
        if (!dayRecord || !dayRecord.startTime || !dayRecord.endTime) {
            return { normalHours: 0, otHours: 0, earnings: 0 };
        }

        const actualIn = this.timeToDecimal(dayRecord.startTime);
        let actualOut = this.timeToDecimal(dayRecord.endTime);
        if (actualOut < actualIn) actualOut += 24;

        // --- STEP 1: CALCULATE NORMAL SHIFT HOURS ---
        // Inputs: Shift Start, Shift End, Break Duration
        let shiftStart = 9.0; // Default 9 AM
        let shiftEnd = 18.0;  // Default 6 PM
        if (emp.shift_start_time) shiftStart = this.timeToDecimal(emp.shift_start_time);
        if (emp.shift_end_time) {
            shiftEnd = this.timeToDecimal(emp.shift_end_time);
            if (shiftEnd < shiftStart) shiftEnd += 24;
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
        } else {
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
    static async ensureRecord(actorId: string, periodId: string, employeeId: string) {
        try {
            const emp = await Employee.findById(employeeId);
            if (!emp) throw new Error('Employee not found');

            const currentPeriod = await PayrollPeriod.findById(periodId);
            if (!currentPeriod) throw new Error('Period not found');

            // --- LEDGER CHAINING LOGIC ---
            // 1. Find previous period
            const prevPeriod = await PayrollPeriod.findOne({
                end_date: { $lt: currentPeriod.start_date }
            }).sort({ end_date: -1 });

            let expectedOpeningBalance = emp.loan_balance_amount || 0; // Default Genesis

            if (prevPeriod) {
                const prevRecord = await PayrollRecord.findOne({
                    payroll_period_id: prevPeriod._id,
                    employee_id: employeeId
                });
                if (prevRecord) {
                    expectedOpeningBalance = prevRecord.closing_loan_balance !== undefined
                        ? prevRecord.closing_loan_balance
                        : (prevRecord.opening_loan_balance - (prevRecord.processed_loan_deduction || 0));
                }
            }
            // -----------------------------

            // Find existing
            let record = await PayrollRecord.findOne({ payroll_period_id: periodId, employee_id: employeeId });

            if (record) {
                // AUTO-SYNC: If DRAFT, ensure opening balance matches previous closing
                if (record.status === 'DRAFT' && record.opening_loan_balance !== expectedOpeningBalance) {
                    record.opening_loan_balance = expectedOpeningBalance;
                    // Update closing balance tentative
                    record.closing_loan_balance = expectedOpeningBalance - (record.processed_loan_deduction || 0);
                    await record.save();
                }
                return record;
            }

            // Create if missing
            record = await PayrollRecord.create({
                payroll_period_id: periodId,
                employee_id: employeeId,
                base_salary: emp.base_salary || 0,
                total_additions: 0,
                total_deductions: 0,
                net_pay: emp.base_salary || 0,
                status: 'DRAFT',
                opening_loan_balance: expectedOpeningBalance,
                processed_loan_deduction: 0,
                closing_loan_balance: expectedOpeningBalance,
                timesheet: []
            });

            return record;
        } catch (error) {
            throw error;
        }
    }

    /**
     * Finalize Payroll Run
     * - Sets Period to PAID
     * - Sets all Records to PAID
     * - UPDATES Employee Loan Balances (DIFF-BASED / IDEMPOTENT)
     * - SAFE TO RE-RUN
     */
    static async finalizeRun(actorId: string, periodId: string) {
        try {
            const period = await PayrollPeriod.findById(periodId);
            if (!period) throw new Error('Period not found');

            // Allow Re-Finalizing to process missed stuff (Idempotent)
            // if (period.status === 'PAID') throw new Error('Already PAID');

            // 1. Lock Period (Safe to set again)
            period.status = 'PAID';
            await period.save();

            // 2. Process Employee Balances (Loan Deductions) - IDEMPOTENT / DIFF BASED
            // Use 'any' type to access new schema field safely in TS for now
            const records: any[] = await PayrollRecord.find({ payroll_period_id: periodId });

            for (const record of records) {
                // Determine Expected Loan Deduction Part
                // Formula: Loan = Total Deductions - Advance Deductions
                const totalDeductions = record.total_deductions || 0;
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const advanceTotal = (record.advance_entries || []).reduce((sum: number, e: any) => sum + (Number(e.amount) || 0), 0);

                const currentLoanDeduction = Math.max(0, totalDeductions - advanceTotal);

                // Check what we already processed (SAFE RE-RUN Logic)
                const alreadyProcessedAmount = record.processed_loan_deduction || 0;

                // Calculate Diff (What needs to be applied)
                const diff = currentLoanDeduction - alreadyProcessedAmount;

                if (diff !== 0) {
                    await Employee.findByIdAndUpdate(record.employee_id, {
                        $inc: {
                            loan_balance_amount: -diff,
                        }
                    });

                    // Check if closed
                    const updatedEmp = await Employee.findById(record.employee_id);
                    if (updatedEmp && (updatedEmp.loan_balance_amount || 0) <= 0) {
                        updatedEmp.loan_active = false;
                        updatedEmp.loan_balance_amount = 0;
                        await updatedEmp.save();
                    }

                    // Update the record to reflect new processed amount
                    record.processed_loan_deduction = currentLoanDeduction;
                    record.closing_loan_balance = (record.opening_loan_balance || 0) - currentLoanDeduction;
                    record.status = 'PAID';
                    await record.save();
                } else {
                    // Even if diff is 0, ensure status is marked PAID
                    if (record.status !== 'PAID') {
                        record.status = 'PAID';
                        await record.save();
                    }
                }
            }

            // 3. Lock Records (Batch update for status safety, though loop handled it)
            await PayrollRecord.updateMany({ payroll_period_id: periodId }, { status: 'PAID' });

            // 4. Audit
            await AuditLog.create({
                actor_user_id: actorId,
                target_collection: 'payroll_periods',
                target_record_id: periodId,
                action_type: 'FINALIZE_PAID'
            });

            return { success: true, message: 'Payroll Finalized' };
        } catch (error) {
            throw error;
        }
    }

    static async getPeriods() {
        return await PayrollPeriod.find().sort({ start_date: -1 });
    }

    static async getPayslips(periodId: string) {
        const records: any = await PayrollRecord.find({ payroll_period_id: periodId })
            .populate({
                path: 'employee_id',
                populate: { path: 'user_id', select: 'email status' }
            })
            .sort({ 'employee_id.first_name': 1 }); // Sorting by joined field is complex in standard driver; manual sort might be needed or ignored

        // Transform to flat structure for frontend
        return records.map((rec: any) => ({
            ...rec.toObject(),
            first_name: rec.employee_id?.first_name,
            last_name: rec.employee_id?.last_name,
            job_title: rec.employee_id?.job_title,
            department: rec.employee_id?.department,
            employee_status: rec.employee_id?.user_id?.status, // or from user
            email: rec.employee_id?.user_id?.email,
            // Keep clean structure
            employee_id: rec.employee_id?._id
        }));
    }

    /**
     * Get Dashboard Statistics (Optimized)
     * - Est. Cost (Unpaid Obligations) - Base Earnings ONLY
     * - Attendance Summary (Today)
     * - Bonus Program (Total Earned This Period)
     */
    static async getDashboardStats() {
        try {
            // 1. Fetch Periods (Fast)
            const periods = await PayrollPeriod.find().sort({ start_date: -1 }).limit(2);
            if (!periods || periods.length === 0) {
                return {
                    estCost: 0,
                    attendance: { present: 0, absent: 0, total: 0 },
                    bonusAmount: 0
                };
            }

            // 2. Parallel Fetch: Records & Employees (Optimization)
            const periodIds = periods.map(p => p._id);
            const [records, allEmployees] = await Promise.all([
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                PayrollRecord.find({ payroll_period_id: { $in: periodIds } }) as Promise<any[]>,
                Employee.find({ deleted_at: null })
            ]);

            // 3. Pre-process Data into Maps for O(1) Access
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const employeeMap = new Map<string, any>();
            allEmployees.forEach(emp => employeeMap.set(emp._id.toString(), emp));

            // Map: PeriodID -> EmployeeID -> Record
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const periodRecordMap = new Map<string, Map<string, any>>();

            records.forEach((r: any) => {
                const pId = r.payroll_period_id.toString();
                if (!periodRecordMap.has(pId)) {
                    periodRecordMap.set(pId, new Map());
                }
                periodRecordMap.get(pId)?.set(r.employee_id.toString(), r);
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
                    if (!emp) return; // Skip if employee deleted

                    const rate = PayrollService.getHourlyRate(emp);
                    let empTotal = 0;
                    let presentDays = 0;

                    if (r.timesheet && Array.isArray(r.timesheet)) {
                        // eslint-disable-next-line @typescript-eslint/no-explicit-any
                        r.timesheet.forEach((day: any) => {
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
            const attendanceDetails: any[] = [];

            // Iterate ALL employees to determine status
            for (const emp of allEmployees) {
                const empId = emp._id.toString();
                const record = currentPeriodRecords?.get(empId);
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const dayEntry = record?.timesheet?.find((t: any) => t.date === todayStr);
                const isPresent = dayEntry && dayEntry.startTime;

                if (isPresent) presentCount++;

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

        } catch (error) {
            console.error("Dashboard Stats Error:", error);
            throw error;
        }
    }

    /**
     * Get Draft Payroll Stats (Estimated)
     */
    static async getPayrollDraft() {
        const employees = await Employee.find({ deleted_at: null });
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
    }
    /**
     * Get Optimized Employee List for Payroll (No Images/History)
     */
    static async getPayrollEmployees() {
        // Select specific fields for lightweight response
        const employees = await Employee.find({ deleted_at: null })
            .select('first_name last_name job_title department status shift_start_time shift_end_time per_day_salary base_salary loan_active loan_total_amount loan_balance_amount loan_weekly_deduction break_time user_id')
            .populate('user_id', 'email status')
            .sort({ first_name: 1 });

        return employees.map((emp: any) => ({
            id: emp._id,
            name: `${emp.first_name} ${emp.last_name}`,
            first_name: emp.first_name,
            last_name: emp.last_name,
            job_title: emp.job_title,
            department: emp.department,
            status: emp.user_id?.status || 'ACTIVE',
            email: emp.user_id?.email,
            shift_start_time: emp.shift_start_time,
            shift_end_time: emp.shift_end_time,
            per_day_salary: emp.per_day_salary,
            base_salary: emp.base_salary,
            break_time: emp.break_time,
            loan_active: emp.loan_active,
            loan_total_amount: emp.loan_total_amount,
            loan_balance_amount: emp.loan_balance_amount,
            loan_weekly_deduction: emp.loan_weekly_deduction
        }));
    }

    /**
     * Get Attendance Logs for a specific period
     */
    static async getAttendanceLogs(periodId: string) {
        // Fetch only timesheet and advance entries, mapped by Employee ID
        const records = await PayrollRecord.find({ payroll_period_id: periodId })
            .select('employee_id timesheet advance_entries total_additions total_deductions manual_additions manual_deductions net_pay status');

        // Transform into a Map-like structure or Array for easy frontend consumption
        const logs: Record<string, any> = {};

        records.forEach((rec: any) => {
            logs[rec.employee_id.toString()] = {
                recordId: rec._id,
                timesheet: rec.timesheet || [],
                advanceEntries: rec.advance_entries || [],
                totals: {
                    additions: rec.total_additions,
                    deductions: rec.total_deductions,
                    netPay: rec.net_pay,
                    status: rec.status
                }
            };
        });

        return logs;
    }
}
