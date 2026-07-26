import http from 'http';
import app from './app';
import { config } from './config/env';
import connectDB from './db';
import { initKeepAliveCron } from './cron/keepAlive';
import { startAttendanceCron } from './cron/attendanceCron';

const server = http.createServer(app);

const startServer = async () => {
    try {
        // Connect to MongoDB
        await connectDB();

        server.listen(config.port, () => {
            console.log(`Server running in ${config.env} mode on port ${config.port}`);

            // Start keep-alive cron (only runs in production)
            initKeepAliveCron();

            // Start attendance photo cleanup cron
            startAttendanceCron();
        });
    } catch (error) {
        console.error('Failed to start server:', error);
        process.exit(1);
    }
};
startServer();

// Clean shutdown handlers
process.once('SIGUSR2', () => {
    console.log('Nodemon restart signal received. Closing server...');
    server.close(() => {
        process.kill(process.pid, 'SIGUSR2');
    });
});

process.on('SIGINT', () => {
    console.log('SIGINT received. Closing server...');
    server.close(() => {
        process.exit(0);
    });
});

process.on('SIGTERM', () => {
    console.log('SIGTERM received. Closing server...');
    server.close(() => {
        process.exit(0);
    });
});
