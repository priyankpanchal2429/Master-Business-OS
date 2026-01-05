<<<<<<< Updated upstream
import 'dotenv/config';
import http from 'http';
import app from './app';
import pool, { testConnection } from './db';

const config = {
    env: process.env.NODE_ENV || 'development',
    port: parseInt(process.env.PORT || '5001', 10),
    db: { validate: process.env.DB_VALIDATE === 'true' }
};
=======
import http from 'http';
import app from './app';
import { config } from './config/env';
import pool from './db';
>>>>>>> Stashed changes

const server = http.createServer(app);

const startServer = async () => {
    try {
        // Verify DB connection before starting server
        if (config.db.validate) {
<<<<<<< Updated upstream
            console.log('Validating database connection...');
            await testConnection();
            console.log('✓ Database connection successful (SELECT 1 passed)');
=======
            await pool.query('SELECT NOW()');
>>>>>>> Stashed changes
        } else {
            console.log('Skipping DB connection validation per configuration.');
        }

        server.listen(config.port, () => {
            console.log(`Server running in ${config.env} mode on port ${config.port}`);
        });
<<<<<<< Updated upstream
    } catch (error: any) {
        // ERROR-GATE: Stop and output exact error
        console.error('==== DATABASE CONNECTION ERROR ====');
        console.error('Error Name:', error.name || 'Unknown');
        console.error('Error Message:', error.message || 'No message');
        console.error('Error Code:', error.code || 'No code');
        console.error('===================================');
        console.error('BLOCKED — DATABASE CONNECTION NOT SAFE');
=======
    } catch (error) {
        console.error('Failed to start server:', error);
>>>>>>> Stashed changes
        process.exit(1);
    }
};

startServer();
