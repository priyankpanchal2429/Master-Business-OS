import { createContext, useContext } from 'react';
import { BusinessYearItem, FreezeStatus } from '../services/businessYear.service';

export interface BusinessYearContextValue {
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

export const BusinessYearContext = createContext<BusinessYearContextValue | null>(null);

export const useBusinessYear = (): BusinessYearContextValue => {
    const context = useContext(BusinessYearContext);
    if (!context) {
        throw new Error('useBusinessYear must be used within a BusinessYearProvider');
    }
    return context;
};
