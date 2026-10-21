'use client';

import React, { useState, useMemo } from 'react';
import { GST_RATES } from '../../utils/taxUtils';

const fmt = (v: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(v);

type Mode = 'exclusive' | 'inclusive';

export const GstCalculator: React.FC = () => {
    const [amount, setAmount] = useState('');
    const [gstRate, setGstRate] = useState(18);
    const [mode, setMode] = useState<Mode>('exclusive');

    const base = parseFloat(amount.replace(/,/g, '')) || 0;

    const { baseAmount, gstAmount, totalAmount } = useMemo(() => {
        if (mode === 'exclusive') {
            const gstAmount = base * (gstRate / 100);
            return { baseAmount: base, gstAmount, totalAmount: base + gstAmount };
        } else {
            const baseAmount = base / (1 + gstRate / 100);
            const gstAmount = base - baseAmount;
            return { baseAmount, gstAmount, totalAmount: base };
        }
    }, [base, gstRate, mode]);

    const { cgst, sgst, igst } = useMemo(() => ({
        cgst: gstAmount / 2,
        sgst: gstAmount / 2,
        igst: gstAmount,
    }), [gstAmount]);

    const inputClass = "w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-4 py-4 text-slate-900 dark:text-dark-text text-2xl font-mono focus:outline-none focus:border-slate-300 focus:ring-1 focus:ring-slate-200 placeholder:text-slate-300 transition-all";

    return (
        <div className="space-y-6">
            {/* Amount Input */}
            <div>
                <label className="block text-xs font-semibold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-2">Amount (₹)</label>
                <input
                    type="number"
                    value={amount}
                    onChange={e => setAmount(e.target.value)}
                    className={inputClass}
                    placeholder="Enter amount..."
                />
            </div>

            {/* GST Rate + Mode */}
            <div className="flex flex-col sm:flex-row gap-4">
                <div className="flex-1">
                    <label className="block text-xs font-semibold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-2">GST Rate</label>
                    <div className="flex gap-2">
                        {GST_RATES.map(r => (
                            <button
                                key={r}
                                onClick={() => setGstRate(r)}
                                className={`flex-1 py-2.5 rounded-xl text-sm font-bold transition-all ${gstRate === r ? 'bg-slate-900 text-white' : 'bg-slate-100 dark:bg-dark-hover text-slate-500 dark:text-dark-muted hover:bg-slate-200 hover:text-slate-700'}`}
                            >
                                {r}%
                            </button>
                        ))}
                    </div>
                </div>
                <div className="flex-1">
                    <label className="block text-xs font-semibold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-2">Calculation Mode</label>
                    <div className="flex gap-2">
                        {(['exclusive', 'inclusive'] as Mode[]).map(m => (
                            <button
                                key={m}
                                onClick={() => setMode(m)}
                                className={`flex-1 py-2.5 rounded-xl text-sm font-bold capitalize transition-all ${mode === m ? 'bg-slate-900 text-white' : 'bg-slate-100 dark:bg-dark-hover text-slate-500 dark:text-dark-muted hover:bg-slate-200 hover:text-slate-700'}`}
                            >
                                {m}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {/* Results */}
            {base > 0 && (
                <div className="space-y-4">
                    <div className="grid grid-cols-3 gap-4">
                        <div className="bg-slate-50 dark:bg-dark-bg border border-slate-100 dark:border-dark-card rounded-xl p-4 text-center">
                            <p className="text-xs text-slate-400 uppercase tracking-wider mb-1">Base Amount</p>
                            <p className="text-lg font-black text-slate-900 dark:text-dark-text">{fmt(baseAmount)}</p>
                        </div>
                        <div className="bg-slate-50 dark:bg-dark-bg border border-slate-100 dark:border-dark-card rounded-xl p-4 text-center">
                            <p className="text-xs text-slate-400 uppercase tracking-wider mb-1">GST ({gstRate}%)</p>
                            <p className="text-lg font-black text-slate-900 dark:text-dark-text">{fmt(gstAmount)}</p>
                        </div>
                        <div className="bg-slate-50 dark:bg-dark-bg border border-slate-100 dark:border-dark-card rounded-xl p-4 text-center">
                            <p className="text-xs text-slate-400 uppercase tracking-wider mb-1">Total Amount</p>
                            <p className="text-lg font-black text-slate-900 dark:text-dark-text">{fmt(totalAmount)}</p>
                        </div>
                    </div>

                    {/* GST Breakup */}
                    <div className="bg-slate-50 dark:bg-dark-bg border border-slate-100 dark:border-dark-card rounded-xl p-4 space-y-3">
                        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">GST Breakup</p>
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <p className="text-xs text-slate-400 mb-1">Intra-State (CGST + SGST)</p>
                                <div className="flex gap-3">
                                    <div className="flex-1 bg-white dark:bg-dark-card rounded-lg px-3 py-2 border border-slate-100 dark:border-dark-card">
                                        <p className="text-[10px] text-slate-400">CGST ({gstRate / 2}%)</p>
                                        <p className="text-sm font-bold text-slate-900 dark:text-dark-text">{fmt(cgst)}</p>
                                    </div>
                                    <div className="flex-1 bg-white dark:bg-dark-card rounded-lg px-3 py-2 border border-slate-100 dark:border-dark-card">
                                        <p className="text-[10px] text-slate-400">SGST ({gstRate / 2}%)</p>
                                        <p className="text-sm font-bold text-slate-900 dark:text-dark-text">{fmt(sgst)}</p>
                                    </div>
                                </div>
                            </div>
                            <div>
                                <p className="text-xs text-slate-400 mb-1">Inter-State</p>
                                <div className="bg-white dark:bg-dark-card rounded-lg px-3 py-2 border border-slate-100 dark:border-dark-card">
                                    <p className="text-[10px] text-slate-400">IGST ({gstRate}%)</p>
                                    <p className="text-sm font-bold text-slate-900 dark:text-dark-text">{fmt(igst)}</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
