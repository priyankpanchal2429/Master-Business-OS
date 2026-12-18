import { describe, expect, it } from 'vitest';
import { BOUTIQUE_CONFIG, ETHNIC_PRODUCTS } from '../ethnicCatalog.data';
import {
    buildProductPageUrl,
    buildShortlistWhatsAppUrl,
    buildSingleProductWhatsAppUrl,
    filterAndSortEthnicProducts,
    formatInr,
    matchesEthnicSearch,
} from '../ethnicInquiry.service';
import {
    buildEthnicUrlSearch,
    parseEthnicUrlState,
} from '../ethnicUrlState';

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
        const origin = 'https://master-business-os.vercel.app';
        const url = buildSingleProductWhatsAppUrl(product, 'M', origin);
        expect(url.startsWith(`https://wa.me/${BOUTIQUE_CONFIG.whatsappDigits}?text=`)).toBe(true);

        const decoded = decodeURIComponent(url.split('text=')[1]);
        expect(decoded).toContain('Ankit Patel');
        expect(decoded).toContain('Mangal Deep');
        expect(decoded).toContain('Navratri Mirror Chaniya Choli');
        expect(decoded).toContain('Size / Fit: M');
        expect(decoded).toContain(formatInr(product.price));
        expect(decoded).toContain(buildProductPageUrl(product.id, origin));

        const shortlistUrl = buildShortlistWhatsAppUrl(ETHNIC_PRODUCTS.slice(0, 2), origin);
        const decodedShortlist = decodeURIComponent(shortlistUrl.split('text=')[1]);
        expect(decodedShortlist).toContain('MD-101');
        expect(decodedShortlist).toContain('MD-102');
        expect(decodedShortlist).toContain(`${origin}/pwa-test?product=MD-101`);
        expect(decodedShortlist).toContain(`${origin}/pwa-test?product=MD-102`);
    });

    it('provides multi-angle gallery slides for every product', () => {
        expect(ETHNIC_PRODUCTS.length).toBe(8);
        expect(ETHNIC_PRODUCTS.every(p => p.gallery.length >= 2)).toBe(true);
    });

    it('round-trips refresh-safe URL state and handles invalid params gracefully', () => {
        const detailState = parseEthnicUrlState('?product=MD-102');
        expect(detailState.view).toBe('detail');
        expect(detailState.selectedProductId).toBe('MD-102');
        expect(buildEthnicUrlSearch(detailState)).toBe('?product=MD-102');

        const catalogState = parseEthnicUrlState(
            '?view=catalog&category=Saree&color=Maroon&sort=price_asc&q=silk'
        );
        expect(catalogState.view).toBe('catalog');
        expect(catalogState.category).toBe('Saree');
        expect(catalogState.color).toBe('Maroon');
        expect(catalogState.sort).toBe('price_asc');
        expect(catalogState.search).toBe('silk');
        expect(buildEthnicUrlSearch(catalogState)).toBe(
            '?view=catalog&category=Saree&color=Maroon&sort=price_asc&q=silk'
        );

        const savedState = parseEthnicUrlState('?view=saved');
        expect(savedState.view).toBe('saved');
        expect(buildEthnicUrlSearch(savedState)).toBe('?view=saved');

        const invalid = parseEthnicUrlState('?product=DOES-NOT-EXIST&category=Bogus&sort=weird');
        expect(invalid.view).toBe('home');
        expect(invalid.category).toBe('All');
        expect(invalid.sort).toBe('featured');
    });
});
