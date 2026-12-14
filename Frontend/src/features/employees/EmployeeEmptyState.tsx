import React from 'react';
import { RiUserAddLine } from '@remixicon/react';
import { Button } from '@/components/base/buttons/button';
import { cx } from '@/utils/cx';

interface EmployeeEmptyStateProps {
    hasSearch: boolean;
    isResignedView: boolean;
    onAddNew: () => void;
    onClearSearch: () => void;
    boxed?: boolean;
}

/** Shared BoardUI empty state for both table and grid employee views. */
export const EmployeeEmptyState: React.FC<EmployeeEmptyStateProps> = ({
    hasSearch,
    isResignedView,
    onAddNew,
    onClearSearch,
    boxed = false,
}) => {
    const title = hasSearch
        ? 'No matching employees'
        : isResignedView
          ? 'No resigned employees'
          : 'No staff on the roster';

    const description = hasSearch
        ? 'Try another name, role, or mobile number'
        : isResignedView
          ? 'Former staff records appear here once resigned'
          : 'Add a team member to set daily pay and shift times';

    return (
        <div
            className={cx(
                'flex flex-col items-center justify-center gap-3 px-6 py-14 text-center',
                boxed &&
                    'rounded-2xl border border-slate-200 dark:border-dark-border bg-background-primary-default py-16',
            )}
        >
            <p className="text-headline-medium text-text-primary">{title}</p>
            <p className="max-w-sm text-body-regular text-text-secondary">{description}</p>
            {hasSearch ? (
                <Button variant="secondary" size="small" onClick={onClearSearch}>
                    Clear search
                </Button>
            ) : !isResignedView ? (
                <Button size="small" leadingIcon={RiUserAddLine} onClick={onAddNew}>
                    New hire
                </Button>
            ) : null}
        </div>
    );
};
