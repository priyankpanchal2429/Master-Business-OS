"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.config = void 0;
const dotenv_1 = __importDefault(require("dotenv"));
const path_1 = __importDefault(require("path"));
// Load .env from root (3 levels up from src/config)
dotenv_1.default.config({ path: path_1.default.join(__dirname, '../../../.env') });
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
exports.config = {
    env: process.env.NODE_ENV || 'development',
    port: parseInt(process.env.PORT || '5000', 10),
    db: {
        url: process.env.DATABASE_URL,
        validate: process.env.DB_VALIDATE !== 'false', // Default to true
    },
    jwt: {
        secret: process.env.JWT_SECRET,
        expiresIn: process.env.JWT_EXPIRES_IN || '1h',
    }
};
