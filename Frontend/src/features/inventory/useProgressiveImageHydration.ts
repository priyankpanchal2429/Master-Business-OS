import { useEffect, useRef } from 'react';
import { getInventoryItemImages } from './inventory.service';

export interface HydratableCatalogItem {
    _id: string;
    image_url?: string;
    has_inline_image?: boolean;
}

interface UseProgressiveImageHydrationOptions<T extends HydratableCatalogItem> {
    enabled: boolean;
    prioritizedItems: T[];
    allItems: T[];
    onBatchHydrated: (imageMap: Record<string, string>) => void;
    batchSize?: number;
}

/**
 * Progressively fetches inline Base64 product images in small batches via POST /inventory/items/images,
 * prioritizing currently visible items so cards paint immediately without blocking initial load.
 */
export function useProgressiveImageHydration<T extends HydratableCatalogItem>({
    enabled,
    prioritizedItems,
    allItems,
    onBatchHydrated,
    batchSize = 20
}: UseProgressiveImageHydrationOptions<T>): void {
    const hydratedAttemptedRef = useRef<Set<string>>(new Set());
    const onBatchHydratedRef = useRef(onBatchHydrated);

    useEffect(() => {
        onBatchHydratedRef.current = onBatchHydrated;
    }, [onBatchHydrated]);

    useEffect(() => {
        if (!enabled || allItems.length === 0) return;

        const queue: string[] = [];
        const seen = new Set<string>();

        const enqueueIfNeeded = (item: T) => {
            const idStr = String(item._id);
            if (seen.has(idStr) || hydratedAttemptedRef.current.has(idStr)) return;
            if (item.has_inline_image && !item.image_url) {
                seen.add(idStr);
                queue.push(idStr);
            }
        };

        prioritizedItems.forEach(enqueueIfNeeded);
        allItems.forEach(enqueueIfNeeded);

        if (queue.length === 0) return;

        let cancelled = false;

        const runBatches = async () => {
            for (let i = 0; i < queue.length; i += batchSize) {
                if (cancelled) return;
                const batch = queue.slice(i, i + batchSize);
                batch.forEach(id => hydratedAttemptedRef.current.add(id));

                try {
                    const imageMap = await getInventoryItemImages(batch);
                    if (cancelled) return;
                    if (Object.keys(imageMap).length > 0) {
                        onBatchHydratedRef.current(imageMap);
                    }
                } catch {
                    // Allow retry on subsequent render if transient failure occurs
                    batch.forEach(id => hydratedAttemptedRef.current.delete(id));
                    return;
                }
            }
        };

        runBatches();

        return () => {
            cancelled = true;
        };
    }, [enabled, prioritizedItems, allItems, batchSize]);
}
