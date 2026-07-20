import mongoose from 'mongoose';
import { config } from '../config/env';
import { InventoryItem } from '../models/Inventory';
import { InventoryService } from '../modules/inventory/inventory.service';
import AuditLog from '../models/AuditLog';
import User from '../models/User';
import Vendor from '../models/Vendor';

interface CatalogBearing {
    name: string;
    price: number;
    image_url: string;
    category?: string;
}

const bearingsToImport: CatalogBearing[] = [
    {
        name: 'CIU UCP 216',
        price: 2280.00,
        image_url: 'https://image.makewebcdn.com/makeweb/m_1200x600/OX3GuoNbr/UCP/UCP216.jpg',
        category: 'Bearings'
    },
    {
        name: 'CIU UCP 218',
        price: 3300.00,
        image_url: 'https://lzd-img-global.slatic.net/g/p/7cbd25be7093c5f099ea3774589dfd2f.jpg_720x720q80.jpg',
        category: 'Bearings'
    },
    {
        name: 'FAG 1212K',
        price: 5038.00,
        image_url: 'https://abfprdstorage.blob.core.windows.net/productmedia-abf/small_fbd917d4aa1b25f21ab67f0a144ac05e156a6ac5_201648_1.jpg',
        category: 'Bearings'
    },
    {
        name: 'FAG 22316 E1-XLC3',
        price: 10511.60,
        image_url: 'https://www.teokhunheng.com/wp-content/uploads/2024/08/FAG_22316-E1-XL-C3.jpg',
        category: 'Bearings'
    }
];

const connectDB = async () => {
    try {
        await mongoose.connect(config.db.url, {
            serverSelectionTimeoutMS: 5000,
        });
        console.log('✅ Connected to MongoDB for Patel Bearing catalog import.');
    } catch (err: any) {
        console.error('❌ MongoDB Connection Error:', err.message);
        process.exit(1);
    }
};

const runImport = async () => {
    await connectDB();

    try {
        const adminUser = await User.findOne({ status: 'ACTIVE' });
        const actorId = adminUser ? adminUser._id.toString() : new mongoose.Types.ObjectId().toString();

        const vendor = await Vendor.findOne({ name: { $regex: /Patel Bearing/i } });
        if (!vendor) {
            throw new Error('Fatal: Vendor "Patel Bearing Corporation" not found in database.');
        }

        console.log(`\nStarting import/upsert for ${bearingsToImport.length} bearings linking to vendor: "${vendor.name}"...\n`);

        for (const item of bearingsToImport) {
            const cleanName = item.name.trim();
            const existingItem = await InventoryItem.findOne({
                name: { $regex: new RegExp(`^${cleanName}$`, 'i') },
                deleted_at: null
            });

            if (existingItem) {
                // Duplicate check: Update to max price, link vendor, attach image if missing
                const currentPrice = existingItem.unit_price;
                const maxPrice = Math.max(currentPrice, item.price);
                
                let updated = false;
                if (existingItem.unit_price !== maxPrice) {
                    existingItem.unit_price = maxPrice;
                    updated = true;
                }

                if (!existingItem.vendor_id || existingItem.vendor_id.toString() !== vendor._id.toString()) {
                    existingItem.vendor_id = vendor._id;
                    existingItem.vendor_name = vendor.name;
                    updated = true;
                }

                if (!existingItem.image_url && item.image_url) {
                    existingItem.image_url = item.image_url;
                    updated = true;
                }

                if (updated) {
                    await existingItem.save();
                    console.log(`🔄 UPDATED existing item: "${cleanName}" | Previous Price: ₹${currentPrice} -> Max Price: ₹${maxPrice} | Vendor: ${vendor.name}`);
                    
                    await AuditLog.create({
                        actor_user_id: actorId,
                        target_collection: 'inventory_items',
                        target_record_id: existingItem._id.toString(),
                        action_type: 'UPDATE',
                        old_values: { unit_price: currentPrice },
                        new_values: { unit_price: maxPrice, vendor_id: vendor._id, vendor_name: vendor.name, image_url: existingItem.image_url }
                    });
                } else {
                    console.log(`✔️ UNCHANGED existing item: "${cleanName}" | Price remains ₹${currentPrice}`);
                }
            } else {
                // New item: create via InventoryService linking exact vendor
                const created = await InventoryService.createItem(actorId, {
                    name: cleanName,
                    unit_price: item.price,
                    image_url: item.image_url,
                    category: item.category || 'Bearings',
                    vendor_id: vendor._id.toString(),
                    vendor_name: vendor.name,
                    reorder_level: 5
                });
                console.log(`✨ CREATED new item: "${cleanName}" | SKU: ${created.sku} | Price: ₹${item.price} | Vendor: ${vendor.name}`);
            }
        }

        console.log('\n✅ Patel Bearing catalog batch import & upsert completed successfully.\n');
    } catch (error: any) {
        console.error('❌ Error during import:', error.message || error);
    } finally {
        await mongoose.disconnect();
        console.log('Disconnected from MongoDB.');
    }
};

runImport();
