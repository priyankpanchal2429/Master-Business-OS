/**
 * Strongly typed domain contracts for the isolated Mangal Deep boutique test module.
 * All code in features/ethnic-test/ is self-contained and safe to delete after testing.
 */

export type EthnicCategoryId =
    | 'Saree'
    | 'Chaniya Choli'
    | 'Blouse'
    | 'Kurti Set'
    | 'Dupatta';

export type EthnicColorId =
    | 'All'
    | 'Crimson Red'
    | 'Maroon'
    | 'Rani Pink'
    | 'Emerald'
    | 'Wine';

export type EthnicOccasion = 'Wedding' | 'Navratri' | 'Festive';

export type EthnicView = 'home' | 'catalog' | 'detail' | 'saved';

export type EthnicSegment = 'All' | 'Bridal';

export type EthnicSortOrder = 'featured' | 'price_asc' | 'price_desc';

export interface EthnicCategory {
    id: EthnicCategoryId;
    label: string;
    img: string;
}

export interface EthnicColorOption {
    id: EthnicColorId;
    hex: string | null;
}

export interface EthnicOfferSlide {
    id: string;
    pill: string;
    title: string;
    subtitle: string;
    ctaLabel: string;
    targetCategory: 'All' | EthnicCategoryId;
    img: string;
}

export interface EthnicProductGallerySlide {
    label: string;
    img: string;
    objectPosition?: string;
    zoom?: number;
}

export interface EthnicProduct {
    id: string;
    name: string;
    category: EthnicCategoryId;
    occasion: EthnicOccasion;
    color: Exclude<EthnicColorId, 'All'>;
    colorHex: string;
    price: number;
    mrp: number | null;
    badge: string;
    fabric: string;
    work: string;
    sizes: string[];
    img: string;
    gallery: EthnicProductGallerySlide[];
    description: string;
}
