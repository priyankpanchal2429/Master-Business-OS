import cron from 'node-cron';
import { config } from '../config/env';

/**
 * Keep-Alive Cron Job
 * Pings the server every 5 minutes to prevent cold starts on Render's free tier
 */
export const initKeepAliveCron = () => {
    // Only run in production
    if (config.env !== 'production') {
        console.log('Keep-alive cron disabled in development');
        return;
    }

    const BACKEND_URL = process.env.RENDER_EXTERNAL_URL || 'https://master-business-os.onrender.com';

    // Run every 5 minutes: "*/5 * * * *"
    cron.schedule('*/5 * * * *', async () => {
        try {
            const response = await fetch(`${BACKEND_URL}/health`);
            const data = await response.json();
            console.log(`[Keep-Alive] ${new Date().toISOString()} - Status: ${data.status}`);
        } catch (error) {
            console.error(`[Keep-Alive] Ping failed:`, error);
        }
    });

    console.log(`[Keep-Alive] Cron job started - pinging ${BACKEND_URL} every 5 minutes`);
};
