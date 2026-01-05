import { Pool } from 'pg';
import { config } from '../config/env';

// Create pool from environment
const pool = new Pool({
    connectionString: config.db.url || process.env.DATABASE_URL,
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
