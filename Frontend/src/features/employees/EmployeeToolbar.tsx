import React from 'react';
import { RiLayoutGridLine, RiTableLine } from '@remixicon/react';
import { SearchField } from '@/components/base/search-field/search-field';
import {
    SegmentedControl,
    SegmentedControlItem,
} from '@/components/base/segmented-control/segmented-control';
import { Tab, TabList, TabPanel, Tabs } from '@/components/base/tabs/tabs';

export type EmployeeDirectoryTab = 'active' | 'resigned';
export type EmployeeViewMode = 'table' | 'grid';

interface EmployeeToolbarProps {
    activeTab: EmployeeDirectoryTab;
    onTabChange: (tab: EmployeeDirectoryTab) => void;
    activeCount: number;
    resignedCount: number;
    search: string;
    onSearchChange: (value: string) => void;
    viewMode: EmployeeViewMode;
    onViewModeChange: (mode: EmployeeViewMode) => void;
    isLoading?: boolean;
}

/** Unified card toolbar: Active/Resigned tabs, rounded SearchField, and Table/Grid toggle. */
export const EmployeeToolbar: React.FC<EmployeeToolbarProps> = ({
    activeTab,
    onTabChange,
    activeCount,
    resignedCount,
    search,
    onSearchChange,
    viewMode,
    onViewModeChange,
    isLoading = false,
}) => {
    return (
        <div className="flex flex-col justify-between gap-3 px-5 py-3 lg:flex-row lg:items-center">
            <Tabs
                selectedKey={activeTab}
                onSelectionChange={(key) => {
                    if (key === 'active' || key === 'resigned') {
                        onTabChange(key);
                    }
                }}
                className="w-auto gap-0"
            >
                <TabList aria-label="Employee directory sections" className="w-auto border-b-0">
                    <Tab id="active" count={activeCount}>
                        Active
                    </Tab>
                    <Tab id="resigned" count={resignedCount}>
                        Resigned
                    </Tab>
                </TabList>
                <TabPanel id="active" />
                <TabPanel id="resigned" />
            </Tabs>

            <div className="flex w-full items-center gap-2.5 lg:w-auto">
                <SearchField
                    size="small"
                    shape="rounded"
                    aria-label="Search team"
                    placeholder="Search name, phone, role..."
                    value={search}
                    onChange={onSearchChange}
                    isLoading={isLoading}
                    className="min-w-0 flex-1 lg:w-64 lg:flex-none"
                />

                <SegmentedControl
                    aria-label="Directory layout"
                    selectedKeys={[viewMode]}
                    onSelectionChange={(keys) => {
                        const next = Array.from(keys)[0];
                        if (next === 'table' || next === 'grid') {
                            onViewModeChange(next);
                        }
                    }}
                >
                    <SegmentedControlItem id="table" aria-label="Table view">
                        <RiTableLine className="size-4" aria-hidden />
                    </SegmentedControlItem>
                    <SegmentedControlItem id="grid" aria-label="Grid view">
                        <RiLayoutGridLine className="size-4" aria-hidden />
                    </SegmentedControlItem>
                </SegmentedControl>
            </div>
        </div>
    );
};
