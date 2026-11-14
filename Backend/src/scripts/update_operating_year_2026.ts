import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.join(__dirname, '../../../.env') });

const MONGODB_URI = process.env.MONGODB_URI || '';

async function main() {
    if (!MONGODB_URI) {
        console.error('MONGODB_URI not found in environment');
        process.exit(1);
    }

    await mongoose.connect(MONGODB_URI);
    const db = mongoose.connection.db!;
    console.log('Connected to MongoDB. Updating Business Years...');

    const collection = db.collection('businessyears');

    // 1. Update 2025–2026 year
    const res1 = await collection.updateOne(
        { name: { $regex: /2025.*2026/ } },
        {
            $set: {
                freezeEndDate: new Date('2026-11-15T23:59:59.999Z'),
                notes: 'Current Operating Year. Annual shutdown/vacation is 06-11-2026 to 15-11-2026.',
            }
        }
    );
    console.log(`2025-2026 updated: ${res1.modifiedCount} document(s) modified.`);

    // 2. Update 2026–2027 year
    const res2 = await collection.updateOne(
        { name: { $regex: /2026.*2027/ } },
        {
            $set: {
                startDate: new Date('2026-11-16T00:00:00.000Z'),
                notes: 'Upcoming Operating Year. Resumes operations on 16-11-2026. End date to be finalized.',
            }
        }
    );
    console.log(`2026-2027 updated: ${res2.modifiedCount} document(s) modified.`);

    // Verify
    const allYears = await collection.find({}).sort({ startDate: 1 }).toArray();
    console.log('Current Business Years in DB:');
    allYears.forEach((y) => {
        console.log(`- ${y.name}: startDate=${y.startDate?.toISOString?.()}, freezeEnd=${y.freezeEndDate?.toISOString?.()}, status=${y.status}, isCurrent=${y.isCurrent}`);
    });

    await mongoose.disconnect();
    console.log('Done.');
}

main().catch((err) => {
    console.error('Error migrating business years:', err);
    process.exit(1);
});
