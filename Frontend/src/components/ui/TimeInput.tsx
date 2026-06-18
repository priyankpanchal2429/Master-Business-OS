import React, { useState, useEffect, useRef } from 'react';
import { Clock } from 'lucide-react';

interface TimeInputProps {
    value: string; // Expects "HH:mm" (24h)
    onChange: (value: string) => void;
    disabled?: boolean;
    placeholder?: string;
    className?: string;
}

// Helper: 24h (HH:mm) -> 12h (hh:mm AA)
const to12h = (time24: string): string => {
    if (!time24) return '';
    const [h, m] = time24.split(':').map(Number);
    if (isNaN(h) || isNaN(m)) return '';
    const suffix = h >= 12 ? 'PM' : 'AM';
    let h12 = h % 12;
    if (h12 === 0) h12 = 12;
    return `${h12.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')} ${suffix}`;
};

// Helper: 12h (hh:mm AA or shorthand) -> 24h (HH:mm)
const to24h = (input: string): string => {
    const clean = input.trim().toLowerCase().replace(/[^0-9ap:]/g, '');
    if (!clean) return '';

    let hours = 0;
    let minutes = 0;
    const isPM = clean.includes('p');
    const isAM = clean.includes('a');

    const numberPart = clean.replace(/[ap]/g, '');
    if (!numberPart) return '';

    if (numberPart.includes(':')) {
        const parts = numberPart.split(':');
        hours = parseInt(parts[0], 10);
        minutes = parseInt(parts[1], 10) || 0;
    } else {
        const num = parseInt(numberPart, 10);
        if (numberPart.toString().length <= 2) {
            hours = num;
        } else if (numberPart.toString().length === 3) {
            hours = parseInt(numberPart.toString().substring(0, 1), 10);
            minutes = parseInt(numberPart.toString().substring(1), 10);
        } else if (numberPart.toString().length === 4) {
            hours = parseInt(numberPart.toString().substring(0, 2), 10);
            minutes = parseInt(numberPart.toString().substring(2), 10);
        }
    }

    if (isPM && hours < 12) hours += 12;
    if (isAM && hours === 12) hours = 0;
    // Default to AM/PM logic if not specified? 
    // Usually shorthand "9" -> 09:00, "6" -> 06:00. 
    // "6p" -> 18:00.

    if (hours >= 24) hours = 23;
    if (minutes >= 60) minutes = 59;

    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
};

export const TimeInput: React.FC<TimeInputProps> = ({
    value,
    onChange,
    disabled,
    placeholder,
    className
}) => {
    const [inputValue, setInputValue] = useState(to12h(value));
    const [showPicker, setShowPicker] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);

    // Close picker when clicking outside
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                setShowPicker(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Sync from prop
    useEffect(() => {
        if (document.activeElement !== inputRef.current) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setInputValue(to12h(value));
        }
    }, [value]);

    const updateTime = (newTime24: string) => {
        onChange(newTime24);
        setInputValue(to12h(newTime24));
    };

    const handleBlur = () => {
        const time24 = to24h(inputValue);
        if (time24) {
            updateTime(time24);
        } else {
            if (inputValue.trim() === '') {
                onChange('');
            } else {
                setInputValue(to12h(value)); // Revert
            }
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            inputRef.current?.blur();
            setShowPicker(false);
        } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault();
            const current24 = to24h(inputValue) || value || '09:00';
            const [h, m] = current24.split(':').map(Number);

            const delta = e.key === 'ArrowUp' ? 1 : -1;
            let totalMins = h * 60 + m + delta;

            // Normalize
            if (totalMins < 0) totalMins += 24 * 60;
            if (totalMins >= 24 * 60) totalMins -= 24 * 60;

            const newH = Math.floor(totalMins / 60);
            const newM = totalMins % 60;
            const newTime24 = `${newH.toString().padStart(2, '0')}:${newM.toString().padStart(2, '0')}`;

            updateTime(newTime24);
        }
    };

    // Picker Helpers
    const hours = Array.from({ length: 12 }, (_, i) => i + 1);
    const minutes = Array.from({ length: 60 }, (_, i) => i);
    const periods = ['AM', 'PM'];

    const handlePickerSelect = (h: number, m: number, p: string) => {
        let hour24 = h;
        if (p === 'PM' && h < 12) hour24 += 12;
        if (p === 'AM' && h === 12) hour24 = 0;

        const newTime24 = `${hour24.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
        updateTime(newTime24);
        // Don't close immediately to allow tweaking? Or close? User said "select a time".
        // Let's close it after full selection implies clicks? 
        // Better to keep open until click outside or explicit close?
        // Let's keep open for multiple adjustments.
    };

    // Parse current for highlighting in picker
    const current24 = to24h(inputValue) || value || '09:00';
    const [curH24, curM] = current24.split(':').map(Number);
    const curP = curH24 >= 12 ? 'PM' : 'AM';
    const curH12 = curH24 % 12 || 12;

    return (
        <div className="relative w-full group" ref={containerRef}>
            <input
                ref={inputRef}
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onBlur={handleBlur}
                onKeyDown={handleKeyDown}
                disabled={disabled}
                placeholder={placeholder}
                className={className}
            />
            {/* Clickable Clock Button */}
            <button
                type="button"
                onClick={() => setShowPicker(!showPicker)}
                disabled={disabled}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-white hover:text-blue-400 transition-colors focus:outline-none"
                tabIndex={-1}
            >
                <Clock className="w-3 h-3" />
            </button>

            {/* Custom Time Picker Popup */}
            {showPicker && (
                <div className="absolute top-full right-0 mt-2 bg-[#1e293b] border border-white/10 rounded-xl p-3 z-50 shadow-2xl flex gap-3 animate-in fade-in zoom-in-95 duration-100 min-w-[200px]">
                    {/* Hours */}
                    <div className="flex flex-col gap-1 max-h-[160px] overflow-y-auto no-scrollbar w-12 text-center border-r border-white/5 pr-1">
                        <span className="text-[10px] text-slate-500 dark:text-dark-muted font-bold mb-1">HR</span>
                        {hours.map(h => (
                            <button
                                key={h}
                                type="button"
                                onClick={() => handlePickerSelect(h, curM, curP)}
                                className={`text-xs py-1 rounded hover:bg-white/10 ${curH12 === h ? 'bg-blue-600 text-white font-bold' : 'text-slate-300'}`}
                            >
                                {h}
                            </button>
                        ))}
                    </div>

                    {/* Minutes */}
                    <div className="flex flex-col gap-1 max-h-[160px] overflow-y-auto no-scrollbar w-12 text-center border-r border-white/5 pr-1">
                        <span className="text-[10px] text-slate-500 dark:text-dark-muted font-bold mb-1">MIN</span>
                        {minutes.map(m => (
                            <button
                                key={m}
                                type="button"
                                onClick={() => handlePickerSelect(curH12, m, curP)}
                                className={`text-xs py-1 rounded hover:bg-white/10 ${curM === m ? 'bg-blue-600 text-white font-bold' : 'text-slate-300'}`}
                            >
                                {m.toString().padStart(2, '0')}
                            </button>
                        ))}
                    </div>

                    {/* AM/PM */}
                    <div className="flex flex-col gap-1 w-12 text-center">
                        <span className="text-[10px] text-slate-500 dark:text-dark-muted font-bold mb-1">PER</span>
                        {periods.map(p => (
                            <button
                                key={p}
                                type="button"
                                onClick={() => handlePickerSelect(curH12, curM, p)}
                                className={`text-xs py-1 rounded hover:bg-white/10 ${curP === p ? 'bg-amber-600 text-white font-bold' : 'text-slate-300'}`}
                            >
                                {p}
                            </button>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};
