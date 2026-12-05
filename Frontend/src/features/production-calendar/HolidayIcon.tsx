import React from 'react';

export type HolidayIconKey =
    | 'christmas_tree'
    | 'cross'
    | 'tricolor_emblem'
    | 'kite'
    | 'holi_palette'
    | 'rakhi_ribbon'
    | 'diya_lamp'
    | 'dussehra_bow'
    | 'crescent_moon'
    | 'flute_feather'
    | 'ganesh_lotus'
    | 'temple_arch'
    | 'gujarat_spark'
    | 'factory'
    | 'celebration';

interface HolidayIconProps {
    iconKey: HolidayIconKey;
    className?: string;
}

/**
 * Custom crisp SVG icons matched to Indian National, Gujarat Public, and Custom Factory holidays.
 */
export const HolidayIcon: React.FC<HolidayIconProps> = ({ iconKey, className = 'w-5 h-5' }) => {
    switch (iconKey) {
        case 'christmas_tree':
            return (
                <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
                    <path d="M12 2.5L13.1 4.8L15.6 5.1L13.7 6.8L14.2 9.3L12 8.1L9.8 9.3L10.3 6.8L8.4 5.1L10.9 4.8L12 2.5Z" fill="#EF4444" />
                    <path d="M12 6.5L17.5 13H14.5L19 18.5H5L9.5 13H6.5L12 6.5Z" fill="#15803D" />
                    <circle cx="10" cy="14.5" r="1.1" fill="#EF4444" />
                    <circle cx="14.2" cy="16" r="1.1" fill="#FBBF24" />
                    <rect x="10.5" y="18.5" width="3" height="3.2" rx="0.6" fill="#92400E" />
                </svg>
            );

        case 'tricolor_emblem':
            return (
                <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
                    <rect x="3" y="4" width="18" height="5.3" rx="1.5" fill="#F97316" />
                    <rect x="3" y="9.3" width="18" height="5.4" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="0.6" />
                    <rect x="3" y="14.7" width="18" height="5.3" rx="1.5" fill="#16A34A" />
                    <circle cx="12" cy="12" r="2.2" stroke="#1D4ED8" strokeWidth="1.2" />
                    <circle cx="12" cy="12" r="0.7" fill="#1D4ED8" />
                </svg>
            );

        case 'kite':
            return (
                <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
                    <path d="M12 2.5L20 10L12 18L4 10L12 2.5Z" fill="#0284C7" />
                    <path d="M12 2.5L20 10L12 10V2.5Z" fill="#38BDF8" />
                    <path d="M12 2.5V18M4 10H20" stroke="#E0F2FE" strokeWidth="1.1" />
                    <path d="M12 18C12 20 14.5 20.5 16 22" stroke="#F59E0B" strokeWidth="1.6" strokeLinecap="round" />
                </svg>
            );

        case 'holi_palette':
            return (
                <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
                    <circle cx="8.5" cy="9" r="4.2" fill="#EC4899" fillOpacity="0.9" />
                    <circle cx="15.5" cy="9.5" r="4" fill="#F59E0B" fillOpacity="0.9" />
                    <circle cx="11.5" cy="15.5" r="4.2" fill="#8B5CF6" fillOpacity="0.9" />
                    <circle cx="17.5" cy="16" r="2" fill="#06B6D4" />
                </svg>
            );

        case 'rakhi_ribbon':
            return (
                <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
                    <path d="M3 12H21" stroke="#F59E0B" strokeWidth="2.2" strokeLinecap="round" />
                    <circle cx="12" cy="12" r="5" fill="#E11D48" />
                    <circle cx="12" cy="12" r="2.3" fill="#FDE047" />
                </svg>
            );

        case 'diya_lamp':
            return (
                <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
                    <path d="M12 3.5C12 3.5 15 7.2 15 9.6C15 11.4 13.7 12.8 12 12.8C10.3 12.8 9 11.4 9 9.6C9 7.2 12 3.5 12 3.5Z" fill="#F59E0B" />
                    <path d="M12 6.8C12 6.8 13.4 8.6 13.4 9.9C13.4 10.7 12.8 11.4 12 11.4C11.2 11.4 10.6 10.7 10.6 9.9C10.6 8.6 12 6.8 12 6.8Z" fill="#FEF08A" />
                    <path d="M4.5 14H19.5C19 18 16 20.2 12 20.2C8 20.2 5 18 4.5 14Z" fill="#C2410C" />
                </svg>
            );

        case 'dussehra_bow':
            return (
                <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
                    <path d="M6 4C11 7 11 17 6 20" stroke="#EA580C" strokeWidth="2.2" strokeLinecap="round" />
                    <path d="M6 4L6 20" stroke="#94A3B8" strokeWidth="1.2" />
                    <path d="M4 12H19M19 12L15.8 9.2M19 12L15.8 14.8" stroke="#D97706" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
            );

        case 'crescent_moon':
            return (
                <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
                    <path d="M15.5 4.2A8.2 8.2 0 1 0 19.8 16.5A6.5 6.5 0 0 1 15.5 4.2Z" fill="#0D9488" />
                    <path d="M17.5 6L18.2 7.6L19.9 7.8L18.6 8.9L19 10.6L17.5 9.7L16 10.6L16.4 8.9L15.1 7.8L16.8 7.6L17.5 6Z" fill="#F59E0B" />
                </svg>
            );

        case 'flute_feather':
            return (
                <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
                    <ellipse cx="15" cy="7.5" rx="4.5" ry="3.2" transform="rotate(-25 15 7.5)" fill="#0284C7" />
                    <circle cx="15" cy="7.5" r="1.7" fill="#312E81" />
                    <path d="M4 18.5L18.5 11.5" stroke="#D97706" strokeWidth="2.4" strokeLinecap="round" />
                    <circle cx="8.2" cy="16.5" r="0.7" fill="#FEF3C7" />
                    <circle cx="11" cy="15.1" r="0.7" fill="#FEF3C7" />
                    <circle cx="13.8" cy="13.8" r="0.7" fill="#FEF3C7" />
                </svg>
            );

        case 'ganesh_lotus':
            return (
                <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
                    <path d="M12 4.5C14.2 7.5 14.5 10.5 12 13.5C9.5 10.5 9.8 7.5 12 4.5Z" fill="#9333EA" />
                    <path d="M12 13.5C8 12.5 5.5 10 5 7C7.5 7 9.8 9.2 12 13.5Z" fill="#C084FC" />
                    <path d="M12 13.5C16 12.5 18.5 10 19 7C16.5 7 14.2 9.2 12 13.5Z" fill="#C084FC" />
                    <path d="M4.5 16.5C7 14.5 17 14.5 19.5 16.5C17 18.8 7 18.8 4.5 16.5Z" fill="#EA580C" />
                </svg>
            );

        case 'temple_arch':
            return (
                <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
                    <path d="M12 3V5.5" stroke="#D97706" strokeWidth="2" strokeLinecap="round" />
                    <path d="M7 11C7 8 9.2 5.5 12 5.5C14.8 5.5 17 8 17 11H7Z" fill="#7C3AED" />
                    <rect x="5" y="11" width="14" height="8" rx="1.2" fill="#8B5CF6" />
                    <path d="M10.2 19V14.5C10.2 13.5 13.8 13.5 13.8 14.5V19H10.2Z" fill="#FDE68A" />
                </svg>
            );

        case 'gujarat_spark':
            return (
                <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
                    <path d="M12 3L14.2 9.8L21 12L14.2 14.2L12 21L9.8 14.2L3 12L9.8 9.8L12 3Z" fill="#7C3AED" />
                    <circle cx="12" cy="12" r="2.2" fill="#FBBF24" />
                </svg>
            );

        case 'cross':
            return (
                <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
                    <rect x="10.2" y="3.5" width="3.6" height="17" rx="1.2" fill="#4F46E5" />
                    <rect x="6" y="7.5" width="12" height="3.6" rx="1.2" fill="#6366F1" />
                </svg>
            );

        case 'factory':
            return (
                <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
                    <path d="M3 20V10L9 13V10L15 13V5H20V20H3Z" fill="#0D9488" />
                    <rect x="6.5" y="15" width="2.2" height="2.2" rx="0.4" fill="#CCFBF1" />
                    <rect x="11" y="15" width="2.2" height="2.2" rx="0.4" fill="#CCFBF1" />
                    <rect x="15.5" y="15" width="2.2" height="2.2" rx="0.4" fill="#CCFBF1" />
                </svg>
            );

        default:
            return (
                <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
                    <rect x="4" y="5" width="16" height="15" rx="3" stroke="#059669" strokeWidth="2" />
                    <path d="M4 10H20" stroke="#059669" strokeWidth="2" />
                    <circle cx="12" cy="15" r="2" fill="#10B981" />
                </svg>
            );
    }
};
