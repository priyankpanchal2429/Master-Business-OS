'use client';

import React, { useState, useMemo } from 'react';

const fmt = (v: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(v);

export const ProfitMarginCalculator: React.FC = () => {
    const [costPrice, setCostPrice] = useState('');
    const [sellingPrice, setSellingPrice] = useState('');

    const cost = parseFloat(costPrice.replace(/,/g, '')) || 0;
    const selling = parseFloat(sellingPrice.replace(/,/g, '')) || 0;

    const { profit, marginPct, markupPct, status } = useMemo(() => {
        const profit = selling - cost;
        const marginPct = selling > 0 ? (profit / selling) * 100 : 0;
        const markupPct = cost > 0 ? (profit / cost) * 100 : 0;
        const status: 'profit' | 'loss' | 'break-even' = profit > 0 ? 'profit' : profit < 0 ? 'loss' : 'break-even';
        return { profit, marginPct, markupPct, status };
    }, [cost, selling]);

    const inputClass = "w-full bg-slate-800/50 border border-slate-700 rounded-xl px-4 py-3 text-white text-lg font-mono focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/30 placeholder:text-slate-600 transition-all";

    const colorMap = {
        profit: { text: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/20', label: 'Profit' },
        loss: { text: 'text-rose-400', bg: 'bg-rose-500/10 border-rose-500/20', label: 'Loss' },
        'break-even': { text: 'text-slate-400', bg: 'bg-slate-700/30 border-slate-600/30', label: 'Break-Even' },
    };
    const colors = colorMap[status];

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                    <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Cost Price (₹)</label>
                    <input type="number" value={costPrice} onChange={e => setCostPrice(e.target.value)} className={inputClass} placeholder="e.g. 45000" />
                </div>
                <div>
                    <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Selling Price (₹)</label>
                    <input type="number" value={sellingPrice} onChange={e => setSellingPrice(e.target.value)} className={inputClass} placeholder="e.g. 58000" />
                </div>
            </div>

            {(cost > 0 || selling > 0) && (
                <div className="space-y-4">
                    {/* Primary result */}
                    <div className={`border rounded-2xl p-6 text-center ${colors.bg}`}>
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">{colors.label}</p>
                        <p className={`text-4xl font-black ${colors.text}`}>{fmt(Math.abs(profit))}</p>
                    </div>

                    {/* Secondary metrics */}
                    <div className="grid grid-cols-2 gap-4">
                        <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-4 text-center">
                            <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Profit Margin</p>
                            <p className={`text-2xl font-black ${colors.text}`}>{marginPct.toFixed(1)}%</p>
                            <p className="text-[10px] text-slate-600 mt-1">of Selling Price</p>
                        </div>
                        <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-4 text-center">
                            <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Markup</p>
                            <p className={`text-2xl font-black ${colors.text}`}>{markupPct.toFixed(1)}%</p>
                            <p className="text-[10px] text-slate-600 mt-1">over Cost Price</p>
                        </div>
                    </div>

                    {/* Breakdown bar */}
                    {selling > 0 && cost > 0 && (
                        <div className="space-y-2">
                            <div className="flex justify-between text-xs text-slate-500">
                                <span>Cost ({(cost / selling * 100).toFixed(0)}%)</span>
                                <span>{colors.label} ({Math.abs(marginPct).toFixed(0)}%)</span>
                            </div>
                            <div className="h-3 rounded-full overflow-hidden bg-slate-700 flex">
                                <div
                                    className="bg-slate-500 h-full transition-all duration-500"
                                    style={{ width: `${Math.min(cost / selling * 100, 100)}%` }}
                                />
                                <div className={`h-full flex-1 transition-all duration-500 ${status === 'profit' ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                            </div>
                        </div>
                    )}
                </div>
            )}

            {cost === 0 && selling === 0 && (
                <div className="text-center py-12 text-slate-600">
                    <p className="text-sm">Enter cost and selling price to calculate margin</p>
                </div>
            )}
        </div>
    );
};
