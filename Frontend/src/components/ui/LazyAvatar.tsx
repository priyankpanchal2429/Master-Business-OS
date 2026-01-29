import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { MagnifyingAvatar } from './MagnifyingAvatar';

interface LazyAvatarProps {
    employeeId: string;
    name: string;
    size?: number;
    className?: string;
    variant?: 'magnifying' | 'simple';
}

export const LazyAvatar: React.FC<LazyAvatarProps> = ({ employeeId, name, size = 48, className, variant = 'magnifying' }) => {
    const [src, setSrc] = useState<string | null>(null);

    useEffect(() => {
        let isMounted = true;

        const fetchAvatar = async () => {
            try {
                // Check sessionStorage first (Custom simple cache)
                const cached = sessionStorage.getItem(`avatar_${employeeId}`);
                if (cached) {
                    setSrc(cached);
                    return;
                }

                const response = await api.get(`/employees/${employeeId}/avatar`);
                if (isMounted && response.data?.data?.profile_picture) {
                    const pic = response.data.data.profile_picture;
                    setSrc(pic);
                    try {
                        sessionStorage.setItem(`avatar_${employeeId}`, pic);
                    } catch {
                        // Quota exceeded, ignore
                    }
                }
            } catch {
                // Fail silently, show placeholder
            }
        };

        // Optimization: Small delay to prioritize text
        const timer = setTimeout(fetchAvatar, 100);

        return () => {
            isMounted = false;
            clearTimeout(timer);
        };
    }, [employeeId]);

    if (variant === 'simple') {
        if (src) {
            return <img src={src} alt={name} loading="lazy" className={`object-cover ${className}`} style={{ width: size, height: size }} />;
        }
        return (
            <div
                className={`flex items-center justify-center font-bold text-white bg-gradient-to-br from-emerald-500 to-emerald-700 ${className}`}
                style={{ width: size, height: size }}
            >
                {name.charAt(0)}
            </div>
        );
    }

    return (
        <MagnifyingAvatar
            src={src || undefined}
            fallback={name.charAt(0)}
            alt={name}
            size={size}
            className={className}
        />
    );
};
