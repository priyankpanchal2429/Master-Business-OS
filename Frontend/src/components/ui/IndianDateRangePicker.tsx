import React from 'react';
import { IndianDateInput } from './IndianDateInput';

export interface IndianDateRangePickerProps {
    startDate: string; // 'YYYY-MM-DD'
    endDate: string; // 'YYYY-MM-DD'
    onStartDateChange: (dateStr: string) => void;
    onEndDateChange: (dateStr: string) => void;
    min?: string;
    max?: string;
    disabled?: boolean;
    className?: string;
    inputClassName?: string;
}

export const IndianDateRangePicker: React.FC<IndianDateRangePickerProps> = ({
    startDate,
    endDate,
    onStartDateChange,
    onEndDateChange,
    min,
    max,
    disabled = false,
    className = '',
    inputClassName = ''
}) => {
    return (
        <div
            className={`flex items-center gap-2 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl p-1.5 shadow-sm ${className}`}
        >
            <IndianDateInput
                value={startDate}
                max={endDate || max}
                min={min}
                disabled={disabled}
                onDateChange={onStartDateChange}
                onChange={e => onStartDateChange(e.target.value)}
                placeholder="DD/MM/YYYY"
                title="Start Date (DD/MM/YYYY)"
                className={inputClassName || "bg-transparent text-slate-900 dark:text-dark-text text-sm border-none focus:ring-0 px-2 py-1 outline-none w-28 font-medium"}
            />
            <span className="text-slate-400 font-bold text-xs uppercase select-none px-0.5">to</span>
            <IndianDateInput
                value={endDate}
                min={startDate || min}
                max={max}
                disabled={disabled}
                onDateChange={onEndDateChange}
                onChange={e => onEndDateChange(e.target.value)}
                placeholder="DD/MM/YYYY"
                title="End Date (DD/MM/YYYY)"
                className={inputClassName || "bg-transparent text-slate-900 dark:text-dark-text text-sm border-none focus:ring-0 px-2 py-1 outline-none w-28 font-medium"}
            />
        </div>
    );
};

export default IndianDateRangePicker;
