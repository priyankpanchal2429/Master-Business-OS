import React, { useEffect, useState } from 'react';
import { ChevronLeft, Heart, MessageCircle, Share2 } from 'lucide-react';
import { BOUTIQUE_CONFIG } from './ethnicCatalog.data';
import type { EthnicProduct } from './ethnicCatalog.types';
import { buildSingleProductWhatsAppUrl, formatInr } from './ethnicInquiry.service';

interface EthnicProductDetailProps {
    product: EthnicProduct;
    wished: boolean;
    onBack: () => void;
    onToggleWish: (productId: string) => void;
    onShare: (product: EthnicProduct) => void;
}

/**
 * Product detail screen for inquiry-only browsing.
 * Adapts cleanly from mobile app sheet to side-by-side layout on md+ viewports.
 */
export const EthnicProductDetail: React.FC<EthnicProductDetailProps> = ({
    product,
    wished,
    onBack,
    onToggleWish,
    onShare,
}) => {
    const [selectedSize, setSelectedSize] = useState<string>(product.sizes[0]);

    useEffect(() => {
        setSelectedSize(product.sizes[0]);
    }, [product]);

    const whatsappHref = buildSingleProductWhatsAppUrl(product, selectedSize);

    return (
        <div className="pb-24 md:pb-10">
            {/* Mobile top bar overlaid cleanly on portrait image */}
            <div className="max-w-4xl mx-auto md:px-6 md:pt-6">
                <div className="grid grid-cols-1 md:grid-cols-2 md:gap-8 items-start">
                    {/* Photo Frame */}
                    <div
                        className="relative aspect-[3/3.6] md:rounded-3xl overflow-hidden border-b md:border"
                        style={{
                            backgroundColor: 'var(--md-surface-tint)',
                            borderColor: 'var(--md-border)',
                        }}
                    >
                        <img
                            src={product.img}
                            alt={product.name}
                            className="w-full h-full object-cover object-top block"
                        />

                        <div className="absolute top-3 left-3 right-3 flex items-center justify-between">
                            <button
                                type="button"
                                onClick={onBack}
                                aria-label="Back to catalog"
                                className="w-11 h-11 rounded-full bg-white/95 text-[#1f1113] shadow-sm flex items-center justify-center cursor-pointer"
                            >
                                <ChevronLeft size={20} strokeWidth={2.2} aria-hidden="true" />
                            </button>

                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => onShare(product)}
                                    aria-label={`Share ${product.name}`}
                                    className="w-11 h-11 rounded-full bg-white/95 text-[#1f1113] shadow-sm flex items-center justify-center cursor-pointer"
                                >
                                    <Share2 size={18} strokeWidth={2.1} aria-hidden="true" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => onToggleWish(product.id)}
                                    aria-pressed={wished}
                                    aria-label={`${wished ? 'Remove' : 'Save'} ${product.name}`}
                                    className="w-11 h-11 rounded-full bg-white/95 shadow-sm flex items-center justify-center cursor-pointer"
                                    style={{ color: wished ? '#8B1E24' : '#1f1113' }}
                                >
                                    <Heart
                                        size={18}
                                        strokeWidth={2.1}
                                        fill={wished ? 'currentColor' : 'none'}
                                        aria-hidden="true"
                                    />
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Product Info Sheet */}
                    <div
                        className="relative -mt-6 md:mt-0 rounded-t-3xl md:rounded-3xl p-5 sm:p-6 md:border space-y-5"
                        style={{
                            backgroundColor: 'var(--md-surface)',
                            borderColor: 'var(--md-border)',
                        }}
                    >
                        <div className="space-y-1.5">
                            <div
                                className="flex items-center justify-between text-xs font-extrabold"
                                style={{ color: 'var(--md-crimson-text)' }}
                            >
                                <span>
                                    {product.category} · {product.occasion}
                                </span>
                                <span>{product.color}</span>
                            </div>

                            <div className="flex items-start justify-between gap-4">
                                <h1
                                    className="text-xl sm:text-2xl font-extrabold leading-tight"
                                    style={{ color: 'var(--md-ink)' }}
                                >
                                    {product.name}
                                </h1>
                                <div className="text-right shrink-0 tabular-nums">
                                    {product.mrp && (
                                        <span
                                            className="block text-xs font-semibold line-through"
                                            style={{ color: 'var(--md-subtle)' }}
                                        >
                                            {formatInr(product.mrp)}
                                        </span>
                                    )}
                                    <span
                                        className="text-xl font-extrabold"
                                        style={{ color: 'var(--md-crimson-text)' }}
                                    >
                                        {formatInr(product.price)}
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div>
                            <p
                                className="text-xs font-extrabold uppercase tracking-wider mb-2"
                                style={{ color: 'var(--md-muted)' }}
                            >
                                Select Size / Fit
                            </p>
                            <div className="flex flex-wrap gap-2">
                                {product.sizes.map(size => {
                                    const selected = selectedSize === size;
                                    return (
                                        <button
                                            key={size}
                                            type="button"
                                            onClick={() => setSelectedSize(size)}
                                            aria-pressed={selected}
                                            className="min-w-11 min-h-11 px-3.5 rounded-xl border text-xs sm:text-sm font-bold cursor-pointer transition-colors"
                                            style={{
                                                backgroundColor: selected
                                                    ? 'var(--md-crimson)'
                                                    : 'var(--md-surface-soft)',
                                                borderColor: selected
                                                    ? 'var(--md-crimson)'
                                                    : 'var(--md-border)',
                                                color: selected
                                                    ? 'var(--md-on-crimson)'
                                                    : 'var(--md-ink)',
                                            }}
                                        >
                                            {size}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <dl
                            className="grid grid-cols-2 gap-3 rounded-2xl p-4 border text-xs sm:text-sm"
                            style={{
                                backgroundColor: 'var(--md-surface-soft)',
                                borderColor: 'var(--md-border)',
                            }}
                        >
                            <div>
                                <dt
                                    className="text-[11px] font-bold uppercase"
                                    style={{ color: 'var(--md-subtle)' }}
                                >
                                    Fabric
                                </dt>
                                <dd className="font-bold mt-0.5">{product.fabric}</dd>
                            </div>
                            <div>
                                <dt
                                    className="text-[11px] font-bold uppercase"
                                    style={{ color: 'var(--md-subtle)' }}
                                >
                                    Work
                                </dt>
                                <dd className="font-bold mt-0.5">{product.work}</dd>
                            </div>
                            <div>
                                <dt
                                    className="text-[11px] font-bold uppercase"
                                    style={{ color: 'var(--md-subtle)' }}
                                >
                                    Color
                                </dt>
                                <dd className="font-bold mt-0.5">{product.color}</dd>
                            </div>
                            <div>
                                <dt
                                    className="text-[11px] font-bold uppercase"
                                    style={{ color: 'var(--md-subtle)' }}
                                >
                                    Code
                                </dt>
                                <dd className="font-bold mt-0.5">{product.id}</dd>
                            </div>
                        </dl>

                        <p
                            className="text-sm leading-relaxed"
                            style={{ color: 'var(--md-muted)' }}
                        >
                            {product.description}
                        </p>

                        <div
                            className="rounded-xl p-3 border text-xs font-bold leading-relaxed"
                            style={{
                                backgroundColor: 'var(--md-surface-tint)',
                                borderColor: 'var(--md-border)',
                                color: 'var(--md-crimson-text)',
                            }}
                        >
                            Inquiry Only: Online checkout is disabled. Send this outfit directly on WhatsApp to {BOUTIQUE_CONFIG.curatorName} ({BOUTIQUE_CONFIG.whatsappDisplay}) to confirm stock and rate.
                        </div>

                        {/* Desktop inline action bar */}
                        <div className="hidden md:flex items-center gap-3 pt-1">
                            <button
                                type="button"
                                onClick={() => onToggleWish(product.id)}
                                aria-pressed={wished}
                                className="min-h-12 px-5 rounded-full border text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer"
                                style={{
                                    backgroundColor: 'var(--md-surface-soft)',
                                    borderColor: 'var(--md-border)',
                                    color: 'var(--md-ink)',
                                }}
                            >
                                <Heart
                                    size={17}
                                    strokeWidth={2.1}
                                    fill={wished ? 'currentColor' : 'none'}
                                    aria-hidden="true"
                                />
                                <span>{wished ? 'Saved' : 'Save'}</span>
                            </button>

                            <a
                                href={whatsappHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex-1 min-h-12 px-5 rounded-full text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-md transition-opacity hover:opacity-95"
                                style={{
                                    backgroundColor: 'var(--md-crimson)',
                                    color: 'var(--md-on-crimson)',
                                }}
                            >
                                <MessageCircle size={18} strokeWidth={2.1} aria-hidden="true" />
                                <span>WhatsApp {BOUTIQUE_CONFIG.curatorName}</span>
                            </a>
                        </div>
                    </div>
                </div>
            </div>

            {/* Mobile sticky bottom WhatsApp inquiry bar */}
            <div
                className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t px-4 py-3 pb-[max(14px,env(safe-area-inset-bottom))] flex items-center gap-2.5 backdrop-blur-md"
                style={{
                    backgroundColor: 'var(--md-surface)',
                    borderColor: 'var(--md-border)',
                }}
            >
                <button
                    type="button"
                    onClick={() => onToggleWish(product.id)}
                    aria-pressed={wished}
                    className="min-h-12 px-4 rounded-full border text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                    style={{
                        backgroundColor: 'var(--md-surface-soft)',
                        borderColor: 'var(--md-border)',
                        color: 'var(--md-ink)',
                    }}
                >
                    <Heart
                        size={17}
                        strokeWidth={2.1}
                        fill={wished ? 'currentColor' : 'none'}
                        aria-hidden="true"
                    />
                    <span>{wished ? 'Saved' : 'Save'}</span>
                </button>

                <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 min-h-12 px-4 rounded-full text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-md"
                    style={{
                        backgroundColor: 'var(--md-crimson)',
                        color: 'var(--md-on-crimson)',
                    }}
                >
                    <MessageCircle size={18} strokeWidth={2.1} aria-hidden="true" />
                    <span>WhatsApp {BOUTIQUE_CONFIG.curatorName}</span>
                </a>
            </div>
        </div>
    );
};
