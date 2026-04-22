import mongoose from 'mongoose';
import { PayrollRecord, PayrollPeriod } from './models/Payroll';
import Employee from './models/Employee';
import { config } from './config/env';

async function checkHitesh() {
    await mongoose.connect(config.db.url);
    try {
        const hitesh = await Employee.findOne({ first_name: /Hitesh/i });
        if (!hitesh) {
            console.log('Hitesh not found');
            return;
        }
        console.log('Found Hitesh:', hitesh._id);
        
        const records = await PayrollRecord.find({ employee_id: hitesh._id })
            .populate('payroll_period_id')
            .lean();
            
        console.log('Total Records:', records.length);
        
        const sorted = records.sort((a: any, b: any) => {
            const dateA = a.payroll_period_id?.start_date || a.createdAt;
            const dateB = b.payroll_period_id?.start_date || b.createdAt;
            return new Date(dateB).getTime() - new Date(dateA).getTime();
        });
        
        sorted.slice(0, 10).forEach((r: any, i) => {
            console.log(`\n--- Record ${i} ---`);
            console.log('ID:', r._id);
            console.log('Period:', r.payroll_period_id ? `${r.payroll_period_id.start_date} to ${r.payroll_period_id.end_date}` : 'MISSING');
            console.log('Net Pay:', r.net_pay);
            console.log('Timesheet length:', r.timesheet?.length);
            console.log('Bonus till date:', r.bonus_amount_till_date);
            console.log('Attendance till date:', r.total_present_days_till_date);
        });
        
    } catch (err) {
        console.error(err);
    } finally {
        await mongoose.disconnect();
    }
}

checkHitesh();
