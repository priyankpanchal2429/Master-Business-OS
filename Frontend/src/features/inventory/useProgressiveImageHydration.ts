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

export function collectNextHydrationWork<T extends HydratableCatalogItem>(
    prioritizedItems: T[],
    allItems: T[],
    completedIds: Set<string>,
    cachedImages: Map<string, string>,
    batchSize: number
): { cachedHits: Record<string, string>; nextBatch: string[] } {
    const cachedHits: Record<string, string> = {};
    const nextBatch: string[] = [];
    const seen = new Set<string>();

    const inspectItem = (item: T) => {
        if (!item.has_inline_image || item.image_url) return;
        const idStr = String(item._id);

        const cached = cachedImages.get(idStr);
        if (cached) {
            cachedHits[idStr] = cached;
            return;
        }

        if (seen.has(idStr) || completedIds.has(idStr) || nextBatch.length >= batchSize) {
            return;
        }
        seen.add(idStr);
        nextBatch.push(idStr);
    };

    prioritizedItems.forEach(inspectItem);
    if (nextBatch.length < batchSize) {
        allItems.forEach(inspectItem);
    }

    return { cachedHits, nextBatch };
}

/**
 * Progressively fetches inline Base64 product images in small batches via POST /inventory/items/images.
 * Uses a single unmount-safe queue worker so concurrent catalog/list updates never drop in-flight batches.
 */
export function useProgressiveImageHydration<T extends HydratableCatalogItem>({
    enabled,
    prioritizedItems,
    allItems,
    onBatchHydrated,
    batchSize = 20
}: UseProgressiveImageHydrationOptions<T>): void {
    const isMountedRef = useRef(true);
    const isRunningRef = useRef(false);
    const completedIdsRef = useRef<Set<string>>(new Set());
    const hydratedCacheRef = useRef<Map<string, string>>(new Map());

    const latestEnabledRef = useRef(enabled);
    const latestPrioritizedRef = useRef(prioritizedItems);
    const latestAllRef = useRef(allItems);
    const latestBatchSizeRef = useRef(batchSize);
    const onBatchHydratedRef = useRef(onBatchHydrated);

    latestEnabledRef.current = enabled;
    latestPrioritizedRef.current = prioritizedItems;
    latestAllRef.current = allItems;
    latestBatchSizeRef.current = batchSize;
    onBatchHydratedRef.current = onBatchHydrated;

    useEffect(() => {
        isMountedRef.current = true;
        return () => {
            isMountedRef.current = false;
            isRunningRef.current = false;
        };
    }, []);

    useEffect(() => {
        if (!enabled || allItems.length === 0) return;

        // Immediately patch any newly loaded items (e.g., frequentItems or refreshed catalog) from memory cache
        const { cachedHits } = collectNextHydrationWork(
            prioritizedItems,
            allItems,
            completedIdsRef.current,
            hydratedCacheRef.current,
            batchSize
        );
        if (Object.keys(cachedHits).length > 0) {
            onBatchHydratedRef.current(cachedHits);
        }

        if (isRunningRef.current) return;
        isRunningRef.current = true;

        const drainQueue = async () => {
            try {
                while (isMountedRef.current && latestEnabledRef.current) {
                    const work = collectNextHydrationWork(
                        latestPrioritizedRef.current,
                        latestAllRef.current,
                        completedIdsRef.current,
                        hydratedCacheRef.current,
                        latestBatchSizeRef.current
                    );

                    if (Object.keys(work.cachedHits).length > 0) {
                        onBatchHydratedRef.current(work.cachedHits);
                    }

                    if (work.nextBatch.length === 0) {
                        break;
                    }

                    const imageMap = await getInventoryItemImages(work.nextBatch);
                    if (!isMountedRef.current) {
                        return;
                    }

                    work.nextBatch.forEach(id => completedIdsRef.current.add(id));
                    for (const [id, url] of Object.entries(imageMap)) {
                        if (url) {
                            hydratedCacheRef.current.set(id, url);
                        }
                    }

                    if (Object.keys(imageMap).length > 0) {
                        onBatchHydratedRef.current(imageMap);
                    }
                }
            } catch {
                // Keep unfinished batch unmarked so future updates can retry cleanly
            } finally {
                isRunningRef.current = false;
            }
        };

        drainQueue();
    }, [enabled, prioritizedItems, allItems, batchSize]);
}
