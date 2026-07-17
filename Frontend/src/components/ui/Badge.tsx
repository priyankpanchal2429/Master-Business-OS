import React from 'react';

/**
 * Badge Component
 *
 * A standardized status pill/chip for consistent status indicators
 * across all modules (e.g., "Active", "Pending", "Resigned").
 *
 * Usage:
 *   <Badge variant="success">Active</Badge>
 *   <Badge variant="danger" size="sm">Overdue</Badge>
 *   <Badge variant="info" dot>Processing</Badge>
 */

type BadgeVariant = 'success' | 'danger' | 'warning' | 'info' | 'neutral' | 'primary';

interface BadgeProps {
    children: React.ReactNode;
    variant?: BadgeVariant;
    size?: 'sm' | 'md';
    /** Show a colored dot before the label */
    dot?: boolean;
    className?: string;
}

const variantStyles: Record<BadgeVariant, { bg: string; text: string; dot: string }> = {
    success: {
        bg: 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800',
        text: 'text-emerald-700 dark:text-emerald-400',
        dot: 'bg-emerald-500',
    },
    danger: {
        bg: 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800',
        text: 'text-red-700 dark:text-red-400',
        dot: 'bg-red-500',
    },
    warning: {
        bg: 'bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800',
        text: 'text-amber-700 dark:text-amber-400',
        dot: 'bg-amber-500',
    },
    info: {
        bg: 'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800',
        text: 'text-blue-700 dark:text-blue-400',
        dot: 'bg-blue-500',
    },
    neutral: {
        bg: 'bg-slate-50 dark:bg-dark-hover border-slate-200 dark:border-dark-border',
        text: 'text-slate-600 dark:text-slate-400',
        dot: 'bg-slate-400',
    },
    primary: {
        bg: 'bg-slate-900 dark:bg-white border-slate-900 dark:border-white',
        text: 'text-white dark:text-slate-900',
        dot: 'bg-white dark:bg-slate-900',
    },
};

const sizeStyles: Record<string, string> = {
    sm: 'px-2 py-0.5 text-[10px]',
    md: 'px-2.5 py-1 text-xs',
};

export const Badge: React.FC<BadgeProps> = ({
    children,
    variant = 'neutral',
    size = 'md',
    dot = false,
    className = '',
}) => {
    const styles = variantStyles[variant];

    return (
        <span
            className={`inline-flex items-center gap-1.5 font-bold rounded-full border ${styles.bg} ${styles.text} ${sizeStyles[size]} ${className}`}
        >
            {dot && <span className={`w-1.5 h-1.5 rounded-full ${styles.dot}`} />}
            {children}
        </span>
    );
};
