import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.join(__dirname, '../../../.env') });

const MONGODB_URI = process.env.MONGODB_URI!;
const BONUS_START = new Date('2025-10-27');
const BONUS_END = new Date('2026-11-08');

async function main() {
    await mongoose.connect(MONGODB_URI);
    const db = mongoose.connection.db!;
        // console.log cleared

    // Find Atul Gamit
    const emp = await db.collection('employees').findOne({ first_name: 'Atul', last_name: 'Gamit' });
    if (!emp) {
                // console.log cleared
        process.exit(1);
    }
        // console.log cleared

    // Get all payroll periods in order
    const periods = await db.collection('payrollperiods').find({}).sort({ start_date: 1 }).toArray();
        // console.log cleared

        // console.log cleared
        // console.log cleared
        // console.log cleared);

    let cumulativeDays = 0;
    let allCorrect = true;

    for (const period of periods) {
        const periodStart = new Date(period.start_date);
        const periodEnd = new Date(period.end_date);

        // Skip periods before bonus start
        if (periodEnd < BONUS_START) continue;

        // Find Atul's record for this period
        const record = await db.collection('payrollrecords').findOne({
            employee_id: emp._id,
            payroll_period_id: period._id
        });

        if (!record) continue;

        let currentPeriodDays = 0;
        const timesheets = record.timesheet || [];

        timesheets.forEach((ts: any) => {
            const d = new Date(ts.date);
            if (d >= BONUS_START && d <= BONUS_END && ts.startTime && ts.endTime) {
                currentPeriodDays++;
            }
        });

        cumulativeDays += currentPeriodDays;
        const expectedBonus = cumulativeDays * 35;
        const storedBonus = record.accumulated_bonus || 0;

        const isCorrect = storedBonus === expectedBonus;
        if (!isCorrect) allCorrect = false;

        const periodStr = `${periodStart.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' })} — ${periodEnd.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' })}`;

                console.log(
            `${periodStr.padEnd(28)}| ${String(currentPeriodDays).padEnd(13)}| ${String(cumulativeDays).padEnd(20)}| ₹${String(expectedBonus).padEnd(13)}| ₹${String(storedBonus).padEnd(12)}| ${isCorrect ? '✓ OK' : '✗ MISMATCH'}`
        );
    }

        // console.log cleared);
        // console.log cleared

    if (!allCorrect) {
                // console.log cleared
                // console.log cleared
                // console.log cleared
    }

    await mongoose.disconnect();
}

main().catch(console.error);
