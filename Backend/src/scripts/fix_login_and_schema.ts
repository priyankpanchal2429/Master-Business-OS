import { query } from '../db';
import bcrypt from 'bcryptjs';

const fixSystem = async () => {
    try {
        console.log('🔧 Starting System Fix...');

        // 1. Reset Admin Password
        const email = 'admin@master.com';
        const newPassword = 'password';
        const hashedPassword = await bcrypt.hash(newPassword, 10);

        console.log(`🔐 Resetting password for ${email}...`);
        const userRes = await query(
            `UPDATE users SET password_hash = $1, status = 'ACTIVE', deleted_at = NULL WHERE email = $2 RETURNING id`,
            [hashedPassword, email]
        );

        if (userRes.rowCount === 0) {
            console.log('⚠️ Admin user not found. Creating it...');
            await query(
                `INSERT INTO users (email, password_hash, role, status) VALUES ($1, $2, 'OWNER', 'ACTIVE')`,
                [email, hashedPassword]
            );
            console.log('✅ Admin user created.');
        } else {
            console.log('✅ Admin password reset.');
        }

        // 2. Fix Employees Schema
        console.log('🛠 Fixing Employees Schema...');

        // Check if user_id exists
        // We use a safe "ADD COLUMN IF NOT EXISTS"
        await query(`ALTER TABLE employees ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES users(id) ON DELETE CASCADE`);
        console.log('✅ Column user_id ensured.');

        // 3. Backfill existing employees without user_id (link to admin)
        // Only if we found/created an admin
        const adminIdResult = await query(`SELECT id FROM users WHERE email = $1`, [email]);
        if (adminIdResult.rows.length > 0) {
            const adminId = adminIdResult.rows[0].id;
            const updateRes = await query(
                `UPDATE employees SET user_id = $1 WHERE user_id IS NULL RETURNING id`,
                [adminId]
            );
            if ((updateRes.rowCount || 0) > 0) {
                console.log(`🔗 Linked ${updateRes.rowCount} orphaned employees to admin user.`);
            }
        }

        console.log('🚀 System Fix Complete!');
        process.exit(0);
    } catch (err) {
        console.error('❌ Fix failed:', err);
        process.exit(1);
    }
};

fixSystem();
