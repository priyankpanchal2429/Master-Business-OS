'use client';

import React, { useState, useMemo, useRef } from 'react';
import html2canvas from 'html2canvas';
import { useToast } from '../../components/ui/Toast';
import { STANDARD_GST_RATES } from '../../utils/taxUtils';
import { formatIndianDate } from '../../utils/dateUtils';

// --- Calculation Logic ---
interface CalculationResult {
    basePrice: number;
    gstAmount: number;
    costWithGst: number;
    profitAmount: number;
    finalTotal: number;
    markupPercent: number;
    marginPercent: number;
}

function calculateMotorPrice(
    basePrice: number,
    gstRate: number,
    profitType: 'percentage' | 'fixed',
    profitValue: number
): CalculationResult {
    const gstAmount = basePrice * (gstRate / 100);
    const costWithGst = basePrice + gstAmount;

    let profitAmount = 0;
    if (profitType === 'percentage') {
        profitAmount = costWithGst * (profitValue / 100);
    } else {
        profitAmount = profitValue;
    }

    const finalTotal = costWithGst + profitAmount;
    const markupPercent = costWithGst > 0 ? (profitAmount / costWithGst) * 100 : 0;
    const marginPercent = finalTotal > 0 ? (profitAmount / finalTotal) * 100 : 0;

    return {
        basePrice,
        gstAmount,
        costWithGst,
        profitAmount,
        finalTotal,
        markupPercent,
        marginPercent,
    };
}

// --- Currency Formatter ---
const formatCurrency = (value: number): string => {
    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
    }).format(value);
};

// --- Number Formatter for Input Display (Indian Format) ---
const formatIndianNumber = (value: number): string => {
    if (value === 0) return '0';
    return new Intl.NumberFormat('en-IN').format(value);
};

// --- Saved Calculation Interface ---
interface SavedCalculation {
    id: number;
    name: string;
    basePrice: number;
    gstRate: number;
    costWithGst: number;
    profitAmount: number;
    finalTotal: number;
    date: string;
}

// --- Summary Modal ---
interface SummaryModalProps {
    isOpen: boolean;
    onClose: () => void;
    calculation: CalculationResult & { name: string; gstRate: number };
    showToast: (msg: string, type: 'success' | 'error' | 'info') => void;
}

const SummaryModal: React.FC<SummaryModalProps> = ({
    isOpen,
    onClose,
    calculation,
    showToast
}) => {
    const contentRef = useRef<HTMLDivElement>(null);

    if (!isOpen) return null;

    // Current Date/Time
    const now = new Date();
    const dateTimeStr = now.toLocaleString('en-IN', {
        day: 'numeric',
        month: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        second: '2-digit',
        hour12: true
    });

    // Download as Image
    const handleDownload = async () => {
        if (!contentRef.current) return;

        try {
            const canvas = await html2canvas(contentRef.current, {
                backgroundColor: '#ffffff',
                scale: 2,
            });

            const link = document.createElement('a');
            link.download = `motor-price-${calculation.name || 'calculation'}-${Date.now()}.png`;
            link.href = canvas.toDataURL('image/png');
            link.click();
        } catch (error) {
            console.error('Failed to download image:', error);
            showToast('Failed to generate image. Please try again.', 'error');
        }
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            {/* Backdrop */}
            <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />

            {/* Modal */}
            <div className="relative bg-white dark:bg-dark-card rounded-2xl shadow-2xl max-w-lg w-full max-h-[90vh] overflow-auto">
                {/* Header */}
                <div className="flex items-center justify-between p-5 border-b border-gray-200">
                    <h2 className="text-xl font-bold text-gray-900">Price Summary</h2>
                    <button
                        onClick={onClose}
                        className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 text-gray-500 hover:text-gray-700 transition-colors"
                    >
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>

                {/* Content */}
                <div ref={contentRef} className="p-6 space-y-5 bg-white dark:bg-dark-card">
                    {/* Title Row */}
                    <div className="flex items-center justify-between">
                        <div>
                            <h3 className="text-2xl font-bold text-gray-900">
                                {calculation.name || 'Motor Price'}
                            </h3>
                            <p className="text-sm text-gray-500 mt-1">Price Calculation Summary</p>
                        </div>
                        <span className="text-xs text-gray-500 bg-gray-100 px-3 py-1 rounded-full">
                            {dateTimeStr}
                        </span>
                    </div>

                    {/* Cost Breakdown Card */}
                    <div className="bg-gray-50 rounded-xl p-5 border border-gray-200">
                        <h4 className="text-sm font-semibold text-gray-500 mb-4">Cost Breakdown</h4>

                        <div className="space-y-3">
                            <div className="flex justify-between">
                                <span className="text-gray-600">Base Price</span>
                                <span className="font-semibold text-gray-900">{formatCurrency(calculation.basePrice)}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-gray-600">GST ({calculation.gstRate}%)</span>
                                <span className="font-semibold text-gray-900">+ {formatCurrency(calculation.gstAmount)}</span>
                            </div>
                        </div>

                        <div className="border-t border-gray-200 mt-4 pt-4">
                            <div className="flex justify-between">
                                <span className="font-bold text-gray-900">Landed Cost</span>
                                <span className="text-lg font-bold text-gray-900">{formatCurrency(calculation.costWithGst)}</span>
                            </div>
                        </div>
                    </div>

                    {/* Profit Card */}
                    <div className="bg-gray-50 rounded-xl p-5 border border-gray-200">
                        <h4 className="text-sm font-semibold text-gray-500 mb-4">Profit Details</h4>

                        <div className="space-y-3">
                            <div className="flex justify-between">
                                <span className="text-gray-600">Profit Amount</span>
                                <span className="font-semibold text-gray-900">{formatCurrency(calculation.profitAmount)}</span>
                            </div>
                            <div className="flex gap-3">
                                <span className="bg-gray-100 text-gray-700 text-xs font-bold px-3 py-1 rounded-full">
                                    {calculation.markupPercent.toFixed(1)}% Markup
                                </span>
                                <span className="bg-gray-100 text-gray-700 text-xs font-bold px-3 py-1 rounded-full">
                                    {calculation.marginPercent.toFixed(1)}% Margin
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Final Price */}
                    <div className="bg-slate-900 rounded-xl p-5 text-white">
                        <div className="flex justify-between items-center">
                            <span className="font-bold text-lg">Final Sell Price</span>
                            <span className="text-3xl font-black">{formatCurrency(calculation.finalTotal)}</span>
                        </div>
                    </div>
                </div>

                {/* Footer */}
                <div className="flex items-center justify-end gap-3 p-5 border-t border-gray-200 bg-gray-50 rounded-b-2xl">
                    <button
                        onClick={onClose}
                        className="px-6 py-2.5 rounded-xl font-semibold text-gray-700 border border-gray-300 hover:bg-gray-100 transition-colors"
                    >
                        Close
                    </button>
                    <button
                        onClick={handleDownload}
                        className="px-6 py-2.5 rounded-xl font-semibold text-white bg-slate-700 hover:bg-slate-600 transition-colors flex items-center gap-2"
                    >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                        </svg>
                        Download Image
                    </button>
                </div>
            </div>
        </div>
    );
};

// --- Main Component ---
export const MotorPriceCalculator: React.FC = () => {
    const { showToast } = useToast();
    const [motorName, setMotorName] = useState<string>('');
    const [basePrice, setBasePrice] = useState<number>(10000);
    const [displayValue, setDisplayValue] = useState<string>('10,000');
    const [gstRate, setGstRate] = useState<number>(18);
    const [profitType, setProfitType] = useState<'percentage' | 'fixed'>('percentage');
    const [profitValue, setProfitValue] = useState<number>(10);
    const [profitDisplayValue, setProfitDisplayValue] = useState<string>('10');
    const [showSummary, setShowSummary] = useState<boolean>(false);
    const [savedCalculations, setSavedCalculations] = useState<SavedCalculation[]>(() => {
        const saved = localStorage.getItem('saved_motor_calculations');
        return saved ? JSON.parse(saved) : [];
    });

    // Handle price input change - format in real-time
    const handlePriceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const raw = e.target.value.replace(/,/g, '');

        // Only allow digits
        if (raw && !/^\d*$/.test(raw)) return;

        const num = parseInt(raw, 10) || 0;
        setBasePrice(num);
        setDisplayValue(num === 0 ? '' : formatIndianNumber(num));
    };

    // Handle profit value change
    const handleProfitChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const raw = e.target.value.replace(/,/g, '');

        // Allow digits and one decimal point
        if (raw && !/^\d*\.?\d*$/.test(raw)) return;

        setProfitDisplayValue(raw);
        setProfitValue(parseFloat(raw) || 0);
    };

    // Calculated Values
    const result = useMemo<CalculationResult>(() => {
        return calculateMotorPrice(basePrice, gstRate, profitType, profitValue);
    }, [basePrice, gstRate, profitType, profitValue]);

    // GST Options (Statutory Slabs: 5%, 12%, 18%, 28%)
    const gstOptions = STANDARD_GST_RATES;

    // Save calculation
    const handleSave = () => {
        if (!motorName || basePrice === 0) {
            showToast('Please enter Motor Name and Base Price', 'error');
            return;
        }

        const calculation: SavedCalculation = {
            id: Date.now(),
            name: motorName,
            basePrice: result.basePrice,
            gstRate,
            costWithGst: result.costWithGst,
            profitAmount: result.profitAmount,
            finalTotal: result.finalTotal,
            date: new Date().toISOString(),
        };

        const updated = [calculation, ...savedCalculations];
        setSavedCalculations(updated);
        localStorage.setItem('saved_motor_calculations', JSON.stringify(updated));
    };

    // Delete saved calculation
    const handleDelete = (id: number) => {
        const updated = savedCalculations.filter(m => m.id !== id);
        setSavedCalculations(updated);
        localStorage.setItem('saved_motor_calculations', JSON.stringify(updated));
    };

    return (
        <div className="space-y-6">
            {/* Motor Name Input */}
            <div>
                <label className="block text-xs font-semibold text-slate-500 dark:text-dark-muted mb-2 uppercase tracking-wider">
                    Motor Name
                </label>
                <input
                    type="text"
                    value={motorName}
                    onChange={(e) => setMotorName(e.target.value)}
                    className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-4 py-3 text-slate-900 dark:text-dark-text focus:outline-none focus:border-slate-300 focus:ring-1 focus:ring-slate-200"
                    placeholder="e.g., 1 HP Submersible Motor"
                />
            </div>

            {/* Two Column Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Left Column - Inputs */}
                <div className="space-y-5">
                    {/* Base Price & GST Row */}
                    <div className="grid grid-cols-5 gap-3">
                        <div className="col-span-3">
                            <label className="block text-xs font-semibold text-slate-500 dark:text-dark-muted mb-2 uppercase tracking-wider">
                                Base Price
                            </label>
                            <div className="relative">
                                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-medium">₹</span>
                                <input
                                    type="text"
                                    inputMode="numeric"
                                    value={displayValue}
                                    onChange={handlePriceChange}
                                    className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-4 pl-10 py-3 text-slate-900 dark:text-dark-text text-lg font-mono focus:outline-none focus:border-slate-300 focus:ring-1 focus:ring-slate-200"
                                    placeholder="10,000"
                                />
                            </div>
                        </div>
                        <div className="col-span-2">
                            <label className="block text-xs font-semibold text-slate-500 dark:text-dark-muted mb-2 uppercase tracking-wider">
                                GST Rate
                            </label>
                            <select
                                value={gstRate}
                                onChange={(e) => setGstRate(Number(e.target.value))}
                                className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-4 py-3 text-slate-900 dark:text-dark-text focus:outline-none focus:border-slate-300 focus:ring-1 focus:ring-slate-200 appearance-none cursor-pointer"
                            >
                                {gstOptions.map((rate) => (
                                    <option key={rate} value={rate} className="bg-white dark:bg-dark-card">
                                        {rate}%
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {/* Profit Input */}
                    <div>
                        <label className="block text-xs font-semibold text-slate-500 dark:text-dark-muted mb-2 uppercase tracking-wider">
                            My Profit
                        </label>
                        <div className="flex gap-3">
                            <div className="relative flex-1">
                                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-semibold">
                                    {profitType === 'percentage' ? '%' : '₹'}
                                </span>
                                <input
                                    type="text"
                                    inputMode="decimal"
                                    value={profitDisplayValue}
                                    onChange={handleProfitChange}
                                    className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-4 pl-10 py-3 text-slate-900 dark:text-dark-text text-lg font-mono focus:outline-none focus:border-slate-300 focus:ring-1 focus:ring-slate-200"
                                />
                            </div>
                            <button
                                onClick={() => {
                                    setProfitType(profitType === 'percentage' ? 'fixed' : 'percentage');
                                }}
                                className="px-5 py-3 rounded-xl font-semibold text-sm bg-slate-100 dark:bg-dark-hover text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-dark-border hover:bg-slate-200 hover:text-slate-900 transition-all"
                            >
                                {profitType === 'percentage' ? 'Percent' : 'Fixed ₹'}
                            </button>
                        </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex gap-3">
                        <button
                            onClick={handleSave}
                            className="flex-1 py-3 rounded-xl font-bold text-white bg-slate-700 hover:bg-slate-600 transition-all flex items-center justify-center gap-2"
                        >
                            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" />
                            </svg>
                            Save
                        </button>
                        <button
                            onClick={() => setShowSummary(true)}
                            className="flex-1 py-3 rounded-xl font-bold text-white bg-slate-900 hover:bg-slate-800 transition-all shadow-sm flex items-center justify-center gap-2"
                        >
                            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                            View & Share
                        </button>
                    </div>
                </div>

                {/* Right Column - Results */}
                <div className="bg-slate-50 dark:bg-dark-bg rounded-2xl border border-slate-100 dark:border-dark-card p-5 space-y-4">
                    {/* Base Price */}
                    <div className="flex justify-between items-center">
                        <span className="text-slate-500 dark:text-dark-muted">Base Price</span>
                        <span className="text-lg font-bold text-slate-900 dark:text-dark-text font-mono">
                            {formatCurrency(result.basePrice)}
                        </span>
                    </div>

                    {/* GST */}
                    <div className="flex justify-between items-center">
                        <span className="text-slate-500 dark:text-dark-muted">GST ({gstRate}%)</span>
                        <span className="text-lg font-bold text-slate-700 font-mono">
                            + {formatCurrency(result.gstAmount)}
                        </span>
                    </div>

                    {/* Landed Cost Separator */}
                    <div className="border-t border-dashed border-slate-200 dark:border-dark-border pt-3">
                        <div className="flex justify-between items-center">
                            <span className="text-slate-900 dark:text-dark-text font-semibold">Landed Cost</span>
                            <span className="text-lg font-bold text-slate-900 dark:text-dark-text font-mono">
                                {formatCurrency(result.costWithGst)}
                            </span>
                        </div>
                    </div>

                    {/* Profit */}
                    <div className="flex justify-between items-center">
                        <span className="text-slate-500 dark:text-dark-muted">Profit</span>
                        <span className="text-lg font-bold text-slate-700 font-mono">
                            + {formatCurrency(result.profitAmount)}
                        </span>
                    </div>

                    {/* Markup & Margin Badges */}
                    <div className="flex gap-3">
                        <span className="bg-slate-100 dark:bg-dark-hover text-slate-600 dark:text-slate-300 text-xs font-bold px-3 py-1.5 rounded-full border border-slate-200 dark:border-dark-border">
                            {result.markupPercent.toFixed(1)}% Markup
                        </span>
                        <span className="bg-slate-100 dark:bg-dark-hover text-slate-600 dark:text-slate-300 text-xs font-bold px-3 py-1.5 rounded-full border border-slate-200 dark:border-dark-border">
                            {result.marginPercent.toFixed(1)}% Margin
                        </span>
                    </div>

                    {/* Final Price */}
                    <div className="border-t-2 border-slate-200 dark:border-dark-border pt-4">
                        <div className="flex justify-between items-center">
                            <span className="text-slate-900 dark:text-dark-text font-bold text-lg">Total Sell Price</span>
                            <span className="text-3xl font-black text-slate-900 dark:text-dark-text font-mono">
                                {formatCurrency(result.finalTotal)}
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Saved Calculations History */}
            {savedCalculations.length > 0 && (
                <div className="mt-6">
                    <h4 className="text-sm font-semibold text-slate-500 dark:text-dark-muted mb-4 uppercase tracking-wider">
                        Saved Calculations
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {savedCalculations.slice(0, 6).map((calc) => (
                            <div
                                key={calc.id}
                                className="bg-slate-50 dark:bg-dark-bg border border-slate-100 dark:border-dark-card rounded-xl p-4 flex flex-col gap-2"
                            >
                                <div className="flex justify-between items-start">
                                    <span className="font-semibold text-slate-900 dark:text-dark-text truncate max-w-[70%]">
                                        {calc.name}
                                    </span>
                                    <button
                                        onClick={() => handleDelete(calc.id)}
                                        className="text-slate-500 dark:text-dark-muted hover:text-red-400 transition-colors"
                                    >
                                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                        </svg>
                                    </button>
                                </div>
                                <div className="text-xs text-slate-400">
                                    Cost: {formatCurrency(calc.costWithGst)} • Profit: {formatCurrency(calc.profitAmount)}
                                </div>
                                <div className="flex justify-between items-center pt-2 border-t border-slate-100 dark:border-dark-card">
                                    <span className="text-xs text-slate-400">
                                        {formatIndianDate(calc.date)}
                                    </span>
                                    <span className="font-bold text-slate-900 dark:text-dark-text">
                                        {formatCurrency(calc.finalTotal)}
                                    </span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Note */}
            <div className="bg-slate-50 dark:bg-dark-bg border border-slate-100 dark:border-dark-card rounded-xl px-4 py-3">
                <p className="text-sm text-slate-500 dark:text-dark-muted">
                    <span className="font-bold">Tip:</span> Markup = Profit / Cost. Margin = Profit / Sell Price.
                </p>
            </div>

            {/* Summary Modal */}
            <SummaryModal
                isOpen={showSummary}
                onClose={() => setShowSummary(false)}
                calculation={{
                    name: motorName || 'New Motor',
                    gstRate,
                    ...result
                }}
                showToast={showToast}
            />
        </div>
    );
};
