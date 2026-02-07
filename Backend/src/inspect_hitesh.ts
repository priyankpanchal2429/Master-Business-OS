
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import Employee from './models/Employee';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const inspectHitesh = async () => {
    try {
        await mongoose.connect(process.env.MONGODB_URI as string);
        console.log('Connected to MongoDB');

        const emps = await Employee.find({ first_name: { $regex: /hitesh/i } });

        if (emps.length === 0) {
            console.log('No employee found with name Hitesh');
        }

        emps.forEach(e => {
            console.log('------------------------------------------------');
            console.log(`Name: ${e.first_name} ${e.last_name}`);
            console.log(`Per Day Salary: ${e.per_day_salary}`);
            console.log(`Base Salary: ${e.base_salary}`);
            console.log(`Shift: ${e.shift_start_time} - ${e.shift_end_time}`);
            console.log(`Break Time: ${e.break_time} mins`);

            // Replicate Logic
            // Logic:
            // const start = timeToDecimal(emp.shift_start_time);
            // let end = timeToDecimal(emp.shift_end_time);
            // if (end < start) end += 24;
            // const grossDuration = end - start;
            // const breakHours = (emp.break_time || 60) / 60;
            // hoursPerDay = Math.max(0, grossDuration - breakHours);
            // Rate = per_day / hoursPerDay

            const timeToDecimal = (time: string): number => {
                if (!time) return 0;
                const clean = time.toLowerCase().trim();
                let [hStr, mStr] = clean.split(':');
                let offset = 0;
                if (mStr && mStr.includes('pm')) { offset = 12; mStr = mStr.replace('pm', ''); }
                else if (mStr && mStr.includes('am')) { mStr = mStr.replace('am', ''); }
                else if (hStr.includes('pm')) { offset = 12; hStr = hStr.replace('pm', ''); }
                let h = Number(hStr);
                const m = Number(mStr) || 0;
                if (offset === 12 && h < 12) h += 12;
                if (clean.includes('am') && h === 12) h = 0;
                return h + m / 60;
            };

            const start = timeToDecimal(e.shift_start_time || '09:00');
            const end = timeToDecimal(e.shift_end_time || '18:00'); // Default if missing?
            let endAdj = end;
            if (endAdj < start) endAdj += 24;

            const gross = endAdj - start;
            const brk = (e.break_time || 60) / 60;
            const net = Math.max(0, gross - brk);

            const rate = (e.per_day_salary || 0) / net;

            console.log(`Calculated Net Hours: ${net}`);
            console.log(`Calculated Hourly Rate: ${rate}`);
            console.log(`User Expected Rate: 74`);
            console.log(`Difference: ${rate - 74}`);

            // Check if 74 corresponds to a specific hour divider
            console.log(`Implied Hours for 74 Rate: ${(e.per_day_salary || 0) / 74}`);
        });

    } catch (error) {
        console.error('Error:', error);
    } finally {
        await mongoose.disconnect();
    }
};

inspectHitesh();
