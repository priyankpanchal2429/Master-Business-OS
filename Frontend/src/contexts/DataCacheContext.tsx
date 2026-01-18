import React, { createContext, useContext, useState, useCallback, useRef, useEffect } from 'react';

// Generic cache entry type
interface CacheEntry<T> {
    data: T | null;
    lastFetch: number;
    isLoading: boolean;
}

// Cache state for all data types
interface CacheState {
    [key: string]: CacheEntry<unknown>;
}

// Context value type
interface DataCacheContextValue {
    getCache: <T>(key: string) => T | null;
    setCache: <T>(key: string, data: T) => void;
    isLoading: (key: string) => boolean;
    setLoading: (key: string, loading: boolean) => void;
    invalidate: (key: string) => void;
}

const DataCacheContext = createContext<DataCacheContextValue | null>(null);

export const DataCacheProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [cache, setCache] = useState<CacheState>({});

    const getCache = useCallback(<T,>(key: string): T | null => {
        return (cache[key]?.data as T) || null;
    }, [cache]);

    const setCacheData = useCallback(<T,>(key: string, data: T) => {
        setCache(prev => ({
            ...prev,
            [key]: { data, lastFetch: Date.now(), isLoading: false }
        }));
    }, []);

    const isLoading = useCallback((key: string): boolean => {
        return cache[key]?.isLoading ?? false;
    }, [cache]);

    const setLoading = useCallback((key: string, loading: boolean) => {
        setCache(prev => ({
            ...prev,
            [key]: { ...prev[key], isLoading: loading }
        }));
    }, []);

    const invalidate = useCallback((key: string) => {
        setCache(prev => {
            const newCache = { ...prev };
            delete newCache[key];
            return newCache;
        });
    }, []);

    return (
        <DataCacheContext.Provider value={{
            getCache,
            setCache: setCacheData,
            isLoading,
            setLoading,
            invalidate
        }}>
            {children}
        </DataCacheContext.Provider>
    );
};

// Hook to access cache
// eslint-disable-next-line react-refresh/only-export-components
export const useDataCache = () => {
    const context = useContext(DataCacheContext);
    if (!context) {
        throw new Error('useDataCache must be used within DataCacheProvider');
    }
    return context;
};

/**
 * Stale-While-Revalidate fetch hook
 * Returns cached data immediately, fetches fresh data in background
 */
// eslint-disable-next-line react-refresh/only-export-components
export function useCachedFetch<T>(
    key: string,
    fetchFn: () => Promise<T>,
    deps: React.DependencyList = []
): {
    data: T | null;
    isLoading: boolean;
    isRefreshing: boolean;
    refresh: () => Promise<void>;
    setData: (data: T) => void;
    error: Error | null;
} {
    const { getCache, setCache } = useDataCache();
    const [localData, setLocalData] = useState<T | null>(() => getCache<T>(key));
    const [isLoading, setIsLoading] = useState(!localData);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [error, setError] = useState<Error | null>(null);
    const isMounted = useRef(true);

    const refresh = useCallback(async () => {
        // If we have cached data, this is a background refresh
        const hasCache = getCache<T>(key) !== null;

        if (hasCache) {
            setIsRefreshing(true);
        } else {
            setIsLoading(true);
        }

        try {
            const freshData = await fetchFn();
            if (isMounted.current) {
                setCache(key, freshData);
                setLocalData(freshData);
                setError(null);
            }
        } catch (err) {
            if (isMounted.current) {
                setError(err instanceof Error ? err : new Error('Fetch failed'));
                // Don't clear existing data on error - keep stale data visible
            }
        } finally {
            if (isMounted.current) {
                setIsLoading(false);
                setIsRefreshing(false);
            }
        }
    }, [key, fetchFn, getCache, setCache]);

    // Fetch on mount and when deps change
    useEffect(() => {
        isMounted.current = true;

        // Get cached data immediately
        const cached = getCache<T>(key);
        if (cached) {
            setLocalData(cached);
            setIsLoading(false);
        }

        // Always refresh in background
        refresh();

        return () => {
            isMounted.current = false;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [key, ...deps]);

    const setData = useCallback((data: T) => {
        setCache<T>(key, data);
        setLocalData(data);
    }, [key, setCache]);

    return { data: localData, isLoading, isRefreshing, refresh, setData, error };
}
