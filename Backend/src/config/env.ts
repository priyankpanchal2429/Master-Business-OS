import dotenv from 'dotenv';
import path from 'path';

// Load .env from root (3 levels up from src/config)
dotenv.config({ path: path.join(__dirname, '../../../.env') });

const requiredEnvVars = [
    'DATABASE_URL',
    'PORT',
    'NODE_ENV',
    'JWT_SECRET',
    'JWT_EXPIRES_IN'
];

requiredEnvVars.forEach((key) => {
    if (!process.env[key]) {
        throw new Error(`FATAL: Missing required environment variable: ${key}`);
    }
});

export const config = {
    env: process.env.NODE_ENV || 'development',
    port: parseInt(process.env.PORT || '5000', 10),
    db: {
        url: process.env.DATABASE_URL!,
        validate: process.env.DB_VALIDATE !== 'false', // Default to true
    },
    jwt: {
        secret: process.env.JWT_SECRET!,
        expiresIn: process.env.JWT_EXPIRES_IN || '1h',
    }
};
