import { useCallback, useRef, useState } from 'react';
import type React from 'react';

export interface PullToRefreshOptions {
    onRefresh: () => Promise<void> | void;
    enabled?: boolean;
    threshold?: number;
    maxPull?: number;
}

export interface PullToRefreshState {
    pullDistance: number;
    isPulling: boolean;
    isRefreshing: boolean;
    isReadyToRefresh: boolean;
    triggerRefresh: () => Promise<void>;
    touchHandlers: {
        onTouchStart: (e: React.TouchEvent<HTMLElement>) => void;
        onTouchMove: (e: React.TouchEvent<HTMLElement>) => void;
        onTouchEnd: () => void;
        onTouchCancel: () => void;
    };
}

/**
 * Applies smooth rubber-band damping to vertical touch pull offsets.
 */
export function calculateDampedPullDistance(rawDeltaY: number, maxPull = 112): number {
    if (!Number.isFinite(rawDeltaY) || rawDeltaY <= 0 || maxPull <= 0) {
        return 0;
    }
    // Progressive resistance so pulling feels crisp at first and softens near maxPull
    const damped = rawDeltaY * 0.52;
    return Math.min(maxPull, Math.round(damped));
}

/**
 * Determines whether releasing a pull gesture should trigger a refresh cycle.
 */
export function shouldTriggerPullRefresh(
    pullDistance: number,
    threshold = 68,
    isRefreshing = false,
    enabled = true
): boolean {
    if (!enabled || isRefreshing) return false;
    return pullDistance >= threshold;
}

/**
 * Reusable mobile touch Pull-to-Refresh hook for standalone PWA & scrollable mobile views.
 */
export function usePullToRefresh({
    onRefresh,
    enabled = true,
    threshold = 68,
    maxPull = 112,
}: PullToRefreshOptions): PullToRefreshState {
    const [pullDistance, setPullDistance] = useState(0);
    const [isRefreshing, setIsRefreshing] = useState(false);

    const startYRef = useRef<number | null>(null);
    const pullDistanceRef = useRef(0);
    const refreshingRef = useRef(false);

    const updatePull = useCallback((next: number) => {
        pullDistanceRef.current = next;
        setPullDistance(next);
    }, []);

    const triggerRefresh = useCallback(async () => {
        if (!enabled || refreshingRef.current) return;
        refreshingRef.current = true;
        setIsRefreshing(true);
        try {
            await onRefresh();
        } finally {
            refreshingRef.current = false;
            setIsRefreshing(false);
            updatePull(0);
        }
    }, [enabled, onRefresh, updatePull]);

    const onTouchStart = useCallback(
        (e: React.TouchEvent<HTMLElement>) => {
            if (!enabled || refreshingRef.current) return;
            if (e.touches.length !== 1) {
                startYRef.current = null;
                return;
            }
            const scrollTop =
                typeof window !== 'undefined' ? window.scrollY || document.documentElement.scrollTop : 0;
            startYRef.current = scrollTop <= 2 ? e.touches[0].clientY : null;
        },
        [enabled]
    );

    const onTouchMove = useCallback(
        (e: React.TouchEvent<HTMLElement>) => {
            if (!enabled || refreshingRef.current || startYRef.current === null) return;
            if (e.touches.length !== 1) {
                startYRef.current = null;
                updatePull(0);
                return;
            }

            const scrollTop =
                typeof window !== 'undefined' ? window.scrollY || document.documentElement.scrollTop : 0;
            if (scrollTop > 2) {
                startYRef.current = null;
                if (pullDistanceRef.current !== 0) updatePull(0);
                return;
            }

            const rawDelta = e.touches[0].clientY - startYRef.current;
            if (rawDelta <= 0) {
                if (pullDistanceRef.current !== 0) updatePull(0);
                return;
            }

            const damped = calculateDampedPullDistance(rawDelta, maxPull);
            updatePull(damped);
        },
        [enabled, maxPull, updatePull]
    );

    const resetGesture = useCallback(() => {
        startYRef.current = null;
        const shouldRefresh = shouldTriggerPullRefresh(
            pullDistanceRef.current,
            threshold,
            refreshingRef.current,
            enabled
        );
        if (shouldRefresh) {
            updatePull(Math.round(threshold * 0.72));
            void triggerRefresh();
        } else {
            updatePull(0);
        }
    }, [enabled, threshold, triggerRefresh, updatePull]);

    return {
        pullDistance,
        isPulling: pullDistance > 0,
        isRefreshing,
        isReadyToRefresh: pullDistance >= threshold,
        triggerRefresh,
        touchHandlers: {
            onTouchStart,
            onTouchMove,
            onTouchEnd: resetGesture,
            onTouchCancel: () => {
                startYRef.current = null;
                if (!refreshingRef.current) updatePull(0);
            },
        },
    };
}
