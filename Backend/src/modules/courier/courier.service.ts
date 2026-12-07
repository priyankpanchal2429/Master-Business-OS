import { CourierSetting, CourierPincode, ICourierSlab } from '../../models/Courier';
import { CourierOffice, ICourierOffice } from '../../models/CourierOffice';

const escapeRegex = (value: string): string =>
    value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const DEFAULT_SLABS: ICourierSlab[] = [
    { minKg: 0.0, maxKg: 0.5, rate: 50 },
    { minKg: 0.5, maxKg: 1.0, rate: 80 },
    { minKg: 1.0, maxKg: 2.0, rate: 140 },
    { minKg: 2.0, maxKg: 3.0, rate: 180 },
];

const DEFAULT_PINCODES = [
    { pincode: '394601', nearestOffice: 'Bardoli', city: 'Bardoli', state: 'Gujarat', zone: 'Gujarat', serviceable: true },
    { pincode: '395001', nearestOffice: 'Surat Main', city: 'Surat', state: 'Gujarat', zone: 'Gujarat', serviceable: true },
    { pincode: '395002', nearestOffice: 'Surat Central', city: 'Surat', state: 'Gujarat', zone: 'Gujarat', serviceable: true },
    { pincode: '395003', nearestOffice: 'Varachha', city: 'Surat', state: 'Gujarat', zone: 'Gujarat', serviceable: true },
    { pincode: '395006', nearestOffice: 'Katargam', city: 'Surat', state: 'Gujarat', zone: 'Gujarat', serviceable: true },
    { pincode: '395007', nearestOffice: 'Vesu', city: 'Surat', state: 'Gujarat', zone: 'Gujarat', serviceable: true },
    { pincode: '395008', nearestOffice: 'Surat AK Road', city: 'Surat', state: 'Gujarat', zone: 'Gujarat', serviceable: true },
    { pincode: '394210', nearestOffice: 'Udhna', city: 'Surat', state: 'Gujarat', zone: 'Gujarat', serviceable: true },
    { pincode: '394221', nearestOffice: 'Palsana', city: 'Surat', state: 'Gujarat', zone: 'Gujarat', serviceable: true },
    { pincode: '394110', nearestOffice: 'Kim', city: 'Surat', state: 'Gujarat', zone: 'Gujarat', serviceable: true },
    { pincode: '396445', nearestOffice: 'Navsari', city: 'Navsari', state: 'Gujarat', zone: 'Gujarat', serviceable: true },
    { pincode: '396001', nearestOffice: 'Valsad', city: 'Valsad', state: 'Gujarat', zone: 'Gujarat', serviceable: true },
    { pincode: '390001', nearestOffice: 'Vadodara Central', city: 'Vadodara', state: 'Gujarat', zone: 'Gujarat', serviceable: true },
    { pincode: '380001', nearestOffice: 'Ahmedabad GPO', city: 'Ahmedabad', state: 'Gujarat', zone: 'Gujarat', serviceable: true },
    { pincode: '360001', nearestOffice: 'Rajkot Main', city: 'Rajkot', state: 'Gujarat', zone: 'Saurashtra', serviceable: true },
    { pincode: '370001', nearestOffice: 'Bhuj Office', city: 'Bhuj', state: 'Gujarat', zone: 'Kutch', serviceable: true },
    { pincode: '400001', nearestOffice: 'Mumbai Fort', city: 'Mumbai', state: 'Maharashtra', zone: 'Mumbai', serviceable: true },
];

export class CourierService {
    /**
     * Determines regional zone for a given Indian postal pincode
     */
    static detectZone(pincode: string, state?: string, city?: string): { zone: string; defaultCity: string; defaultState: string } {
        const pin = (pincode || '').trim();
        const pinNum = parseInt(pin, 10);

        // Kutch (37xxxx: Bhuj, Gandhidham, Anjar, Mandvi, etc.)
        if (pin.startsWith('37')) {
            return { zone: 'Kutch', defaultCity: city || 'Kutch', defaultState: 'Gujarat' };
        }

        // Saurashtra (36xxxx: Rajkot, Bhavnagar, Jamnagar, Junagadh, etc.)
        if (pin.startsWith('36')) {
            return { zone: 'Saurashtra', defaultCity: city || 'Rajkot', defaultState: 'Gujarat' };
        }

        // Mumbai & Thane / Navi Mumbai (400001 - 400104, 400601 - 400710)
        const isMumbaiPin = (pinNum >= 400001 && pinNum <= 400104) || (pinNum >= 400601 && pinNum <= 400710);
        const isMumbaiCity = city && /mumbai|thane|navi mumbai/i.test(city);
        if (isMumbaiPin || isMumbaiCity) {
            return { zone: 'Mumbai', defaultCity: city || 'Mumbai', defaultState: 'Maharashtra' };
        }

        // Gujarat Main (38xxxx, 39xxxx: Ahmedabad, Surat, Vadodara, Bardoli, etc.)
        if (pin.startsWith('38') || pin.startsWith('39')) {
            return { zone: 'Gujarat', defaultCity: city || 'Bardoli', defaultState: 'Gujarat' };
        }

        // Rest of India
        return { zone: 'Rest of India', defaultCity: city || 'India Hub', defaultState: state || 'Rest of India' };
    }

    /**
     * Retrieves courier settings or initializes default settings if none exist
     */
    static async getOrSeedSettings() {
        let settings = await CourierSetting.findOne();
        if (!settings) {
            settings = await CourierSetting.create({
                courierName: 'Shree Tirupati Courier',
                defaultOriginOffice: 'Bardoli',
                zoneRates: {
                    gujarat: 80,
                    saurashtra: 80,
                    kutch: 80,
                    mumbai: 130,
                    restOfIndia: 180,
                },
                slabs: DEFAULT_SLABS,
                extraPerKgRate: 50,
                gstPercent: 18,
            });
        } else {
            let modified = false;
            if (!settings.zoneRates || !settings.zoneRates.gujarat) {
                settings.zoneRates = {
                    gujarat: 80,
                    saurashtra: 80,
                    kutch: 80,
                    mumbai: 130,
                    restOfIndia: 180,
                };
                modified = true;
            }
            if (settings.gstPercent === undefined || settings.gstPercent === null) {
                settings.gstPercent = 18;
                modified = true;
            }
            if (modified) {
                await settings.save();
            }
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
     * Formats courier office document into clean transfer object.
     * Single source of truth for office payload serialization.
     */
    static formatOfficeDetails(office: any) {
        if (!office) return null;
        return {
            officeName: office.officeName,
            officePincode: office.officePincode,
            agencyName: office.agencyName || '',
            address: office.address || '',
            phone: office.phone || '',
            mobile: office.mobile || '',
            email: office.email || '',
            city: office.city,
            state: office.state,
            zone: office.zone,
            deliveryAreas: Array.isArray(office.deliveryAreas) ? office.deliveryAreas : [],
            regionalOffice: office.regionalOffice,
        };
    }

    /**
     * Resolves all matching Shree Tirupati branch offices for a given postal pincode.
     * Supports multi-branch pincodes (e.g. Surat 394210, 395010, Ahmedabad 380015).
     * Searches in prioritized order:
     * 1. Exact officePincode match in Gujarat (returns all matching branches)
     * 2. Covered pincodes mapping in CourierOffice
     * 3. CourierPincode officeId reference
     * 4. Postal division prefix (4-digit match e.g. 3946xx for Bardoli region)
     * 5. Postal district prefix (3-digit match e.g. 394xxx)
     * 6. Regional head office fallback (Surat / Ahmedabad / Rajkot / Bhuj)
     */
    static async findOfficesForPincode(pincode: string): Promise<{ primaryOffice: ICourierOffice | null; offices: ICourierOffice[] }> {
        const pin = (pincode || '').trim();
        if (!/^\d{6}$/.test(pin)) {
            return { primaryOffice: null, offices: [] };
        }

        // 1. Direct Office Pincode match (returns all branches servicing this pincode directly)
        const directOffices = await CourierOffice.find({ officePincode: pin, isActive: true }).lean();
        if (directOffices.length > 0) {
            return {
                primaryOffice: directOffices[0] as unknown as ICourierOffice,
                offices: directOffices as unknown as ICourierOffice[],
            };
        }

        // 2. Covered pincodes array match
        const coveredOffices = await CourierOffice.find({ coveredPincodes: pin, isActive: true }).lean();
        if (coveredOffices.length > 0) {
            return {
                primaryOffice: coveredOffices[0] as unknown as ICourierOffice,
                offices: coveredOffices as unknown as ICourierOffice[],
            };
        }

        // 3. CourierPincode mapping table
        const pincodeRecord = await CourierPincode.findOne({ pincode: pin }).populate('officeId').lean();
        if (pincodeRecord?.officeId) {
            const mappedOffice = pincodeRecord.officeId as unknown as ICourierOffice;
            return {
                primaryOffice: mappedOffice,
                offices: [mappedOffice],
            };
        }

        // 4. If within Gujarat (36xxxx, 37xxxx, 38xxxx, 39xxxx), match by 4-digit postal division
        if (/^(36|37|38|39)/.test(pin)) {
            const prefix4 = pin.substring(0, 4);
            const prefix4Offices = await CourierOffice.find({
                officePincode: new RegExp(`^${prefix4}`),
                state: 'Gujarat',
                isActive: true,
            }).limit(5).lean();
            if (prefix4Offices.length > 0) {
                return {
                    primaryOffice: prefix4Offices[0] as unknown as ICourierOffice,
                    offices: prefix4Offices as unknown as ICourierOffice[],
                };
            }

            // 5. Match by 3-digit postal area
            const prefix3 = pin.substring(0, 3);
            const prefix3Offices = await CourierOffice.find({
                officePincode: new RegExp(`^${prefix3}`),
                state: 'Gujarat',
                isActive: true,
            }).limit(5).lean();
            if (prefix3Offices.length > 0) {
                return {
                    primaryOffice: prefix3Offices[0] as unknown as ICourierOffice,
                    offices: prefix3Offices as unknown as ICourierOffice[],
                };
            }

            // 6. Regional city fallback
            let fallbackOffice = null;
            if (pin.startsWith('39')) {
                fallbackOffice = await CourierOffice.findOne({ officeName: 'BARDOLI' }).lean() ||
                                 await CourierOffice.findOne({ officeName: 'SURAT-RING ROAD' }).lean();
            } else if (pin.startsWith('38')) {
                fallbackOffice = await CourierOffice.findOne({ officeName: 'AHMEDABAD-MANINAGAR' }).lean() ||
                                 await CourierOffice.findOne({ officeName: 'AHMEDABAD-ASHRAM ROAD' }).lean();
            } else if (pin.startsWith('36')) {
                fallbackOffice = await CourierOffice.findOne({ officeName: 'RAJKOT-MAVDI' }).lean() ||
                                 await CourierOffice.findOne({ city: 'Rajkot' }).lean();
            } else if (pin.startsWith('37')) {
                fallbackOffice = await CourierOffice.findOne({ zone: 'Kutch' }).lean();
            }
            if (fallbackOffice) {
                const fb = fallbackOffice as unknown as ICourierOffice;
                return {
                    primaryOffice: fb,
                    offices: [fb],
                };
            }
        }

        return { primaryOffice: null, offices: [] };
    }

    /**
     * Resolves the nearest Shree Tirupati branch office for a given postal pincode.
     * Preserves backward compatibility for callers expecting a single document.
     */
    static async findNearestOffice(pincode: string): Promise<ICourierOffice | null> {
        const { primaryOffice } = await this.findOfficesForPincode(pincode);
        return primaryOffice;
    }

    /**
     * Searches or lists Gujarat courier offices
     */
    static async searchOffices(search?: string, zone?: string, limit = 50) {
        const query: Record<string, any> = { state: 'Gujarat', isActive: true };
        if (zone && zone !== 'All') {
            query.zone = zone;
        }
        if (search && search.trim()) {
            const regex = new RegExp(escapeRegex(search.trim()), 'i');
            query.$or = [
                { officeName: regex },
                { officePincode: regex },
                { city: regex },
                { agencyName: regex },
                { address: regex },
            ];
        }
        return CourierOffice.find(query).sort({ officeName: 1 }).limit(limit).lean();
    }

    /**
     * Calculates courier rate with regional zone pricing and 0.5kg increments
     */
    static async checkRate(pincode: string, weightKg: number) {
        await this.ensureDefaultPincodes();
        const settings = await this.getOrSeedSettings();

        const cleanPincode = (pincode || '').trim();
        const cleanWeight = Math.max(0.1, Number(weightKg) || 0.1);

        if (!/^\d{6}$/.test(cleanPincode)) {
            return {
                serviceable: false,
                courierName: settings.courierName,
                pincode: cleanPincode,
                reason: 'Please enter a valid 6-digit Indian postal pincode.',
            };
        }

        const pincodeRecord = await CourierPincode.findOne({ pincode: cleanPincode });
        if (pincodeRecord && pincodeRecord.serviceable === false) {
            return {
                serviceable: false,
                courierName: settings.courierName,
                pincode: cleanPincode,
                reason: 'Shree Tirupati Courier does not service this pincode.',
            };
        }

        // Look up all matching branch offices and primary office
        const officeMatch = await this.findOfficesForPincode(cleanPincode);
        const nearestOfficeDoc = officeMatch.primaryOffice;
        const allOffices = officeMatch.offices;

        // Determine Zone
        const detected = this.detectZone(
            cleanPincode,
            nearestOfficeDoc?.state || pincodeRecord?.state,
            nearestOfficeDoc?.city || pincodeRecord?.city
        );
        const zone = nearestOfficeDoc?.zone || pincodeRecord?.zone || detected.zone;
        const city = nearestOfficeDoc?.city || pincodeRecord?.city || detected.defaultCity;
        const state = nearestOfficeDoc?.state || pincodeRecord?.state || detected.defaultState;
        const nearestOffice = nearestOfficeDoc?.officeName || pincodeRecord?.nearestOffice || `${city} Office`;
        const nearestOfficePincode = nearestOfficeDoc?.officePincode || pincodeRecord?.officePincode || '';

        // Half-kg billing rule: round up to nearest 0.5 kg increment
        const chargeableWeight = Math.ceil(cleanWeight / 0.5) * 0.5;

        // Zone rate per kg
        const zRates = settings.zoneRates || {
            gujarat: 80,
            saurashtra: 80,
            kutch: 80,
            mumbai: 130,
            restOfIndia: 180,
        };

        let ratePerKg = zRates.restOfIndia || 180;
        const lowerZone = zone.toLowerCase();
        if (lowerZone.includes('saurashtra')) {
            ratePerKg = zRates.saurashtra || 80;
        } else if (lowerZone.includes('kutch')) {
            ratePerKg = zRates.kutch || 80;
        } else if (lowerZone.includes('mumbai')) {
            ratePerKg = zRates.mumbai || 130;
        } else if (lowerZone.includes('gujarat')) {
            ratePerKg = zRates.gujarat || 80;
        }

        const rate = Math.round(chargeableWeight * ratePerKg * 100) / 100;
        const gstPercent = typeof settings.gstPercent === 'number' ? settings.gstPercent : 18;
        const gstAmount = Math.round(rate * (gstPercent / 100) * 100) / 100;
        const total = Math.round((rate + gstAmount) * 100) / 100;

        return {
            serviceable: true,
            courierName: settings.courierName,
            pincode: cleanPincode,
            zone,
            nearestOffice,
            nearestOfficePincode,
            officeDetails: nearestOfficeDoc ? this.formatOfficeDetails(nearestOfficeDoc) : null,
            offices: allOffices.map(o => this.formatOfficeDetails(o)),
            city,
            state,
            actualWeightKg: cleanWeight,
            chargeableWeightKg: chargeableWeight,
            ratePerKg,
            rate,
            gstPercent,
            gstAmount,
            total,
        };
    }

    /**
     * Updates courier rate settings, regional zone rates, and company details
     */
    static async updateSettings(data: {
        courierName?: string;
        defaultOriginOffice?: string;
        zoneRates?: {
            gujarat?: number;
            saurashtra?: number;
            kutch?: number;
            mumbai?: number;
            restOfIndia?: number;
        };
        slabs?: ICourierSlab[];
        extraPerKgRate?: number;
        gstPercent?: number;
    }) {
        let settings = await CourierSetting.findOne();
        if (!settings) {
            settings = new CourierSetting();
        }

        if (data.courierName) settings.courierName = data.courierName.trim();
        if (data.defaultOriginOffice) settings.defaultOriginOffice = data.defaultOriginOffice.trim();
        if (data.zoneRates) {
            settings.zoneRates = {
                gujarat: data.zoneRates.gujarat ?? settings.zoneRates?.gujarat ?? 80,
                saurashtra: data.zoneRates.saurashtra ?? settings.zoneRates?.saurashtra ?? 80,
                kutch: data.zoneRates.kutch ?? settings.zoneRates?.kutch ?? 80,
                mumbai: data.zoneRates.mumbai ?? settings.zoneRates?.mumbai ?? 130,
                restOfIndia: data.zoneRates.restOfIndia ?? settings.zoneRates?.restOfIndia ?? 180,
            };
        }
        if (Array.isArray(data.slabs)) settings.slabs = data.slabs;
        if (typeof data.extraPerKgRate === 'number') settings.extraPerKgRate = data.extraPerKgRate;
        if (typeof data.gstPercent === 'number') settings.gstPercent = data.gstPercent;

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
            const regex = new RegExp(escapeRegex(search.trim()), 'i');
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
        zone?: string;
        serviceable?: boolean;
    }) {
        const pincode = data.pincode.trim();
        const detected = this.detectZone(pincode, data.state, data.city);
        return CourierPincode.findOneAndUpdate(
            { pincode },
            {
                pincode,
                nearestOffice: data.nearestOffice?.trim() || 'Bardoli',
                city: data.city?.trim() || detected.defaultCity,
                state: data.state?.trim() || detected.defaultState,
                zone: data.zone?.trim() || detected.zone,
                serviceable: data.serviceable !== false,
            },
            { upsert: true, new: true, runValidators: true }
        );
    }
}
