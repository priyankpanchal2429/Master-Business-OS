import React from 'react';
import { Icons } from '../Icons';

/**
 * EmptyState Component
 *
 * A standardized placeholder shown when a list, table, or section has no data.
 * Provides a consistent visual language across all modules.
 *
 * Usage:
 *   <EmptyState
 *     icon={<Icons.Package />}
 *     title="No items yet"
 *     message="Add your first inventory item to get started."
 *     action={<Button onClick={handleAdd}>Add Item</Button>}
 *   />
 */

interface EmptyStateProps {
    /** Icon element to display. Defaults to an inbox icon if omitted. */
    icon?: React.ReactNode;
    title: string;
    message?: string;
    /** Optional action button (e.g., "Add New") */
    action?: React.ReactNode;
    className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
    icon,
    title,
    message,
    action,
    className = '',
}) => (
    <div className={`flex flex-col items-center justify-center py-16 px-6 text-center ${className}`}>
        <div className="w-16 h-16 rounded-2xl bg-slate-50 dark:bg-dark-bg border border-slate-100 dark:border-dark-border flex items-center justify-center mb-5 shadow-sm">
            {icon || <Icons.Inventory className="w-7 h-7 text-slate-300 dark:text-dark-muted" />}
        </div>
        <h3 className="text-base font-bold text-slate-700 dark:text-dark-text mb-1">
            {title}
        </h3>
        {message && (
            <p className="text-sm text-slate-400 dark:text-dark-muted max-w-xs leading-relaxed">
                {message}
            </p>
        )}
        {action && <div className="mt-5">{action}</div>}
    </div>
);
