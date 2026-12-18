import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
    ChevronLeft,
    Heart,
    Home,
    LayoutGrid,
    MessageCircle,
    Moon,
    MoreVertical,
    Search,
    SlidersHorizontal,
    Sun,
} from 'lucide-react';
import { useToast } from '../../components/ui/Toast';
import { applyThemePreference, getInitialDarkMode } from '../../utils/theme';
import {
    BOUTIQUE_CONFIG,
    ETHNIC_CATEGORIES,
    ETHNIC_COLORS,
    ETHNIC_OFFERS,
    ETHNIC_PRODUCTS,
} from './ethnicCatalog.data';
import type {
    EthnicCategoryId,
    EthnicColorId,
    EthnicProduct,
    EthnicSegment,
    EthnicSortOrder,
    EthnicView,
} from './ethnicCatalog.types';
import {
    buildProductPageUrl,
    buildShortlistWhatsAppUrl,
    filterAndSortEthnicProducts,
} from './ethnicInquiry.service';
import {
    buildEthnicUrlSearch,
    loadEthnicWishlist,
    parseEthnicUrlState,
    saveEthnicWishlist,
} from './ethnicUrlState';
import { EthnicFilterSheet } from './EthnicFilterSheet';
import { EthnicProductCard } from './EthnicProductCard';
import { EthnicProductDetail } from './EthnicProductDetail';
import './ethnicTokens.css';

/**
 * Isolated test storefront for Mangal Deep traditional wear on /pwa-test.
 * Self-contained inside features/ethnic-test/ & public/ethnic-test/ for clean deletion.
 */
export const MangalDeepTestPage: React.FC = () => {
    const { showToast } = useToast();
    const [isDarkMode, setIsDarkMode] = useState(getInitialDarkMode);

    const initialUrlState = useMemo(
        () =>
            parseEthnicUrlState(
                typeof window !== 'undefined' ? window.location.search : ''
            ),
        []
    );

    const [view, setView] = useState<EthnicView>(initialUrlState.view);
    const [segment, setSegment] = useState<EthnicSegment>(initialUrlState.segment);
    const [category, setCategory] = useState<'All' | EthnicCategoryId>(initialUrlState.category);
    const [color, setColor] = useState<EthnicColorId>(initialUrlState.color);
    const [sort, setSort] = useState<EthnicSortOrder>(initialUrlState.sort);
    const [search, setSearch] = useState(initialUrlState.search);
    const [offerIndex, setOfferIndex] = useState(0);
    const [filterSheetOpen, setFilterSheetOpen] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);
    const [selectedProductId, setSelectedProductId] = useState<string>(
        initialUrlState.selectedProductId
    );
    const [wishlist, setWishlist] = useState<Record<string, boolean>>(loadEthnicWishlist);

    const offerTrackRef = useRef<HTMLDivElement | null>(null);
    const menuWrapRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        applyThemePreference(isDarkMode);
    }, [isDarkMode]);

    useEffect(() => {
        saveEthnicWishlist(wishlist);
    }, [wishlist]);

    useEffect(() => {
        if (typeof window === 'undefined') return;
        const nextSearch = buildEthnicUrlSearch({
            view,
            segment,
            category,
            color,
            sort,
            search,
            selectedProductId,
        });
        const nextUrl = `${window.location.pathname}${nextSearch}${window.location.hash}`;
        const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
        if (nextUrl !== currentUrl) {
            try {
                window.history.replaceState(null, '', nextUrl);
            } catch {
                // Ignore history restrictions in sandboxed environments
            }
        }
    }, [view, segment, category, color, sort, search, selectedProductId]);

    useEffect(() => {
        if (!menuOpen) return;
        const onPointerDown = (e: MouseEvent) => {
            if (menuWrapRef.current && !menuWrapRef.current.contains(e.target as Node)) {
                setMenuOpen(false);
            }
        };
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setMenuOpen(false);
        };
        document.addEventListener('mousedown', onPointerDown);
        window.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('mousedown', onPointerDown);
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [menuOpen]);

    const wishedCount = useMemo(
        () => Object.values(wishlist).filter(Boolean).length,
        [wishlist]
    );

    const savedProducts = useMemo(
        () => ETHNIC_PRODUCTS.filter(product => Boolean(wishlist[product.id])),
        [wishlist]
    );

    const visibleProducts = useMemo(
        () =>
            filterAndSortEthnicProducts({
                products: ETHNIC_PRODUCTS,
                segment,
                category,
                color,
                search,
                sort,
                applySegmentFilter: view === 'home',
            }),
        [segment, category, color, search, sort, view]
    );

    const activeProduct = useMemo(
        () => ETHNIC_PRODUCTS.find(p => p.id === selectedProductId) || ETHNIC_PRODUCTS[0],
        [selectedProductId]
    );

    const hasActiveFilters = color !== 'All' || sort !== 'featured';

    const toggleWish = (productId: string) => {
        setWishlist(prev => {
            const nextVal = !prev[productId];
            showToast(nextVal ? 'Added to Saved shortlist' : 'Removed from Saved', 'info');
            return { ...prev, [productId]: nextVal };
        });
    };

    const openProduct = (productId: string) => {
        setSelectedProductId(productId);
        setView('detail');
        setMenuOpen(false);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const pickCategory = (nextCat: 'All' | EthnicCategoryId) => {
        setCategory(nextCat);
        setView('catalog');
        setMenuOpen(false);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const clearAllFilters = () => {
        setCategory('All');
        setColor('All');
        setSort('featured');
        setSearch('');
    };

    const handleShareProduct = async (product: EthnicProduct) => {
        const productUrl = buildProductPageUrl(product.id);
        if (navigator.share) {
            try {
                await navigator.share({
                    title: `${product.name} — ${BOUTIQUE_CONFIG.brandName}`,
                    text: `${product.name} (${product.color}) — ${BOUTIQUE_CONFIG.brandName}`,
                    url: productUrl,
                });
                return;
            } catch {
                // Fall back to clipboard if native share cancelled/unsupported
            }
        }
        try {
            await navigator.clipboard.writeText(productUrl);
            showToast('Product link copied', 'success');
        } catch {
            showToast('Tap For More Details below', 'info');
        }
    };

    const handleOfferScroll = () => {
        const track = offerTrackRef.current;
        if (!track || !track.firstElementChild) return;
        const firstCard = track.firstElementChild as HTMLElement;
        const step = firstCard.getBoundingClientRect().width + 12;
        if (step <= 0) return;
        const idx = Math.max(
            0,
            Math.min(ETHNIC_OFFERS.length - 1, Math.round(track.scrollLeft / step))
        );
        if (idx !== offerIndex) setOfferIndex(idx);
    };

    const scrollToOffer = (index: number) => {
        const clamped = Math.max(0, Math.min(ETHNIC_OFFERS.length - 1, index));
        setOfferIndex(clamped);
        const track = offerTrackRef.current;
        if (track && track.children[clamped]) {
            (track.children[clamped] as HTMLElement).scrollIntoView({
                behavior: 'smooth',
                inline: 'start',
                block: 'nearest',
            });
        }
    };

    if (view === 'detail') {
        return (
            <div
                className="mangal-theme min-h-[100dvh] font-['DM_Sans',sans-serif]"
                style={{ backgroundColor: 'var(--md-bg)', color: 'var(--md-ink)' }}
            >
                <EthnicProductDetail
                    product={activeProduct}
                    wished={Boolean(wishlist[activeProduct.id])}
                    onBack={() => setView('catalog')}
                    onToggleWish={toggleWish}
                    onShare={handleShareProduct}
                />
            </div>
        );
    }

    return (
        <div
            className="mangal-theme min-h-[100dvh] font-['DM_Sans',sans-serif] pb-24 md:pb-12"
            style={{ backgroundColor: 'var(--md-bg)', color: 'var(--md-ink)' }}
        >
            {/* Header Bar */}
            <header
                className="sticky top-0 z-20 border-b backdrop-blur-md"
                style={{
                    backgroundColor: 'var(--md-surface)',
                    borderColor: 'var(--md-border)',
                }}
            >
                <div className="max-w-5xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3">
                    {view === 'home' ? (
                        <div className="flex flex-col">
                            <span
                                className="text-2xl font-bold leading-none tracking-tight"
                                style={{
                                    fontFamily: "'Playfair Display', Georgia, serif",
                                    color: 'var(--md-crimson-text)',
                                }}
                            >
                                {BOUTIQUE_CONFIG.brandName}
                            </span>
                            <span
                                className="text-[11px] font-bold mt-0.5"
                                style={{ color: 'var(--md-muted)' }}
                            >
                                {BOUTIQUE_CONFIG.tagline}
                            </span>
                        </div>
                    ) : (
                        <div className="flex items-center gap-2 min-w-0">
                            <button
                                type="button"
                                onClick={() => setView('home')}
                                aria-label="Back to Home"
                                className="w-11 h-11 rounded-full border flex items-center justify-center shrink-0 cursor-pointer"
                                style={{
                                    backgroundColor: 'var(--md-surface-soft)',
                                    borderColor: 'var(--md-border)',
                                    color: 'var(--md-ink)',
                                }}
                            >
                                <ChevronLeft size={20} strokeWidth={2.2} aria-hidden="true" />
                            </button>
                            <h1 className="text-base sm:text-lg font-extrabold truncate">
                                {view === 'saved'
                                    ? `Saved Shortlist (${savedProducts.length})`
                                    : category === 'All'
                                    ? 'All Ethnic Collection'
                                    : category}
                            </h1>
                        </div>
                    )}

                    {/* Desktop Quick Navigation */}
                    <nav className="hidden md:flex items-center gap-2" aria-label="Desktop Sections">
                        {(
                            [
                                { id: 'home', label: 'Home' },
                                { id: 'catalog', label: 'Catalog' },
                                { id: 'saved', label: `Saved (${wishedCount})` },
                            ] as const
                        ).map(tab => {
                            const selected = view === tab.id;
                            return (
                                <button
                                    key={tab.id}
                                    type="button"
                                    onClick={() => setView(tab.id)}
                                    aria-pressed={selected}
                                    className="min-h-11 px-4 rounded-full text-sm font-bold cursor-pointer transition-colors"
                                    style={{
                                        backgroundColor: selected
                                            ? 'var(--md-crimson)'
                                            : 'transparent',
                                        color: selected
                                            ? 'var(--md-on-crimson)'
                                            : 'var(--md-muted)',
                                    }}
                                >
                                    {tab.label}
                                </button>
                            );
                        })}
                    </nav>

                    {/* Single Compact Top-Right 3-Dot Menu */}
                    <div ref={menuWrapRef} className="relative shrink-0">
                        <button
                            type="button"
                            onClick={() => setMenuOpen(prev => !prev)}
                            aria-haspopup="menu"
                            aria-expanded={menuOpen}
                            aria-label="Open menu"
                            className="relative w-9 h-9 rounded-full border flex items-center justify-center cursor-pointer"
                            style={{
                                backgroundColor: 'var(--md-surface-soft)',
                                borderColor: 'var(--md-border)',
                                color: 'var(--md-ink)',
                            }}
                        >
                            <MoreVertical size={16} strokeWidth={2.2} aria-hidden="true" />
                            {wishedCount > 0 && (
                                <span
                                    className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full text-[9.5px] font-extrabold flex items-center justify-center"
                                    style={{
                                        backgroundColor: 'var(--md-crimson)',
                                        color: 'var(--md-on-crimson)',
                                    }}
                                >
                                    {wishedCount}
                                </span>
                            )}
                        </button>

                        {menuOpen && (
                            <div
                                role="menu"
                                aria-label="Menu options"
                                className="absolute right-0 mt-1.5 w-max min-w-[126px] rounded-xl border shadow-xl p-1 z-40 space-y-0.5"
                                style={{
                                    backgroundColor: 'var(--md-surface)',
                                    borderColor: 'var(--md-border)',
                                }}
                            >
                                <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                        setView('saved');
                                        setMenuOpen(false);
                                    }}
                                    className="w-full min-h-8 px-2.5 rounded-lg flex items-center justify-between gap-3 text-xs font-bold whitespace-nowrap cursor-pointer hover:opacity-90"
                                    style={{ color: 'var(--md-ink)' }}
                                >
                                    <span className="inline-flex items-center gap-2">
                                        <Heart size={14} strokeWidth={2.1} aria-hidden="true" />
                                        <span>Saved</span>
                                    </span>
                                    {wishedCount > 0 && (
                                        <span
                                            className="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold"
                                            style={{
                                                backgroundColor: 'var(--md-surface-tint)',
                                                color: 'var(--md-crimson-text)',
                                            }}
                                        >
                                            {wishedCount}
                                        </span>
                                    )}
                                </button>

                                <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                        setIsDarkMode(prev => !prev);
                                        setMenuOpen(false);
                                    }}
                                    className="w-full min-h-8 px-2.5 rounded-lg flex items-center gap-2 text-xs font-bold whitespace-nowrap cursor-pointer hover:opacity-90"
                                    style={{ color: 'var(--md-ink)' }}
                                >
                                    {isDarkMode ? (
                                        <Sun size={14} strokeWidth={2.1} aria-hidden="true" />
                                    ) : (
                                        <Moon size={14} strokeWidth={2.1} aria-hidden="true" />
                                    )}
                                    <span>{isDarkMode ? 'Light Mode' : 'Dark Mode'}</span>
                                </button>

                                <a
                                    role="menuitem"
                                    href={buildShortlistWhatsAppUrl(savedProducts)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={() => setMenuOpen(false)}
                                    className="w-full min-h-8 px-2.5 rounded-lg flex items-center gap-2 text-xs font-bold whitespace-nowrap"
                                    style={{ color: 'var(--md-crimson-text)' }}
                                >
                                    <MessageCircle size={14} strokeWidth={2.1} aria-hidden="true" />
                                    <span>Details</span>
                                </a>
                            </div>
                        )}
                    </div>
                </div>
            </header>

            <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-4 space-y-5">
                {view !== 'saved' && (
                    /* Search + Filter Toolbar */
                    <div className="flex items-center gap-2.5">
                        <label
                            className="flex-1 min-h-11 h-11 rounded-full border px-4 flex items-center gap-2.5 cursor-text"
                            style={{
                                backgroundColor: 'var(--md-surface)',
                                borderColor: 'var(--md-border)',
                            }}
                        >
                            <Search
                                size={18}
                                strokeWidth={2.2}
                                style={{ color: 'var(--md-subtle)' }}
                                aria-hidden="true"
                            />
                            <span className="sr-only">Search outfits</span>
                            <input
                                type="search"
                                value={search}
                                onChange={e => {
                                    const nextVal = e.target.value;
                                    setSearch(nextVal);
                                    if (view === 'home' && nextVal.trim().length > 0) {
                                        setCategory('All');
                                        setView('catalog');
                                    }
                                }}
                                placeholder="Search Saree, Chaniya Choli, Blouse, Red..."
                                className="flex-1 min-w-0 bg-transparent outline-0 text-sm font-semibold placeholder:font-medium"
                                style={{ color: 'var(--md-ink)' }}
                            />
                        </label>

                        <button
                            type="button"
                            onClick={() => setFilterSheetOpen(true)}
                            aria-label="Open color and price filters"
                            className="w-11 h-11 rounded-full border flex items-center justify-center shrink-0 cursor-pointer"
                            style={{
                                backgroundColor: hasActiveFilters
                                    ? 'var(--md-crimson)'
                                    : 'var(--md-surface)',
                                borderColor: hasActiveFilters
                                    ? 'var(--md-crimson)'
                                    : 'var(--md-border)',
                                color: hasActiveFilters
                                    ? 'var(--md-on-crimson)'
                                    : 'var(--md-ink)',
                            }}
                        >
                            <SlidersHorizontal size={18} strokeWidth={2.1} aria-hidden="true" />
                        </button>
                    </div>
                )}

                {view === 'home' && (
                    <>
                        {/* Occasion Segment */}
                        <div className="grid grid-cols-2 gap-2.5 max-w-md">
                            {(
                                [
                                    { id: 'All', label: 'All Traditional' },
                                    { id: 'Bridal', label: 'Wedding & Navratri' },
                                ] as const
                            ).map(pill => {
                                const selected = segment === pill.id;
                                return (
                                    <button
                                        key={pill.id}
                                        type="button"
                                        onClick={() => setSegment(pill.id)}
                                        aria-pressed={selected}
                                        className="min-h-11 rounded-xl border text-xs sm:text-sm font-bold cursor-pointer transition-colors"
                                        style={{
                                            backgroundColor: selected
                                                ? 'var(--md-crimson)'
                                                : 'var(--md-surface)',
                                            borderColor: selected
                                                ? 'var(--md-crimson)'
                                                : 'var(--md-border)',
                                            color: selected
                                                ? 'var(--md-on-crimson)'
                                                : 'var(--md-muted)',
                                        }}
                                    >
                                        {pill.label}
                                    </button>
                                );
                            })}
                        </div>

                        {/* Tight Offer Card + Category Pair */}
                        <div className="space-y-2">
                            {/* Swipeable Horizontal Offer Cards Track (Line-by-Line Card Copy) */}
                            <section aria-label="Festive Offers" className="space-y-1">
                                <div
                                    ref={offerTrackRef}
                                    onScroll={handleOfferScroll}
                                    className="flex gap-3 overflow-x-auto snap-x snap-mandatory mangal-scrollbar-none -mx-4 px-4 sm:mx-0 sm:px-0"
                                >
                                    {ETHNIC_OFFERS.map(offer => (
                                        <article
                                            key={offer.id}
                                            className="relative flex-none w-[90%] sm:w-[76%] md:w-[62%] snap-start rounded-3xl overflow-hidden border min-h-[190px] sm:min-h-[230px] flex items-center"
                                            style={{
                                                backgroundColor: 'var(--md-surface-tint)',
                                                borderColor: 'var(--md-border)',
                                            }}
                                        >
                                            <img
                                                src={offer.img}
                                                alt={offer.title}
                                                className="absolute inset-0 w-full h-full object-cover object-right-top"
                                            />
                                            <div
                                                className="absolute inset-0"
                                                aria-hidden="true"
                                                style={{
                                                    background: isDarkMode
                                                        ? 'linear-gradient(90deg, rgba(49, 29, 32, 0.97) 48%, rgba(49, 29, 32, 0.56) 76%, rgba(49, 29, 32, 0.1) 100%)'
                                                        : 'linear-gradient(90deg, rgba(248, 232, 233, 0.98) 48%, rgba(248, 232, 233, 0.45) 76%, rgba(248, 232, 233, 0) 100%)',
                                                }}
                                            />

                                            <div className="relative z-10 p-5 sm:p-7 w-[72%] sm:w-[62%] flex flex-col items-start gap-2">
                                                <span
                                                    className="inline-block px-3 py-1 rounded-full text-[11px] font-extrabold whitespace-nowrap"
                                                    style={{
                                                        backgroundColor: 'var(--md-surface)',
                                                        color: 'var(--md-crimson-text)',
                                                    }}
                                                >
                                                    {offer.pill}
                                                </span>
                                                <h2
                                                    className="text-xl sm:text-2xl font-bold leading-tight"
                                                    style={{
                                                        fontFamily: "'Playfair Display', Georgia, serif",
                                                        color: 'var(--md-ink)',
                                                    }}
                                                >
                                                    {offer.title}
                                                </h2>
                                                <p
                                                    className="text-xs sm:text-sm font-semibold leading-snug"
                                                    style={{ color: 'var(--md-muted)' }}
                                                >
                                                    {offer.subtitle}
                                                </p>
                                                <button
                                                    type="button"
                                                    onClick={() => pickCategory(offer.targetCategory)}
                                                    className="mt-1 min-h-10 px-4 rounded-xl text-xs sm:text-sm font-extrabold cursor-pointer transition-opacity hover:opacity-95"
                                                    style={{
                                                        backgroundColor: 'var(--md-crimson)',
                                                        color: 'var(--md-on-crimson)',
                                                    }}
                                                >
                                                    {offer.ctaLabel}
                                                </button>
                                            </div>
                                        </article>
                                    ))}
                                </div>

                                <div className="flex items-center justify-center gap-0.5">
                                    {ETHNIC_OFFERS.map((offer, idx) => (
                                        <button
                                            key={offer.id}
                                            type="button"
                                            onClick={() => scrollToOffer(idx)}
                                            aria-pressed={offerIndex === idx}
                                            aria-label={`Show offer ${idx + 1}: ${offer.title}`}
                                            className="w-4 h-4 flex items-center justify-center cursor-pointer"
                                        >
                                            <span
                                                className="block h-[5px] rounded-full transition-all"
                                                style={{
                                                    width: offerIndex === idx ? '14px' : '5px',
                                                    backgroundColor: 'var(--md-crimson-text)',
                                                    opacity: offerIndex === idx ? 1 : 0.30,
                                                }}
                                            />
                                        </button>
                                    ))}
                                </div>
                            </section>

                            {/* Circular Categories */}
                            <section aria-label="Categories" className="space-y-1.5">
                                <div className="flex items-center justify-between">
                                    <h2 className="text-base sm:text-lg font-extrabold">Category</h2>
                                    <button
                                        type="button"
                                        onClick={() => pickCategory('All')}
                                        className="min-h-7 px-2 text-xs sm:text-sm font-bold cursor-pointer"
                                        style={{ color: 'var(--md-crimson-text)' }}
                                    >
                                        See all
                                    </button>
                                </div>

                            <div className="flex gap-3.5 overflow-x-auto pb-1 mangal-scrollbar-none">
                                {ETHNIC_CATEGORIES.map(cat => (
                                    <button
                                        key={cat.id}
                                        type="button"
                                        onClick={() => pickCategory(cat.id)}
                                        className="flex flex-col items-center gap-1.5 min-w-[70px] shrink-0 cursor-pointer group"
                                    >
                                        <span
                                            className="w-16 h-16 sm:w-20 sm:h-20 rounded-full overflow-hidden border-2 p-0.5 transition-transform group-hover:scale-[1.03]"
                                            style={{
                                                backgroundColor: 'var(--md-surface-tint)',
                                                borderColor: 'var(--md-border)',
                                            }}
                                        >
                                            <img
                                                src={cat.img}
                                                alt={cat.label}
                                                className="w-full h-full object-cover object-top rounded-full block"
                                            />
                                        </span>
                                        <span className="text-xs font-bold whitespace-nowrap">
                                            {cat.label}
                                        </span>
                                    </button>
                                ))}
                            </div>
                            </section>
                        </div>

                        {/* Trending Now Grid (Full Collection) */}
                        <section aria-label="Trending Collection" className="space-y-3">
                            <div className="flex items-center justify-between">
                                <h2 className="text-base sm:text-lg font-extrabold">Trending Now</h2>
                                <button
                                    type="button"
                                    onClick={() => pickCategory('All')}
                                    className="min-h-10 px-2 text-xs sm:text-sm font-bold cursor-pointer"
                                    style={{ color: 'var(--md-crimson-text)' }}
                                >
                                    View all
                                </button>
                            </div>

                            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
                                {visibleProducts.map(product => (
                                    <EthnicProductCard
                                        key={product.id}
                                        product={product}
                                        wished={Boolean(wishlist[product.id])}
                                        onOpen={openProduct}
                                        onToggleWish={toggleWish}
                                    />
                                ))}
                            </div>
                        </section>
                    </>
                )}

                {view === 'catalog' && (
                    <>
                        {/* Category Pills */}
                        <div className="flex gap-2 overflow-x-auto pb-1 mangal-scrollbar-none">
                            {(['All', ...ETHNIC_CATEGORIES.map(c => c.id)] as const).map(catId => {
                                const selected = category === catId;
                                return (
                                    <button
                                        key={catId}
                                        type="button"
                                        onClick={() => setCategory(catId)}
                                        aria-pressed={selected}
                                        className="min-h-11 px-4 rounded-full border text-xs sm:text-sm font-bold shrink-0 cursor-pointer transition-colors"
                                        style={{
                                            backgroundColor: selected
                                                ? 'var(--md-crimson)'
                                                : 'var(--md-surface)',
                                            borderColor: selected
                                                ? 'var(--md-crimson)'
                                                : 'var(--md-border)',
                                            color: selected
                                                ? 'var(--md-on-crimson)'
                                                : 'var(--md-muted)',
                                        }}
                                    >
                                        {catId}
                                    </button>
                                );
                            })}
                        </div>

                        {/* Color Swatch Filter Strip */}
                        <div className="flex gap-2 overflow-x-auto pb-1 mangal-scrollbar-none">
                            {ETHNIC_COLORS.map(option => {
                                const selected = color === option.id;
                                return (
                                    <button
                                        key={option.id}
                                        type="button"
                                        onClick={() => setColor(option.id)}
                                        aria-pressed={selected}
                                        className="min-h-10 px-3.5 rounded-full border text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                                        style={{
                                            backgroundColor: selected
                                                ? 'var(--md-crimson)'
                                                : 'var(--md-surface-soft)',
                                            borderColor: selected
                                                ? 'var(--md-crimson)'
                                                : 'var(--md-border)',
                                            color: selected
                                                ? 'var(--md-on-crimson)'
                                                : 'var(--md-muted)',
                                        }}
                                    >
                                        {option.hex && (
                                            <span
                                                className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                                                style={{ backgroundColor: option.hex }}
                                                aria-hidden="true"
                                            />
                                        )}
                                        <span>{option.id}</span>
                                    </button>
                                );
                            })}
                        </div>

                        {visibleProducts.length > 0 ? (
                            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
                                {visibleProducts.map(product => (
                                    <EthnicProductCard
                                        key={product.id}
                                        product={product}
                                        wished={Boolean(wishlist[product.id])}
                                        onOpen={openProduct}
                                        onToggleWish={toggleWish}
                                    />
                                ))}
                            </div>
                        ) : (
                            <div
                                className="rounded-3xl border p-8 text-center space-y-3"
                                style={{
                                    backgroundColor: 'var(--md-surface)',
                                    borderColor: 'var(--md-border)',
                                }}
                            >
                                <p className="text-base font-extrabold">
                                    No outfits matched &ldquo;{search}&rdquo;
                                </p>
                                <p className="text-sm" style={{ color: 'var(--md-muted)' }}>
                                    Try searching Saree, Blouse, Chaniya Choli, Maroon, Rani Pink, or Mirror Work.
                                </p>
                                <button
                                    type="button"
                                    onClick={clearAllFilters}
                                    className="min-h-11 px-5 rounded-full text-sm font-bold cursor-pointer"
                                    style={{
                                        backgroundColor: 'var(--md-crimson)',
                                        color: 'var(--md-on-crimson)',
                                    }}
                                >
                                    Show All Outfits
                                </button>
                            </div>
                        )}
                    </>
                )}

                {view === 'saved' && (
                    <section aria-label="Saved Shortlist" className="space-y-5">
                        {savedProducts.length > 0 ? (
                            <>
                                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
                                    {savedProducts.map(product => (
                                        <EthnicProductCard
                                            key={product.id}
                                            product={product}
                                            wished
                                            onOpen={openProduct}
                                            onToggleWish={toggleWish}
                                        />
                                    ))}
                                </div>

                                <div className="max-w-md mx-auto pt-2">
                                    <a
                                        href={buildShortlistWhatsAppUrl(savedProducts)}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="w-full min-h-12 px-6 rounded-full text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-md"
                                        style={{
                                            backgroundColor: 'var(--md-crimson)',
                                            color: 'var(--md-on-crimson)',
                                        }}
                                    >
                                        <MessageCircle size={18} strokeWidth={2.1} aria-hidden="true" />
                                        <span>
                                            Send All {savedProducts.length} for More Details
                                        </span>
                                    </a>
                                </div>
                            </>
                        ) : (
                            <div
                                className="rounded-3xl border p-8 text-center space-y-3"
                                style={{
                                    backgroundColor: 'var(--md-surface)',
                                    borderColor: 'var(--md-border)',
                                }}
                            >
                                <p className="text-base font-extrabold">No saved outfits yet</p>
                                <p className="text-sm" style={{ color: 'var(--md-muted)' }}>
                                    Tap the heart icon on any Saree, Blouse, or Chaniya Choli to shortlist and inquire on WhatsApp.
                                </p>
                                <button
                                    type="button"
                                    onClick={() => pickCategory('All')}
                                    className="min-h-11 px-5 rounded-full text-sm font-bold cursor-pointer"
                                    style={{
                                        backgroundColor: 'var(--md-crimson)',
                                        color: 'var(--md-on-crimson)',
                                    }}
                                >
                                    Browse Catalog
                                </button>
                            </div>
                        )}
                    </section>
                )}
            </main>

            {/* Mobile Floating Pill Bottom Nav */}
            <nav
                aria-label="Mobile Navigation"
                className="md:hidden fixed bottom-[max(12px,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 w-[248px] z-30 h-[50px] rounded-full border shadow-lg px-2 flex items-center justify-between backdrop-blur-md"
                style={{
                    backgroundColor: 'var(--md-surface)',
                    borderColor: 'var(--md-border)',
                }}
            >
                <button
                    type="button"
                    onClick={() => setView('home')}
                    aria-pressed={view === 'home'}
                    aria-label="Home"
                    className="w-11 h-9 rounded-full flex items-center justify-center cursor-pointer transition-colors"
                    style={{
                        backgroundColor: view === 'home' ? 'var(--md-crimson)' : 'transparent',
                        color: view === 'home' ? 'var(--md-on-crimson)' : 'var(--md-muted)',
                    }}
                >
                    <Home size={18} strokeWidth={2.1} aria-hidden="true" />
                </button>

                <button
                    type="button"
                    onClick={() => setView('catalog')}
                    aria-pressed={view === 'catalog'}
                    aria-label="Categories & Catalog"
                    className="w-11 h-9 rounded-full flex items-center justify-center cursor-pointer transition-colors"
                    style={{
                        backgroundColor: view === 'catalog' ? 'var(--md-crimson)' : 'transparent',
                        color: view === 'catalog' ? 'var(--md-on-crimson)' : 'var(--md-muted)',
                    }}
                >
                    <LayoutGrid size={18} strokeWidth={2.1} aria-hidden="true" />
                </button>

                <button
                    type="button"
                    onClick={() => setView('saved')}
                    aria-pressed={view === 'saved'}
                    aria-label={`Saved shortlist (${wishedCount})`}
                    className="w-11 h-9 rounded-full flex items-center justify-center cursor-pointer transition-colors"
                    style={{
                        backgroundColor: view === 'saved' ? 'var(--md-crimson)' : 'transparent',
                        color: view === 'saved' ? 'var(--md-on-crimson)' : 'var(--md-muted)',
                    }}
                >
                    <Heart size={18} strokeWidth={2.1} aria-hidden="true" />
                </button>

                <a
                    href={buildShortlistWhatsAppUrl(savedProducts)}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="For More Details on WhatsApp"
                    className="w-11 h-9 rounded-full flex items-center justify-center"
                    style={{ color: 'var(--md-crimson-text)' }}
                >
                    <MessageCircle size={18} strokeWidth={2.1} aria-hidden="true" />
                </a>
            </nav>

            <EthnicFilterSheet
                open={filterSheetOpen}
                sort={sort}
                color={color}
                onSelectSort={setSort}
                onSelectColor={setColor}
                onApply={() => {
                    setFilterSheetOpen(false);
                    setView('catalog');
                }}
                onClose={() => setFilterSheetOpen(false)}
            />
        </div>
    );
};
