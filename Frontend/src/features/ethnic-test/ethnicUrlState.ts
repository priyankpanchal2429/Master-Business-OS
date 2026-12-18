import {
    ETHNIC_CATEGORIES,
    ETHNIC_COLORS,
    ETHNIC_PRODUCTS,
} from './ethnicCatalog.data';
import type {
    EthnicCategoryId,
    EthnicColorId,
    EthnicSegment,
    EthnicSortOrder,
    EthnicView,
} from './ethnicCatalog.types';

export const ETHNIC_WISHLIST_STORAGE_KEY = 'mangal_deep_saved_v1';

export const DEFAULT_WISHLIST: Record<string, boolean> = {
    'MD-101': true,
    'MD-102': true,
};

export interface EthnicPageState {
    view: EthnicView;
    segment: EthnicSegment;
    category: 'All' | EthnicCategoryId;
    color: EthnicColorId;
    sort: EthnicSortOrder;
    search: string;
    selectedProductId: string;
}

const VALID_CATEGORIES = new Set<string>([
    'All',
    ...ETHNIC_CATEGORIES.map(category => category.id),
]);

const VALID_COLORS = new Set<string>(ETHNIC_COLORS.map(color => color.id));

const VALID_SORTS = new Set<EthnicSortOrder>(['featured', 'price_asc', 'price_desc']);

const VALID_PRODUCT_IDS = new Set<string>(ETHNIC_PRODUCTS.map(product => product.id));

const FALLBACK_PRODUCT_ID = ETHNIC_PRODUCTS[1]?.id || ETHNIC_PRODUCTS[0].id;

/** Parses URL search parameters into a safe, validated initial state for Mangal Deep. */
export const parseEthnicUrlState = (searchString: string): EthnicPageState => {
    const params = new URLSearchParams(searchString);
    const productParam = params.get('product')?.trim() || '';
    const viewParam = params.get('view')?.trim() || '';
    const segmentParam = params.get('segment')?.trim() || '';
    const categoryParam = params.get('category')?.trim() || '';
    const colorParam = params.get('color')?.trim() || '';
    const sortParam = params.get('sort')?.trim() || '';
    const queryParam = params.get('q') || '';

    const segment: EthnicSegment = segmentParam === 'Bridal' ? 'Bridal' : 'All';
    const category: 'All' | EthnicCategoryId = VALID_CATEGORIES.has(categoryParam)
        ? (categoryParam as 'All' | EthnicCategoryId)
        : 'All';
    const color: EthnicColorId = VALID_COLORS.has(colorParam)
        ? (colorParam as EthnicColorId)
        : 'All';
    const sort: EthnicSortOrder = VALID_SORTS.has(sortParam as EthnicSortOrder)
        ? (sortParam as EthnicSortOrder)
        : 'featured';

    if (productParam && VALID_PRODUCT_IDS.has(productParam)) {
        return {
            view: 'detail',
            segment,
            category,
            color,
            sort,
            search: queryParam,
            selectedProductId: productParam,
        };
    }

    const view: EthnicView =
        viewParam === 'catalog' || viewParam === 'saved' ? viewParam : 'home';

    return {
        view,
        segment,
        category,
        color,
        sort,
        search: queryParam,
        selectedProductId: FALLBACK_PRODUCT_ID,
    };
};

/** Serializes the active view and filters into a clean query string for history.replaceState. */
export const buildEthnicUrlSearch = (state: EthnicPageState): string => {
    const params = new URLSearchParams();

    if (state.view === 'detail') {
        params.set('product', state.selectedProductId);
    } else if (state.view === 'saved') {
        params.set('view', 'saved');
    } else if (state.view === 'catalog') {
        params.set('view', 'catalog');
        if (state.category !== 'All') params.set('category', state.category);
        if (state.color !== 'All') params.set('color', state.color);
        if (state.sort !== 'featured') params.set('sort', state.sort);
        if (state.search.trim()) params.set('q', state.search.trim());
    } else if (state.segment !== 'All') {
        params.set('segment', state.segment);
    }

    const encoded = params.toString();
    return encoded ? `?${encoded}` : '';
};

/** Safely reads saved shortlist hearts from localStorage, falling back to default picks. */
export const loadEthnicWishlist = (): Record<string, boolean> => {
    if (typeof window === 'undefined') return { ...DEFAULT_WISHLIST };
    try {
        const raw = window.localStorage.getItem(ETHNIC_WISHLIST_STORAGE_KEY);
        if (!raw) return { ...DEFAULT_WISHLIST };
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
            return { ...DEFAULT_WISHLIST };
        }
        const cleaned: Record<string, boolean> = {};
        for (const [key, value] of Object.entries(parsed)) {
            if (VALID_PRODUCT_IDS.has(key) && typeof value === 'boolean') {
                cleaned[key] = value;
            }
        }
        return cleaned;
    } catch {
        return { ...DEFAULT_WISHLIST };
    }
};

/** Safely persists shortlist hearts to localStorage without breaking private-mode browsing. */
export const saveEthnicWishlist = (wishlist: Record<string, boolean>): void => {
    if (typeof window === 'undefined') return;
    try {
        window.localStorage.setItem(ETHNIC_WISHLIST_STORAGE_KEY, JSON.stringify(wishlist));
    } catch {
        // Ignore storage quota or private-mode security errors
    }
};
