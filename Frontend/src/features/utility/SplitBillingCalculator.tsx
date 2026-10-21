'use client';

import React, { useState, useMemo, useRef } from 'react';
import html2canvas from 'html2canvas';
import { useToast } from '../../components/ui/Toast';
import { STANDARD_GST_RATES } from '../../utils/taxUtils';

// --- Calculation Logic ---
interface SplitBillingResult {
    cashComponent: number;
    billableAmount: number;
    gstAmount: number;
    totalPayable: number;
}

function calculateSplitBilling(
    originalPrice: number,
    cashComponent: number,
    gstPercent: number
): SplitBillingResult {
    const billableAmount = Math.max(0, originalPrice - cashComponent);
    const gstAmount = billableAmount * (gstPercent / 100);
    const totalPayable = cashComponent + billableAmount + gstAmount;

    return {
        cashComponent,
        billableAmount,
        gstAmount,
        totalPayable,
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

// --- Estimate Comparison Modal ---
interface EstimateModalProps {
    isOpen: boolean;
    onClose: () => void;
    originalPrice: number;
    gstPercent: number;
    splitResult: SplitBillingResult;
    showToast: (msg: string, type: 'success' | 'error' | 'info') => void;
}

const EstimateComparisonModal: React.FC<EstimateModalProps> = ({
    isOpen,
    onClose,
    originalPrice,
    gstPercent,
    splitResult,
    showToast
}) => {
    const contentRef = useRef<HTMLDivElement>(null);

    if (!isOpen) return null;

    // Standard Invoice (100% Tax)
    const standardGst = originalPrice * (gstPercent / 100);
    const standardTotal = originalPrice + standardGst;

    // Savings
    const savings = standardTotal - splitResult.totalPayable;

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
                scale: 2, // Higher quality
            });

            const link = document.createElement('a');
            link.download = `estimate-${Date.now()}.png`;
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
            <div className="relative bg-white dark:bg-dark-card rounded-2xl shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-auto">
                {/* Header */}
                <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-dark-border">
                    <h2 className="text-xl font-bold text-slate-900 dark:text-dark-text">Estimate Comparison</h2>
                    <button
                        onClick={onClose}
                        className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-dark-hover text-slate-400 hover:text-slate-700 transition-colors"
                    >
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>

                {/* Content */}
                <div ref={contentRef} className="p-6 space-y-6 bg-white dark:bg-dark-card">
                    {/* Title Row */}
                    <div className="flex items-center justify-between">
                        <h3 className="text-2xl font-bold text-slate-900 dark:text-dark-text">Payment Estimate</h3>
                        <span className="text-sm text-slate-500 dark:text-dark-muted bg-slate-100 dark:bg-dark-hover px-3 py-1 rounded-full">
                            {dateTimeStr}
                        </span>
                    </div>

                    {/* Comparison Cards */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Standard Invoice */}
                        <div className="bg-slate-50 dark:bg-dark-bg rounded-xl p-5 border border-slate-200 dark:border-dark-border">
                            <h4 className="text-sm font-semibold text-slate-500 dark:text-dark-muted mb-4">Standard Invoice (100% Tax)</h4>

                            <div className="space-y-3">
                                <div className="flex justify-between">
                                    <span className="text-slate-500 dark:text-dark-muted">Item Value</span>
                                    <span className="font-semibold text-slate-900 dark:text-dark-text">{formatCurrency(originalPrice)}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-500 dark:text-dark-muted">GST ({gstPercent}%)</span>
                                    <span className="font-semibold text-slate-900 dark:text-dark-text">{formatCurrency(standardGst)}</span>
                                </div>
                            </div>

                            <div className="border-t border-slate-200 dark:border-dark-border mt-4 pt-4">
                                <div className="flex justify-between">
                                    <span className="font-bold text-slate-900 dark:text-dark-text">Total</span>
                                    <span className="text-xl font-bold text-slate-900 dark:text-dark-text">{formatCurrency(standardTotal)}</span>
                                </div>
                            </div>
                        </div>

                        {/* Smart Invoice (Split) */}
                        <div className="bg-slate-50 dark:bg-dark-bg rounded-xl p-5 border border-slate-200 dark:border-dark-border relative">
                            {/* Recommended Badge */}
                            <div className="absolute -top-3 right-4">
                                <span className="bg-slate-900 text-white text-xs font-bold px-3 py-1 rounded-full shadow-lg">
                                    Recommended
                                </span>
                            </div>

                            <h4 className="text-sm font-semibold text-slate-500 dark:text-dark-muted mb-4">Smart Invoice (Split)</h4>

                            <div className="space-y-3">
                                <div className="flex justify-between">
                                    <span className="text-slate-500 dark:text-dark-muted">Bill Amount</span>
                                    <span className="font-semibold text-slate-900 dark:text-dark-text">{formatCurrency(splitResult.billableAmount)}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-500 dark:text-dark-muted">GST ({gstPercent}%)</span>
                                    <span className="font-semibold text-slate-900 dark:text-dark-text">{formatCurrency(splitResult.gstAmount)}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-500 dark:text-dark-muted">Cash Part</span>
                                    <span className="font-semibold text-slate-900 dark:text-dark-text">{formatCurrency(splitResult.cashComponent)}</span>
                                </div>
                            </div>

                            <div className="border-t border-slate-200 dark:border-dark-border mt-4 pt-4">
                                <div className="flex justify-between">
                                    <span className="font-bold text-slate-900 dark:text-dark-text">You Pay</span>
                                    <span className="text-xl font-bold text-slate-900 dark:text-dark-text">{formatCurrency(splitResult.totalPayable)}</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Savings Highlight */}
                    <div className="bg-slate-900 rounded-xl p-5">
                        <div className="flex justify-between items-center">
                            <span className="font-bold text-white">Total Savings with Smart Invoice</span>
                            <span className="text-2xl font-black text-white">{formatCurrency(savings)}</span>
                        </div>
                    </div>
                </div>

                {/* Footer */}
                <div className="flex items-center justify-end gap-3 p-5 border-t border-slate-200 dark:border-dark-border bg-slate-50 dark:bg-dark-bg rounded-b-2xl">
                    <button
                        onClick={onClose}
                        className="px-6 py-2.5 rounded-xl font-semibold text-slate-700 border border-slate-300 hover:bg-slate-100 dark:hover:bg-dark-hover transition-colors"
                    >
                        Close
                    </button>
                    <button
                        onClick={handleDownload}
                        className="px-6 py-2.5 rounded-xl font-semibold text-white bg-slate-900 hover:bg-slate-800 transition-colors flex items-center gap-2"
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
export const SplitBillingCalculator: React.FC = () => {
    const { showToast } = useToast();
    const [originalPrice, setOriginalPrice] = useState<number>(0);
    const [displayValue, setDisplayValue] = useState<string>('0');
    const [cashPercent, setCashPercent] = useState<number>(50);
    const [cashAmount, setCashAmount] = useState<number>(0);
    const [displayCashValue, setDisplayCashValue] = useState<string>('0');
    const [cashWarning, setCashWarning] = useState<string | null>(null);
    const [gstPercent, setGstPercent] = useState<number>(18);
    const [showEstimate, setShowEstimate] = useState<boolean>(false);

    // Handle price input change - format in real-time
    const handlePriceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const raw = e.target.value.replace(/,/g, '');

        // Only allow digits
        if (raw && !/^\d*$/.test(raw)) return;

        const num = parseInt(raw, 10) || 0;
        setOriginalPrice(num);
        setDisplayValue(num === 0 ? '' : formatIndianNumber(num));

        if (num === 0) {
            setCashAmount(0);
            setDisplayCashValue('0');
            setCashWarning(null);
        } else {
            // Keep current percentage ratio on price update
            const newCash = Math.round(num * (cashPercent / 100));
            setCashAmount(newCash);
            setDisplayCashValue(newCash === 0 ? '0' : formatIndianNumber(newCash));
            setCashWarning(null);
        }
    };

    // Handle manual cash component input change
    const handleCashAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const raw = e.target.value.replace(/,/g, '');
        if (raw && !/^\d*$/.test(raw)) return;

        const val = parseInt(raw, 10) || 0;

        if (originalPrice === 0) {
            setCashAmount(val);
            setDisplayCashValue(raw === '' ? '' : formatIndianNumber(val));
            setCashPercent(0);
            setCashWarning('Enter Original Price first');
            return;
        }

        if (val > originalPrice) {
            // Clamp to max original price and warn
            setCashAmount(originalPrice);
            setDisplayCashValue(formatIndianNumber(originalPrice));
            setCashPercent(100);
            setCashWarning(`Cash cannot exceed original price (${formatCurrency(originalPrice)})`);
            return;
        }

        setCashWarning(null);
        setCashAmount(val);
        setDisplayCashValue(raw === '' ? '' : formatIndianNumber(val));
        const pct = Number(((val / originalPrice) * 100).toFixed(2));
        setCashPercent(pct);
    };

    // Handle percentage change via slider or percentage input
    const handlePercentChange = (pct: number) => {
        const clampedPct = Math.min(100, Math.max(0, isNaN(pct) ? 0 : pct));
        setCashPercent(clampedPct);
        setCashWarning(null);

        if (originalPrice > 0) {
            const newCash = Math.round(originalPrice * (clampedPct / 100));
            setCashAmount(newCash);
            setDisplayCashValue(newCash === 0 ? '0' : formatIndianNumber(newCash));
        } else {
            setCashAmount(0);
            setDisplayCashValue('0');
        }
    };

    // Calculated Values based directly on cashAmount
    const result = useMemo<SplitBillingResult>(() => {
        return calculateSplitBilling(originalPrice, cashAmount, gstPercent);
    }, [originalPrice, cashAmount, gstPercent]);

    // GST Options (Statutory Slabs: 5%, 12%, 18%, 28%)
    const gstOptions = STANDARD_GST_RATES;

    return (
        <div className="space-y-6">
            {/* Two Column Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Left Column - Inputs */}
                <div className="space-y-6">
                    {/* Original Price */}
                    <div>
                        <label className="block text-xs font-semibold text-slate-500 dark:text-dark-muted mb-2 uppercase tracking-wider">
                            Original Price (No GST)
                        </label>
                        <div className="relative">
                            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-medium">₹</span>
                            <input
                                type="text"
                                inputMode="numeric"
                                value={displayValue}
                                onChange={handlePriceChange}
                                className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-4 pl-10 py-3.5 text-slate-900 dark:text-dark-text text-lg font-mono focus:outline-none focus:border-slate-300 focus:ring-1 focus:ring-slate-200"
                                placeholder="1,00,000"
                            />
                        </div>
                    </div>

                    {/* Cash Component & Percentage Split */}
                    <div className="space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {/* Manual Cash Component Input */}
                            <div>
                                <label className="block text-xs font-semibold text-slate-500 dark:text-dark-muted mb-2 uppercase tracking-wider">
                                    Cash Component (₹)
                                </label>
                                <div className="relative">
                                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-medium">₹</span>
                                    <input
                                        type="text"
                                        inputMode="numeric"
                                        value={displayCashValue}
                                        onChange={handleCashAmountChange}
                                        placeholder="0"
                                        className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-3 pl-8 py-2.5 text-slate-900 dark:text-dark-text font-mono font-medium focus:outline-none focus:border-slate-300 focus:ring-1 focus:ring-slate-200 text-base"
                                    />
                                </div>
                            </div>

                            {/* Cash Percentage Input */}
                            <div>
                                <label className="block text-xs font-semibold text-slate-500 dark:text-dark-muted mb-2 uppercase tracking-wider">
                                    Cash Ratio (%)
                                </label>
                                <div className="relative">
                                    <input
                                        type="number"
                                        min="0"
                                        max="100"
                                        step="0.1"
                                        value={cashPercent}
                                        onChange={(e) => handlePercentChange(parseFloat(e.target.value))}
                                        className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-3 pr-8 py-2.5 text-slate-900 dark:text-dark-text font-mono font-medium focus:outline-none focus:border-slate-300 focus:ring-1 focus:ring-slate-200 text-base"
                                    />
                                    <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-medium">%</span>
                                </div>
                            </div>
                        </div>

                        {/* Validation Notice */}
                        {cashWarning && (
                            <p className="text-xs text-amber-600 dark:text-amber-400 font-medium flex items-center gap-1.5">
                                <span>⚠️</span> {cashWarning}
                            </p>
                        )}

                        {/* Interactive Slider */}
                        <div>
                            <input
                                type="range"
                                min="0"
                                max="100"
                                step="0.5"
                                value={cashPercent}
                                onChange={(e) => handlePercentChange(Number(e.target.value))}
                                className="w-full h-2 bg-slate-200 rounded-full appearance-none cursor-pointer accent-slate-900 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:bg-slate-900 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:shadow-lg [&::-webkit-slider-thumb]:cursor-pointer"
                            />
                            <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                                <span>0% (Full Bill)</span>
                                <span>50/50</span>
                                <span>100% (No Bill)</span>
                            </div>
                        </div>
                    </div>

                    {/* GST Rate Toggle */}
                    <div>
                        <label className="block text-xs font-semibold text-slate-500 dark:text-dark-muted mb-2 uppercase tracking-wider">
                            GST Rate
                        </label>
                        <div className="flex gap-2">
                            {gstOptions.map((rate) => (
                                <button
                                    key={rate}
                                    onClick={() => setGstPercent(rate)}
                                    className={`flex-1 py-2.5 rounded-xl font-semibold text-sm transition-all text-center ${gstPercent === rate
                                        ? 'bg-slate-900 text-white shadow-sm'
                                        : 'bg-slate-100 dark:bg-dark-hover text-slate-500 dark:text-dark-muted border border-slate-200 dark:border-dark-border hover:bg-slate-200 hover:text-slate-700'
                                        }`}
                                >
                                    {rate}%
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* View Estimate Button */}
                    <button
                        onClick={() => setShowEstimate(true)}
                        className="w-full py-3.5 rounded-xl font-bold text-white bg-slate-900 hover:bg-slate-800 transition-all shadow-sm flex items-center justify-center gap-2"
                    >
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                        View Estimate & Share
                    </button>
                </div>

                {/* Right Column - Results */}
                <div className="bg-slate-50 dark:bg-dark-bg rounded-2xl border border-slate-100 dark:border-dark-card p-5 space-y-4">
                    {/* Cash Component */}
                    <div className="flex justify-between items-center">
                        <span className="text-slate-500 dark:text-dark-muted">Cash Component</span>
                        <span className="text-lg font-bold text-slate-700 font-mono">
                            {formatCurrency(result.cashComponent)}
                        </span>
                    </div>

                    {/* Billable Amount */}
                    <div className="flex justify-between items-center">
                        <span className="text-slate-500 dark:text-dark-muted">Billable Amount</span>
                        <span className="text-lg font-bold text-slate-900 dark:text-dark-text font-mono">
                            {formatCurrency(result.billableAmount)}
                        </span>
                    </div>

                    {/* GST */}
                    <div className="flex justify-between items-center">
                        <span className="text-slate-500 dark:text-dark-muted">GST ({gstPercent}%)</span>
                        <span className="text-lg font-bold text-slate-700 font-mono">
                            + {formatCurrency(result.gstAmount)}
                        </span>
                    </div>

                    {/* Divider */}
                    <div className="border-t border-slate-200 dark:border-dark-border pt-4">
                        <div className="flex justify-between items-center">
                            <span className="text-slate-900 dark:text-dark-text font-semibold">Total Payable</span>
                            <span className="text-2xl font-black text-slate-900 dark:text-dark-text font-mono">
                                {formatCurrency(result.totalPayable)}
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Note */}
            <div className="bg-slate-50 dark:bg-dark-bg border border-slate-100 dark:border-dark-card rounded-xl px-4 py-3">
                <p className="text-sm text-slate-500 dark:text-dark-muted">
                    <span className="font-bold">Note:</span> This is an internal calculation tool, not a valid tax invoice.
                </p>
            </div>

            {/* Estimate Modal */}
            <EstimateComparisonModal
                isOpen={showEstimate}
                onClose={() => setShowEstimate(false)}
                originalPrice={originalPrice}
                gstPercent={gstPercent}
                splitResult={result}
                showToast={showToast}
            />
        </div>
    );
};
