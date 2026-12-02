import { useEffect, useState } from 'react';
import { extractTransparentCutoutDataUrl } from '../../utils/imageCompression';

const cutoutCache = new Map<string, string>();

/**
 * Strips black studio borders to transparent alpha and crops tightly around the subject
 * on the client side, memoized in memory per image URL so re-renders are instantaneous.
 */
export function useTransparentShowcaseImage(imageUrl?: string): string | undefined {
    const [resolvedUrl, setResolvedUrl] = useState<string | undefined>(() => {
        if (!imageUrl) return undefined;
        return cutoutCache.get(imageUrl) || imageUrl;
    });

    useEffect(() => {
        if (!imageUrl) {
            setResolvedUrl(undefined);
            return;
        }

        const cached = cutoutCache.get(imageUrl);
        if (cached) {
            setResolvedUrl(cached);
            return;
        }

        let cancelled = false;
        setResolvedUrl(imageUrl);

        extractTransparentCutoutDataUrl(imageUrl, 720)
            .then(cleaned => {
                if (cleaned) {
                    cutoutCache.set(imageUrl, cleaned);
                    if (!cancelled) {
                        setResolvedUrl(cleaned);
                    }
                }
            })
            .catch(() => {
                // Fallback safely to original URL
            });

        return () => {
            cancelled = true;
        };
    }, [imageUrl]);

    return resolvedUrl;
}
