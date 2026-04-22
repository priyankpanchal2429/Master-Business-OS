'use client';

import React, { useState, useMemo } from 'react';

// --- Types ---
interface RpmResult {
    syncSpeed: number;
    actualSpeed: number;
}

interface TorqueResult {
    nm: number;
    lbft: number;
}

interface FlaResult {
    amps: number;
}

// --- Icons ---
const BoltIcon = () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
    </svg>
);

const RefreshIcon = () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
    </svg>
);

const ChartBarIcon = () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
    </svg>
);

// --- Component ---
export const MotorTechnicalCalculator: React.FC = () => {
    // --- State ---
    // RPM State
    const [poles, setPoles] = useState<number>(4);
    const [frequency, setFrequency] = useState<number>(50);
    const [slip, setSlip] = useState<number>(3);

    // Power & Torque State
    const [powerValue, setPowerValue] = useState<number>(1);
    const [powerUnit, setPowerUnit] = useState<'HP' | 'kW'>('HP');
    const [operatingRpm, setOperatingRpm] = useState<number>(1450);

    // FLA State
    const [flaPower, setFlaPower] = useState<number>(1); // Always in HP for simplicity of input
    const [voltage, setVoltage] = useState<number>(415);
    const [phase, setPhase] = useState<1 | 3>(3);
    const [pf, setPf] = useState<number>(0.8);
    const [efficiency, setEfficiency] = useState<number>(85);

    // --- Calculations ---
    const rpmResult = useMemo<RpmResult>(() => {
        const syncSpeed = (120 * frequency) / poles;
        const actualSpeed = syncSpeed * (1 - slip / 100);
        return { syncSpeed, actualSpeed: Math.round(actualSpeed) };
    }, [poles, frequency, slip]);

    const powerConversion = useMemo(() => {
        if (powerUnit === 'HP') {
            return { kw: powerValue * 0.7457, hp: powerValue };
        } else {
            return { kw: powerValue, hp: powerValue * 1.341 };
        }
    }, [powerValue, powerUnit]);

    const torqueResult = useMemo<TorqueResult>(() => {
        const hp = powerConversion.hp;
        const kw = powerConversion.kw;
        if (operatingRpm === 0) return { nm: 0, lbft: 0 };
        
        const lbft = (hp * 5252) / operatingRpm;
        const nm = (kw * 9550) / operatingRpm;
        return { nm, lbft };
    }, [powerConversion, operatingRpm]);

    const flaResult = useMemo<FlaResult>(() => {
        const watts = flaPower * 745.7;
        const effDecimal = efficiency / 100;
        
        let amps = 0;
        if (phase === 3) {
            amps = watts / (voltage * 1.732 * pf * effDecimal);
        } else {
            amps = watts / (voltage * pf * effDecimal);
        }
        
        return { amps: isFinite(amps) ? amps : 0 };
    }, [flaPower, voltage, phase, pf, efficiency]);

    return (
        <div className="space-y-8 animate-in fade-in duration-500">
            {/* Section 1: RPM Calculator */}
            <section className="bg-slate-800/40 rounded-2xl border border-white/5 overflow-hidden">
                <div className="bg-blue-500/10 px-5 py-3 border-b border-white/5 flex items-center gap-2">
                    <BoltIcon />
                    <h3 className="font-bold text-white text-sm uppercase tracking-wider">RPM Calculator</h3>
                </div>
                <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-[10px] font-bold text-slate-500 mb-1.5 uppercase">Poles</label>
                                <select 
                                    value={poles} 
                                    onChange={(e) => setPoles(Number(e.target.value))}
                                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500"
                                >
                                    {[2, 4, 6, 8, 10, 12].map(p => <option key={p} value={p}>{p} Poles</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold text-slate-500 mb-1.5 uppercase">Freq (Hz)</label>
                                <input 
                                    type="number" 
                                    value={frequency} 
                                    onChange={(e) => setFrequency(Number(e.target.value))}
                                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-blue-500"
                                />
                            </div>
                        </div>
                        <div>
                            <label className="block text-[10px] font-bold text-slate-500 mb-1.5 uppercase">Slip (%)</label>
                            <input 
                                type="range" 
                                min="0" max="10" step="0.1" 
                                value={slip} 
                                onChange={(e) => setSlip(Number(e.target.value))}
                                className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-blue-500"
                            />
                            <div className="flex justify-between text-[10px] text-slate-500 mt-1">
                                <span>0% (Sync)</span>
                                <span className="text-blue-400 font-bold">{slip}% Slip</span>
                                <span>10%</span>
                            </div>
                        </div>
                    </div>
                    <div className="bg-slate-900/50 rounded-xl p-4 flex flex-col justify-center border border-white/5">
                        <div className="flex justify-between items-center mb-3">
                            <span className="text-slate-400 text-xs">Sync Speed</span>
                            <span className="text-lg font-bold text-white font-mono">{rpmResult.syncSpeed} <span className="text-[10px] text-slate-500 font-normal">RPM</span></span>
                        </div>
                        <div className="pt-3 border-t border-white/5 flex justify-between items-center">
                            <span className="text-white font-semibold text-sm">Actual Speed</span>
                            <div className="text-right">
                                <div className="text-2xl font-black text-blue-400 font-mono">{rpmResult.actualSpeed}</div>
                                <div className="text-[10px] text-slate-500 uppercase font-bold">RPM @ {frequency}Hz</div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Section 2: Torque & Unit Converter */}
            <section className="bg-slate-800/40 rounded-2xl border border-white/5 overflow-hidden">
                <div className="bg-purple-500/10 px-5 py-3 border-b border-white/5 flex items-center gap-2">
                    <RefreshIcon />
                    <h3 className="font-bold text-white text-sm uppercase tracking-wider">Power & Torque</h3>
                </div>
                <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-4">
                        <div className="flex gap-2">
                            <div className="flex-1">
                                <label className="block text-[10px] font-bold text-slate-500 mb-1.5 uppercase">Power</label>
                                <input 
                                    type="number" 
                                    value={powerValue} 
                                    onChange={(e) => setPowerValue(Number(e.target.value))}
                                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-purple-500"
                                />
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold text-slate-500 mb-1.5 uppercase">Unit</label>
                                <div className="flex bg-slate-900 rounded-xl p-1 border border-white/10">
                                    <button 
                                        onClick={() => setPowerUnit('HP')}
                                        className={`px-3 py-1 rounded-lg text-[10px] font-bold transition-all ${powerUnit === 'HP' ? 'bg-purple-500 text-white' : 'text-slate-400 hover:text-white'}`}
                                    >HP</button>
                                    <button 
                                        onClick={() => setPowerUnit('kW')}
                                        className={`px-3 py-1 rounded-lg text-[10px] font-bold transition-all ${powerUnit === 'kW' ? 'bg-purple-500 text-white' : 'text-slate-400 hover:text-white'}`}
                                    >kW</button>
                                </div>
                            </div>
                        </div>
                        <div>
                            <label className="block text-[10px] font-bold text-slate-500 mb-1.5 uppercase">Operating RPM</label>
                            <input 
                                type="number" 
                                value={operatingRpm} 
                                onChange={(e) => setOperatingRpm(Number(e.target.value))}
                                className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-purple-500 font-mono"
                            />
                        </div>
                    </div>
                    <div className="space-y-3">
                        <div className="bg-slate-900/50 rounded-xl p-3 border border-white/5 flex justify-between items-center">
                            <span className="text-slate-400 text-xs">Equivalent</span>
                            <span className="font-bold text-purple-400 font-mono">
                                {powerUnit === 'HP' ? powerConversion.kw.toFixed(2) + ' kW' : powerConversion.hp.toFixed(2) + ' HP'}
                            </span>
                        </div>
                        <div className="bg-slate-900/50 rounded-xl p-4 border border-white/5">
                            <div className="flex justify-between items-center mb-2">
                                <span className="text-slate-400 text-xs">Torque (lb-ft)</span>
                                <span className="font-bold text-white font-mono">{torqueResult.lbft.toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between items-center">
                                <span className="text-white font-semibold text-sm">Torque (N-m)</span>
                                <span className="text-xl font-black text-purple-400 font-mono">{torqueResult.nm.toFixed(2)}</span>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Section 3: FLA Estimator */}
            <section className="bg-slate-800/40 rounded-2xl border border-white/5 overflow-hidden">
                <div className="bg-emerald-500/10 px-5 py-3 border-b border-white/5 flex items-center gap-2">
                    <ChartBarIcon />
                    <h3 className="font-bold text-white text-sm uppercase tracking-wider">FLA Estimator (Amps)</h3>
                </div>
                <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="grid grid-cols-2 gap-4">
                        <div className="col-span-2">
                            <label className="block text-[10px] font-bold text-slate-500 mb-1.5 uppercase">Motor Power (HP)</label>
                            <input 
                                type="number" 
                                value={flaPower} 
                                onChange={(e) => setFlaPower(Number(e.target.value))}
                                className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-emerald-500 font-mono"
                            />
                        </div>
                        <div>
                            <label className="block text-[10px] font-bold text-slate-500 mb-1.5 uppercase">Voltage (V)</label>
                            <input 
                                type="number" 
                                value={voltage} 
                                onChange={(e) => setVoltage(Number(e.target.value))}
                                className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-emerald-500 font-mono"
                            />
                        </div>
                        <div>
                            <label className="block text-[10px] font-bold text-slate-500 mb-1.5 uppercase">Phase</label>
                            <select 
                                value={phase} 
                                onChange={(e) => setPhase(Number(e.target.value) as 1 | 3)}
                                className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-emerald-500"
                            >
                                <option value={3}>3 Phase</option>
                                <option value={1}>1 Phase</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-[10px] font-bold text-slate-500 mb-1.5 uppercase">P.F. (0-1)</label>
                            <input 
                                type="number" step="0.01" max="1"
                                value={pf} 
                                onChange={(e) => setPf(Number(e.target.value))}
                                className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-emerald-500 font-mono"
                            />
                        </div>
                        <div>
                            <label className="block text-[10px] font-bold text-slate-500 mb-1.5 uppercase">Eff (%)</label>
                            <input 
                                type="number" 
                                value={efficiency} 
                                onChange={(e) => setEfficiency(Number(e.target.value))}
                                className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-emerald-500 font-mono"
                            />
                        </div>
                    </div>
                    <div className="flex flex-col justify-center items-center bg-emerald-500/5 rounded-2xl border border-emerald-500/20 p-6">
                        <span className="text-slate-400 text-xs uppercase font-bold mb-2">Estimated Full Load Amps</span>
                        <div className="text-5xl font-black text-emerald-400 font-mono mb-1">
                            {flaResult.amps.toFixed(2)}
                        </div>
                        <span className="text-emerald-500/60 font-bold">AMPERES</span>
                        <p className="text-[10px] text-slate-500 mt-4 text-center">
                            Note: This is an estimation. Always check the motor nameplate for exact ratings.
                        </p>
                    </div>
                </div>
            </section>

            {/* Quick References (Missing Features) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {/* Sync Speed Table */}
                <div className="bg-slate-800/30 rounded-xl border border-white/5 p-4">
                    <h4 className="text-[10px] font-bold text-blue-400 uppercase mb-3">Sync Speed Reference (50Hz)</h4>
                    <div className="space-y-2">
                        {[2, 4, 6, 8].map(p => (
                            <div key={p} className="flex justify-between text-xs border-b border-white/5 pb-1">
                                <span className="text-slate-400">{p} Poles</span>
                                <span className="text-white font-mono">{3000 / (p/2)} RPM</span>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Capacitor Guide */}
                <div className="bg-slate-800/30 rounded-xl border border-white/5 p-4">
                    <h4 className="text-[10px] font-bold text-purple-400 uppercase mb-3">Capacitor Guide (Rough)</h4>
                    <div className="space-y-2">
                        <div className="flex justify-between text-xs border-b border-white/5 pb-1">
                            <span className="text-slate-400">0.5 HP</span>
                            <span className="text-white font-mono">25-36 µF</span>
                        </div>
                        <div className="flex justify-between text-xs border-b border-white/5 pb-1">
                            <span className="text-slate-400">1.0 HP</span>
                            <span className="text-white font-mono">40-60 µF</span>
                        </div>
                        <div className="flex justify-between text-xs border-b border-white/5 pb-1">
                            <span className="text-slate-400">2.0 HP</span>
                            <span className="text-white font-mono">80-100 µF</span>
                        </div>
                    </div>
                </div>

                {/* Frame Sizes */}
                <div className="bg-slate-800/30 rounded-xl border border-white/5 p-4">
                    <h4 className="text-[10px] font-bold text-emerald-400 uppercase mb-3">Common Frame Sizes</h4>
                    <div className="space-y-2">
                        <div className="flex justify-between text-xs border-b border-white/5 pb-1">
                            <span className="text-slate-400">IEC 80</span>
                            <span className="text-white">0.75-1.1 kW</span>
                        </div>
                        <div className="flex justify-between text-xs border-b border-white/5 pb-1">
                            <span className="text-slate-400">IEC 90</span>
                            <span className="text-white">1.5-2.2 kW</span>
                        </div>
                        <div className="flex justify-between text-xs border-b border-white/5 pb-1">
                            <span className="text-slate-400">IEC 100</span>
                            <span className="text-white">3.0 kW</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
