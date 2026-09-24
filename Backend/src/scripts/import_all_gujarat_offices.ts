import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { config } from '../config/env';
import { CourierOffice } from '../models/CourierOffice';
import { CourierPincode } from '../models/Courier';

async function importOffices() {
    const jsonPath = path.join(__dirname, '../data/gujarat_offices.json');
    if (!fs.existsSync(jsonPath)) {
        console.error(`❌ Data file not found at: ${jsonPath}. Please run scraper first.`);
        process.exit(1);
    }

    const rawData = fs.readFileSync(jsonPath, 'utf-8');
    const offices = JSON.parse(rawData);
    console.log(`📦 Loaded ${offices.length} Gujarat offices from JSON fixture.`);

    console.log(`🔌 Connecting to MongoDB...`);
    await mongoose.connect(config.db.url);
    console.log(` Connected to MongoDB.`);

    let createdCount = 0;
    let updatedCount = 0;
    let pincodesMapped = 0;

    for (const off of offices) {
        if (!off.officeName) continue;

        const officeDoc = await CourierOffice.findOneAndUpdate(
            { officeName: off.officeName.trim() },
            {
                officeName: off.officeName.trim(),
                officePincode: off.officePincode ? off.officePincode.trim() : '',
                agencyName: off.agencyName ? off.agencyName.trim() : '',
                address: off.address ? off.address.trim() : '',
                phone: off.phone ? off.phone.trim() : '',
                mobile: off.mobile ? off.mobile.trim() : '',
                email: off.email ? off.email.trim().toLowerCase() : '',
                city: off.city ? off.city.trim() : 'Gujarat',
                state: 'Gujarat',
                zone: off.zone || 'Gujarat',
                regionalOffice: off.regionalOffice || {},
                isActive: true,
            },
            { upsert: true, new: true, setDefaultsOnInsert: true }
        );

        if (officeDoc.isNew) {
            createdCount++;
        } else {
            updatedCount++;
        }

        // If office has a valid 6-digit pincode, ensure CourierPincode mapping exists
        if (off.officePincode && /^\d{6}$/.test(off.officePincode.trim())) {
            const pin = off.officePincode.trim();
            await CourierPincode.findOneAndUpdate(
                { pincode: pin },
                {
                    pincode: pin,
                    nearestOffice: officeDoc.officeName,
                    officePincode: officeDoc.officePincode,
                    officeId: officeDoc._id,
                    city: officeDoc.city,
                    state: 'Gujarat',
                    zone: officeDoc.zone,
                    serviceable: true,
                },
                { upsert: true }
            );
            pincodesMapped++;
        }
    }

    const totalInDb = await CourierOffice.countDocuments({ state: 'Gujarat' });
    const zoneCounts = await CourierOffice.aggregate([
        { $match: { state: 'Gujarat' } },
        { $group: { _id: '$zone', count: { $sum: 1 } } }
    ]);

    console.log('\n========================================');
    console.log('🎉 GUJARAT COURIER OFFICES IMPORT COMPLETE');
    console.log('========================================');
    console.log(`Total Gujarat Offices in DB: ${totalInDb}`);
    console.log(`Direct Pincodes Mapped: ${pincodesMapped}`);
    console.log('Breakdown by Zone:');
    zoneCounts.forEach(z => console.log(`  - ${z._id || 'Gujarat'}: ${z.count} offices`));
    console.log('========================================\n');

    process.exit(0);
}

importOffices().catch(err => {
    console.error('❌ Migration failed:', err);
    process.exit(1);
});
