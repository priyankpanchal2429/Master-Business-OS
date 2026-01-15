import http from 'http';
import app from './app';
import { config } from './config/env';
import connectDB from './db';
import { initKeepAliveCron } from './cron/keepAlive';

const server = http.createServer(app);

const startServer = async () => {
    try {
        // Connect to MongoDB
        await connectDB();

        server.listen(config.port, () => {
            console.log(`Server running in ${config.env} mode on port ${config.port}`);

            // Start keep-alive cron (only runs in production)
            initKeepAliveCron();
        });
    } catch (error) {
        console.error('Failed to start server:', error);
        process.exit(1);
    }
};

startServer();
