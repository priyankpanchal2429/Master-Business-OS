import pool from '../db';

const checkTables = async () => {
    try {
        const res = await pool.query(`
            SELECT table_name 
            FROM information_schema.tables 
            WHERE table_schema = 'public'
        `);
        console.log('Tables:', res.rows.map(r => r.table_name));

        const payrollRes = await pool.query(`
            SELECT column_name, data_type 
            FROM information_schema.columns 
            WHERE table_name = 'payroll_periods'
        `);
        console.log('Payroll Periods Columns:', payrollRes.rows);

    } catch (error) {
        console.error('Error:', error);
    } finally {
        pool.end();
    }
};

checkTables();
