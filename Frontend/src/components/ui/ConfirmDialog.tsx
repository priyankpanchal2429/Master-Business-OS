import React, { useState, useEffect, useCallback } from 'react';
import { Icons } from '../Icons';

/**
 * ConfirmDialog Component
 *
 * A standardized confirmation dialog that replaces all native `window.confirm()`
 * calls across the application. Provides a consistent UX with destructive-action
 * styling, keyboard support, and a loading state.
 *
 * Usage:
 *   <ConfirmDialog
 *     isOpen={showConfirm}
 *     title="Delete Employee"
 *     message="Are you sure you want to delete John Doe? This action cannot be undone."
 *     confirmLabel="Delete"
 *     variant="danger"
 *     onConfirm={handleDelete}
 *     onCancel={() => setShowConfirm(false)}
 *   />
 */

interface ConfirmDialogProps {
    isOpen: boolean;
    title: string;
    message: string;
    confirmLabel?: string;
    cancelLabel?: string;
    /** 'danger' shows a red confirm button; 'default' shows a blue/primary confirm */
    variant?: 'danger' | 'default';
    /** Called when the user clicks confirm. Can be async — shows a loading state. */
    onConfirm: () => void | Promise<void>;
    onCancel: () => void;
    /** If true, the dialog cannot be dismissed by backdrop or escape */
    persistent?: boolean;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
    isOpen,
    title,
    message,
    confirmLabel = 'Confirm',
    cancelLabel = 'Cancel',
    variant = 'default',
    onConfirm,
    onCancel,
    persistent = false,
}) => {
    const [loading, setLoading] = useState(false);

    // Close on Escape key
    const handleKeyDown = useCallback(
        (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !persistent && !loading) onCancel();
        },
        [onCancel, persistent, loading]
    );

    useEffect(() => {
        if (isOpen) {
            document.addEventListener('keydown', handleKeyDown);
        }
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, handleKeyDown]);

    if (!isOpen) return null;

    const handleConfirm = async () => {
        try {
            setLoading(true);
            await onConfirm();
        } finally {
            setLoading(false);
        }
    };

    const confirmStyles =
        variant === 'danger'
            ? 'bg-red-600 hover:bg-red-700 focus:ring-red-500 text-white'
            : 'bg-primary hover:bg-primary-hover focus:ring-primary text-white';

    return (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm transition-opacity duration-200"
                onClick={persistent || loading ? undefined : onCancel}
            />

            {/* Dialog */}
            <div
                className="relative bg-white dark:bg-dark-card rounded-2xl shadow-xl w-full max-w-sm overflow-hidden animate-in fade-in zoom-in-95 duration-200"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="p-6">
                    {/* Icon */}
                    <div className={`w-12 h-12 rounded-full flex items-center justify-center mb-4 ${variant === 'danger' ? 'bg-red-50 dark:bg-red-900/20' : 'bg-blue-50 dark:bg-blue-900/20'}`}>
                        {variant === 'danger' ? (
                            <Icons.AlertTriangle className="w-6 h-6 text-red-600" />
                        ) : (
                            <Icons.Info className="w-6 h-6 text-blue-600" />
                        )}
                    </div>

                    {/* Title & Message */}
                    <h3 className="text-lg font-bold text-slate-900 dark:text-dark-text mb-2">{title}</h3>
                    <p className="text-sm text-slate-500 dark:text-dark-muted leading-relaxed">{message}</p>

                    {/* Actions */}
                    <div className="flex justify-end gap-3 mt-6">
                        <button
                            onClick={onCancel}
                            disabled={loading}
                            className="px-5 py-2.5 text-sm font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-dark-hover rounded-xl hover:bg-slate-200 dark:hover:bg-dark-border transition-colors disabled:opacity-50"
                        >
                            {cancelLabel}
                        </button>
                        <button
                            onClick={handleConfirm}
                            disabled={loading}
                            className={`px-5 py-2.5 text-sm font-semibold rounded-xl shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 ${confirmStyles}`}
                        >
                            {loading && <Icons.Refresh className="w-4 h-4 animate-spin" />}
                            {confirmLabel}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
