import http from 'http';
import app from './app';
// import { config } from './config/env';
// import pool from './db';

const config = {
    env: process.env.NODE_ENV || 'development',
    port: parseInt(process.env.PORT || '5001', 10),
    db: { validate: false }
};

const server = http.createServer(app);

const startServer = async () => {
    try {
        // Verify DB connection before starting server
        /*
        if (config.db.validate) {
            await pool.query('SELECT NOW()');
        } else {
            console.log('Skipping DB connection validation per configuration.');
        }
        */

        server.listen(config.port, () => {
            console.log(`Server running in ${config.env} mode on port ${config.port}`);
        });
    } catch (error) {
        console.error('Failed to start server:', error);
        process.exit(1);
    }
};

startServer();
