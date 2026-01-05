import dotenv from 'dotenv';
import path from 'path';

// Load .env from root (3 levels up from src/config)
dotenv.config({ path: path.join(__dirname, '../../../.env') });

const requiredEnvVars = [
    'DATABASE_URL',
    'PORT',
    'NODE_ENV',
    'JWT_SECRET',
    'JWT_EXPIRES_IN',
    'JWT_REFRESH_EXPIRES_IN'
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

export const config = {
    env: process.env.NODE_ENV!, // Guaranteed by validation above
    port: parseInt(process.env.PORT!, 10),
    db: {
        url: process.env.DATABASE_URL!,
        validate: process.env.DB_VALIDATE !== 'false',
    },
    jwt: {
        secret: process.env.JWT_SECRET!,
        expiresIn: process.env.JWT_EXPIRES_IN!,
        refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN!,
    }
};
