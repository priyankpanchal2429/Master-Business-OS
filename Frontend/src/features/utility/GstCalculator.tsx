'use client';

import React, { useState, useMemo } from 'react';

const fmt = (v: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(v);

const GST_RATES = [5, 12, 18, 28];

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

    const inputClass = "w-full bg-slate-800/50 border border-slate-700 rounded-xl px-4 py-4 text-white text-2xl font-mono focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/30 placeholder:text-slate-700 transition-all";

    return (
        <div className="space-y-6">
            {/* Amount Input */}
            <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Amount (₹)</label>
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
                    <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">GST Rate</label>
                    <div className="flex gap-2">
                        {GST_RATES.map(r => (
                            <button
                                key={r}
                                onClick={() => setGstRate(r)}
                                className={`flex-1 py-2.5 rounded-xl text-sm font-bold transition-all ${gstRate === r ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-white'}`}
                            >
                                {r}%
                            </button>
                        ))}
                    </div>
                </div>
                <div className="flex-1">
                    <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Calculation Mode</label>
                    <div className="flex gap-2">
                        {(['exclusive', 'inclusive'] as Mode[]).map(m => (
                            <button
                                key={m}
                                onClick={() => setMode(m)}
                                className={`flex-1 py-2.5 rounded-xl text-sm font-bold capitalize transition-all ${mode === m ? 'bg-amber-500 text-white' : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-white'}`}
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
                        <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-4 text-center">
                            <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Base Amount</p>
                            <p className="text-lg font-black text-white">{fmt(baseAmount)}</p>
                        </div>
                        <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4 text-center">
                            <p className="text-xs text-amber-400 uppercase tracking-wider mb-1">GST ({gstRate}%)</p>
                            <p className="text-lg font-black text-amber-300">{fmt(gstAmount)}</p>
                        </div>
                        <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-4 text-center">
                            <p className="text-xs text-emerald-400 uppercase tracking-wider mb-1">Total Amount</p>
                            <p className="text-lg font-black text-emerald-300">{fmt(totalAmount)}</p>
                        </div>
                    </div>

                    {/* GST Breakup */}
                    <div className="bg-slate-800/30 border border-slate-700/30 rounded-xl p-4 space-y-3">
                        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">GST Breakup</p>
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <p className="text-xs text-slate-500 mb-1">Intra-State (CGST + SGST)</p>
                                <div className="flex gap-3">
                                    <div className="flex-1 bg-slate-800 rounded-lg px-3 py-2">
                                        <p className="text-[10px] text-slate-500">CGST ({gstRate / 2}%)</p>
                                        <p className="text-sm font-bold text-white">{fmt(cgst)}</p>
                                    </div>
                                    <div className="flex-1 bg-slate-800 rounded-lg px-3 py-2">
                                        <p className="text-[10px] text-slate-500">SGST ({gstRate / 2}%)</p>
                                        <p className="text-sm font-bold text-white">{fmt(sgst)}</p>
                                    </div>
                                </div>
                            </div>
                            <div>
                                <p className="text-xs text-slate-500 mb-1">Inter-State</p>
                                <div className="bg-slate-800 rounded-lg px-3 py-2">
                                    <p className="text-[10px] text-slate-500">IGST ({gstRate}%)</p>
                                    <p className="text-sm font-bold text-white">{fmt(igst)}</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
