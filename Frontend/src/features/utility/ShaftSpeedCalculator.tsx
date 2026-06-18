'use client';

import React, { useState, useMemo } from 'react';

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

    const inputClass = "flex-1 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-3 py-2 text-slate-900 dark:text-dark-text text-sm focus:outline-none focus:border-slate-300 font-mono";

    return (
        <div className="space-y-6 animate-in fade-in duration-500">
            {/* Machine Selection */}
            <div className="flex bg-slate-100 dark:bg-dark-hover rounded-xl p-1.5">
                {(['Grinder', 'Ribbon Mixer', 'Screw Conveyor'] as MachineType[]).map((type) => (
                    <button
                        key={type}
                        onClick={() => setMachineType(type)}
                        className={`flex-1 py-2.5 text-sm font-bold rounded-lg transition-all ${
                            machineType === type 
                            ? 'bg-white dark:bg-dark-card text-slate-900 dark:text-dark-text shadow-sm' 
                            : 'text-slate-500 dark:text-dark-muted hover:text-slate-700 hover:bg-slate-50 dark:hover:bg-dark-hover'
                        }`}
                    >
                        {type}
                    </button>
                ))}
            </div>

            {/* Input Section */}
            <section className="bg-slate-50 dark:bg-dark-bg rounded-2xl border border-slate-100 dark:border-dark-card overflow-hidden">
                <div className="bg-slate-100 dark:bg-dark-hover px-5 py-3 border-b border-slate-200 dark:border-dark-border flex items-center gap-2">
                    <div className="text-slate-500 dark:text-dark-muted">
                        <GearIconSvg className="w-5 h-5" />
                    </div>
                    <h3 className="font-bold text-slate-900 dark:text-dark-text text-sm uppercase tracking-wider">{machineType} Parameters</h3>
                </div>
                
                <div className="p-6 space-y-6">
                    {/* Motor Setup */}
                    <div>
                        <label className="block text-xs font-bold text-slate-500 dark:text-dark-muted mb-2 uppercase">Motor Speed</label>
                        <div className="flex items-center gap-4">
                            <div className="bg-white dark:bg-dark-card p-3 rounded-xl text-slate-500 dark:text-dark-muted border border-slate-200 dark:border-dark-border shrink-0">
                                <MotorIcon className="w-8 h-8" />
                            </div>
                            <div className="relative flex-1">
                                <input 
                                    type="number" 
                                    value={motorRPM} 
                                    onChange={(e) => setMotorRPM(e.target.value === '' ? '' : Number(e.target.value))}
                                    className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-4 py-3 text-slate-900 dark:text-dark-text text-lg focus:outline-none focus:border-slate-300 font-mono"
                                    placeholder="1440"
                                />
                                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-sm">RPM</span>
                            </div>
                        </div>
                    </div>

                    <div className={`grid grid-cols-1 ${machineType === 'Grinder' ? '' : 'md:grid-cols-2'} gap-6`}>
                        {/* Pulley Setup */}
                        <div className="space-y-4 bg-white dark:bg-dark-card p-4 rounded-xl border border-slate-200 dark:border-dark-border">
                            <h4 className="text-xs font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-2 border-b border-slate-100 dark:border-dark-card pb-2">Pulley Configuration</h4>
                            <div className="flex flex-col gap-4">
                                {machineType === 'Grinder' ? (
                                    <>
                                        <div>
                                            <label className="block text-[10px] font-bold text-slate-400 mb-1.5 uppercase">Big Pulley Dia.</label>
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 shrink-0 flex items-center justify-center text-slate-400 bg-slate-50 dark:bg-dark-bg rounded-xl border border-slate-200 dark:border-dark-border">
                                                    <PulleyIcon className="w-7 h-7" />
                                                </div>
                                                <input 
                                                    type="number" 
                                                    value={bigPulley} 
                                                    onChange={(e) => setBigPulley(e.target.value === '' ? '' : Number(e.target.value))}
                                                    className={inputClass}
                                                    placeholder="e.g. 12"
                                                />
                                            </div>
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-bold text-slate-400 mb-1.5 uppercase">Small Pulley Dia.</label>
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 shrink-0 flex items-center justify-center text-slate-400 bg-slate-50 dark:bg-dark-bg rounded-xl border border-slate-200 dark:border-dark-border">
                                                    <PulleyIcon className="w-4 h-4" />
                                                </div>
                                                <input 
                                                    type="number" 
                                                    value={smallPulley} 
                                                    onChange={(e) => setSmallPulley(e.target.value === '' ? '' : Number(e.target.value))}
                                                    className={inputClass}
                                                    placeholder="e.g. 4"
                                                />
                                            </div>
                                        </div>
                                    </>
                                ) : (
                                    <>
                                        <div>
                                            <label className="block text-[10px] font-bold text-slate-400 mb-1.5 uppercase">Small Pulley Dia.</label>
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 shrink-0 flex items-center justify-center text-slate-400 bg-slate-50 dark:bg-dark-bg rounded-xl border border-slate-200 dark:border-dark-border">
                                                    <PulleyIcon className="w-4 h-4" />
                                                </div>
                                                <input 
                                                    type="number" 
                                                    value={smallPulley} 
                                                    onChange={(e) => setSmallPulley(e.target.value === '' ? '' : Number(e.target.value))}
                                                    className={inputClass}
                                                    placeholder="e.g. 4"
                                                />
                                            </div>
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-bold text-slate-400 mb-1.5 uppercase">Big Pulley Dia.</label>
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 shrink-0 flex items-center justify-center text-slate-400 bg-slate-50 dark:bg-dark-bg rounded-xl border border-slate-200 dark:border-dark-border">
                                                    <PulleyIcon className="w-7 h-7" />
                                                </div>
                                                <input 
                                                    type="number" 
                                                    value={bigPulley} 
                                                    onChange={(e) => setBigPulley(e.target.value === '' ? '' : Number(e.target.value))}
                                                    className={inputClass}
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
                            <div className="space-y-4 bg-white dark:bg-dark-card p-4 rounded-xl border border-slate-200 dark:border-dark-border">
                                <h4 className="text-xs font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-2 border-b border-slate-100 dark:border-dark-card pb-2">Gear Configuration</h4>
                                <div className="flex flex-col gap-4">
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-400 mb-1.5 uppercase">Small Gear Teeth</label>
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 shrink-0 flex items-center justify-center text-slate-400 bg-slate-50 dark:bg-dark-bg rounded-xl border border-slate-200 dark:border-dark-border">
                                                <GearIconSvg className="w-4 h-4" />
                                            </div>
                                            <input 
                                                type="number" 
                                                value={smallGear} 
                                                onChange={(e) => setSmallGear(e.target.value === '' ? '' : Number(e.target.value))}
                                                className={inputClass}
                                                placeholder="e.g. 20"
                                            />
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-400 mb-1.5 uppercase">Big Gear Teeth</label>
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 shrink-0 flex items-center justify-center text-slate-400 bg-slate-50 dark:bg-dark-bg rounded-xl border border-slate-200 dark:border-dark-border">
                                                <GearIconSvg className="w-7 h-7" />
                                            </div>
                                            <input 
                                                type="number" 
                                                value={bigGear} 
                                                onChange={(e) => setBigGear(e.target.value === '' ? '' : Number(e.target.value))}
                                                className={inputClass}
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
            <section className="bg-slate-50 dark:bg-dark-bg rounded-2xl border border-slate-100 dark:border-dark-card overflow-hidden relative">
                <div className="absolute top-0 right-0 p-8 opacity-5 pointer-events-none text-slate-400">
                    <SpeedometerIcon />
                </div>
                
                <div className="p-5 flex flex-col items-center justify-center text-center relative z-10 space-y-1.5">
                    <h4 className="text-xs font-bold text-slate-500 dark:text-dark-muted uppercase tracking-widest">Final Shaft Speed</h4>
                    <div className="flex items-baseline gap-1.5 justify-center">
                        <span className="font-mono text-4xl font-black text-slate-900 dark:text-dark-text tracking-tighter">
                            {finalRPM === 0 ? '--' : finalRPM.toFixed(2)}
                        </span>
                        <span className="text-slate-400 font-bold text-sm uppercase">RPM</span>
                    </div>
                    {formulaText && (
                        <div className="mt-2 pt-2 border-t border-slate-200 dark:border-dark-border text-[10px] text-slate-400 font-mono bg-white dark:bg-dark-card px-3 py-1.5 rounded-lg inline-block text-center max-w-sm border border-slate-100 dark:border-dark-card">
                            {formulaText}<br />
                            <span className="text-slate-400 mt-0.5 block">Calculated automatically based on inputs.</span>
                        </div>
                    )}
                </div>
            </section>
        </div>
    );
};
