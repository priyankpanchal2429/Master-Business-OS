'use client';

import React, { useState } from 'react';

type UnitGroup = {
    label: string;
    units: { key: string; label: string; toBase: (v: number) => number; fromBase: (v: number) => number }[];
};

const GROUPS: UnitGroup[] = [
    {
        label: 'Power',
        units: [
            { key: 'kw', label: 'Kilowatt (kW)', toBase: v => v, fromBase: v => v },
            { key: 'hp', label: 'Horsepower (HP)', toBase: v => v * 0.7457, fromBase: v => v / 0.7457 },
            { key: 'w', label: 'Watt (W)', toBase: v => v / 1000, fromBase: v => v * 1000 },
        ],
    },
    {
        label: 'Torque',
        units: [
            { key: 'nm', label: 'Newton-meter (Nm)', toBase: v => v, fromBase: v => v },
            { key: 'kgm', label: 'Kilogram-meter (kgm)', toBase: v => v * 9.8065, fromBase: v => v / 9.8065 },
            { key: 'lbft', label: 'Pound-foot (lb·ft)', toBase: v => v * 1.3558, fromBase: v => v / 1.3558 },
        ],
    },
    {
        label: 'Speed (Linear)',
        units: [
            { key: 'ms', label: 'Meters/second (m/s)', toBase: v => v, fromBase: v => v },
            { key: 'kmh', label: 'Km/hour (km/h)', toBase: v => v / 3.6, fromBase: v => v * 3.6 },
            { key: 'rpm_ms', label: 'ft/min (FPM)', toBase: v => v * 0.00508, fromBase: v => v / 0.00508 },
        ],
    },
    {
        label: 'Length',
        units: [
            { key: 'mm', label: 'Millimeter (mm)', toBase: v => v, fromBase: v => v },
            { key: 'cm', label: 'Centimeter (cm)', toBase: v => v * 10, fromBase: v => v / 10 },
            { key: 'm', label: 'Meter (m)', toBase: v => v * 1000, fromBase: v => v / 1000 },
            { key: 'inch', label: 'Inch (in)', toBase: v => v * 25.4, fromBase: v => v / 25.4 },
        ],
    },
    {
        label: 'Weight',
        units: [
            { key: 'kg', label: 'Kilogram (kg)', toBase: v => v, fromBase: v => v },
            { key: 'g', label: 'Gram (g)', toBase: v => v / 1000, fromBase: v => v * 1000 },
            { key: 'lb', label: 'Pound (lb)', toBase: v => v * 0.4536, fromBase: v => v / 0.4536 },
            { key: 'ton', label: 'Metric Ton (t)', toBase: v => v * 1000, fromBase: v => v / 1000 },
        ],
    },
];

export const UnitConverter: React.FC = () => {
    const [groupIdx, setGroupIdx] = useState(0);
    const [fromKey, setFromKey] = useState(GROUPS[0].units[0].key);
    const [toKey, setToKey] = useState(GROUPS[0].units[1].key);
    const [inputVal, setInputVal] = useState('');

    const group = GROUPS[groupIdx];
    const fromUnit = group.units.find(u => u.key === fromKey) ?? group.units[0];
    const toUnit = group.units.find(u => u.key === toKey) ?? group.units[1];
    const inputNum = parseFloat(inputVal) || 0;
    const result = toUnit.fromBase(fromUnit.toBase(inputNum));

    const handleGroupChange = (idx: number) => {
        setGroupIdx(idx);
        setFromKey(GROUPS[idx].units[0].key);
        setToKey(GROUPS[idx].units[1].key);
        setInputVal('');
    };

    const selectClass = "w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-4 py-3 text-slate-900 dark:text-dark-text text-sm focus:outline-none focus:border-slate-300 transition-all";

    return (
        <div className="space-y-6">
            {/* Category tabs */}
            <div className="flex flex-wrap gap-2">
                {GROUPS.map((g, i) => (
                    <button
                        key={g.label}
                        onClick={() => handleGroupChange(i)}
                        className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all ${groupIdx === i ? 'bg-slate-900 text-white' : 'bg-slate-100 dark:bg-dark-hover text-slate-500 dark:text-dark-muted hover:bg-slate-200 hover:text-slate-700'}`}
                    >
                        {g.label}
                    </button>
                ))}
            </div>

            {/* Conversion UI */}
            <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-4 items-center">
                <div className="space-y-3">
                    <select value={fromKey} onChange={e => setFromKey(e.target.value)} className={selectClass}>
                        {group.units.map(u => <option key={u.key} value={u.key}>{u.label}</option>)}
                    </select>
                    <input
                        type="number"
                        value={inputVal}
                        onChange={e => setInputVal(e.target.value)}
                        placeholder="Enter value"
                        className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-4 py-3 text-slate-900 dark:text-dark-text text-2xl font-mono focus:outline-none focus:border-slate-300 focus:ring-1 focus:ring-slate-200 transition-all placeholder:text-slate-300"
                    />
                </div>

                {/* Swap arrow */}
                <button
                    onClick={() => { setFromKey(toKey); setToKey(fromKey); }}
                    className="w-10 h-10 mx-auto flex items-center justify-center rounded-xl bg-slate-100 dark:bg-dark-hover border border-slate-200 dark:border-dark-border text-slate-500 dark:text-dark-muted hover:bg-slate-200 hover:text-slate-900 transition-all text-lg"
                >
                    ⇄
                </button>

                <div className="space-y-3">
                    <select value={toKey} onChange={e => setToKey(e.target.value)} className={selectClass}>
                        {group.units.map(u => <option key={u.key} value={u.key}>{u.label}</option>)}
                    </select>
                    <div className="bg-slate-50 dark:bg-dark-bg border border-slate-100 dark:border-dark-card rounded-xl px-4 py-3 text-2xl font-mono font-bold text-slate-900 dark:text-dark-text">
                        {inputVal ? result.toFixed(6).replace(/\.?0+$/, '') : <span className="text-slate-300">Result</span>}
                    </div>
                </div>
            </div>

            {inputVal && (
                <p className="text-center text-sm text-slate-500 dark:text-dark-muted">
                    <span className="font-bold text-slate-900 dark:text-dark-text">{inputVal} {fromUnit.label.split('(')[0].trim()}</span>
                    {' = '}
                    <span className="font-bold text-slate-900 dark:text-dark-text">{result.toFixed(6).replace(/\.?0+$/, '')} {toUnit.label.split('(')[0].trim()}</span>
                </p>
            )}
        </div>
    );
};
