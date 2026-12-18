import { BOUTIQUE_CONFIG } from './ethnicCatalog.data';
import type {
    EthnicCategoryId,
    EthnicColorId,
    EthnicProduct,
    EthnicSegment,
    EthnicSortOrder,
} from './ethnicCatalog.types';

/**
 * Normalizes common regional spelling variants (e.g. "shree", "bluose", "chaniya choil")
 * so customers always find matching items cleanly.
 */
const normalizeEthnicQuery = (raw: string): string =>
    raw
        .toLowerCase()
        .trim()
        .replace(/\bshree\b/g, 'saree')
        .replace(/\bbluose\b/g, 'blouse')
        .replace(/\bchaniya\s*choil\b/g, 'chaniya choli');

/** Formats Indian Rupee prices cleanly without fractional paise clutter. */
export const formatInr = (amount: number): string =>
    `₹${Math.round(amount).toLocaleString('en-IN')}`;

/** Checks whether a product satisfies search keywords across title, category, color, fabric, and occasion. */
export const matchesEthnicSearch = (product: EthnicProduct, query: string): boolean => {
    const normalized = normalizeEthnicQuery(query);
    if (!normalized) return true;

    const haystack = [
        product.id,
        product.name,
        product.category,
        product.color,
        product.fabric,
        product.work,
        product.occasion,
    ]
        .join(' ')
        .toLowerCase();

    return normalized.split(/\s+/).every(token => haystack.includes(token));
};

export interface FilterEthnicProductsParams {
    products: EthnicProduct[];
    segment: EthnicSegment;
    category: 'All' | EthnicCategoryId;
    color: EthnicColorId;
    search: string;
    sort: EthnicSortOrder;
    applySegmentFilter: boolean;
}

/** Pure filter & sort pipeline used across Home, Catalog grid, and Filter drawer. */
export const filterAndSortEthnicProducts = ({
    products,
    segment,
    category,
    color,
    search,
    sort,
    applySegmentFilter,
}: FilterEthnicProductsParams): EthnicProduct[] => {
    const filtered = products.filter(product => {
        if (
            applySegmentFilter &&
            segment === 'Bridal' &&
            product.occasion !== 'Wedding' &&
            product.occasion !== 'Navratri'
        ) {
            return false;
        }
        if (category !== 'All' && product.category !== category) {
            return false;
        }
        if (color !== 'All' && product.color !== color) {
            return false;
        }
        return matchesEthnicSearch(product, search);
    });

    if (sort === 'price_asc') {
        return [...filtered].sort((a, b) => a.price - b.price);
    }
    if (sort === 'price_desc') {
        return [...filtered].sort((a, b) => b.price - a.price);
    }
    return filtered;
};

const DEFAULT_PUBLIC_ORIGIN = 'https://master-business-os.vercel.app';

/** Builds a direct deep-link URL that opens the exact product page on /pwa-test. */
export const buildProductPageUrl = (productId: string, origin?: string): string => {
    const resolvedOrigin =
        origin ||
        (typeof window !== 'undefined' && window.location?.origin
            ? window.location.origin
            : DEFAULT_PUBLIC_ORIGIN);
    return `${resolvedOrigin}/pwa-test?product=${encodeURIComponent(productId)}`;
};

/** Encodes a clean direct WhatsApp inquiry message for a single garment to Ankit Patel. */
export const buildSingleProductWhatsAppUrl = (
    product: EthnicProduct,
    selectedSize: string,
    origin?: string
): string => {
    const productLink = buildProductPageUrl(product.id, origin);
    const lines = [
        `Hello ${BOUTIQUE_CONFIG.curatorName} ji (${BOUTIQUE_CONFIG.brandName}), I am interested in:`,
        `• Product: ${product.name} (${product.id})`,
        `• Category: ${product.category}`,
        `• Color: ${product.color}`,
        `• Size / Fit: ${selectedSize}`,
        `• Shown Price: ${formatInr(product.price)}`,
        `• Link: ${productLink}`,
        'Please share availability & more details.',
    ];
    return `https://wa.me/${BOUTIQUE_CONFIG.whatsappDigits}?text=${encodeURIComponent(
        lines.join('\n')
    )}`;
};

/** Encodes all customer-shortlisted outfits into one grouped WhatsApp inquiry to Ankit Patel. */
export const buildShortlistWhatsAppUrl = (items: EthnicProduct[], origin?: string): string => {
    if (items.length === 0) {
        const fallback = `Hello ${BOUTIQUE_CONFIG.curatorName} ji (${BOUTIQUE_CONFIG.brandName}), I would like to inquire about your traditional collection.`;
        return `https://wa.me/${BOUTIQUE_CONFIG.whatsappDigits}?text=${encodeURIComponent(fallback)}`;
    }

    const lines = [
        `Hello ${BOUTIQUE_CONFIG.curatorName} ji (${BOUTIQUE_CONFIG.brandName}), please share availability & details for my shortlisted items:`,
        ...items.map(
            (item, idx) =>
                `${idx + 1}. ${item.name} (${item.id}) — ${item.color} — ${formatInr(item.price)}\n${buildProductPageUrl(item.id, origin)}`
        ),
    ];
    return `https://wa.me/${BOUTIQUE_CONFIG.whatsappDigits}?text=${encodeURIComponent(
        lines.join('\n')
    )}`;
};
