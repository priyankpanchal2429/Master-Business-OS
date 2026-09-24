import { CourierSetting, CourierPincode, ICourierSlab } from '../../models/Courier';

const DEFAULT_SLABS: ICourierSlab[] = [
    { minKg: 0.0, maxKg: 0.5, rate: 50 },
    { minKg: 0.5, maxKg: 1.0, rate: 80 },
    { minKg: 1.0, maxKg: 2.0, rate: 140 },
    { minKg: 2.0, maxKg: 3.0, rate: 180 },
];

const DEFAULT_PINCODES = [
    { pincode: '394601', nearestOffice: 'Bardoli', city: 'Bardoli', state: 'Gujarat', serviceable: true },
    { pincode: '395001', nearestOffice: 'Surat Main', city: 'Surat', state: 'Gujarat', serviceable: true },
    { pincode: '395002', nearestOffice: 'Surat Central', city: 'Surat', state: 'Gujarat', serviceable: true },
    { pincode: '395003', nearestOffice: 'Varachha', city: 'Surat', state: 'Gujarat', serviceable: true },
    { pincode: '395006', nearestOffice: 'Katargam', city: 'Surat', state: 'Gujarat', serviceable: true },
    { pincode: '395007', nearestOffice: 'Vesu', city: 'Surat', state: 'Gujarat', serviceable: true },
    { pincode: '395008', nearestOffice: 'Surat AK Road', city: 'Surat', state: 'Gujarat', serviceable: true },
    { pincode: '394210', nearestOffice: 'Udhna', city: 'Surat', state: 'Gujarat', serviceable: true },
    { pincode: '394221', nearestOffice: 'Palsana', city: 'Surat', state: 'Gujarat', serviceable: true },
    { pincode: '394110', nearestOffice: 'Kim', city: 'Surat', state: 'Gujarat', serviceable: true },
    { pincode: '396445', nearestOffice: 'Navsari', city: 'Navsari', state: 'Gujarat', serviceable: true },
    { pincode: '396001', nearestOffice: 'Valsad', city: 'Valsad', state: 'Gujarat', serviceable: true },
    { pincode: '390001', nearestOffice: 'Vadodara Central', city: 'Vadodara', state: 'Gujarat', serviceable: true },
    { pincode: '380001', nearestOffice: 'Ahmedabad GPO', city: 'Ahmedabad', state: 'Gujarat', serviceable: true },
    { pincode: '360001', nearestOffice: 'Rajkot Main', city: 'Rajkot', state: 'Gujarat', serviceable: true },
    { pincode: '400001', nearestOffice: 'Mumbai Fort', city: 'Mumbai', state: 'Maharashtra', serviceable: true },
];

export class CourierService {
    /**
     * Retrieves courier settings or initializes default settings if none exist
     */
    static async getOrSeedSettings() {
        let settings = await CourierSetting.findOne();
        if (!settings) {
            settings = await CourierSetting.create({
                courierName: 'Shree Tirupati Courier',
                defaultOriginOffice: 'Bardoli',
                slabs: DEFAULT_SLABS,
                extraPerKgRate: 50,
            });
        }
        return settings;
    }

    /**
     * Seeds default serviceable pincodes if database is empty
     */
    static async ensureDefaultPincodes() {
        const count = await CourierPincode.countDocuments();
        if (count === 0) {
            await CourierPincode.insertMany(DEFAULT_PINCODES);
        }
    }

    /**
     * Calculates courier rate and checks pincode serviceability
     */
    static async checkRate(pincode: string, weightKg: number) {
        await this.ensureDefaultPincodes();
        const settings = await this.getOrSeedSettings();

        const cleanPincode = (pincode || '').trim();
        const cleanWeight = Math.max(0.1, Number(weightKg) || 0.1);

        const pincodeRecord = await CourierPincode.findOne({ pincode: cleanPincode });

        if (!pincodeRecord || !pincodeRecord.serviceable) {
            return {
                serviceable: false,
                courierName: settings.courierName,
                pincode: cleanPincode,
                reason: 'Shree Tirupati Courier does not service this pincode.',
            };
        }

        // Calculate rate based on configured slabs
        let rate = 0;
        const sortedSlabs = [...settings.slabs].sort((a, b) => a.maxKg - b.maxKg);

        const matchedSlab = sortedSlabs.find(
            s => cleanWeight > s.minKg && cleanWeight <= s.maxKg
        );

        if (matchedSlab) {
            rate = matchedSlab.rate;
        } else if (sortedSlabs.length > 0) {
            const highestSlab = sortedSlabs[sortedSlabs.length - 1];
            if (cleanWeight > highestSlab.maxKg) {
                const extraKg = Math.ceil(cleanWeight - highestSlab.maxKg);
                rate = highestSlab.rate + extraKg * settings.extraPerKgRate;
            } else {
                rate = sortedSlabs[0].rate;
            }
        } else {
            rate = 50; // fallback base rate
        }

        return {
            serviceable: true,
            courierName: settings.courierName,
            pincode: cleanPincode,
            nearestOffice: pincodeRecord.nearestOffice || settings.defaultOriginOffice,
            city: pincodeRecord.city,
            state: pincodeRecord.state,
            weightKg: cleanWeight,
            rate,
            total: rate,
        };
    }

    /**
     * Updates courier rate slabs and company details
     */
    static async updateSettings(data: {
        courierName?: string;
        defaultOriginOffice?: string;
        slabs?: ICourierSlab[];
        extraPerKgRate?: number;
    }) {
        let settings = await CourierSetting.findOne();
        if (!settings) {
            settings = new CourierSetting();
        }

        if (data.courierName) settings.courierName = data.courierName.trim();
        if (data.defaultOriginOffice) settings.defaultOriginOffice = data.defaultOriginOffice.trim();
        if (Array.isArray(data.slabs)) settings.slabs = data.slabs;
        if (typeof data.extraPerKgRate === 'number') settings.extraPerKgRate = data.extraPerKgRate;

        await settings.save();
        return settings;
    }

    /**
     * Lists or searches pincodes
     */
    static async getPincodes(search?: string) {
        await this.ensureDefaultPincodes();
        const query: Record<string, any> = {};
        if (search && search.trim()) {
            const regex = new RegExp(search.trim(), 'i');
            query.$or = [{ pincode: regex }, { nearestOffice: regex }, { city: regex }];
        }
        return CourierPincode.find(query).sort({ pincode: 1 }).limit(100).lean();
    }

    /**
     * Upserts a pincode record
     */
    static async savePincode(data: {
        pincode: string;
        nearestOffice?: string;
        city?: string;
        state?: string;
        serviceable?: boolean;
    }) {
        const pincode = data.pincode.trim();
        return CourierPincode.findOneAndUpdate(
            { pincode },
            {
                pincode,
                nearestOffice: data.nearestOffice?.trim() || 'Bardoli',
                city: data.city?.trim() || '',
                state: data.state?.trim() || 'Gujarat',
                serviceable: data.serviceable !== false,
            },
            { upsert: true, new: true, runValidators: true }
        );
    }
}
