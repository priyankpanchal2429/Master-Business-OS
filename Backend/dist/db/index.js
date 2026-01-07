"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.query = void 0;
const pg_1 = require("pg");
const env_1 = require("../config/env");
// Create pool from environment
console.log('DEBUG: DB URL:', env_1.config.db.url ? 'Present' : 'Missing', 'Env:', process.env.DATABASE_URL ? 'Present' : 'Missing');
const pool = new pg_1.Pool({
    connectionString: env_1.config.db.url || process.env.DATABASE_URL,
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
const query = (text, params) => pool.query(text, params);
exports.query = query;
exports.default = pool;
