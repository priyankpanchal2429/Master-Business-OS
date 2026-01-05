import { query } from '../db';
import bcrypt from 'bcryptjs';

const seedAdmin = async () => {
    try {
        console.log('🌱 Seeding Admin User...');

        const email = 'admin@master.com';
        const password = 'password';
        const hashedPassword = await bcrypt.hash(password, 10);

        // Check if exists
        const check = await query(`SELECT id FROM users WHERE email = $1`, [email]);
        if (check.rows.length > 0) {
            console.log('✅ Admin user already exists.');
            process.exit(0);
        }

        // Create Admin
        await query(
            `INSERT INTO users (email, password_hash, role, status)
             VALUES ($1, $2, 'OWNER', 'ACTIVE')`,
            [email, hashedPassword]
        );

        console.log(`✅ Admin user created: ${email} / ${password}`);
        process.exit(0);
    } catch (err) {
        console.error('❌ Seeding failed:', err);
        process.exit(1);
    }
};

seedAdmin();
