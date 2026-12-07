import React, { useState, useEffect, useRef } from 'react';

interface RenameModalProps {
    isOpen: boolean;
    title: string;
    initialValue: string;
    onClose: () => void;
    onSave: (newValue: string) => void;
}

export const RenameModal: React.FC<RenameModalProps> = ({ isOpen, title, initialValue, onClose, onSave }) => {
    const [value, setValue] = useState(initialValue);
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (isOpen) {
            setValue(initialValue);
            setTimeout(() => {
                inputRef.current?.focus();
                inputRef.current?.select();
            }, 50);
        }
    }, [isOpen, initialValue]);

    if (!isOpen) return null;

    const handleSave = () => {
        if (value.trim()) {
            onSave(value.trim());
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') handleSave();
        if (e.key === 'Escape') onClose();
    };

    return (
        <div className="fixed inset-0 z-[100] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
            <div 
                className="bg-white dark:bg-dark-card rounded-2xl shadow-xl w-full max-w-sm overflow-hidden animate-in fade-in zoom-in-95 duration-200"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="p-6">
                    <h3 className="text-lg font-bold text-slate-900 dark:text-dark-text mb-4">{title}</h3>
                    <input
                        ref={inputRef}
                        type="text"
                        value={value}
                        onChange={(e) => setValue(e.target.value)}
                        onKeyDown={handleKeyDown}
                        className="w-full px-4 py-2.5 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl text-slate-900 dark:text-dark-text focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all font-medium"
                        placeholder="Enter new name..."
                    />
                    <div className="mt-6 flex justify-end gap-3">
                        <button 
                            onClick={onClose} 
                            className="px-5 py-2.5 text-sm font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-dark-hover rounded-xl hover:bg-slate-200 transition-colors"
                        >
                            Cancel
                        </button>
                        <button 
                            onClick={handleSave} 
                            disabled={!value.trim() || value.trim() === initialValue}
                            className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1C47C5] hover:bg-[#16389E] dark:bg-[#3b66ec] dark:hover:bg-[#2954d9] rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C47C5]"
                        >
                            Save
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
