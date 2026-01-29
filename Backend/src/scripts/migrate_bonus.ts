/**
 * Migration Script: Populate Bonus Fields for Existing Payroll Records
 * 
 * This script calculates and updates total_present_days_till_date and 
 * bonus_amount_till_date for all existing payroll records within the bonus year.
 * 
 * Run with: npx ts-node src/scripts/migrate_bonus.ts
 */

import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';

// Load env from project root (one level up from Backend)
dotenv.config({ path: path.join(__dirname, '../../../.env') });

import { PayrollPeriod, PayrollRecord } from '../models/Payroll';

const BONUS_YEAR_START = new Date('2025-10-27');
const BONUS_YEAR_END = new Date('2026-11-08');
const BONUS_RATE = 35;

async function migrate() {
    try {
        // Connect to MongoDB
        const mongoUri = process.env.MONGODB_URI;
        if (!mongoUri) {
            throw new Error('MONGODB_URI not found in environment');
        }

        console.log('Connecting to MongoDB...');
        await mongoose.connect(mongoUri);
        console.log('Connected!');

        // 1. Get all periods within bonus year, sorted chronologically
        const periods = await PayrollPeriod.find({
            end_date: { $gte: BONUS_YEAR_START, $lte: BONUS_YEAR_END }
        }).sort({ start_date: 1 }).lean();

        console.log(`Found ${periods.length} periods within bonus year`);

        // 2. Process each period in order (for cumulative calculation)
        // Track cumulative days per employee
        const employeeCumulativeDays: Map<string, number> = new Map();

        for (const period of periods) {
            console.log(`\nProcessing period: ${period.start_date} - ${period.end_date}`);

            // Get all records for this period
            const records = await PayrollRecord.find({ payroll_period_id: period._id });

            for (const record of records) {
                const empId = record.employee_id.toString();

                // Count present days in this period's timesheet
                let presentDaysThisPeriod = 0;
                if (record.timesheet && Array.isArray(record.timesheet)) {
                    record.timesheet.forEach((day: any) => {
                        if (day.startTime && day.startTime.trim() !== '') {
                            presentDaysThisPeriod++;
                        }
                    });
                }

                // Get previous cumulative total
                const previousTotal = employeeCumulativeDays.get(empId) || 0;

                // Calculate new cumulative total
                const newTotal = previousTotal + presentDaysThisPeriod;
                const bonusAmount = newTotal * BONUS_RATE;

                // Update record
                await PayrollRecord.updateOne(
                    { _id: record._id },
                    {
                        $set: {
                            total_present_days_till_date: newTotal,
                            bonus_amount_till_date: bonusAmount
                        }
                    }
                );

                console.log(`  Employee ${empId}: ${presentDaysThisPeriod} days this period, ${newTotal} cumulative, ₹${bonusAmount} bonus`);

                // Update tracking map for next period
                employeeCumulativeDays.set(empId, newTotal);
            }
        }

        console.log('\n✅ Migration complete!');

    } catch (error) {
        console.error('Migration failed:', error);
    } finally {
        await mongoose.disconnect();
        console.log('Disconnected from MongoDB');
    }
}

migrate();
