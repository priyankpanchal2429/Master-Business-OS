import 'dotenv/config';
import http from 'http';
import app from './app';
import pool, { testConnection } from './db';

const config = {
    env: process.env.NODE_ENV || 'development',
    port: parseInt(process.env.PORT || '5001', 10),
    db: { validate: process.env.DB_VALIDATE === 'true' }
};

const server = http.createServer(app);

const startServer = async () => {
    try {
        // Verify DB connection before starting server
        if (config.db.validate) {
            console.log('Validating database connection...');
            await testConnection();
            console.log('✓ Database connection successful (SELECT 1 passed)');
        } else {
            console.log('Skipping DB connection validation per configuration.');
        }

        server.listen(config.port, () => {
            console.log(`Server running in ${config.env} mode on port ${config.port}`);
        });
    } catch (error: any) {
        // ERROR-GATE: Stop and output exact error
        console.error('==== DATABASE CONNECTION ERROR ====');
        console.error('Error Name:', error.name || 'Unknown');
        console.error('Error Message:', error.message || 'No message');
        console.error('Error Code:', error.code || 'No code');
        console.error('===================================');
        console.error('BLOCKED — DATABASE CONNECTION NOT SAFE');
        process.exit(1);
    }
};

startServer();
