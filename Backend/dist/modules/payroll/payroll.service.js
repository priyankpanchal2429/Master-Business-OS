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
                // 3. Generate Records
                for (const emp of employees) {
                    // Logic: Net = Base + 0 - 0 (MVP V1)
                    const base = emp.base_salary;
                    const additions = 0;
                    const deductions = 0;
                    const net = base + additions - deductions;
                    if (net < 0)
                        throw new Error(`Negative Net Pay calculated for employee ${emp._id}`);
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
     * Only allowed if Period is OPEN/LOCKED, not PAID.
     */
    static updatePayslip(actorId, recordId, data) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                // 1. Get Record & Period Status
                const record = yield Payroll_1.PayrollRecord.findById(recordId).populate('payroll_period_id');
                if (!record)
                    throw new Error('Payslip not found');
                const periodStatus = record.payroll_period_id.status;
                if (periodStatus === 'PAID')
                    throw new Error('Cannot edit a PAID payslip');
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
                // 3. Update
                record.total_additions = newAdds;
                record.total_deductions = newDeds;
                record.net_pay = newNet;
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
     * - Updates timesheet array AND calculated totals from frontend
     */
    static saveTimesheet(actorId, recordId, data) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const record = yield Payroll_1.PayrollRecord.findById(recordId).populate('payroll_period_id');
                if (!record)
                    throw new Error('Payslip not found');
                if (record.payroll_period_id.status === 'PAID')
                    throw new Error('Cannot edit timesheet for PAID period');
                // Update Fields
                record.timesheet = data.timesheet;
                record.base_salary = data.stats.base;
                record.total_additions = data.stats.additions;
                record.total_deductions = data.stats.deductions;
                record.net_pay = data.stats.net;
                // Save advance entries if provided
                if (data.advance_entries) {
                    record.advance_entries = data.advance_entries;
                }
                yield record.save();
                // Audit
                yield AuditLog_1.default.create({
                    actor_user_id: actorId,
                    target_collection: 'payroll_records',
                    target_record_id: recordId,
                    action_type: 'UPDATE_TIMESHEET'
                });
                return record;
            }
            catch (error) {
                throw error;
            }
        });
    }
    /**
     * Ensure Record Exists (Fast, Single Employee)
     */
    static ensureRecord(actorId, periodId, employeeId) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                // Find existing
                let record = yield Payroll_1.PayrollRecord.findOne({ payroll_period_id: periodId, employee_id: employeeId });
                if (record)
                    return record;
                // Create if missing
                const emp = yield Employee_1.default.findById(employeeId);
                if (!emp)
                    throw new Error('Employee not found');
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
     * - IMMUTABLE POINT
     */
    static finalizeRun(actorId, periodId) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const period = yield Payroll_1.PayrollPeriod.findById(periodId);
                if (!period)
                    throw new Error('Period not found');
                if (period.status === 'PAID')
                    throw new Error('Already PAID');
                // 1. Lock Period
                period.status = 'PAID';
                yield period.save();
                // 2. Lock Records
                yield Payroll_1.PayrollRecord.updateMany({ payroll_period_id: periodId }, { status: 'PAID' });
                // 3. Audit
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
            try {
                // 1. Find Latest active periods (Current + Previous)
                const periods = yield Payroll_1.PayrollPeriod.find().sort({ start_date: -1 }).limit(2);
                if (!periods || periods.length === 0) {
                    return {
                        estCost: 0,
                        attendance: { present: 0, absent: 0, total: 0 },
                        bonusAmount: 0
                    };
                }
                // 2. Fetch Records and All Employees
                const periodIds = periods.map(p => p._id);
                const records = yield Payroll_1.PayrollRecord.find({ payroll_period_id: { $in: periodIds } });
                const allEmployees = yield Employee_1.default.find({ deleted_at: null });
                // Helper to get rate
                const getRate = (emp) => {
                    if (emp.per_day_salary)
                        return Number(emp.per_day_salary) / 8;
                    if (emp.base_salary)
                        return (Number(emp.base_salary) / 26) / 8;
                    return 0;
                };
                // 3. Calculate Stats
                let totalBaseCost = 0;
                let totalBonus = 0;
                records.forEach(r => {
                    const emp = allEmployees.find(e => e._id.toString() === r.employee_id.toString());
                    const rate = emp ? getRate(emp) : 0;
                    let presentDays = 0;
                    let normalHours = 0;
                    if (r.timesheet && Array.isArray(r.timesheet)) {
                        r.timesheet.forEach((day) => {
                            // Bonus Logic: Present Days
                            if (day.startTime && day.endTime) {
                                presentDays++;
                            }
                            // Cost Logic: Normal Hours Only (Base Earnings)
                            // Ignore additions/OT/bonuses as per request
                            if (r.status !== 'PAID') { // Only for unpaid obligations
                                normalHours += (Number(day.normalHours) || 0);
                            }
                        });
                    }
                    totalBonus += (presentDays * 35);
                    totalBaseCost += (normalHours * rate);
                });
                // 4. Calculate Attendance for TODAY (IST Timezone)
                const totalEmployees = allEmployees.length;
                // Format today as YYYY-MM-DD in Asia/Kolkata
                const todayStr = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
                // Find records for CURRENT period only (first one)
                const currentPeriod = periods[0];
                const currentRecords = records.filter(r => r.payroll_period_id.toString() === currentPeriod._id.toString());
                let presentCount = 0;
                currentRecords.forEach(r => {
                    var _a;
                    const dayEntry = (_a = r.timesheet) === null || _a === void 0 ? void 0 : _a.find((t) => t.date === todayStr);
                    if (dayEntry && dayEntry.startTime && dayEntry.endTime) {
                        presentCount++;
                    }
                });
                const absentCount = totalEmployees - presentCount;
                return {
                    estCost: Math.round(totalBaseCost),
                    attendance: {
                        present: presentCount,
                        absent: Math.max(0, absentCount),
                        total: totalEmployees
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
}
exports.PayrollService = PayrollService;
