import { CourierOfficeDetails, CourierRateResult } from './courier.service';

/**
 * Validates and sanitizes Indian mobile numbers for WhatsApp wa.me links.
 * Handles:
 * - 10-digit mobile numbers (e.g. 9876543210 -> 919876543210)
 * - Numbers with country code (e.g. +91 98765 43210 -> 919876543210)
 * - Numbers with leading zero (e.g. 09876543210 -> 919876543210)
 */
export const sanitizeIndianMobile = (
    input: string
): { valid: boolean; formatted: string; error?: string } => {
    const digits = input.replace(/\D/g, '');

    if (!digits) {
        return { valid: false, formatted: '', error: 'Mobile number cannot be empty' };
    }

    // 12 digits starting with 91
    if (digits.length === 12 && digits.startsWith('91')) {
        const local = digits.slice(2);
        if (/^[6-9]\d{9}$/.test(local)) {
            return { valid: true, formatted: digits };
        }
    }

    // 11 digits starting with 0
    if (digits.length === 11 && digits.startsWith('0')) {
        const local = digits.slice(1);
        if (/^[6-9]\d{9}$/.test(local)) {
            return { valid: true, formatted: `91${local}` };
        }
    }

    // 10 digits
    if (digits.length === 10) {
        if (/^[6-9]\d{9}$/.test(digits)) {
            return { valid: true, formatted: `91${digits}` };
        }
        return { valid: false, formatted: '', error: 'Indian mobile number must start with 6, 7, 8, or 9' };
    }

    return { valid: false, formatted: '', error: 'Please enter a valid 10-digit mobile number' };
};

/**
 * Extracts a concise, human-friendly branch short name for UI tabs/chips.
 * e.g. "SURAT-SACHIN" -> "Sachin"
 * e.g. "AHMEDABAD-BODAKDEV" -> "Bodakdev"
 * e.g. "RAJKOT-MAVDI" -> "Mavdi"
 * e.g. "BARDOLI" -> "Bardoli"
 */
export const getBranchShortName = (officeName: string, city?: string): string => {
    if (!officeName) return 'Branch';
    let name = officeName.trim();

    // If format is CITY-BRANCH (e.g. SURAT-SACHIN or SURAT - DINDOLI)
    if (name.includes('-')) {
        const parts = name.split('-');
        name = parts.slice(1).join('-').trim();
    } else if (city && name.toUpperCase().startsWith(city.toUpperCase())) {
        name = name.slice(city.length).replace(/^[\s\-_]+/, '').trim();
    }

    // Capitalize words nicely
    return name
        .toLowerCase()
        .split(' ')
        .map(w => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
};

export interface FormatQuoteParams {
    rateResult: CourierRateResult;
    branch?: CourierOfficeDetails | null;
    availableOffices?: CourierOfficeDetails[];
    weight: string | number;
}

/**
 * Formats a clean, professional WhatsApp quotation message.
 * Dynamically handles missing branch, contact, or address details without printing undefined or blank lines.
 */
export const formatWhatsAppQuote = ({
    rateResult,
    branch,
    availableOffices,
    weight,
}: FormatQuoteParams): string => {
    const courierName = rateResult.courierName || 'Shree Tirupati Courier';
    const destination =
        branch?.city ||
        rateResult.city ||
        branch?.officeName ||
        rateResult.zone ||
        `PIN ${rateResult.pincode}`;
    const destinationPin = rateResult.pincode;

    const actualWt = typeof weight === 'number' ? weight : parseFloat(weight) || 0;
    const billedWt = rateResult.chargeableWeightKg ?? rateResult.actualWeightKg ?? actualWt;
    const totalFare = rateResult.total ?? rateResult.rate ?? 0;
    const gstPercent = rateResult.gstPercent ?? 18;

    const lines: string[] = [
        `📦 *${courierName} Rate Quote*`,
        `📍 *Destination:* ${destination} (${destinationPin})`,
        `⚖️ *Weight:* ${actualWt} kg (Billable: ${billedWt} kg)`,
        `💰 *Total Fare:* ₹${totalFare} (incl. ${gstPercent}% GST)`,
    ];

    // Branch details section (only if branch office is resolved)
    if (branch) {
        lines.push('');
        lines.push(`🏢 *Delivery Branch:* ${branch.officeName}${branch.officePincode ? ` (${branch.officePincode})` : ''}`);

        const contact = branch.mobile || branch.phone;
        if (contact && contact.trim()) {
            lines.push(`📞 *Branch Contact:* ${contact.trim()}`);
        }

        if (branch.deliveryAreas && branch.deliveryAreas.length > 0) {
            lines.push(`🚚 *Covered Areas:* ${branch.deliveryAreas.join(', ')}`);
        }

        if (branch.address && branch.address.trim()) {
            const cleanAddress = branch.address.replace(/\r?\n|\r/g, ', ').replace(/\s+/g, ' ').trim();
            lines.push(`📍 *Address:* ${cleanAddress}`);
        }
    }

    // If multiple delivery branches exist for this pincode, list alternative branches
    if (availableOffices && availableOffices.length > 1) {
        const otherOffices = availableOffices.filter(o => o.officeName !== branch?.officeName);
        if (otherOffices.length > 0) {
            lines.push('');
            lines.push(`ℹ️ *Other Serviceable Hubs for PIN ${destinationPin}:*`);
            otherOffices.forEach(o => {
                const phone = o.mobile || o.phone || '';
                const cleanPhone = phone ? ` (📞 ${phone.trim()})` : '';
                lines.push(`• ${o.officeName}${cleanPhone}`);
            });
        }
    }

    return lines.join('\n');
};

/**
 * Constructs a WhatsApp direct chat or share URL.
 */
export const buildWhatsAppUrl = (phone: string | undefined, text: string): string => {
    const encodedText = encodeURIComponent(text);
    if (phone && phone.trim()) {
        return `https://wa.me/${phone.trim()}?text=${encodedText}`;
    }
    return `https://api.whatsapp.com/send?text=${encodedText}`;
};
