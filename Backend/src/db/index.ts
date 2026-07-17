import mongoose from 'mongoose';
import { config } from '../config/env';

const connectDB = async () => {
    try {
        console.log('Connecting to MongoDB Atlas / Primary DB...');
        const conn = await mongoose.connect(config.db.url, {
            serverSelectionTimeoutMS: 5000, // 5 second timeout instead of hanging
        });
        console.log(`MongoDB Connected: ${conn.connection.host}`);
    } catch (error: any) {
        console.warn(`Primary MongoDB connection failed: ${error.message}`);

        if (config.env === 'development') {
            console.log('⚡ Starting automatic local MongoDB Memory Server fallback for seamless local development...');
            try {
                const { MongoMemoryServer } = require('mongodb-memory-server');
                const mongoServer = await MongoMemoryServer.create();
                const uri = mongoServer.getUri();
                const conn = await mongoose.connect(uri);
                console.log(`✅ Local In-Memory MongoDB Connected: ${conn.connection.host}`);
            } catch (fallbackErr: any) {
                console.error(`Local MongoDB fallback error: ${fallbackErr.message}`);
            }
        } else {
            console.error('Fatal Database Error in production:', error.message);
            process.exit(1);
        }
    }
};

export default connectDB;
