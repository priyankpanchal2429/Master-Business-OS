import React from 'react';
import { Icons } from '../Icons';

/**
 * Universal Button Component
 *
 * All interactive buttons across the application should use this component
 * to ensure consistent sizing, colors, hover states, and animations.
 *
 * Variants: primary | secondary | outline | ghost | danger
 * Sizes:    sm | md | lg | icon
 */

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
    size?: 'sm' | 'md' | 'lg' | 'icon';
    /** Shows a spinner and disables the button */
    loading?: boolean;
    /** Optional icon to render before the label */
    icon?: React.ReactNode;
}

const baseStyles =
    'inline-flex items-center justify-center gap-2 font-semibold ring-offset-white transition-all duration-200 ease-in-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.97] select-none';

const variantStyles: Record<string, string> = {
    primary:
        'bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100 shadow-sm focus-visible:ring-slate-950',
    secondary:
        'bg-slate-100 dark:bg-dark-hover text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-dark-border focus-visible:ring-slate-400',
    outline:
        'border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-card text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-dark-hover focus-visible:ring-slate-400',
    ghost:
        'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-dark-hover hover:text-slate-900 dark:hover:text-white focus-visible:ring-slate-400',
    danger:
        'bg-red-600 text-white hover:bg-red-700 shadow-sm focus-visible:ring-red-500',
};

const sizeStyles: Record<string, string> = {
    sm: 'h-8 px-3 text-xs rounded-lg',
    md: 'h-10 px-4 text-sm rounded-xl',
    lg: 'h-12 px-6 text-sm rounded-xl',
    icon: 'h-10 w-10 rounded-xl',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
    ({ className = '', variant = 'primary', size = 'md', loading = false, icon, children, disabled, ...props }, ref) => {
        return (
            <button
                ref={ref}
                disabled={disabled || loading}
                className={`${baseStyles} ${variantStyles[variant]} ${sizeStyles[size]} ${className}`}
                {...props}
            >
                {loading ? (
                    <Icons.Refresh className="w-4 h-4 animate-spin" />
                ) : icon ? (
                    icon
                ) : null}
                {children}
            </button>
        );
    }
);
Button.displayName = 'Button';
