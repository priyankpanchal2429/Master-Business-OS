import { IVehicle } from './vehicleInsurance.service';

export interface ResolvedVehicleAsset {
    imageUrl: string | null;
    modelLabel: string;
    objectPositionClass?: string;
}

export interface ResolvedInsurerAsset {
    logoUrl: string | null;
    displayName: string;
    initials: string;
}

/**
 * Formats an Indian vehicle registration string into standard spaced chunks
 * e.g. "GJ19BA6427" -> "GJ 19 BA 6427"
 */
export const formatIndianPlate = (rawPlate?: string): string => {
    if (!rawPlate) return '';
    const clean = rawPlate.toUpperCase().replace(/[^A-Z0-9]/g, '');
    const match = /^([A-Z]{2})(\d{1,2})([A-Z]{1,3})(\d{1,4})$/.exec(clean);
    if (match) {
        return `${match[1]} ${match[2]} ${match[3]} ${match[4]}`;
    }
    return clean;
};

/**
 * Normalizes messy slash-separated RTO nicknames into clean readable titles
 * e.g. "KIA/ SONET/GTX PLUS 1.5 AT" -> "KIA SONET GTX PLUS 1.5 AT"
 */
export const cleanVehicleDisplayName = (nickname?: string): string => {
    if (!nickname) return '';
    return nickname
        .replace(/\s*\/\s*/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
};

/**
 * Resolves a local verified vehicle studio photo based on model keywords
 */
export const resolveVehicleAsset = (
    nickname?: string,
    vehicleType?: IVehicle['vehicle_type']
): ResolvedVehicleAsset => {
    const lower = (nickname || '').toLowerCase();

    if (lower.includes('sonet')) {
        return {
            imageUrl: '/vehicles/kia-sonet.jpg',
            modelLabel: 'Kia Sonet',
            objectPositionClass: 'object-center'
        };
    }

    const fallbackLabelMap: Record<NonNullable<IVehicle['vehicle_type']>, string> = {
        CAR: 'Passenger Car',
        TEMPO: 'Commercial Tempo',
        BIKE: 'Two-Wheeler',
        FORKLIFT: 'Warehouse Forklift',
        OTHER: 'Fleet Vehicle'
    };

    return {
        imageUrl: null,
        modelLabel: fallbackLabelMap[vehicleType || 'CAR']
    };
};

/**
 * Resolves official local insurance company logo by fuzzy brand name matching
 */
export const resolveInsurerLogo = (companyName?: string): ResolvedInsurerAsset => {
    const raw = (companyName || '').trim();
    const lower = raw.toLowerCase();

    const insurers: Array<{ keywords: string[]; logoUrl: string }> = [
        { keywords: ['tata aig', 'tata-aig', 'tataaig'], logoUrl: '/insurers/tata-aig.png' },
        { keywords: ['icici', 'lombard'], logoUrl: '/insurers/icici-lombard.svg' },
        { keywords: ['hdfc', 'ergo'], logoUrl: '/insurers/hdfc-ergo.png' },
        { keywords: ['bajaj', 'allianz'], logoUrl: '/insurers/bajaj-allianz.svg' },
        { keywords: ['acko'], logoUrl: '/insurers/acko.svg' },
        { keywords: ['digit', 'go digit'], logoUrl: '/insurers/digit.png' },
        { keywords: ['new india', 'nia'], logoUrl: '/insurers/new-india.svg' }
    ];

    const matched = insurers.find(entry => entry.keywords.some(k => lower.includes(k)));

    const words = raw.split(/\s+/).filter(Boolean);
    const initials =
        words.length >= 2
            ? `${words[0][0]}${words[1][0]}`.toUpperCase()
            : raw.slice(0, 2).toUpperCase() || 'IN';

    return {
        logoUrl: matched?.logoUrl || null,
        displayName: raw || 'Not Recorded',
        initials
    };
};
