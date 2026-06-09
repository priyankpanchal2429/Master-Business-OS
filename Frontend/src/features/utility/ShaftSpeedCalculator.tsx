'use client';

import React, { useState, useMemo } from 'react';

// --- Icons ---
const GearIcon = () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
    </svg>
);

const SpeedometerIcon = () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
);

// --- Component ---
export const ShaftSpeedCalculator: React.FC = () => {
    const [motorRPM, setMotorRPM] = useState<number | ''>(1440);
    const [driverPulley, setDriverPulley] = useState<number | ''>('');
    const [drivenPulley, setDrivenPulley] = useState<number | ''>('');
    const [driverGear, setDriverGear] = useState<number | ''>('');
    const [drivenGear, setDrivenGear] = useState<number | ''>('');

    // --- Calculations ---
    const finalRPM = useMemo(() => {
        const rpm = Number(motorRPM) || 0;
        
        const dp = Number(driverPulley) || 0;
        const dnp = Number(drivenPulley) || 0;
        const pulleyRatio = (dp > 0 && dnp > 0) ? (dp / dnp) : 1;

        const dg = Number(driverGear) || 0;
        const dng = Number(drivenGear) || 0;
        const gearRatio = (dg > 0 && dng > 0) ? (dg / dng) : 1;

        if (rpm === 0) return 0;
        
        // If both ratios are 1 (meaning no inputs provided), we can return 0 so it doesn't just show motor RPM immediately, or just show motor RPM.
        // Returning rpm * pulleyRatio * gearRatio is mathematically correct.
        return rpm * pulleyRatio * gearRatio;
    }, [motorRPM, driverPulley, drivenPulley, driverGear, drivenGear]);

    return (
        <div className="space-y-6 animate-in fade-in duration-500">
            {/* Input Section */}
            <section className="bg-slate-800/40 rounded-2xl border border-white/5 overflow-hidden">
                <div className="bg-amber-500/10 px-5 py-3 border-b border-white/5 flex items-center gap-2">
                    <div className="text-amber-500">
                        <GearIcon />
                    </div>
                    <h3 className="font-bold text-white text-sm uppercase tracking-wider">Parameters</h3>
                </div>
                
                <div className="p-6 space-y-6">
                    {/* Motor Setup */}
                    <div>
                        <label className="block text-xs font-bold text-slate-400 mb-2 uppercase">Motor Speed</label>
                        <div className="relative">
                            <input 
                                type="number" 
                                value={motorRPM} 
                                onChange={(e) => setMotorRPM(e.target.value === '' ? '' : Number(e.target.value))}
                                className="w-full bg-slate-900 border border-white/10 rounded-xl px-4 py-3 text-white text-lg focus:outline-none focus:border-amber-500 font-mono"
                                placeholder="1440"
                            />
                            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 font-bold text-sm">RPM</span>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {/* Pulley Setup */}
                        <div className="space-y-4 bg-slate-900/50 p-4 rounded-xl border border-white/5">
                            <h4 className="text-xs font-bold text-amber-500 uppercase tracking-wider mb-2 border-b border-white/5 pb-2">Pulley Ratio</h4>
                            <div>
                                <label className="block text-[10px] font-bold text-slate-500 mb-1.5 uppercase">Driver Pulley Diameter</label>
                                <input 
                                    type="number" 
                                    value={driverPulley} 
                                    onChange={(e) => setDriverPulley(e.target.value === '' ? '' : Number(e.target.value))}
                                    className="w-full bg-slate-950 border border-white/10 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-amber-500 font-mono"
                                    placeholder="e.g. 4"
                                />
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold text-slate-500 mb-1.5 uppercase">Driven Pulley Diameter</label>
                                <input 
                                    type="number" 
                                    value={drivenPulley} 
                                    onChange={(e) => setDrivenPulley(e.target.value === '' ? '' : Number(e.target.value))}
                                    className="w-full bg-slate-950 border border-white/10 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-amber-500 font-mono"
                                    placeholder="e.g. 12"
                                />
                            </div>
                        </div>

                        {/* Gear Setup */}
                        <div className="space-y-4 bg-slate-900/50 p-4 rounded-xl border border-white/5">
                            <h4 className="text-xs font-bold text-amber-500 uppercase tracking-wider mb-2 border-b border-white/5 pb-2">Gear Ratio</h4>
                            <div>
                                <label className="block text-[10px] font-bold text-slate-500 mb-1.5 uppercase">Driver Gear Teeth</label>
                                <input 
                                    type="number" 
                                    value={driverGear} 
                                    onChange={(e) => setDriverGear(e.target.value === '' ? '' : Number(e.target.value))}
                                    className="w-full bg-slate-950 border border-white/10 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-amber-500 font-mono"
                                    placeholder="e.g. 20"
                                />
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold text-slate-500 mb-1.5 uppercase">Driven Gear Teeth</label>
                                <input 
                                    type="number" 
                                    value={drivenGear} 
                                    onChange={(e) => setDrivenGear(e.target.value === '' ? '' : Number(e.target.value))}
                                    className="w-full bg-slate-950 border border-white/10 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-amber-500 font-mono"
                                    placeholder="e.g. 60"
                                />
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Result Section */}
            <section className="bg-amber-500/5 rounded-2xl border border-amber-500/20 overflow-hidden relative">
                <div className="absolute top-0 right-0 p-16 opacity-5 pointer-events-none text-amber-500">
                    <SpeedometerIcon />
                </div>
                
                <div className="p-8 flex flex-col items-center justify-center text-center relative z-10 space-y-2">
                    <h4 className="text-sm font-bold text-amber-500 uppercase tracking-widest">Final Shaft Speed</h4>
                    <div className="flex items-baseline gap-2 justify-center">
                        <span className="font-mono text-6xl font-black text-amber-400 tracking-tighter">
                            {finalRPM === 0 ? '--' : finalRPM.toFixed(2)}
                        </span>
                        <span className="text-amber-500/60 font-bold text-lg uppercase">RPM</span>
                    </div>
                    <div className="mt-4 pt-4 border-t border-amber-500/10 text-[11px] text-slate-400 font-mono bg-slate-900/40 px-4 py-2 rounded-lg inline-block text-center max-w-sm">
                        Motor RPM × (Driver Pulley ÷ Driven Pulley) × (Driver Gear ÷ Driven Gear)<br />
                        <span className="text-slate-500 mt-1 block">Leave empty if a stage is not used.</span>
                    </div>
                </div>
            </section>
        </div>
    );
};
