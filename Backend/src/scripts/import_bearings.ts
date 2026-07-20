import mongoose from 'mongoose';
import { config } from '../config/env';
import { InventoryItem } from '../models/Inventory';
import { InventoryService } from '../modules/inventory/inventory.service';
import AuditLog from '../models/AuditLog';
import User from '../models/User';

interface CatalogBearing {
    name: string;
    price: number;
    image_url: string;
    category?: string;
}

const bearingsToImport: CatalogBearing[] = [
    {
        name: 'ABC 3984/3920',
        price: 1888.80,
        image_url: 'https://www.timken.com/wp-content/uploads/2016/10/Tapered_Roller_Single-Row.jpg',
        category: 'Bearings'
    },
    {
        name: 'BCI THRUST BEARING 016',
        price: 150.00,
        image_url: 'https://www.skf.com/binaries/pub12/Images/0901d19680076a91-Thrust-ball-bearing_tcm_12-117565.png',
        category: 'Bearings'
    }
];

const connectDB = async () => {
    try {
        await mongoose.connect(config.db.url, {
            serverSelectionTimeoutMS: 5000,
        });
        console.log('✅ Connected to MongoDB for bearing import.');
    } catch (err: any) {
        console.error('❌ MongoDB Connection Error:', err.message);
        process.exit(1);
    }
};

const runImport = async () => {
    await connectDB();

    try {
        // Get an active user to serve as actorId, or generate a valid ObjectId fallback
        const adminUser = await User.findOne({ status: 'ACTIVE' });
        const actorId = adminUser ? adminUser._id.toString() : new mongoose.Types.ObjectId().toString();

        console.log(`\nStarting import/upsert for ${bearingsToImport.length} bearings using actorId: ${actorId}...\n`);

        for (const item of bearingsToImport) {
            const cleanName = item.name.trim();
            const existingItem = await InventoryItem.findOne({
                name: { $regex: new RegExp(`^${cleanName}$`, 'i') },
                deleted_at: null
            });

            if (existingItem) {
                // Duplicate check: Update to max price
                const currentPrice = existingItem.unit_price;
                const maxPrice = Math.max(currentPrice, item.price);
                
                let updated = false;
                if (existingItem.unit_price !== maxPrice) {
                    existingItem.unit_price = maxPrice;
                    updated = true;
                }

                // If image is missing, attach our candidate URL
                if (!existingItem.image_url && item.image_url) {
                    existingItem.image_url = item.image_url;
                    updated = true;
                }

                if (updated) {
                    await existingItem.save();
                    console.log(`🔄 UPDATED existing item: "${cleanName}" | Previous Price: ₹${currentPrice} -> New Price: ₹${maxPrice}`);
                    
                    // Log audit with valid ObjectId
                    await AuditLog.create({
                        actor_user_id: actorId,
                        target_collection: 'inventory_items',
                        target_record_id: existingItem._id.toString(),
                        action_type: 'UPDATE',
                        old_values: { unit_price: currentPrice },
                        new_values: { unit_price: maxPrice, image_url: existingItem.image_url }
                    });
                } else {
                    console.log(`✔️ UNCHANGED existing item: "${cleanName}" | Price remains ₹${currentPrice}`);
                }
            } else {
                // New item: create via InventoryService using valid ObjectId for actorId
                const created = await InventoryService.createItem(actorId, {
                    name: cleanName,
                    unit_price: item.price,
                    image_url: item.image_url,
                    category: item.category || 'Bearings',
                    reorder_level: 5
                });
                console.log(`✨ CREATED new item: "${cleanName}" | SKU: ${created.sku} | Price: ₹${item.price}`);
            }
        }

        console.log('\n✅ Bearing catalog import & upsert completed successfully.\n');
    } catch (error: any) {
        console.error('❌ Error during import:', error.message || error);
    } finally {
        await mongoose.disconnect();
        console.log('Disconnected from MongoDB.');
    }
};

runImport();
