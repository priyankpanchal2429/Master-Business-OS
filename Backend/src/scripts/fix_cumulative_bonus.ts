import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.join(__dirname, '../../../.env') });

const MONGODB_URI = process.env.MONGODB_URI!;
const BONUS_START = new Date('2025-10-27');
const BONUS_END = new Date('2026-11-08');
const BONUS_RATE = 35;

async function main() {
    await mongoose.connect(MONGODB_URI);
    const db = mongoose.connection.db!;
    console.log('Connected to MongoDB');
    console.log('\n=== RECALCULATING CUMULATIVE BONUS FOR ALL EMPLOYEES ===\n');

    // Get all payroll periods in chronological order
    const periods = await db.collection('payrollperiods').find({}).sort({ start_date: 1 }).toArray();
    console.log(`Total Periods: ${periods.length}`);

    // Get all employees
    const employees = await db.collection('employees').find({ deleted_at: null }).toArray();
    console.log(`Total Employees: ${employees.length}\n`);

    for (const emp of employees) {
        console.log(`\n--- Processing: ${emp.first_name} ${emp.last_name} ---`);

        let cumulativeDays = 0;

        for (const period of periods) {
            const periodStart = new Date(period.start_date);
            const periodEnd = new Date(period.end_date);

            // Skip periods before bonus start
            if (periodEnd < BONUS_START) continue;

            // Find or create record for this period
            const record = await db.collection('payrollrecords').findOne({
                employee_id: emp._id,
                payroll_period_id: period._id
            });

            if (!record) continue;

            // Count days worked in THIS period
            let currentPeriodDays = 0;
            const timesheets = record.timesheet || [];

            timesheets.forEach((ts: any) => {
                const d = new Date(ts.date);
                if (d >= BONUS_START && d <= BONUS_END && ts.startTime && ts.endTime) {
                    currentPeriodDays++;
                }
            });

            // Add to cumulative
            cumulativeDays += currentPeriodDays;
            const correctBonus = cumulativeDays * BONUS_RATE;

            // Update the record if different
            const currentBonus = record.accumulated_bonus || 0;
            if (currentBonus !== correctBonus) {
                await db.collection('payrollrecords').updateOne(
                    { _id: record._id },
                    { $set: { accumulated_bonus: correctBonus } }
                );
                console.log(`  Period ${periodStart.toLocaleDateString('en-IN')} — ${periodEnd.toLocaleDateString('en-IN')}: ₹${currentBonus} → ₹${correctBonus} (${cumulativeDays} days)`);
            }
        }
    }

    console.log('\n=== RECALCULATION COMPLETE ===');

    // Verify for Atul
    console.log('\n--- Verification for Atul Gamit ---');
    const atul = await db.collection('employees').findOne({ first_name: 'Atul', last_name: 'Gamit' });
    if (atul) {
        for (const period of periods) {
            const periodEnd = new Date(period.end_date);
            if (periodEnd < BONUS_START) continue;

            const record = await db.collection('payrollrecords').findOne({
                employee_id: atul._id,
                payroll_period_id: period._id
            });

            if (record) {
                const periodStr = `${new Date(period.start_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' })} — ${periodEnd.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' })}`;
                console.log(`${periodStr}: Bonus = ₹${record.accumulated_bonus}`);
            }
        }
    }

    await mongoose.disconnect();
}

main().catch(console.error);
