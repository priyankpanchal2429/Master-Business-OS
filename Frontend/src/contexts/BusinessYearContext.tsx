import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import {
    businessYearService,
    BusinessYearItem,
    FreezeStatus,
} from '../services/businessYear.service';
import useAuth from '../features/auth/useAuth';

interface BusinessYearContextValue {
    years: BusinessYearItem[];
    activeYear: BusinessYearItem | null;
    selectedYear: BusinessYearItem | null;
    freezeStatus: FreezeStatus;
    isLoading: boolean;
    isHistorical: boolean;
    isFrozen: boolean;
    switchYear: (yearId: string) => void;
    activateLiveYear: (yearId: string) => Promise<void>;
    refreshYears: () => Promise<void>;
    updateYearDetails: (
        id: string,
        data: Partial<BusinessYearItem>
    ) => Promise<BusinessYearItem>;
}

const BusinessYearContext = createContext<BusinessYearContextValue | null>(null);

const STORAGE_SELECTED_YEAR_KEY = 'masteros_selected_business_year_id';

export const BusinessYearProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const { isAuthenticated, token } = useAuth();
    const [years, setYears] = useState<BusinessYearItem[]>([]);
    const [activeYear, setActiveYear] = useState<BusinessYearItem | null>(null);
    const [selectedYearId, setSelectedYearId] = useState<string | null>(() => {
        return localStorage.getItem(STORAGE_SELECTED_YEAR_KEY);
    });
    const [freezeStatus, setFreezeStatus] = useState<FreezeStatus>({ isFrozen: false });
    const [isLoading, setIsLoading] = useState<boolean>(false);

    const loadData = useCallback(async () => {
        const storedToken = localStorage.getItem('token');
        if (!storedToken) {
            setYears([]);
            setActiveYear(null);
            setIsLoading(false);
            return;
        }

        try {
            setIsLoading(true);
            const res = await businessYearService.getAllYears();
            setYears(res.years || []);
            setActiveYear(res.activeYear || null);
            setFreezeStatus(res.freezeStatus || { isFrozen: false });

            // If selectedYearId is null or invalid, default to active year
            const savedId = localStorage.getItem(STORAGE_SELECTED_YEAR_KEY);
            const found = res.years?.find((y) => y._id === savedId);
            if (!found && res.activeYear) {
                setSelectedYearId(res.activeYear._id);
                localStorage.setItem(STORAGE_SELECTED_YEAR_KEY, res.activeYear._id);
            }
        } catch (err) {
            console.error('[BusinessYearContext] Failed to load business years:', err);
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        if (isAuthenticated && token) {
            loadData();
        } else {
            setYears([]);
            setActiveYear(null);
            setIsLoading(false);
        }
    }, [isAuthenticated, token, loadData]);

    const selectedYear = useMemo(() => {
        if (!years.length) return null;
        if (selectedYearId) {
            const found = years.find((y) => y._id === selectedYearId);
            if (found) return found;
        }
        return activeYear || years[0] || null;
    }, [years, selectedYearId, activeYear]);

    const switchYear = useCallback((yearId: string) => {
        setSelectedYearId(yearId);
        localStorage.setItem(STORAGE_SELECTED_YEAR_KEY, yearId);
    }, []);

    const activateLiveYear = useCallback(
        async (yearId: string) => {
            await businessYearService.activateYear(yearId);
            await loadData();
            switchYear(yearId);
        },
        [loadData, switchYear]
    );

    const updateYearDetails = useCallback(
        async (id: string, data: Partial<BusinessYearItem>) => {
            const updated = await businessYearService.updateYear(id, data as any);
            await loadData();
            return updated;
        },
        [loadData]
    );

    const isHistorical = useMemo(() => {
        if (!selectedYear || !activeYear) return false;
        return selectedYear._id !== activeYear._id;
    }, [selectedYear, activeYear]);

    const isFrozen = useMemo(() => {
        return !!freezeStatus.isFrozen;
    }, [freezeStatus]);

    const value = useMemo(
        () => ({
            years,
            activeYear,
            selectedYear,
            freezeStatus,
            isLoading,
            isHistorical,
            isFrozen,
            switchYear,
            activateLiveYear,
            refreshYears: loadData,
            updateYearDetails,
        }),
        [
            years,
            activeYear,
            selectedYear,
            freezeStatus,
            isLoading,
            isHistorical,
            isFrozen,
            switchYear,
            activateLiveYear,
            loadData,
            updateYearDetails,
        ]
    );

    return (
        <BusinessYearContext.Provider value={value}>
            {children}
        </BusinessYearContext.Provider>
    );
};

export const useBusinessYear = (): BusinessYearContextValue => {
    const context = useContext(BusinessYearContext);
    if (!context) {
        throw new Error('useBusinessYear must be used within a BusinessYearProvider');
    }
    return context;
};
