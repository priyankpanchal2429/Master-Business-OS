import React from 'react';
import { motion } from 'framer-motion';

interface MagnifyingAvatarProps {
    src?: string;
    alt?: string;
    fallback: string;
    className?: string; // Allow passing extra classes like border/shadow
    size?: number; // Base size in px (default 48 - w-12)
    shape?: 'circle' | 'square';
}

export const MagnifyingAvatar: React.FC<MagnifyingAvatarProps> = ({
    src,
    alt,
    fallback,
    className = "",
    size = 48,
    shape = 'circle'
}) => {
    // We use basic hover scaling for a single item "Apple Dock" feel when grid-based
    // For a true "row" dock, we'd need mouseX relative to the row, but for a grid,
    // a spring-y scale up is the requested "hover effect".

    const radiusClass = shape === 'circle' ? 'rounded-full' : 'rounded-2xl';

    return (
        <motion.div
            className={`relative flex-shrink-0 cursor-pointer z-0 hover:z-50 ${className}`}
            style={{
                width: size,
                height: size
            }}
            whileHover={{ scale: 1.5 }} // The "Magnification"
            transition={{ type: "spring", stiffness: 300, damping: 20, mass: 0.8 }}
        >
            <div className={`w-full h-full ${radiusClass} flex items-center justify-center overflow-hidden bg-slate-700 shadow-lg border-2 border-white/10`}>
                {src ? (
                    <img src={src} alt={alt} loading="lazy" className="w-full h-full object-cover" />
                ) : (
                    <span className="text-sm font-bold text-slate-400">
                        {fallback}
                    </span>
                )}
            </div>

            {/* Optional Gloss/Reflection for extra "Glass" feel if desired, 
                but keeping it simple for now to match the "Apple Dock" icon style */}
        </motion.div>
    );
};
