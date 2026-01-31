import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { MagnifyingAvatar } from './MagnifyingAvatar';

interface LazyAvatarProps {
    employeeId: string;
    name: string;
    size?: number;
    className?: string;
    variant?: 'magnifying' | 'simple';
    shape?: 'circle' | 'square';
}

export const LazyAvatar: React.FC<LazyAvatarProps> = ({ employeeId, name, size = 48, className, variant = 'magnifying', ...props }) => {
    const [src, setSrc] = useState<string | null>(null);

    useEffect(() => {
        let isMounted = true;

        const fetchAvatar = async () => {
            try {
                // Removed sessionStorage cache to ensure latest profile pic is always shown
                // Add timestamp to API call to prevent browser caching of the JSON response itself
                const response = await api.get(`/employees/${employeeId}/avatar?t=${Date.now()}`);
                if (isMounted && response.data?.data?.profile_picture) {
                    const pic = response.data.data.profile_picture;

                    // Only append timestamp for HTTP URLs (not data URIs or relative paths that might be problematic)
                    if (pic.startsWith('http')) {
                        const timestamp = new Date().getTime();
                        const urlWithCacheBust = pic.includes('?') ? `${pic}&t=${timestamp}` : `${pic}?t=${timestamp}`;
                        setSrc(urlWithCacheBust);
                    } else {
                        // Data URIs or other formats - use as is
                        setSrc(pic);
                    }
                }
            } catch {
                // Fail silently, show placeholder
            }
        };

        // Initial fetch
        const timer = setTimeout(fetchAvatar, 100);

        // Listen for global update events
        const handleUpdate = (e: CustomEvent) => {
            if (e.detail?.employeeId === employeeId) {
                fetchAvatar();
            }
        };

        window.addEventListener('EMP_AVATAR_UPDATE', handleUpdate as EventListener);

        return () => {
            isMounted = false;
            clearTimeout(timer);
            window.removeEventListener('EMP_AVATAR_UPDATE', handleUpdate as EventListener);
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
            shape={props.shape || 'circle'}
        />
    );
};
