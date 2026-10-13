import React, { useState, useRef, useEffect } from 'react';
import { Calendar, ChevronDown, Check, ShieldAlert, Sparkles, Settings } from 'lucide-react';
import { useBusinessYear } from '../contexts/BusinessYearContext';
import { formatIndianDate } from '../utils/dateUtils';
import { useNavigate } from 'react-router-dom';

export const YearSwitcher: React.FC = () => {
    const {
        years,
        selectedYear,
        activeYear,
        isHistorical,
        switchYear,
    } = useBusinessYear();

    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const navigate = useNavigate();

    // Close when clicking outside
    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
                setIsOpen(false);
            }
        };
        if (isOpen) {
            document.addEventListener('mousedown', handleClickOutside);
        }
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [isOpen]);

    if (!selectedYear) return null;

    const isActive = selectedYear._id === activeYear?._id;

    return (
        <div className="relative" ref={dropdownRef}>
            {/* Trigger Button */}
            <button
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-semibold transition-all border shadow-sm ${
                    isHistorical
                        ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30 hover:bg-amber-500/20'
                        : 'bg-slate-100 hover:bg-slate-200 dark:bg-dark-bg dark:hover:bg-dark-hover text-slate-800 dark:text-slate-200 border-slate-200 dark:border-dark-border'
                }`}
                title="Switch Operating Financial Year"
            >
                <Calendar className={`w-3.5 h-3.5 ${isHistorical ? 'text-amber-600 dark:text-amber-400' : 'text-blue-500'}`} />
                <span className="font-bold">{selectedYear.name}</span>

                {/* Status Dot */}
                {isActive ? (
                    <span className="inline-flex items-center px-1.5 py-0.2 rounded-full text-[9px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                        Live
                    </span>
                ) : (
                    <span className="inline-flex items-center px-1.5 py-0.2 rounded-full text-[9px] font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                        Past
                    </span>
                )}

                <ChevronDown className={`w-3 h-3 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
            </button>

            {/* Dropdown Menu */}
            {isOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-dark-card rounded-2xl shadow-2xl py-2.5 border border-slate-200 dark:border-dark-border z-50 animate-in fade-in slide-in-from-top-2">
                    <div className="px-4 py-2 border-b border-slate-100 dark:border-dark-border mb-1.5">
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-dark-muted">
                                Operational Year
                            </span>
                            <span className="text-[11px] font-medium text-slate-400">
                                Indian Format (DD-MM-YYYY)
                            </span>
                        </div>
                    </div>

                    <div className="max-h-64 overflow-y-auto px-1.5 space-y-1">
                        {years.map((year) => {
                            const isSelected = year._id === selectedYear._id;
                            const isLive = year._id === activeYear?._id;

                            return (
                                <button
                                    key={year._id}
                                    type="button"
                                    onClick={() => {
                                        switchYear(year._id);
                                        setIsOpen(false);
                                    }}
                                    className={`w-full text-left p-2.5 rounded-xl transition-all flex items-start justify-between ${
                                        isSelected
                                            ? 'bg-blue-50/80 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/30'
                                            : 'hover:bg-slate-50 dark:hover:bg-dark-hover border border-transparent'
                                    }`}
                                >
                                    <div className="space-y-0.5">
                                        <div className="flex items-center gap-2">
                                            <span className="text-sm font-bold text-slate-900 dark:text-white">
                                                {year.name}
                                            </span>
                                            {isLive && (
                                                <span className="px-1.5 py-0.2 rounded text-[9px] font-black uppercase bg-emerald-500/20 text-emerald-700 dark:text-emerald-300">
                                                    Current Live
                                                </span>
                                            )}
                                            {year.status === 'UPCOMING' && (
                                                <span className="px-1.5 py-0.2 rounded text-[9px] font-black uppercase bg-purple-500/20 text-purple-700 dark:text-purple-300">
                                                    Upcoming
                                                </span>
                                            )}
                                        </div>

                                        <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                                            {formatIndianDate(year.startDate)} to{' '}
                                            {year.endDate ? formatIndianDate(year.endDate) : 'Ongoing (TBD)'}
                                        </p>

                                        {year.freezeStartDate && year.freezeEndDate && (
                                            <p className="text-[10px] text-amber-600 dark:text-amber-400 font-semibold">
                                                Shutdown: {formatIndianDate(year.freezeStartDate)} to{' '}
                                                {formatIndianDate(year.freezeEndDate)}
                                            </p>
                                        )}
                                    </div>

                                    {isSelected && (
                                        <Check className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-1" />
                                    )}
                                </button>
                            );
                        })}
                    </div>

                    {/* Manage Years footer */}
                    <div className="pt-2 mt-1 border-t border-slate-100 dark:border-dark-border px-2">
                        <button
                            type="button"
                            onClick={() => {
                                setIsOpen(false);
                                navigate('/settings?tab=business-years');
                            }}
                            className="w-full flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-50 dark:hover:bg-dark-hover transition-colors"
                        >
                            <Settings className="w-3.5 h-3.5" />
                            Manage Business Years & Dates
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};
