'use client';

import React, { useState, useMemo, useRef } from 'react';
import html2canvas from 'html2canvas';

// --- Calculation Logic ---
interface SplitBillingResult {
    cashComponent: number;
    billableAmount: number;
    gstAmount: number;
    totalPayable: number;
}

function calculateSplitBilling(
    originalPrice: number,
    cashPercent: number,
    gstPercent: number
): SplitBillingResult {
    const cashComponent = originalPrice * (cashPercent / 100);
    const billableAmount = originalPrice - cashComponent;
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
}

const EstimateComparisonModal: React.FC<EstimateModalProps> = ({
    isOpen,
    onClose,
    originalPrice,
    gstPercent,
    splitResult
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
            alert('Failed to generate image. Please try again.');
        }
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            {/* Backdrop */}
            <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />

            {/* Modal */}
            <div className="relative bg-[#0f172a] border border-white/10 rounded-2xl shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-auto">
                {/* Header */}
                <div className="flex items-center justify-between p-5 border-b border-white/10">
                    <h2 className="text-xl font-bold text-white">Estimate Comparison</h2>
                    <button
                        onClick={onClose}
                        className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
                    >
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>

                {/* Content */}
                <div ref={contentRef} className="p-6 space-y-6 bg-[#0f172a]">
                    {/* Title Row */}
                    <div className="flex items-center justify-between">
                        <h3 className="text-2xl font-bold text-white">Payment Estimate</h3>
                        <span className="text-sm text-slate-400 bg-slate-800/50 px-3 py-1 rounded-full">
                            {dateTimeStr}
                        </span>
                    </div>

                    {/* Comparison Cards */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Standard Invoice */}
                        <div className="bg-slate-800/50 rounded-xl p-5 border border-white/10">
                            <h4 className="text-sm font-semibold text-slate-400 mb-4">Standard Invoice (100% Tax)</h4>

                            <div className="space-y-3">
                                <div className="flex justify-between">
                                    <span className="text-slate-400">Item Value</span>
                                    <span className="font-semibold text-white">{formatCurrency(originalPrice)}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-400">GST ({gstPercent}%)</span>
                                    <span className="font-semibold text-white">{formatCurrency(standardGst)}</span>
                                </div>
                            </div>

                            <div className="border-t border-white/10 mt-4 pt-4">
                                <div className="flex justify-between">
                                    <span className="font-bold text-white">Total</span>
                                    <span className="text-xl font-bold text-white">{formatCurrency(standardTotal)}</span>
                                </div>
                            </div>
                        </div>

                        {/* Smart Invoice (Split) */}
                        <div className="bg-amber-500/10 rounded-xl p-5 border-2 border-amber-500/30 relative">
                            {/* Recommended Badge */}
                            <div className="absolute -top-3 right-4">
                                <span className="bg-emerald-500 text-white text-xs font-bold px-3 py-1 rounded-full shadow-lg">
                                    Recommended
                                </span>
                            </div>

                            <h4 className="text-sm font-semibold text-amber-400 mb-4">Smart Invoice (Split)</h4>

                            <div className="space-y-3">
                                <div className="flex justify-between">
                                    <span className="text-amber-300/80">Bill Amount</span>
                                    <span className="font-semibold text-white">{formatCurrency(splitResult.billableAmount)}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-amber-300/80">GST ({gstPercent}%)</span>
                                    <span className="font-semibold text-white">{formatCurrency(splitResult.gstAmount)}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-amber-300/80">Cash Part</span>
                                    <span className="font-semibold text-white">{formatCurrency(splitResult.cashComponent)}</span>
                                </div>
                            </div>

                            <div className="border-t-2 border-dashed border-amber-500/30 mt-4 pt-4">
                                <div className="flex justify-between">
                                    <span className="font-bold text-amber-400">You Pay</span>
                                    <span className="text-xl font-bold text-amber-400">{formatCurrency(splitResult.totalPayable)}</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Savings Highlight */}
                    <div className="bg-emerald-500/10 rounded-xl p-5 border-2 border-emerald-500/30">
                        <div className="flex justify-between items-center">
                            <span className="font-bold text-emerald-400">Total Savings with Smart Invoice</span>
                            <span className="text-2xl font-black text-emerald-400">{formatCurrency(savings)}</span>
                        </div>
                    </div>
                </div>

                {/* Footer */}
                <div className="flex items-center justify-end gap-3 p-5 border-t border-white/10 bg-slate-900/50 rounded-b-2xl">
                    <button
                        onClick={onClose}
                        className="px-6 py-2.5 rounded-xl font-semibold text-slate-300 border border-white/10 hover:bg-white/5 transition-colors"
                    >
                        Close
                    </button>
                    <button
                        onClick={handleDownload}
                        className="px-6 py-2.5 rounded-xl font-semibold text-white bg-blue-500 hover:bg-blue-600 transition-colors flex items-center gap-2"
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
    const [originalPrice, setOriginalPrice] = useState<number>(0);
    const [displayValue, setDisplayValue] = useState<string>('0');
    const [cashPercent, setCashPercent] = useState<number>(50);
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
    };

    // Calculated Values
    const result = useMemo<SplitBillingResult>(() => {
        return calculateSplitBilling(originalPrice, cashPercent, gstPercent);
    }, [originalPrice, cashPercent, gstPercent]);

    // GST Options
    const gstOptions = [12, 18, 28];

    return (
        <div className="space-y-6">
            {/* Two Column Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Left Column - Inputs */}
                <div className="space-y-6">
                    {/* Original Price */}
                    <div>
                        <label className="block text-xs font-semibold text-slate-400 mb-2 uppercase tracking-wider">
                            Original Price (No GST)
                        </label>
                        <div className="relative">
                            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-medium">₹</span>
                            <input
                                type="text"
                                inputMode="numeric"
                                value={displayValue}
                                onChange={handlePriceChange}
                                className="w-full bg-slate-800/50 border border-white/10 rounded-xl px-4 pl-10 py-3.5 text-white text-lg font-mono focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/30"
                                placeholder="1,00,000"
                            />
                        </div>
                    </div>

                    {/* Cash Percentage Slider */}
                    <div>
                        <label className="block text-xs font-semibold text-slate-400 mb-2 uppercase tracking-wider">
                            Cash Percentage: <span className="text-blue-400">{cashPercent}%</span>
                        </label>
                        <input
                            type="range"
                            min="0"
                            max="100"
                            step="5"
                            value={cashPercent}
                            onChange={(e) => setCashPercent(Number(e.target.value))}
                            className="w-full h-2 bg-slate-700 rounded-full appearance-none cursor-pointer accent-blue-500 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:bg-blue-500 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:shadow-lg [&::-webkit-slider-thumb]:cursor-pointer"
                        />
                        <div className="flex justify-between text-[10px] text-slate-500 mt-1">
                            <span>0% (Full Bill)</span>
                            <span>50/50</span>
                            <span>100% (No Bill)</span>
                        </div>
                    </div>

                    {/* GST Rate Toggle */}
                    <div>
                        <label className="block text-xs font-semibold text-slate-400 mb-2 uppercase tracking-wider">
                            GST Rate
                        </label>
                        <div className="flex gap-2">
                            {gstOptions.map((rate) => (
                                <button
                                    key={rate}
                                    onClick={() => setGstPercent(rate)}
                                    className={`px-5 py-2.5 rounded-xl font-semibold text-sm transition-all ${gstPercent === rate
                                        ? 'bg-blue-500 text-white shadow-lg shadow-blue-500/30'
                                        : 'bg-slate-800/50 text-slate-400 border border-white/10 hover:bg-slate-700/50 hover:text-white'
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
                        className="w-full py-3.5 rounded-xl font-bold text-white bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 transition-all shadow-lg shadow-amber-500/30 flex items-center justify-center gap-2"
                    >
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                        View Estimate & Share
                    </button>
                </div>

                {/* Right Column - Results */}
                <div className="bg-slate-800/30 rounded-2xl border border-white/5 p-5 space-y-4">
                    {/* Cash Component */}
                    <div className="flex justify-between items-center">
                        <span className="text-slate-400">Cash Component</span>
                        <span className="text-lg font-bold text-amber-400 font-mono">
                            {formatCurrency(result.cashComponent)}
                        </span>
                    </div>

                    {/* Billable Amount */}
                    <div className="flex justify-between items-center">
                        <span className="text-slate-400">Billable Amount</span>
                        <span className="text-lg font-bold text-white font-mono">
                            {formatCurrency(result.billableAmount)}
                        </span>
                    </div>

                    {/* GST */}
                    <div className="flex justify-between items-center">
                        <span className="text-slate-400">GST ({gstPercent}%)</span>
                        <span className="text-lg font-bold text-slate-300 font-mono">
                            + {formatCurrency(result.gstAmount)}
                        </span>
                    </div>

                    {/* Divider */}
                    <div className="border-t border-white/10 pt-4">
                        <div className="flex justify-between items-center">
                            <span className="text-white font-semibold">Total Payable</span>
                            <span className="text-2xl font-black text-blue-400 font-mono">
                                {formatCurrency(result.totalPayable)}
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Note */}
            <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl px-4 py-3">
                <p className="text-sm text-amber-300">
                    <span className="font-bold">Note:</span> This is an internal calculation tool, not a valid tax invoice.
                </p>
            </div>

            {/* Estimate Comparison Modal */}
            <EstimateComparisonModal
                isOpen={showEstimate}
                onClose={() => setShowEstimate(false)}
                originalPrice={originalPrice}
                gstPercent={gstPercent}
                splitResult={result}
            />
        </div>
    );
};
