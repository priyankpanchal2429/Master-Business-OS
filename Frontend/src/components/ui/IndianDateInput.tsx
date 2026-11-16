import React, { useState, useEffect, useRef } from 'react';
import { Calendar, X } from 'lucide-react';
import {
    formatToIndianDisplay,
    parseIndianDate,
    isValidIndianDate
} from '../../utils/dateUtils';

export interface IndianDateInputProps {
    value?: string; // Standard ISO 'YYYY-MM-DD'
    onChange?: (e: { target: { value: string; name?: string } }) => void;
    onDateChange?: (dateStr: string) => void;
    name?: string;
    id?: string;
    placeholder?: string;
    min?: string; // 'YYYY-MM-DD'
    max?: string; // 'YYYY-MM-DD'
    disabled?: boolean;
    required?: boolean;
    className?: string;
    containerClassName?: string;
    showCalendarIcon?: boolean;
    allowClear?: boolean;
    autoFocus?: boolean;
    title?: string;
}

export const IndianDateInput: React.FC<IndianDateInputProps> = ({
    value = '',
    onChange,
    onDateChange,
    name,
    id,
    placeholder = 'DD/MM/YYYY',
    min,
    max,
    disabled = false,
    required = false,
    className = '',
    containerClassName = '',
    showCalendarIcon = true,
    allowClear = false,
    autoFocus = false,
    title = 'Select Date (DD/MM/YYYY)'
}) => {
    // Local display text (DD/MM/YYYY)
    const [displayVal, setDisplayVal] = useState<string>(() => formatToIndianDisplay(value));
    const [isFocused, setIsFocused] = useState<boolean>(false);
    const nativePickerRef = useRef<HTMLInputElement>(null);
    const textInputRef = useRef<HTMLInputElement>(null);

    // Synchronize local display with incoming external `value` prop
    useEffect(() => {
        if (!isFocused) {
            setDisplayVal(formatToIndianDisplay(value));
        }
    }, [value, isFocused]);

    // Emit change back to parent as standard YYYY-MM-DD
    const notifyChange = (isoDate: string) => {
        if (isoDate !== value) {
            if (onChange) {
                onChange({ target: { value: isoDate, name } });
            }
            if (onDateChange) {
                onDateChange(isoDate);
            }
        }
    };

    // Auto-mask digits into DD/MM/YYYY format as user types
    const handleTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const raw = e.target.value;

        // Allow user to clear completely
        if (!raw) {
            setDisplayVal('');
            notifyChange('');
            return;
        }

        // Strip non-digit and non-slash characters
        const cleaned = raw.replace(/[^\d/]/g, '');

        // Auto-insert slashes if user is typing continuous digits
        let masked = cleaned;
        const digitsOnly = cleaned.replace(/\D/g, '');

        if (digitsOnly.length > 0 && !cleaned.includes('/')) {
            if (digitsOnly.length <= 2) {
                masked = digitsOnly;
            } else if (digitsOnly.length <= 4) {
                masked = `${digitsOnly.slice(0, 2)}/${digitsOnly.slice(2)}`;
            } else {
                masked = `${digitsOnly.slice(0, 2)}/${digitsOnly.slice(2, 4)}/${digitsOnly.slice(4, 8)}`;
            }
        }

        setDisplayVal(masked);

        // If a full 10-char DD/MM/YYYY string is formed, validate and commit
        if (masked.length === 10) {
            const iso = parseIndianDate(masked);
            if (iso) {
                // Check min/max bounds if specified
                if (min && iso < min) return;
                if (max && iso > max) return;
                notifyChange(iso);
            }
        }
    };

    const handleBlur = () => {
        setIsFocused(false);
        if (!displayVal) {
            notifyChange('');
            return;
        }

        // On blur, if date is valid, ensure formatted; if invalid, revert to last known value
        const iso = parseIndianDate(displayVal);
        if (iso) {
            if (min && iso < min) {
                setDisplayVal(formatToIndianDisplay(value));
                return;
            }
            if (max && iso > max) {
                setDisplayVal(formatToIndianDisplay(value));
                return;
            }
            setDisplayVal(formatToIndianDisplay(iso));
            notifyChange(iso);
        } else {
            // Revert back to last valid prop value
            setDisplayVal(formatToIndianDisplay(value));
        }
    };

    const handleFocus = () => {
        setIsFocused(true);
    };

    // Open native browser picker dialog
    const openDatePicker = () => {
        if (disabled) return;
        if (nativePickerRef.current) {
            try {
                if (typeof nativePickerRef.current.showPicker === 'function') {
                    nativePickerRef.current.showPicker();
                } else {
                    nativePickerRef.current.focus();
                    nativePickerRef.current.click();
                }
            } catch {
                // Fallback for older browser engines
                nativePickerRef.current.focus();
                nativePickerRef.current.click();
            }
        }
    };

    // Handler when user selects a date from native browser calendar dialog
    const handleNativeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const pickedIso = e.target.value;
        if (pickedIso) {
            setDisplayVal(formatToIndianDisplay(pickedIso));
            notifyChange(pickedIso);
        }
    };

    const handleClear = (e: React.MouseEvent) => {
        e.stopPropagation();
        setDisplayVal('');
        notifyChange('');
        if (textInputRef.current) {
            textInputRef.current.focus();
        }
    };

    return (
        <div className={`relative inline-flex items-center ${containerClassName}`}>
            {/* The visible, masked text input displaying DD/MM/YYYY */}
            <input
                ref={textInputRef}
                type="text"
                inputMode="numeric"
                id={id}
                name={name}
                value={displayVal}
                placeholder={placeholder}
                disabled={disabled}
                required={required}
                autoFocus={autoFocus}
                onChange={handleTextChange}
                onFocus={handleFocus}
                onBlur={handleBlur}
                title={title}
                maxLength={10}
                className={className || "w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-dark-text font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"}
            />

            {/* Clear Button (Optional, when date is populated) */}
            {allowClear && !disabled && displayVal && (
                <button
                    type="button"
                    tabIndex={-1}
                    onClick={handleClear}
                    title="Clear date"
                    className="absolute right-7 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
                >
                    <X className="w-3.5 h-3.5" />
                </button>
            )}

            {/* Calendar Icon Button */}
            {showCalendarIcon && (
                <button
                    type="button"
                    tabIndex={-1}
                    disabled={disabled}
                    onClick={openDatePicker}
                    title="Open calendar"
                    className="absolute right-2.5 p-1 text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                    <Calendar className="w-4 h-4" />
                </button>
            )}

            {/* Hidden native date input used purely as the picker engine */}
            <input
                ref={nativePickerRef}
                type="date"
                tabIndex={-1}
                aria-hidden="true"
                value={value}
                min={min}
                max={max}
                disabled={disabled}
                onChange={handleNativeChange}
                className="sr-only pointer-events-none"
            />
        </div>
    );
};

export default IndianDateInput;
