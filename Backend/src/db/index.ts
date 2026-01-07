import { Pool } from 'pg';
import { config } from '../config/env';

// Create pool from environment
console.log('DEBUG: DB URL:', config.db.url ? 'Present' : 'Missing', 'Env:', process.env.DATABASE_URL ? 'Present' : 'Missing');
const pool = new Pool({
    connectionString: config.db.url || process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
});

// Test connection on startup
pool.on('connect', () => {
    // console.log('Database connected successfully.'); // Quiet login
});

pool.on('error', (err) => {
    console.error('Unexpected error on idle client', err);
    process.exit(-1);
});

export const query = (text: string, params?: any[]) => pool.query(text, params);
export default pool;
