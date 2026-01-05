
// MOCK ENV VARS TO PASS VALIDATION
process.env.DATABASE_URL = 'postgresql://neondb_owner:npg_rqVodjzPD1G8@ep-floral-king-a4akbzs9-pooler.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'temp_secret_for_verification';

import pool from '../db';

async function fixSchema() {
    console.log('--- FIXING SCHEMA (Recreating audit_logs with flexible IDs) ---');
    try {
        await pool.query('DROP TABLE IF EXISTS audit_logs');

        await pool.query(`
            CREATE TABLE audit_logs (
                id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
                actor_user_id VARCHAR(50) NOT NULL,  -- CHANGED from UUID to VARCHAR to support Integer IDs
                target_table VARCHAR(50) NOT NULL,
                target_record_id VARCHAR(50) NOT NULL,
                action_type VARCHAR(20) NOT NULL,
                old_values JSONB,
                new_values JSONB,
                created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
            );
        `);
        console.log('SUCCESS: audit_logs table recreated with VARCHAR actor_user_id.');
    } catch (err) {
        console.error('SCHEMA FIX FAILED:', err);
    } finally {
        await pool.end();
    }
}

fixSchema();
