'use client';

import React, { useState, useMemo } from 'react';
import { Icons } from '../../components/Icons';

type MachineType = 'Grinder' | 'Ribbon Mixer' | 'Screw Conveyor';

// --- Icons ---
const MotorIcon = ({ className }: { className?: string }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13 10V3L4 14h7v7l9-11h-7z" />
    </svg>
);

const PulleyIcon = ({ className }: { className?: string }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor">
        <circle cx="12" cy="12" r="10" strokeWidth="2" strokeDasharray="4 4" />
        <circle cx="12" cy="12" r="4" strokeWidth="2" />
        <circle cx="12" cy="12" r="1" strokeWidth="2" />
    </svg>
);

const GearIconSvg = ({ className }: { className?: string }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
    </svg>
);

const SpeedometerIcon = () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
);

// --- Component ---
export const ShaftSpeedCalculator: React.FC = () => {
    const [machineType, setMachineType] = useState<MachineType>('Grinder');
    const [motorRPM, setMotorRPM] = useState<number | ''>(1440);
    const [smallPulley, setSmallPulley] = useState<number | ''>('');
    const [bigPulley, setBigPulley] = useState<number | ''>('');
    const [smallGear, setSmallGear] = useState<number | ''>('');
    const [bigGear, setBigGear] = useState<number | ''>('');

    // --- Calculations ---
    const { finalRPM, formulaText } = useMemo(() => {
        const rpm = Number(motorRPM) || 0;
        const sp = Number(smallPulley) || 0;
        const bp = Number(bigPulley) || 0;
        const sg = Number(smallGear) || 0;
        const bg = Number(bigGear) || 0;

        if (rpm === 0) return { finalRPM: 0, formulaText: '' };

        if (machineType === 'Grinder') {
            // Grinder: Motor RPM x Big Pulley / Small Pulley
            const ratio = (bp > 0 && sp > 0) ? (bp / sp) : 1;
            return {
                finalRPM: rpm * ratio,
                formulaText: 'Motor RPM × (Big Pulley ÷ Small Pulley)'
            };
        } else {
            // Ribbon Mixer / Screw Conveyor: Motor RPM x Small Pulley / Big Pulley x Small Gear / Big Gear
            const pulleyRatio = (sp > 0 && bp > 0) ? (sp / bp) : 1;
            const gearRatio = (sg > 0 && bg > 0) ? (sg / bg) : 1;
            return {
                finalRPM: rpm * pulleyRatio * gearRatio,
                formulaText: 'Motor RPM × (Small Pulley ÷ Big Pulley) × (Small Gear ÷ Big Gear)'
            };
        }
    }, [machineType, motorRPM, smallPulley, bigPulley, smallGear, bigGear]);

    return (
        <div className="space-y-6 animate-in fade-in duration-500">
            {/* Machine Selection */}
            <div className="flex bg-slate-900 rounded-xl p-1.5 border border-slate-800">
                {(['Grinder', 'Ribbon Mixer', 'Screw Conveyor'] as MachineType[]).map((type) => (
                    <button
                        key={type}
                        onClick={() => setMachineType(type)}
                        className={`flex-1 py-2.5 text-sm font-bold rounded-lg transition-all ${
                            machineType === type 
                            ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20' 
                            : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                        }`}
                    >
                        {type}
                    </button>
                ))}
            </div>

            {/* Input Section */}
            <section className="bg-slate-800/40 rounded-2xl border border-white/5 overflow-hidden">
                <div className="bg-amber-500/10 px-5 py-3 border-b border-white/5 flex items-center gap-2">
                    <div className="text-amber-500">
                        <GearIconSvg className="w-5 h-5" />
                    </div>
                    <h3 className="font-bold text-white text-sm uppercase tracking-wider">{machineType} Parameters</h3>
                </div>
                
                <div className="p-6 space-y-6">
                    {/* Motor Setup */}
                    <div className="flex items-center gap-5">
                        <div className="bg-amber-500/10 p-4 rounded-2xl text-amber-500 border border-amber-500/20">
                            <MotorIcon className="w-12 h-12" />
                        </div>
                        <div className="flex-1">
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
                    </div>

                    <div className={`grid grid-cols-1 ${machineType === 'Grinder' ? '' : 'md:grid-cols-2'} gap-6`}>
                        {/* Pulley Setup */}
                        <div className="space-y-4 bg-slate-900/50 p-4 rounded-xl border border-white/5">
                            <h4 className="text-xs font-bold text-amber-500 uppercase tracking-wider mb-2 border-b border-white/5 pb-2">Pulley Configuration</h4>
                            <div className="flex flex-col gap-4">
                                {machineType === 'Grinder' ? (
                                    <>
                                        <div className="flex items-center gap-3">
                                            <div className="w-12 h-12 shrink-0 flex items-center justify-center text-slate-500 bg-slate-950 rounded-xl border border-white/5">
                                                <PulleyIcon className="w-8 h-8" />
                                            </div>
                                            <div className="flex-1">
                                                <label className="block text-[10px] font-bold text-slate-500 mb-1.5 uppercase">Big Pulley Dia.</label>
                                                <input 
                                                    type="number" 
                                                    value={bigPulley} 
                                                    onChange={(e) => setBigPulley(e.target.value === '' ? '' : Number(e.target.value))}
                                                    className="w-full bg-slate-950 border border-white/10 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-amber-500 font-mono"
                                                    placeholder="e.g. 12"
                                                />
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <div className="w-12 h-12 shrink-0 flex items-center justify-center text-slate-500 bg-slate-950 rounded-xl border border-white/5">
                                                <PulleyIcon className="w-5 h-5" />
                                            </div>
                                            <div className="flex-1">
                                                <label className="block text-[10px] font-bold text-slate-500 mb-1.5 uppercase">Small Pulley Dia.</label>
                                                <input 
                                                    type="number" 
                                                    value={smallPulley} 
                                                    onChange={(e) => setSmallPulley(e.target.value === '' ? '' : Number(e.target.value))}
                                                    className="w-full bg-slate-950 border border-white/10 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-amber-500 font-mono"
                                                    placeholder="e.g. 4"
                                                />
                                            </div>
                                        </div>
                                    </>
                                ) : (
                                    <>
                                        <div className="flex items-center gap-3">
                                            <div className="w-12 h-12 shrink-0 flex items-center justify-center text-slate-500 bg-slate-950 rounded-xl border border-white/5">
                                                <PulleyIcon className="w-5 h-5" />
                                            </div>
                                            <div className="flex-1">
                                                <label className="block text-[10px] font-bold text-slate-500 mb-1.5 uppercase">Small Pulley Dia.</label>
                                                <input 
                                                    type="number" 
                                                    value={smallPulley} 
                                                    onChange={(e) => setSmallPulley(e.target.value === '' ? '' : Number(e.target.value))}
                                                    className="w-full bg-slate-950 border border-white/10 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-amber-500 font-mono"
                                                    placeholder="e.g. 4"
                                                />
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <div className="w-12 h-12 shrink-0 flex items-center justify-center text-slate-500 bg-slate-950 rounded-xl border border-white/5">
                                                <PulleyIcon className="w-8 h-8" />
                                            </div>
                                            <div className="flex-1">
                                                <label className="block text-[10px] font-bold text-slate-500 mb-1.5 uppercase">Big Pulley Dia.</label>
                                                <input 
                                                    type="number" 
                                                    value={bigPulley} 
                                                    onChange={(e) => setBigPulley(e.target.value === '' ? '' : Number(e.target.value))}
                                                    className="w-full bg-slate-950 border border-white/10 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-amber-500 font-mono"
                                                    placeholder="e.g. 12"
                                                />
                                            </div>
                                        </div>
                                    </>
                                )}
                            </div>
                        </div>

                        {/* Gear Setup - Hidden for Grinder */}
                        {machineType !== 'Grinder' && (
                            <div className="space-y-4 bg-slate-900/50 p-4 rounded-xl border border-white/5">
                                <h4 className="text-xs font-bold text-amber-500 uppercase tracking-wider mb-2 border-b border-white/5 pb-2">Gear Configuration</h4>
                                <div className="flex flex-col gap-4">
                                    <div className="flex items-center gap-3">
                                        <div className="w-12 h-12 shrink-0 flex items-center justify-center text-slate-500 bg-slate-950 rounded-xl border border-white/5">
                                            <GearIconSvg className="w-5 h-5" />
                                        </div>
                                        <div className="flex-1">
                                            <label className="block text-[10px] font-bold text-slate-500 mb-1.5 uppercase">Small Gear Teeth</label>
                                            <input 
                                                type="number" 
                                                value={smallGear} 
                                                onChange={(e) => setSmallGear(e.target.value === '' ? '' : Number(e.target.value))}
                                                className="w-full bg-slate-950 border border-white/10 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-amber-500 font-mono"
                                                placeholder="e.g. 20"
                                            />
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <div className="w-12 h-12 shrink-0 flex items-center justify-center text-slate-500 bg-slate-950 rounded-xl border border-white/5">
                                            <GearIconSvg className="w-8 h-8" />
                                        </div>
                                        <div className="flex-1">
                                            <label className="block text-[10px] font-bold text-slate-500 mb-1.5 uppercase">Big Gear Teeth</label>
                                            <input 
                                                type="number" 
                                                value={bigGear} 
                                                onChange={(e) => setBigGear(e.target.value === '' ? '' : Number(e.target.value))}
                                                className="w-full bg-slate-950 border border-white/10 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-amber-500 font-mono"
                                                placeholder="e.g. 60"
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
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
                    {formulaText && (
                        <div className="mt-4 pt-4 border-t border-amber-500/10 text-[11px] text-slate-400 font-mono bg-slate-900/40 px-4 py-2 rounded-lg inline-block text-center max-w-sm">
                            {formulaText}<br />
                            <span className="text-slate-500 mt-1 block">Calculated automatically based on inputs.</span>
                        </div>
                    )}
                </div>
            </section>
        </div>
    );
};
