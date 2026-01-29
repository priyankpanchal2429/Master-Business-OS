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

    // Current period (Jan 19 - Feb 1)
    const currentPeriod = await db.collection('payrollperiods').findOne({
        start_date: { $lte: new Date() },
        end_date: { $gte: new Date() }
    });
    console.log('Current Period:', currentPeriod?.start_date, '-', currentPeriod?.end_date);
    console.log('Current Period ID:', currentPeriod?._id);

    // Simulate the backend logic - get PAST periods (excluding current)
    const pastPeriods = await db.collection('payrollperiods').find({
        _id: { $ne: currentPeriod?._id },
        end_date: { $gte: BONUS_START }
    }).toArray();

    console.log('\nPast Periods Count:', pastPeriods.length);
    const pastPeriodIds = pastPeriods.map(p => p._id);

    // Get past records for Atul
    const pastRecords = await db.collection('payrollrecords').find({
        employee_id: emp?._id,
        payroll_period_id: { $in: pastPeriodIds }
    }).toArray();

    console.log('Past Records Count:', pastRecords.length);

    let pastDays = 0;
    pastRecords.forEach((rec: any) => {
        const ts = rec.timesheet || [];
        ts.forEach((d: any) => {
            if (d.startTime && d.endTime) {
                const dateObj = new Date(d.date);
                if (dateObj >= BONUS_START && dateObj <= BONUS_END) {
                    pastDays++;
                }
            }
        });
    });

    console.log('\n=== PAST BONUS STATS FOR ATUL ===');
    console.log('Past Days:', pastDays);
    console.log('This should be returned by getAttendanceLogs as pastBonusStats.days');

    // Current period days
    const currentRecord = await db.collection('payrollrecords').findOne({
        employee_id: emp?._id,
        payroll_period_id: currentPeriod?._id
    });

    let currentDays = 0;
    if (currentRecord?.timesheet) {
        currentRecord.timesheet.forEach((d: any) => {
            if (d.startTime && d.endTime) {
                const dateObj = new Date(d.date);
                if (dateObj >= BONUS_START && dateObj <= BONUS_END) {
                    currentDays++;
                }
            }
        });
    }

    console.log('\nCurrent Period Days:', currentDays);
    console.log('Total Cumulative Days:', pastDays + currentDays);
    console.log('Expected Bonus:', (pastDays + currentDays) * 35);

    await mongoose.disconnect();
}

main().catch(console.error);
