import { describe, expect, it } from 'vitest';
import { BOUTIQUE_CONFIG, ETHNIC_PRODUCTS } from '../ethnicCatalog.data';
import {
    buildShortlistWhatsAppUrl,
    buildSingleProductWhatsAppUrl,
    filterAndSortEthnicProducts,
    formatInr,
    matchesEthnicSearch,
} from '../ethnicInquiry.service';

describe('Mangal Deep ethnicInquiry service', () => {
    it('matches common regional spelling variants cleanly without false positives', () => {
        const sareeMatches = ETHNIC_PRODUCTS.filter(p => matchesEthnicSearch(p, 'Shree'));
        expect(sareeMatches.length).toBeGreaterThan(0);
        expect(sareeMatches.every(p => p.category === 'Saree')).toBe(true);

        const blouseMatches = ETHNIC_PRODUCTS.filter(p => matchesEthnicSearch(p, 'Bluose'));
        expect(blouseMatches.length).toBeGreaterThan(0);
        expect(blouseMatches.every(p => p.category === 'Blouse')).toBe(true);

        const chaniyaMatches = ETHNIC_PRODUCTS.filter(p => matchesEthnicSearch(p, 'chaniya choil'));
        expect(chaniyaMatches.length).toBe(1);
        expect(chaniyaMatches[0].id).toBe('MD-102');
    });

    it('filters by category and color and sorts by price', () => {
        const ascending = filterAndSortEthnicProducts({
            products: ETHNIC_PRODUCTS,
            segment: 'All',
            category: 'All',
            color: 'Maroon',
            search: '',
            sort: 'price_asc',
            applySegmentFilter: false,
        });
        expect(ascending.map(p => p.id)).toEqual(['MD-103', 'MD-107']);
        expect(ascending[0].price).toBeLessThan(ascending[1].price);
    });

    it('builds pre-filled WhatsApp inquiry links for +918155899991 Ankit Patel', () => {
        const product = ETHNIC_PRODUCTS[1]; // Navratri Mirror Chaniya Choli
        const url = buildSingleProductWhatsAppUrl(product, 'M');
        expect(url.startsWith(`https://wa.me/${BOUTIQUE_CONFIG.whatsappDigits}?text=`)).toBe(true);

        const decoded = decodeURIComponent(url.split('text=')[1]);
        expect(decoded).toContain('Ankit Patel');
        expect(decoded).toContain('Mangal Deep');
        expect(decoded).toContain('Navratri Mirror Chaniya Choli');
        expect(decoded).toContain('Size / Fit: M');
        expect(decoded).toContain(formatInr(product.price));

        const shortlistUrl = buildShortlistWhatsAppUrl(ETHNIC_PRODUCTS.slice(0, 2));
        const decodedShortlist = decodeURIComponent(shortlistUrl.split('text=')[1]);
        expect(decodedShortlist).toContain('MD-101');
        expect(decodedShortlist).toContain('MD-102');
    });

    it('provides multi-angle gallery slides for every product', () => {
        expect(ETHNIC_PRODUCTS.length).toBe(8);
        expect(ETHNIC_PRODUCTS.every(p => p.gallery.length >= 2)).toBe(true);
    });
});
