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
    console.log('Connected to MongoDB\n');

    // Find Atul
    const emp = await db.collection('employees').findOne({ first_name: 'Atul', last_name: 'Gamit' });
    console.log('Atul ID:', emp?._id);

    // Get all periods sorted by start_date
    const periods = await db.collection('payrollperiods').find({}).sort({ start_date: 1 }).toArray();

    console.log('\n=== SIMULATING NEW LOGIC FOR EACH PERIOD ===\n');
    console.log('For each period, we only count days from periods that END BEFORE this period STARTS.\n');

    for (const period of periods) {
        const periodStart = new Date(period.start_date);
        const periodEnd = new Date(period.end_date);

        // Skip periods before bonus start
        if (periodEnd < BONUS_START) continue;

        // NEW LOGIC: Get only periods that end BEFORE this period starts
        const pastPeriods = await db.collection('payrollperiods').find({
            _id: { $ne: period._id },
            end_date: { $gte: BONUS_START, $lt: periodStart }
        }).toArray();

        // Count past days from those periods
        let pastDays = 0;
        for (const pp of pastPeriods) {
            const pastRecord = await db.collection('payrollrecords').findOne({
                employee_id: emp?._id,
                payroll_period_id: pp._id
            });

            if (pastRecord?.timesheet) {
                pastRecord.timesheet.forEach((ts: any) => {
                    if (ts.startTime && ts.endTime) {
                        const d = new Date(ts.date);
                        if (d >= BONUS_START && d <= BONUS_END) {
                            pastDays++;
                        }
                    }
                });
            }
        }

        // Count current period days
        const currentRecord = await db.collection('payrollrecords').findOne({
            employee_id: emp?._id,
            payroll_period_id: period._id
        });

        let currentDays = 0;
        if (currentRecord?.timesheet) {
            currentRecord.timesheet.forEach((ts: any) => {
                if (ts.startTime && ts.endTime) {
                    const d = new Date(ts.date);
                    if (d >= BONUS_START && d <= BONUS_END) {
                        currentDays++;
                    }
                }
            });
        }

        const cumulativeDays = pastDays + currentDays;
        const periodStr = `${periodStart.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' })} — ${periodEnd.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' })}`;

        console.log(`${periodStr}: Current=${currentDays}, Past=${pastDays}, Cumulative=${cumulativeDays}, Bonus=₹${cumulativeDays * 35}`);
    }

    await mongoose.disconnect();
}

main().catch(console.error);
