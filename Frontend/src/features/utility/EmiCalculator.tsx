'use client';

import React, { useState, useMemo } from 'react';

const fmt = (v: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(v);
const fmtN = (v: number) => new Intl.NumberFormat('en-IN').format(Math.round(v));

export const EmiCalculator: React.FC = () => {
    const [principal, setPrincipal] = useState(500000);
    const [rate, setRate] = useState(12);
    const [tenure, setTenure] = useState(36);

    const { emi, totalPayment, totalInterest } = useMemo(() => {
        const r = rate / 12 / 100;
        const n = tenure;
        if (r === 0) return { emi: principal / n, totalPayment: principal, totalInterest: 0 };
        const emi = principal * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1);
        const totalPayment = emi * n;
        return { emi, totalPayment, totalInterest: totalPayment - principal };
    }, [principal, rate, tenure]);

    const sliderClass = "w-full h-1.5 rounded-full appearance-none cursor-pointer accent-blue-500 bg-slate-700";

    return (
        <div className="space-y-8">
            {/* Inputs */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Principal */}
                <div className="space-y-3">
                    <div className="flex justify-between items-center">
                        <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Loan Amount</label>
                        <span className="text-sm font-bold text-white bg-slate-800 px-3 py-1 rounded-lg">₹{fmtN(principal)}</span>
                    </div>
                    <input type="range" min={50000} max={5000000} step={50000} value={principal} onChange={e => setPrincipal(+e.target.value)} className={sliderClass} />
                    <div className="flex justify-between text-[10px] text-slate-600"><span>₹50K</span><span>₹50L</span></div>
                </div>
                {/* Rate */}
                <div className="space-y-3">
                    <div className="flex justify-between items-center">
                        <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Interest Rate</label>
                        <span className="text-sm font-bold text-white bg-slate-800 px-3 py-1 rounded-lg">{rate}% p.a.</span>
                    </div>
                    <input type="range" min={5} max={30} step={0.5} value={rate} onChange={e => setRate(+e.target.value)} className={sliderClass} />
                    <div className="flex justify-between text-[10px] text-slate-600"><span>5%</span><span>30%</span></div>
                </div>
                {/* Tenure */}
                <div className="space-y-3">
                    <div className="flex justify-between items-center">
                        <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Tenure</label>
                        <span className="text-sm font-bold text-white bg-slate-800 px-3 py-1 rounded-lg">{tenure} months</span>
                    </div>
                    <input type="range" min={6} max={84} step={6} value={tenure} onChange={e => setTenure(+e.target.value)} className={sliderClass} />
                    <div className="flex justify-between text-[10px] text-slate-600"><span>6 mo</span><span>84 mo</span></div>
                </div>
            </div>

            {/* Results */}
            <div className="grid grid-cols-3 gap-4">
                <div className="bg-blue-500/10 border border-blue-500/20 rounded-2xl p-5 text-center">
                    <p className="text-xs font-semibold text-blue-400 uppercase tracking-wider mb-2">Monthly EMI</p>
                    <p className="text-2xl font-black text-white">{fmt(emi)}</p>
                </div>
                <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-5 text-center">
                    <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Total Interest</p>
                    <p className="text-2xl font-black text-rose-400">{fmt(totalInterest)}</p>
                </div>
                <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-5 text-center">
                    <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Total Payment</p>
                    <p className="text-2xl font-black text-emerald-400">{fmt(totalPayment)}</p>
                </div>
            </div>

            {/* Interest vs Principal bar */}
            <div className="space-y-2">
                <div className="flex justify-between text-xs text-slate-500">
                    <span>Principal ({Math.round(principal / totalPayment * 100)}%)</span>
                    <span>Interest ({Math.round(totalInterest / totalPayment * 100)}%)</span>
                </div>
                <div className="h-3 rounded-full overflow-hidden bg-slate-800 flex">
                    <div className="bg-blue-500 h-full transition-all duration-500 rounded-l-full" style={{ width: `${principal / totalPayment * 100}%` }} />
                    <div className="bg-rose-500 h-full transition-all duration-500 rounded-r-full flex-1" />
                </div>
            </div>
        </div>
    );
};
