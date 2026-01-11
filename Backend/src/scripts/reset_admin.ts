import pool from '../db';
import bcrypt from 'bcryptjs';

const resetAdmin = async () => {
    try {
        const hash = await bcrypt.hash('password', 10);

        // 1. Check if user exists
        const res = await pool.query(`SELECT id FROM users WHERE email = 'admin@master.com'`);

        if (res.rows.length === 0) {
            console.log('User not found. Creating admin...');
            await pool.query(`
                INSERT INTO users (email, password, role) 
                VALUES ('admin@master.com', $1, 'ADMIN')
            `, [hash]);
        } else {
            console.log('User found. Resetting password...');
            await pool.query(`
                UPDATE users 
                SET password = $1 
                WHERE email = 'admin@master.com'
            `, [hash]);
        }
        console.log('Password set to: password');

    } catch (error) {
        console.error('Error:', error);
    } finally {
        pool.end();
    }
};

resetAdmin();
