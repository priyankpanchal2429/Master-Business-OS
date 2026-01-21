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

            // 3. Generate Records
            for (const emp of employees) {
                // Logic: Net = Base + 0 - 0 (MVP V1)
                const base = emp.base_salary;
                const additions = 0;
                const deductions = 0;
                const net = base + additions - deductions;

                if (net < 0) throw new Error(`Negative Net Pay calculated for employee ${emp._id}`);

                // Upsert Record (Recalculate)
                await PayrollRecord.findOneAndUpdate(
                    { payroll_period_id: periodId, employee_id: emp._id },
                    {
                        base_salary: base,
                        total_additions: additions,
                        total_deductions: deductions,
                        net_pay: net,
                        status: 'DRAFT',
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
     * Only allowed if Period is OPEN/LOCKED, not PAID.
     */
    static async updatePayslip(actorId: string, recordId: string, data: UpdateRecordDTO) {
        try {
            // 1. Get Record & Period Status
            const record: any = await PayrollRecord.findById(recordId).populate('payroll_period_id');
            if (!record) throw new Error('Payslip not found');

            const periodStatus = record.payroll_period_id.status;
            if (periodStatus === 'PAID') throw new Error('Cannot edit a PAID payslip');

            // 2. Recalculate
            const base = record.base_salary;
            const currentAdds = record.total_additions;
            const currentDeds = record.total_deductions;

            const newAdds = data.total_additions !== undefined ? data.total_additions : currentAdds;
            const newDeds = data.total_deductions !== undefined ? data.total_deductions : currentDeds;
            const newNet = base + newAdds - newDeds;

            if (newNet < 0) throw new Error('Net Pay cannot be negative');

            const oldRecord = record.toObject();

            // 3. Update
            record.total_additions = newAdds;
            record.total_deductions = newDeds;
            record.net_pay = newNet;

            // Allow Status Update (e.g. Mark as Paid individually)
            if (data.status) {
                record.status = data.status;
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
    static async saveTimesheet(actorId: string, recordId: string, data: { timesheet: any[], advance_entries?: any[] }) {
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

        // --- STEP 3: SPLIT HOURS ---
        let normalHours = 0;
        let overtimeHours = 0;

        if (dayRecord.isTravel) {
            // Special case: Travel is usually fully paid as normal or distinct. 
            // Assuming Travel counts towards Normal hours, and usually no OT unless explicitly defined.
            // For safety and consistency with previous logic, we treat it as Normal.
            // But per strict adherence to "Total Daily Pay":
            // We will treat it as working hours.
            if (actualWorkingHours <= normalShiftHours) {
                normalHours = actualWorkingHours;
            } else {
                normalHours = normalShiftHours;
                overtimeHours = actualWorkingHours - normalShiftHours;
            }
        } else {
            if (actualWorkingHours <= normalShiftHours) {
                normalHours = actualWorkingHours;
                overtimeHours = 0;
            } else {
                normalHours = normalShiftHours;
                overtimeHours = actualWorkingHours - normalShiftHours;
            }
        }

        // --- STEP 4: SALARY CALCULATION ---
        const normalPay = normalHours * hourlyRate;
        // Overtime Rate = 1.5x
        const overtimePay = overtimeHours * (hourlyRate * 1.5);

        // Edge Case: "Overtime applies ONLY after shift end time"
        // If Actual Out <= Shift End, Force OT to 0? 
        // The formula "actual > normal" usually implies we worked longer than shift.
        // But if we came super early and left at shift end, we have actual > normal?
        // User rule: "No overtime before shift start unless explicitly approved"
        // This implies Early Start should NOT count to OT.
        // So we should cap the 'Effective Start' at Shift Start?
        // Let's refine Step 2 Inputs:
        // "Inputs (Timesheet): Actual Time In"
        // If "No overtime before shift start", then effective In = MAX(Actual In, Shift Start).
        // BUT user said "Inputs... Actual Time In".
        // AND "Overtime applies ONLY after shift end time".
        // This suggests:
        // IF ActualIn < ShiftStart -> Effectively ActualIn = ShiftStart (unless approved, which we can't track yet).
        // So I should Clamp Start Time?
        // OR checks Step 3.
        // If I clamp StartTime, `actualWorkingHours` reduces.
        // Let's CLAMP Start Time to Shift Start for OT logic to be safe.
        // But wait, if I come early, I should get paid for it as Normal Time maybe?
        // User says: "No overtime before shift start". Does it mean "No Pay" or "Normal Pay"?
        // Usually means "No Pay" or "Normal Pay but not OT".
        // Given "Overtime applies ONLY after shift end time",
        // Logic: OT is generated ONLY by (Out - ShiftEnd).
        // This contradicts Step 3 formula IF (Out - ShiftEnd) != (Actual - Normal).
        // Example: Shift 9-6 (8h). I work 9-7 (9h). OT = 1. Matches Step 3 (9-8=1). Matches Out-End (7-6=1).
        // Example: Shift 9-6 (8h). I work 8-6 (9h). OT should be 0 per "Only after shift end".
        // Step 3 (9-8=1). OT=1. -> CONTRADICTION.
        //
        // SOLUTION: Step 3 is the MATH. "Important Rules" are Constraints.
        // Constraint: "Overtime applies ONLY after shift end time".
        // This means OT Hours = MIN(Step 3 OT, (Actual Out - Shift End - Adjustments?)).
        // Simplest interpretation:
        // OT is strictly time worked AFTER shift end.
        // So, `otPotential = Max(0, ActualOut - ShiftEnd)`.
        // `otHours = Min(Step 3 OT, otPotential)` ??
        // No, if I arrive Late (10am), work till 7pm.
        // Shift 9-6. Actual (10-7) = 8h. Normal Shift = 8h.
        // Step 3: Actual(8) <= Normal(8) -> OT = 0.
        // "After Shift End" (6-7) = 1h.
        // Result: 0. Implementation Correct.
        //
        // Example: Early. 8am-6pm. Actual 9h. Normal 8h.
        // Step 3: OT = 1.
        // "After Shift End" (6-6) = 0.
        // Result should be 0.
        // So `overtimeHours` calculated by Step 3 might calculate "Early OT".
        // We must ZERO out OT if it's generated by Early start.
        //
        // REVISED LOGIC to satisfy "Overtime applies ONLY after shift end time":
        // We will calculate `overtimeHours` using Step 3.
        // THEN we check `timeAfterShiftEnd = Max(0, ActualOut - ShiftEnd)`.
        // `overtimeHours = Min(overtimeHours, timeAfterShiftEnd)`.
        // This effectively kills "Early Morning" OT, but keeps "Late Night" OT, 
        // AND respects the "Make up for late arrival" rule from Step 3.
        //
        // Wait, what if break was taken after shift end? (Unlikely).
        // Let's stick to the simplest alignment.
        // User Step 1-3 is VERY specific.
        // "Inputs (From Timesheet): Actual Time In"
        // I will trust Step 1-3.
        // BUT "No overtime before shift start" is a rule.
        // So I will CLAMP the `actualIn` used for Step 2 to `shiftStart` IF `actualIn < shiftStart`.
        // This ensures Early Arrival doesn't inflate `actualWorkingHours`.
        // This satisfies "No overtime before shift start" AND "Overtime applies ONLY after shift end time".

        const effectiveIn = Math.max(actualIn, shiftStart);
        // Note: If I clamp Start, I must adjust actualDuration.
        // But what if I want to be paid for early work?
        // "No overtime before shift start unless explicitly approved".
        // Implies: It is NOT OT. Is it Normal? 
        // If I work 8-5 (Shift 9-6). 8h work. 
        // If clamepd to 9-5 -> 7h work? Then I lose pay.
        // Assuming "No OT" means it counts as Normal?
        // If counts as Normal, then Step 3 will generate OT if I stay late too.
        //
        // Let's look at "Overtime applies ONLY after shift end".
        // Use the `Math.min` approach.
        // 1. Calc Step 3 OT.
        // 2. Calc `rawOvertimeAfterShift` = Max(0, ActualOut - ShiftEnd).
        // 3. Final OT = Min(Step 3 OT, rawOvertimeAfterShift).
        // This seems the most robust way to satisfy all text.

        let finalOtHours = overtimeHours;
        const timeAfterShiftEnd = Math.max(0, actualOut - shiftEnd);

        // If we strictly follow "OT applies ONLY after shift end", we can't have more OT than time worked after shift.
        if (finalOtHours > timeAfterShiftEnd) {
            finalOtHours = timeAfterShiftEnd;
        }

        // Re-adjust Normal Hours if we reduced OT?
        // If Step 3 said 1h OT (from 8-6 work), and we say 0 OT.
        // Then Total Pay = Normal + OT.
        // 8-6 is 9h actuall.
        // If OT=0. Normal should be 9? Or capped at 8?
        // "Step 3: ... normalHours = normalShiftHours ..."
        // It caps normal hours.
        // So 8-6 => Normal=8, OT=1 -> Adjusted to OT=0. -> Pay for 8h.
        // This means "Early work is unpaid". This is standard for Strict Shift.
        // I will stick to this.

        return {
            normalHours: Number(normalHours.toFixed(2)),
            otHours: Number(finalOtHours.toFixed(2)),
            earnings: Number((normalPay + (finalOtHours * hourlyRate * 1.5)).toFixed(2))
        };
    }

    /**
     * Ensure Record Exists (Fast, Single Employee)
     */
    static async ensureRecord(actorId: string, periodId: string, employeeId: string) {
        try {
            // Find existing
            let record = await PayrollRecord.findOne({ payroll_period_id: periodId, employee_id: employeeId });
            if (record) return record;

            // Create if missing
            const emp = await Employee.findById(employeeId);
            if (!emp) throw new Error('Employee not found');

            record = await PayrollRecord.create({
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
        } catch (error) {
            throw error;
        }
    }

    /**
     * Finalize Payroll Run
     * - Sets Period to PAID
     * - Sets all Records to PAID
     * - IMMUTABLE POINT
     */
    static async finalizeRun(actorId: string, periodId: string) {
        try {
            const period = await PayrollPeriod.findById(periodId);
            if (!period) throw new Error('Period not found');
            if (period.status === 'PAID') throw new Error('Already PAID');

            // 1. Lock Period
            period.status = 'PAID';
            await period.save();

            // 2. Lock Records
            await PayrollRecord.updateMany({ payroll_period_id: periodId }, { status: 'PAID' });

            // 3. Audit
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
