import pool from '../db';

const migrateAuthSchema = async () => {
    try {
        console.log('Migrating Auth Schema...');

        await pool.query(`
            ALTER TABLE users 
            ADD COLUMN IF NOT EXISTS reset_token VARCHAR(255),
            ADD COLUMN IF NOT EXISTS reset_token_expires TIMESTAMP,
            ADD COLUMN IF NOT EXISTS google_id VARCHAR(255),
            ADD COLUMN IF NOT EXISTS avatar_url TEXT;
        `);

        console.log('✅ Auth Schema Migration Complete');
    } catch (error) {
        console.error('Migration Failed:', error);
    } finally {
        pool.end();
    }
};

migrateAuthSchema();
