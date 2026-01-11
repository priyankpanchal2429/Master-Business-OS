import pool from '../db';

const checkUser = async () => {
    try {
        const res = await pool.query(`
            SELECT id, email, role, first_name 
            FROM users 
            WHERE email = 'admin@master.com'
        `);
        console.log('User found:', res.rows);
    } catch (error) {
        console.error('Error:', error);
    } finally {
        pool.end();
    }
};

checkUser();
