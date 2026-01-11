import pool from '../db';

const checkUserSchema = async () => {
    try {
        const res = await pool.query(`
            SELECT column_name, data_type 
            FROM information_schema.columns 
            WHERE table_name = 'users';
        `);
        console.log('Users Table Columns:', res.rows);
    } catch (error) {
        console.error('Error:', error);
    } finally {
        pool.end();
    }
};

checkUserSchema();
