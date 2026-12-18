import React from 'react';
import { Heart } from 'lucide-react';
import type { EthnicProduct } from './ethnicCatalog.types';
import { formatInr } from './ethnicInquiry.service';

interface EthnicProductCardProps {
    product: EthnicProduct;
    wished: boolean;
    onOpen: (productId: string) => void;
    onToggleWish: (productId: string) => void;
}

/**
 * Accessible boutique product card with independent sibling interactive controls
 * (no nested interactive buttons inside clickable containers) and >=44x44px hit areas.
 */
export const EthnicProductCard: React.FC<EthnicProductCardProps> = ({
    product,
    wished,
    onOpen,
    onToggleWish,
}) => {
    return (
        <article
            className="relative flex flex-col rounded-2xl overflow-hidden border transition-shadow duration-200 hover:shadow-md"
            style={{
                backgroundColor: 'var(--md-surface)',
                borderColor: 'var(--md-border)',
                boxShadow: 'var(--md-shadow)',
            }}
        >
            {/* 44x44 accessible tap wrapper around crisp 32x32 visual pill */}
            <button
                type="button"
                onClick={() => onToggleWish(product.id)}
                aria-pressed={wished}
                aria-label={`${wished ? 'Remove' : 'Save'} ${product.name}`}
                className="absolute top-1 right-1 z-10 w-11 h-11 flex items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B1E24] cursor-pointer"
            >
                <span
                    className="w-8 h-8 rounded-full bg-white/95 shadow-xs flex items-center justify-center transition-colors"
                    style={{ color: wished ? '#8B1E24' : '#5C4144' }}
                >
                    <Heart
                        size={16}
                        strokeWidth={2.1}
                        fill={wished ? 'currentColor' : 'none'}
                        aria-hidden="true"
                    />
                </span>
            </button>

            <button
                type="button"
                onClick={() => onOpen(product.id)}
                className="flex flex-col flex-1 w-full text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B1E24]"
            >
                <div
                    className="relative w-full aspect-[3/3.7] overflow-hidden"
                    style={{ backgroundColor: 'var(--md-surface-tint)' }}
                >
                    <img
                        src={product.img}
                        alt={product.name}
                        loading="lazy"
                        className="w-full h-full object-cover object-top block"
                    />
                    {product.badge && (
                        <span
                            className="absolute left-2 bottom-2 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold shadow-2xs"
                            style={{
                                backgroundColor: 'var(--md-surface)',
                                color: 'var(--md-crimson-text)',
                            }}
                        >
                            {product.badge}
                        </span>
                    )}
                </div>

                <div className="p-3 flex flex-col flex-1">
                    <div
                        className="flex items-center gap-1.5 text-xs font-bold mb-1"
                        style={{ color: 'var(--md-muted)' }}
                    >
                        <span
                            className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                            style={{ backgroundColor: product.colorHex }}
                            aria-hidden="true"
                        />
                        <span className="truncate">{product.color}</span>
                    </div>

                    <h4
                        className="text-sm font-normal leading-snug line-clamp-2"
                        style={{ color: 'var(--md-ink)' }}
                    >
                        {product.name}
                    </h4>

                    <div className="mt-auto pt-2 flex items-baseline gap-2 tabular-nums">
                        <span
                            className="text-[15px] font-extrabold"
                            style={{ color: 'var(--md-ink)' }}
                        >
                            {formatInr(product.price)}
                        </span>
                        {product.mrp && (
                            <span
                                className="text-xs font-semibold line-through"
                                style={{ color: 'var(--md-subtle)' }}
                            >
                                {formatInr(product.mrp)}
                            </span>
                        )}
                    </div>
                </div>
            </button>
        </article>
    );
};
