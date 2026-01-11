import pool from '../db';

const migratePayrollSchema = async () => {
    try {
        console.log('Migrating Payroll Schema...');

        await pool.query('BEGIN');

        // 1. Attendance Logs: Add work_type
        // Values: 'SITE' (Default), 'TRAVEL'
        console.log('-> Migrating attendance_logs...');
        await pool.query(`
            ALTER TABLE attendance_logs 
            ADD COLUMN IF NOT EXISTS work_type VARCHAR(50) DEFAULT 'SITE' CHECK (work_type IN ('TRAVEL', 'SITE'));
        `);

        // 2. Payroll Records: Add granular breakdown columns
        console.log('-> Migrating payroll_records...');
        await pool.query(`
            ALTER TABLE payroll_records
            ADD COLUMN IF NOT EXISTS overtime_hours DECIMAL(5, 2) DEFAULT 0.00,
            ADD COLUMN IF NOT EXISTS overtime_pay DECIMAL(12, 2) DEFAULT 0.00,
            ADD COLUMN IF NOT EXISTS bonus_days DECIMAL(5, 2) DEFAULT 0.00,
            ADD COLUMN IF NOT EXISTS bonus_amount DECIMAL(12, 2) DEFAULT 0.00,
            ADD COLUMN IF NOT EXISTS advance_deduction DECIMAL(12, 2) DEFAULT 0.00,
            ADD COLUMN IF NOT EXISTS loan_deduction DECIMAL(12, 2) DEFAULT 0.00;
        `);

        // 3. Payroll Adjustments Table: New Table
        console.log('-> Creating payroll_adjustments table...');
        await pool.query(`
            CREATE TABLE IF NOT EXISTS payroll_adjustments (
                id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
                payroll_record_id UUID NOT NULL REFERENCES payroll_records(id) ON DELETE RESTRICT,
                adjustment_type VARCHAR(50) NOT NULL CHECK (adjustment_type IN ('ADDITION', 'DEDUCTION')),
                amount DECIMAL(12, 2) NOT NULL,
                description TEXT,
                created_by UUID REFERENCES users(id),
                created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
            );
        `);

        await pool.query('COMMIT');
        console.log('✅ Payroll Schema Migration Complete');
    } catch (error) {
        await pool.query('ROLLBACK');
        console.error('Migration Failed:', error);
    } finally {
        pool.end();
    }
};

migratePayrollSchema();
