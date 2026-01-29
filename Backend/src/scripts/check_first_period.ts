import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.join(__dirname, '../../../.env') });

const MONGODB_URI = process.env.MONGODB_URI!;
const BONUS_START = new Date('2025-10-27');

async function main() {
    await mongoose.connect(MONGODB_URI);
    const db = mongoose.connection.db!;
    console.log('Connected to MongoDB\n');

    // Get the first period
    const firstPeriod = await db.collection('payrollperiods').findOne({
        start_date: { $lte: new Date('2025-10-27') }
    }, { sort: { start_date: 1 } });

    // Actually, get the period that starts around Oct 27
    const periods = await db.collection('payrollperiods').find({}).sort({ start_date: 1 }).toArray();

    console.log('All Periods:');
    for (const p of periods) {
        const start = new Date(p.start_date).toLocaleDateString();
        const end = new Date(p.end_date).toLocaleDateString();
        console.log(`  ${p._id}: ${start} - ${end}`);
    }

    // Find the first bonus period (containing Oct 27)
    const firstBonusPeriod = periods.find(p => {
        return new Date(p.end_date) >= new Date('2025-10-27') && new Date(p.start_date) <= new Date('2025-11-09');
    });

    if (firstBonusPeriod) {
        console.log('\nFirst Bonus Period:', firstBonusPeriod._id);
        console.log('Start:', new Date(firstBonusPeriod.start_date).toLocaleDateString());

        // Check how many past periods would be included with the new logic
        const currentPeriodStart = new Date(firstBonusPeriod.start_date);

        const pastPeriods = await db.collection('payrollperiods').find({
            _id: { $ne: firstBonusPeriod._id },
            end_date: { $gte: BONUS_START, $lt: currentPeriodStart }
        }).toArray();

        console.log('\nPast Periods (should be 0 for first period):', pastPeriods.length);
        pastPeriods.forEach(p => {
            console.log(`  ${p._id}: ${new Date(p.start_date).toLocaleDateString()} - ${new Date(p.end_date).toLocaleDateString()}`);
        });
    }

    await mongoose.disconnect();
}

main().catch(console.error);
