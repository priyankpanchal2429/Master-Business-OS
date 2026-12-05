import React from 'react';
import type { WeatherIconKind } from './weather.service';

interface WeatherAnimatedIconProps {
    kind: WeatherIconKind;
    className?: string;
}

/**
 * Custom crisp SVG weather emblems with subtle GPU-only micro-animations matched to
 * the live condition. Animations automatically disable under prefers-reduced-motion.
 */
export const WeatherAnimatedIcon: React.FC<WeatherAnimatedIconProps> = ({
    kind,
    className = 'w-6 h-6'
}) => {
    switch (kind) {
        case 'sun':
            return (
                <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
                    <g className="weather-anim-sun-rays" style={{ transformOrigin: '14px 14px' }}>
                        <line x1="14" y1="2.2" x2="14" y2="5" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" />
                        <line x1="14" y1="23" x2="14" y2="25.8" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" />
                        <line x1="2.2" y1="14" x2="5" y2="14" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" />
                        <line x1="23" y1="14" x2="25.8" y2="14" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" />
                        <line x1="5.7" y1="5.7" x2="7.7" y2="7.7" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" />
                        <line x1="20.3" y1="20.3" x2="22.3" y2="22.3" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" />
                        <line x1="22.3" y1="5.7" x2="20.3" y2="7.7" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" />
                        <line x1="7.7" y1="20.3" x2="5.7" y2="22.3" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" />
                    </g>
                    <circle cx="14" cy="14" r="5.5" fill="#FBBF24" stroke="#F59E0B" strokeWidth="1.2" />
                </svg>
            );

        case 'moon':
            return (
                <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
                    <path
                        d="M19.8 16.9A7.2 7.2 0 0 1 11.1 8.2a7.4 7.4 0 0 1 .5-2.6A7.6 7.6 0 1 0 22.4 16.4a7.2 7.2 0 0 1-2.6.5Z"
                        fill="#818CF8"
                        stroke="#6366F1"
                        strokeWidth="1.2"
                        strokeLinejoin="round"
                    />
                    <circle cx="20.5" cy="7.5" r="1.3" fill="#FBBF24" className="weather-anim-twinkle" />
                    <circle cx="23.2" cy="11.2" r="0.9" fill="#FCD34D" className="weather-anim-twinkle-delay" />
                </svg>
            );

        case 'partly_cloudy':
            return (
                <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
                    <g className="weather-anim-sun-rays" style={{ transformOrigin: '10px 10px' }}>
                        <line x1="10" y1="3" x2="10" y2="4.8" stroke="#F59E0B" strokeWidth="1.7" strokeLinecap="round" />
                        <line x1="3" y1="10" x2="4.8" y2="10" stroke="#F59E0B" strokeWidth="1.7" strokeLinecap="round" />
                        <line x1="5.1" y1="5.1" x2="6.4" y2="6.4" stroke="#F59E0B" strokeWidth="1.7" strokeLinecap="round" />
                        <line x1="14.9" y1="5.1" x2="13.6" y2="6.4" stroke="#F59E0B" strokeWidth="1.7" strokeLinecap="round" />
                    </g>
                    <circle cx="10" cy="10" r="3.8" fill="#FBBF24" />
                    <path
                        className="weather-anim-cloud-drift"
                        d="M9.5 21.5h10.2a4 4 0 0 0 .4-7.98A5.2 5.2 0 0 0 9.9 12a4.3 4.3 0 0 0-.4 9.5Z"
                        fill="#E2E8F0"
                        stroke="#94A3B8"
                        strokeWidth="1.2"
                    />
                </svg>
            );

        case 'partly_cloudy_night':
            return (
                <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
                    <path
                        d="M12.6 12.2A4.6 4.6 0 0 1 7.1 6.7a4.7 4.7 0 0 1 .3-1.6A4.9 4.9 0 1 0 14.3 12a4.6 4.6 0 0 1-1.7.2Z"
                        fill="#818CF8"
                    />
                    <path
                        className="weather-anim-cloud-drift"
                        d="M9.5 21.5h10.2a4 4 0 0 0 .4-7.98A5.2 5.2 0 0 0 9.9 12a4.3 4.3 0 0 0-.4 9.5Z"
                        fill="#CBD5E1"
                        stroke="#64748B"
                        strokeWidth="1.2"
                    />
                </svg>
            );

        case 'rain':
            return (
                <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
                    <path
                        className="weather-anim-cloud-drift"
                        d="M7.5 17.2h12.2a4.1 4.1 0 0 0 .4-8.18 5.5 5.5 0 0 0-10.7-1.2A4.4 4.4 0 0 0 7.5 17.2Z"
                        fill="#CBD5E1"
                        stroke="#64748B"
                        strokeWidth="1.2"
                    />
                    <line x1="9.5" y1="19.5" x2="8.4" y2="23.5" stroke="#3B82F6" strokeWidth="1.8" strokeLinecap="round" className="weather-anim-rain-1" />
                    <line x1="14.2" y1="19.5" x2="13.1" y2="23.5" stroke="#3B82F6" strokeWidth="1.8" strokeLinecap="round" className="weather-anim-rain-2" />
                    <line x1="18.8" y1="19.5" x2="17.7" y2="23.5" stroke="#3B82F6" strokeWidth="1.8" strokeLinecap="round" className="weather-anim-rain-3" />
                </svg>
            );

        case 'storm':
            return (
                <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
                    <path
                        className="weather-anim-cloud-drift"
                        d="M7.5 17h12.2a4.1 4.1 0 0 0 .4-8.18 5.5 5.5 0 0 0-10.7-1.2A4.4 4.4 0 0 0 7.5 17Z"
                        fill="#94A3B8"
                        stroke="#475569"
                        strokeWidth="1.2"
                    />
                    <path
                        className="weather-anim-bolt"
                        d="M15 15.5l-3.2 5h2.7l-1.2 4.5 4.2-5.6h-2.8l.3-3.9Z"
                        fill="#F59E0B"
                    />
                </svg>
            );

        case 'fog':
            return (
                <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
                    <path
                        d="M7.8 14.5h12.4a3.6 3.6 0 0 0 .3-7.18 4.8 4.8 0 0 0-9.3-1A3.9 3.9 0 0 0 7.8 14.5Z"
                        fill="#CBD5E1"
                        stroke="#94A3B8"
                        strokeWidth="1.2"
                    />
                    <line x1="6" y1="18.2" x2="21" y2="18.2" stroke="#94A3B8" strokeWidth="1.8" strokeLinecap="round" className="weather-anim-cloud-drift" />
                    <line x1="8" y1="22" x2="22" y2="22" stroke="#64748B" strokeWidth="1.8" strokeLinecap="round" className="weather-anim-twinkle" />
                </svg>
            );

        case 'cloudy':
        default:
            return (
                <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
                    <path
                        className="weather-anim-cloud-drift"
                        d="M7.5 20h12.5a4.3 4.3 0 0 0 .4-8.58 5.7 5.7 0 0 0-11-1.2A4.6 4.6 0 0 0 7.5 20Z"
                        fill="#CBD5E1"
                        stroke="#64748B"
                        strokeWidth="1.2"
                    />
                </svg>
            );
    }
};
