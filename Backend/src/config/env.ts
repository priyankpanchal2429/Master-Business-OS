import dotenv from 'dotenv';
import path from 'path';

// Load .env from root (3 levels up from src/config)
dotenv.config({ path: path.join(__dirname, '../../../.env') });

const requiredEnvVars = [
    'MONGODB_URI',
    'JWT_SECRET'
];

const missingVars: string[] = [];

requiredEnvVars.forEach((key) => {
    if (!process.env[key]) {
        missingVars.push(key);
    }
});

if (missingVars.length > 0) {
    console.error('\n❌ FATAL ERROR: Application prevented from starting due to missing environment variables:');
    missingVars.forEach(key => console.error(`   - ${key}`));
    console.error('\nPlease define these variables in your .env file or environment configuration.\n');
    process.exit(1);
}

const parsedPort = parseInt(process.env.PORT || '5001', 10);

const rawVapidSubject = (process.env.VAPID_SUBJECT || '').trim();
const normalizedFrontendOrigin = (process.env.FRONTEND_URL || 'https://master-business-os.vercel.app')
    .trim()
    .replace(/\/+$/, '');
const fallbackHttpsSubject = normalizedFrontendOrigin.startsWith('https://')
    ? normalizedFrontendOrigin
    : 'https://master-business-os.vercel.app';
const validVapidSubject =
    rawVapidSubject && !rawVapidSubject.endsWith('.local')
        ? rawVapidSubject
        : fallbackHttpsSubject;

export const config = {
    env: process.env.NODE_ENV || 'development',
    port: Number.isNaN(parsedPort) ? 5001 : parsedPort,
    frontendUrl: (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, ''),
    db: {
        url: process.env.MONGODB_URI!,
        validate: process.env.DB_VALIDATE !== 'false',
    },
    jwt: {
        secret: process.env.JWT_SECRET!,
        expiresIn: process.env.JWT_EXPIRES_IN || '1h',
        refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
    },
    push: {
        publicKey: (process.env.VAPID_PUBLIC_KEY || '').trim(),
        privateKey: (process.env.VAPID_PRIVATE_KEY || '').trim(),
        subject: validVapidSubject,
    }
};
