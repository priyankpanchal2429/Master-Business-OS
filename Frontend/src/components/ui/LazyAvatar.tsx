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
    src?: string;
}

// In-memory cache to store avatar source data/URLs globally across components
const avatarCache = new Map<string, string>();
const avatarPromises = new Map<string, Promise<string | null>>();

export const LazyAvatar: React.FC<LazyAvatarProps> = ({ 
    employeeId, 
    name, 
    size = 48, 
    className, 
    variant = 'magnifying', 
    src: propSrc,
    ...props 
}) => {
    const [src, setSrc] = useState<string | null>(propSrc || avatarCache.get(employeeId) || null);

    useEffect(() => {
        if (propSrc) {
            setSrc(propSrc);
            avatarCache.set(employeeId, propSrc);
            return;
        }

        const cached = avatarCache.get(employeeId);
        if (cached) {
            setSrc(cached);
            return;
        }

        let isMounted = true;

        const fetchAvatar = async () => {
            try {
                // Check cache again just in case it was updated by another component fetch
                const currentCache = avatarCache.get(employeeId);
                if (currentCache) {
                    if (isMounted) setSrc(currentCache);
                    return;
                }

                // Check or create the shared promise to avoid duplicate API requests
                let promise = avatarPromises.get(employeeId);
                if (!promise) {
                    promise = (async () => {
                        try {
                            const response = await api.get(`/employees/${employeeId}/avatar?t=${Date.now()}`);
                            if (response.data?.data?.profile_picture) {
                                const pic = response.data.data.profile_picture;
                                avatarCache.set(employeeId, pic);
                                return pic;
                            }
                        } catch {
                            // Fail silently
                        }
                        return null;
                    })();
                    avatarPromises.set(employeeId, promise);
                }

                const pic = await promise;
                if (isMounted && pic) {
                    setSrc(pic);
                }
            } catch {
                // Fail silently, show placeholder
            }
        };

        // Fetch immediately
        fetchAvatar();

        // Listen for global update events
        const handleUpdate = (e: CustomEvent) => {
            if (e.detail?.employeeId === employeeId) {
                avatarCache.delete(employeeId);
                avatarPromises.delete(employeeId);
                fetchAvatar();
            }
        };

        window.addEventListener('EMP_AVATAR_UPDATE', handleUpdate as EventListener);

        return () => {
            isMounted = false;
            window.removeEventListener('EMP_AVATAR_UPDATE', handleUpdate as EventListener);
        };
    }, [employeeId, propSrc]);

    if (variant === 'simple') {
        const avatarStyle = { width: size, height: size };
        if (src) {
            return <img src={src} alt={name} loading="lazy" className={`object-cover ${className}`} style={avatarStyle} />;
        }
        return (
            <div
                className={`flex items-center justify-center font-bold text-white bg-gradient-to-br from-emerald-500 to-emerald-700 ${className}`}
                style={avatarStyle}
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
