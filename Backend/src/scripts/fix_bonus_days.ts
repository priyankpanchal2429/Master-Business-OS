import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.join(__dirname, '../../../.env') });

const MONGODB_URI = process.env.MONGODB_URI || '';
const BONUS_START = new Date('2025-10-27');
const BONUS_END = new Date('2026-11-08');
const BONUS_RATE = 35;

async function main() {
    await mongoose.connect(MONGODB_URI);
    const db = mongoose.connection.db!;
    console.log('Connected to MongoDB');

    // Get all payroll periods in chronological order
    const periods = await db.collection('payrollperiods').find({}).sort({ start_date: 1 }).toArray();
    console.log(`Total Periods: ${periods.length}`);

    const employees = await db.collection('employees').find({ deleted_at: null }).toArray();
    
    let updatedRecords = 0;

    for (const emp of employees) {
        let cumulativeDays = 0;

        for (const period of periods) {
            const periodEnd = new Date(period.end_date);
            if (periodEnd < BONUS_START) continue;

            const record = await db.collection('payrollrecords').findOne({
                employee_id: emp._id,
                payroll_period_id: period._id
            });

            if (!record) continue;

            let currentPeriodDays = 0;
            const timesheets = record.timesheet || [];

            (timesheets as any[]).forEach((ts: any) => {
                const d = new Date(ts.date);
                if (d >= BONUS_START && d <= BONUS_END) {
                    const isPresent = (ts.startTime && ts.startTime.trim() !== '') || 
                                      (ts.travelStartTime && ts.travelStartTime.trim() !== '') || 
                                      (ts.otStartTime && ts.otStartTime.trim() !== '');
                    if (isPresent) {
                        currentPeriodDays++;
                    }
                }
            });

            cumulativeDays += currentPeriodDays;
            const correctBonus = cumulativeDays * BONUS_RATE;

            const oldDays = record.total_present_days_till_date || 0;
            const oldBonus = record.bonus_amount_till_date || 0;

            if (oldDays !== cumulativeDays || oldBonus !== correctBonus) {
                await db.collection('payrollrecords').updateOne(
                    { _id: record._id },
                    { $set: { 
                        total_present_days_till_date: cumulativeDays,
                        bonus_amount_till_date: correctBonus
                    }}
                );
                updatedRecords++;
                console.log(`Updated Emp ${emp.first_name} ${emp.last_name} | Period ${period.start_date.toISOString().substring(0, 10)}: ${oldDays} -> ${cumulativeDays} days`);
            }
        }
    }

    console.log(`\nFixed ${updatedRecords} records successfully.`);
    await mongoose.disconnect();
}

main().catch(console.error);
