import { Pool } from 'pg';

/**
 * PostgreSQL connection pool using Neon Pooled connection.
 * Uses DATABASE_URL environment variable exclusively.
 * SSL is required for Neon connections.
 */

// Validate DATABASE_URL is present
if (!process.env.DATABASE_URL) {
    console.error('FATAL: DATABASE_URL environment variable is not set.');
    process.exit(1);
}

// Create pool from DATABASE_URL only (Neon provides pooling via .pooler.neon.tech)
const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    // SSL is required for Neon - this is already in the connection string via sslmode=require
    // No manual pooling config needed - Neon handles pooling
});

// Connection error handler
pool.on('error', (err) => {
    console.error('Unexpected error on idle PostgreSQL client:', err);
});

/**
 * Test database connectivity with a lightweight query.
 * @returns Promise<boolean> - true if connected, throws on error
 */
export async function testConnection(): Promise<boolean> {
    const client = await pool.connect();
    try {
        await client.query('SELECT 1');
        return true;
    } finally {
        client.release();
    }
}

export default pool;
