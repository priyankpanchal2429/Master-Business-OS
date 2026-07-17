import React, { useEffect, useCallback } from 'react';
import { Icons } from '../Icons';

/**
 * Universal Modal Component
 *
 * Provides a consistent overlay, backdrop, animation, and layout structure
 * for all modal dialogs across the application.
 *
 * Usage:
 *   <Modal isOpen={isOpen} onClose={handleClose} title="Edit Item" size="md">
 *     <Modal.Body>...form content...</Modal.Body>
 *     <Modal.Footer>...action buttons...</Modal.Footer>
 *   </Modal>
 */

// --- Size Map ---
const sizeMap: Record<string, string> = {
    sm: 'max-w-sm',
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
    full: 'max-w-[95vw]',
};

// --- Sub-components ---
const ModalBody: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
    <div className={`px-6 py-4 overflow-y-auto flex-1 ${className}`}>
        {children}
    </div>
);

const ModalFooter: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
    <div className={`flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-100 dark:border-dark-border ${className}`}>
        {children}
    </div>
);

// --- Main Modal ---
interface ModalProps {
    isOpen: boolean;
    onClose: () => void;
    title?: string;
    subtitle?: string;
    /** sm | md | lg | xl | full */
    size?: 'sm' | 'md' | 'lg' | 'xl' | 'full';
    children: React.ReactNode;
    /** If true, clicking the backdrop will NOT close the modal */
    persistent?: boolean;
    /** Optional className for the modal container */
    className?: string;
    /** Hide the default header (useful for fully custom modals) */
    hideHeader?: boolean;
}

const ModalRoot: React.FC<ModalProps> = ({
    isOpen,
    onClose,
    title,
    subtitle,
    size = 'md',
    children,
    persistent = false,
    className = '',
    hideHeader = false,
}) => {
    // Close on Escape key
    const handleKeyDown = useCallback(
        (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !persistent) onClose();
        },
        [onClose, persistent]
    );

    useEffect(() => {
        if (isOpen) {
            document.addEventListener('keydown', handleKeyDown);
            document.body.style.overflow = 'hidden';
        }
        return () => {
            document.removeEventListener('keydown', handleKeyDown);
            document.body.style.overflow = '';
        };
    }, [isOpen, handleKeyDown]);

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm transition-opacity duration-200"
                onClick={persistent ? undefined : onClose}
            />

            {/* Modal Panel */}
            <div
                className={`relative bg-white dark:bg-dark-card rounded-2xl shadow-xl w-full ${sizeMap[size]} max-h-[90vh] overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-200 ${className}`}
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                {!hideHeader && title && (
                    <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-dark-border shrink-0">
                        <div>
                            <h3 className="text-lg font-bold text-slate-900 dark:text-dark-text">{title}</h3>
                            {subtitle && (
                                <p className="text-xs text-slate-500 dark:text-dark-muted mt-0.5">{subtitle}</p>
                            )}
                        </div>
                        <button
                            onClick={onClose}
                            className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-dark-hover text-slate-400 hover:text-slate-600 dark:hover:text-white transition-colors"
                            aria-label="Close modal"
                        >
                            <Icons.X className="w-5 h-5" />
                        </button>
                    </div>
                )}

                {/* Content slot — expects Modal.Body and/or Modal.Footer */}
                {children}
            </div>
        </div>
    );
};

// --- Compound Component Export ---
export const Modal = Object.assign(ModalRoot, {
    Body: ModalBody,
    Footer: ModalFooter,
});
