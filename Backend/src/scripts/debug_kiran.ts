import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.join(__dirname, '../../../.env') });

const MONGODB_URI = process.env.MONGODB_URI || '';

async function main() {
    await mongoose.connect(MONGODB_URI);
    const db = mongoose.connection.db!;
    
    const kiran = await db.collection('employees').findOne({ first_name: /Kiran/i });
    if (!kiran) {
        console.log('Kiran not found');
        process.exit(1);
    }
    console.log(`Found Kiran: ${kiran._id}`);

    const periods = await db.collection('payrollperiods').find({}).sort({ start_date: 1 }).toArray();
    
    let totalCumulative = 0;
    
    for (const p of periods) {
        const record = await db.collection('payrollrecords').findOne({ employee_id: kiran._id, payroll_period_id: p._id });
        let daysInPeriod = 0;
        if (record && record.timesheet) {
            record.timesheet.forEach((ts: any) => {
                const d = new Date(ts.date);
                if (d >= new Date('2025-10-27') && d <= new Date('2026-11-08') && ts.startTime && ts.startTime.trim() !== '') {
                    daysInPeriod++;
                }
            });
        }
        
        totalCumulative += daysInPeriod;
        
        console.log(`Period: ${p.start_date.toISOString().substring(0, 10)} to ${p.end_date.toISOString().substring(0, 10)} | Days: ${daysInPeriod} | DB Total: ${record?.total_present_days_till_date} | Real Cumulative: ${totalCumulative}`);
    }
    
    await mongoose.disconnect();
}

main().catch(console.error);
