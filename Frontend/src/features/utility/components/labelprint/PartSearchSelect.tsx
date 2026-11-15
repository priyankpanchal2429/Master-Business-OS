import React, { useState, useRef, useEffect } from 'react';
import { Icons } from '../../../../components/Icons';

interface PartOption {
    id: string | number;
    name: string;
}

interface PartSearchSelectProps {
    value: string;
    onChange: (val: string) => void;
    options: PartOption[];
    placeholder: string;
}

export const PartSearchSelect: React.FC<PartSearchSelectProps> = ({
    value,
    onChange,
    options,
    placeholder,
}) => {
    const [isOpen, setIsOpen] = useState(false);
    const [search, setSearch] = useState('');
    const wrapperRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
                if (isOpen && search && search !== value) {
                    onChange(search);
                }
                setIsOpen(false);
                setSearch('');
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [search, value, onChange, isOpen]);

    const displayValue = isOpen ? search : value;

    const filteredOptions = options.filter(o =>
        (o.name || '').toLowerCase().includes(search.toLowerCase())
    );

    return (
        <div ref={wrapperRef} className="relative flex-1">
            <div className="relative">
                <input
                    type="text"
                    value={displayValue}
                    onChange={e => {
                        setSearch(e.target.value);
                        if (!isOpen) setIsOpen(true);
                    }}
                    onFocus={() => {
                        setSearch(value);
                        setIsOpen(true);
                    }}
                    onKeyDown={e => {
                        if (e.key === 'Enter') {
                            e.preventDefault();
                            if (search) onChange(search);
                            setIsOpen(false);
                            setSearch('');
                        }
                    }}
                    placeholder={placeholder}
                    className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded px-2 py-1 text-xs text-slate-900 dark:text-dark-text placeholder:text-slate-400 focus:outline-none focus:border-blue-500 font-bold pr-6"
                />
                <button
                    type="button"
                    onClick={() => {
                        if (!isOpen) setSearch(value);
                        setIsOpen(!isOpen);
                    }}
                    className="absolute right-1 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
                >
                    <Icons.ChevronDown
                        className={`w-3.5 h-3.5 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                    />
                </button>
            </div>

            {isOpen && (
                <div className="absolute z-[100] w-full mt-1 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-lg shadow-lg max-h-48 overflow-y-auto">
                    {filteredOptions.length > 0 ? (
                        filteredOptions.map(opt => (
                            <button
                                key={opt.id}
                                type="button"
                                onClick={() => {
                                    onChange(opt.name);
                                    setSearch('');
                                    setIsOpen(false);
                                }}
                                className="w-full text-left px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-dark-hover transition-colors border-b border-slate-50 dark:border-dark-border last:border-0"
                            >
                                {opt.name}
                            </button>
                        ))
                    ) : (
                        <div className="px-3 py-2 text-xs text-slate-400 italic text-center">
                            {search ? 'Press Enter to use custom name' : 'No matching parts'}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};
