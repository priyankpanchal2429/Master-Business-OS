import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';
import {
    formatToIndianDisplay,
    parseIndianDate
} from '../../utils/dateUtils';
import { getHolidayEntriesForDate } from '../../features/payroll/holiday-utils';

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

const WEEKDAY_SHORT = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const;

const toLocalIso = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

const parseIsoLocal = (iso: string): Date | null => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
    const [y, m, d] = iso.split('-').map(Number);
    const parsed = new Date(y, m - 1, d);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
};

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
    const [displayVal, setDisplayVal] = useState<string>(() => formatToIndianDisplay(value));
    const [isFocused, setIsFocused] = useState<boolean>(false);
    const [isOpen, setIsOpen] = useState<boolean>(false);
    const [popoverPos, setPopoverPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
    const [viewMonth, setViewMonth] = useState<Date>(() => {
        const parsed = parseIsoLocal(value) || new Date();
        return new Date(parsed.getFullYear(), parsed.getMonth(), 1);
    });

    const wrapperRef = useRef<HTMLDivElement>(null);
    const popoverRef = useRef<HTMLDivElement>(null);
    const nativePickerRef = useRef<HTMLInputElement>(null);
    const textInputRef = useRef<HTMLInputElement>(null);

    const todayIso = useMemo(() => toLocalIso(new Date()), []);

    // Synchronize local display with incoming external `value` prop
    useEffect(() => {
        if (!isFocused) {
            setDisplayVal(formatToIndianDisplay(value));
        }
    }, [value, isFocused]);

    // Emit change back to parent as standard YYYY-MM-DD
    const notifyChange = useCallback(
        (isoDate: string) => {
            if (isoDate !== value) {
                if (onChange) {
                    onChange({ target: { value: isoDate, name } });
                }
                if (onDateChange) {
                    onDateChange(isoDate);
                }
            }
        },
        [value, onChange, onDateChange, name]
    );

    const computePopoverPosition = useCallback(() => {
        if (!wrapperRef.current || typeof window === 'undefined') return;
        const rect = wrapperRef.current.getBoundingClientRect();
        const popoverWidth = 276;
        const estimatedHeight = 310;
        const spaceBelow = window.innerHeight - rect.bottom;
        const top =
            spaceBelow >= estimatedHeight || spaceBelow >= rect.top
                ? rect.bottom + 6
                : Math.max(8, rect.top - estimatedHeight);
        const left = Math.max(8, Math.min(rect.left, window.innerWidth - popoverWidth - 8));
        setPopoverPos({ top, left });
    }, []);

    useEffect(() => {
        if (!isOpen) return;
        computePopoverPosition();

        const handleOutsideMouseDown = (event: MouseEvent) => {
            const target = event.target as Node;
            if (
                wrapperRef.current?.contains(target) ||
                popoverRef.current?.contains(target)
            ) {
                return;
            }
            setIsOpen(false);
        };

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setIsOpen(false);
            }
        };

        const handleViewportChange = () => computePopoverPosition();

        document.addEventListener('mousedown', handleOutsideMouseDown);
        document.addEventListener('keydown', handleKeyDown);
        window.addEventListener('resize', handleViewportChange);
        window.addEventListener('scroll', handleViewportChange, true);

        return () => {
            document.removeEventListener('mousedown', handleOutsideMouseDown);
            document.removeEventListener('keydown', handleKeyDown);
            window.removeEventListener('resize', handleViewportChange);
            window.removeEventListener('scroll', handleViewportChange, true);
        };
    }, [isOpen, computePopoverPosition]);

    // Auto-mask digits into DD/MM/YYYY format as user types
    const handleTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const raw = e.target.value;

        if (!raw) {
            setDisplayVal('');
            notifyChange('');
            return;
        }

        const cleaned = raw.replace(/[^\d/]/g, '');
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

        if (masked.length === 10) {
            const iso = parseIndianDate(masked);
            if (iso) {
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
            setDisplayVal(formatToIndianDisplay(value));
        }
    };

    const handleFocus = () => {
        setIsFocused(true);
    };

    const toggleDatePicker = () => {
        if (disabled) return;
        if (!isOpen) {
            const anchor = parseIsoLocal(value) || new Date();
            setViewMonth(new Date(anchor.getFullYear(), anchor.getMonth(), 1));
            computePopoverPosition();
        }
        setIsOpen((prev) => !prev);
    };

    const handleNativeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const pickedIso = e.target.value;
        if (pickedIso) {
            setDisplayVal(formatToIndianDisplay(pickedIso));
            notifyChange(pickedIso);
        }
    };

    const handleSelectIso = (isoDate: string) => {
        if (min && isoDate < min) return;
        if (max && isoDate > max) return;
        setDisplayVal(formatToIndianDisplay(isoDate));
        notifyChange(isoDate);
        setIsOpen(false);
    };

    const handleClear = (e: React.MouseEvent) => {
        e.stopPropagation();
        setDisplayVal('');
        notifyChange('');
        setIsOpen(false);
        textInputRef.current?.focus();
    };

    const calendarCells = useMemo(() => {
        const year = viewMonth.getFullYear();
        const month = viewMonth.getMonth();
        const firstWeekday = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const total = firstWeekday + daysInMonth > 35 ? 42 : 35;
        const start = new Date(year, month, 1 - firstWeekday);

        return Array.from({ length: total }, (_, idx) => {
            const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + idx);
            const iso = toLocalIso(d);
            const holidays = getHolidayEntriesForDate(iso);
            return {
                iso,
                day: d.getDate(),
                inMonth: d.getMonth() === month,
                isSunday: d.getDay() === 0,
                holidays
            };
        });
    }, [viewMonth]);

    const monthHeader = viewMonth.toLocaleDateString('en-IN', {
        month: 'short',
        year: 'numeric'
    });

    const portalPopover =
        isOpen && typeof document !== 'undefined'
            ? createPortal(
                  <div
                      ref={popoverRef}
                      role="dialog"
                      aria-label="Choose date"
                      style={{ top: popoverPos.top, left: popoverPos.left, width: 276 }}
                      className="fixed z-[9999] rounded-2xl border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-card shadow-xl shadow-slate-900/10 p-3 select-none"
                  >
                      {/* Month Switcher */}
                      <div className="flex items-center justify-between mb-2.5">
                          <button
                              type="button"
                              onClick={() =>
                                  setViewMonth(
                                      (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
                                  )
                              }
                              aria-label="Previous month"
                              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-dark-border/60 transition-colors"
                          >
                              <ChevronLeft className="w-4 h-4" />
                          </button>

                          <span className="text-xs font-bold text-slate-900 dark:text-dark-text tracking-tight">
                              {monthHeader}
                          </span>

                          <button
                              type="button"
                              onClick={() =>
                                  setViewMonth(
                                      (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
                                  )
                              }
                              aria-label="Next month"
                              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-dark-border/60 transition-colors"
                          >
                              <ChevronRight className="w-4 h-4" />
                          </button>
                      </div>

                      {/* Weekday Headers */}
                      <div className="grid grid-cols-7 gap-0.5 mb-1">
                          {WEEKDAY_SHORT.map((label, idx) => (
                              <div
                                  key={label}
                                  className={`text-center text-[10px] font-bold py-1 ${
                                      idx === 0
                                          ? 'text-rose-500 dark:text-rose-400'
                                          : 'text-slate-400 dark:text-slate-500'
                                  }`}
                              >
                                  {label}
                              </div>
                          ))}
                      </div>

                      {/* Day Buttons */}
                      <div className="grid grid-cols-7 gap-0.5">
                          {calendarCells.map((cell) => {
                              const isOutOfBounds =
                                  (Boolean(min) && cell.iso < min!) ||
                                  (Boolean(max) && cell.iso > max!);
                              const isSelected = cell.iso === value;
                              const isToday = cell.iso === todayIso;
                              const holidayTitle =
                                  cell.holidays.map((h) => h.name).join(' / ') ||
                                  (cell.isSunday ? 'Sunday' : '');

                              return (
                                  <button
                                      key={cell.iso}
                                      type="button"
                                      disabled={isOutOfBounds}
                                      title={holidayTitle}
                                      onClick={() => handleSelectIso(cell.iso)}
                                      className={`relative h-8 w-full rounded-lg text-xs font-semibold flex flex-col items-center justify-center transition-colors ${
                                          isSelected
                                              ? 'bg-[#1C47C5] text-white shadow-sm'
                                              : isToday
                                              ? 'border border-[#1C47C5]/60 text-[#1C47C5] dark:text-blue-400 bg-blue-50/70 dark:bg-blue-950/30'
                                              : !cell.inMonth
                                              ? 'text-slate-300 dark:text-slate-600 hover:bg-slate-50 dark:hover:bg-dark-border/30'
                                              : cell.holidays.length > 0
                                              ? 'text-violet-700 dark:text-violet-300 bg-violet-50/70 dark:bg-violet-950/30 hover:bg-violet-100/80'
                                              : cell.isSunday
                                              ? 'text-rose-500 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30'
                                              : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-dark-border/50'
                                      } disabled:opacity-30 disabled:cursor-not-allowed`}
                                  >
                                      <span>{cell.day}</span>
                                      {cell.holidays.length > 0 && !isSelected && (
                                          <span className="w-1 h-1 rounded-full bg-violet-500 dark:bg-violet-400 -mt-0.5" />
                                      )}
                                  </button>
                              );
                          })}
                      </div>

                      {/* Footer Actions */}
                      <div className="mt-2 pt-2 border-t border-slate-100 dark:border-dark-border flex items-center justify-between text-[11px]">
                          <button
                              type="button"
                              disabled={(Boolean(min) && todayIso < min!) || (Boolean(max) && todayIso > max!)}
                              onClick={() => handleSelectIso(todayIso)}
                              className="px-2 py-1 rounded-md font-semibold text-[#1C47C5] dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 disabled:opacity-40 transition-colors"
                          >
                              Today
                          </button>
                          <button
                              type="button"
                              onClick={() => setIsOpen(false)}
                              className="px-2 py-1 rounded-md font-semibold text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-dark-border/50 transition-colors"
                          >
                              Close
                          </button>
                      </div>
                  </div>,
                  document.body
              )
            : null;

    return (
        <div ref={wrapperRef} className={`relative inline-flex items-center ${containerClassName}`}>
            {/* Visible masked text input displaying DD/MM/YYYY */}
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
                className={
                    className ||
                    'w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl pl-3 pr-9 py-2 text-sm text-slate-900 dark:text-dark-text font-medium focus:outline-none focus:ring-2 focus:ring-[#1C47C5]/20 focus:border-[#1C47C5] transition-all'
                }
            />

            {allowClear && !disabled && displayVal && (
                <button
                    type="button"
                    tabIndex={-1}
                    onClick={handleClear}
                    title="Clear date"
                    className="absolute right-8 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
                >
                    <X className="w-3.5 h-3.5" />
                </button>
            )}

            {showCalendarIcon && (
                <button
                    type="button"
                    tabIndex={-1}
                    disabled={disabled}
                    onClick={toggleDatePicker}
                    title="Open calendar"
                    aria-expanded={isOpen}
                    className={`absolute right-2.5 p-1 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                        isOpen
                            ? 'text-[#1C47C5] dark:text-blue-400'
                            : 'text-slate-400 hover:text-[#1C47C5] dark:hover:text-blue-400'
                    }`}
                >
                    <Calendar className="w-4 h-4" />
                </button>
            )}

            {/* Preserved sr-only input for screen-reader & SSR structural compatibility */}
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

            {portalPopover}
        </div>
    );
};

export default IndianDateInput;
