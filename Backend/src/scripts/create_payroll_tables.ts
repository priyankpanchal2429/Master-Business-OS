import pool from '../db';

const createPayrollTables = async () => {
    try {
        console.log('Creating payroll_periods table...');
        await pool.query(`
            CREATE TABLE IF NOT EXISTS payroll_periods (
                id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
                start_date TIMESTAMP NOT NULL,
                end_date TIMESTAMP NOT NULL,
                status VARCHAR(50) DEFAULT 'DRAFT',
                created_at TIMESTAMP DEFAULT NOW(),
                updated_at TIMESTAMP DEFAULT NOW()
            );
        `);

        console.log('Creating payroll_records table...');
        await pool.query(`
            CREATE TABLE IF NOT EXISTS payroll_records (
                id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
                payroll_period_id UUID REFERENCES payroll_periods(id) ON DELETE CASCADE,
                employee_id INTEGER REFERENCES employees(id),
                base_salary DECIMAL(10, 2) DEFAULT 0,
                total_additions DECIMAL(10, 2) DEFAULT 0,
                total_deductions DECIMAL(10, 2) DEFAULT 0,
                net_pay DECIMAL(10, 2) DEFAULT 0,
                status VARCHAR(50) DEFAULT 'DRAFT',
                created_at TIMESTAMP DEFAULT NOW(),
                updated_at TIMESTAMP DEFAULT NOW(),
                UNIQUE(payroll_period_id, employee_id)
            );
        `);

        console.log('Tables created successfully!');
    } catch (error) {
        console.error('Error creating tables:', error);
    } finally {
        pool.end();
    }
};

createPayrollTables();
