'use client';

import React, { useState, useMemo } from 'react';
import { Icons } from '../../components/Icons';

// --- Types ---
interface Stage {
    id: string;
    driver: number;
    driven: number;
}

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
    // --- State ---
    const [motorRPM, setMotorRPM] = useState<number>(1450);
    const [stages, setStages] = useState<Stage[]>([
        { id: crypto.randomUUID(), driver: 100, driven: 200 }
    ]);
    const [applyEfficiencyLoss, setApplyEfficiencyLoss] = useState<boolean>(true);

    // --- Actions ---
    const addStage = () => {
        setStages([...stages, { id: crypto.randomUUID(), driver: 100, driven: 100 }]);
    };

    const removeStage = (id: string) => {
        if (stages.length > 1) {
            setStages(stages.filter(stage => stage.id !== id));
        }
    };

    const updateStage = (id: string, field: 'driver' | 'driven', value: number) => {
        setStages(stages.map(stage => 
            stage.id === id ? { ...stage, [field]: value } : stage
        ));
    };

    // --- Calculations ---
    const { totalRatio, finalRPM } = useMemo(() => {
        let ratio = 1;

        stages.forEach(stage => {
            // Prevent division by zero
            const drivenValue = stage.driven === 0 ? 1 : stage.driven;
            ratio *= (stage.driver / drivenValue);
        });

        let rpm = motorRPM * ratio;

        if (applyEfficiencyLoss) {
            rpm *= 0.95;
        }

        return { 
            totalRatio: ratio, 
            finalRPM: rpm 
        };
    }, [motorRPM, stages, applyEfficiencyLoss]);

    return (
        <div className="space-y-8 animate-in fade-in duration-500">
            {/* Input Section */}
            <section className="bg-slate-800/40 rounded-2xl border border-white/5 overflow-hidden">
                <div className="bg-amber-500/10 px-5 py-3 border-b border-white/5 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <div className="text-amber-500">
                            <GearIcon />
                        </div>
                        <h3 className="font-bold text-white text-sm uppercase tracking-wider">Transmission Stages</h3>
                    </div>
                    <button 
                        onClick={addStage}
                        className="flex items-center gap-1 bg-amber-500/20 hover:bg-amber-500/30 text-amber-400 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors"
                    >
                        <Icons.Plus className="w-4 h-4" />
                        Add Stage
                    </button>
                </div>
                
                <div className="p-5 space-y-6">
                    {/* Motor Setup */}
                    <div className="flex flex-col sm:flex-row gap-6 bg-slate-900/50 p-4 rounded-xl border border-white/5">
                        <div className="flex-1">
                            <label className="block text-[10px] font-bold text-slate-500 mb-1.5 uppercase">Initial Motor RPM</label>
                            <input 
                                type="number" 
                                value={motorRPM} 
                                onChange={(e) => setMotorRPM(Number(e.target.value))}
                                className="w-full bg-slate-950 border border-white/10 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-amber-500 font-mono"
                            />
                        </div>
                        <div className="flex items-end mb-1">
                            <label className="flex items-center gap-3 cursor-pointer group">
                                <div className="relative">
                                    <input 
                                        type="checkbox" 
                                        className="sr-only" 
                                        checked={applyEfficiencyLoss}
                                        onChange={(e) => setApplyEfficiencyLoss(e.target.checked)}
                                    />
                                    <div className={`block w-10 h-6 rounded-full transition-colors ${applyEfficiencyLoss ? 'bg-amber-500' : 'bg-slate-700'}`}></div>
                                    <div className={`absolute left-1 top-1 bg-white w-4 h-4 rounded-full transition-transform ${applyEfficiencyLoss ? 'translate-x-4' : 'translate-x-0'}`}></div>
                                </div>
                                <span className="text-xs font-bold text-slate-400 group-hover:text-slate-300 transition-colors uppercase">Apply 5% Eff. Loss</span>
                            </label>
                        </div>
                    </div>

                    {/* Stages List */}
                    <div className="space-y-3">
                        {stages.map((stage, index) => {
                            const stageRatio = stage.driven === 0 ? 0 : stage.driver / stage.driven;
                            
                            return (
                                <div key={stage.id} className="flex flex-col sm:flex-row items-center gap-4 bg-slate-900 border border-white/5 p-4 rounded-xl relative group">
                                    <div className="absolute -left-2.5 -top-2.5 w-6 h-6 bg-slate-800 text-slate-400 text-xs font-black rounded-full flex items-center justify-center border border-white/10">
                                        {index + 1}
                                    </div>
                                    
                                    <div className="grid grid-cols-2 gap-4 flex-1 w-full">
                                        <div>
                                            <label className="block text-[10px] font-bold text-slate-500 mb-1.5 uppercase">Driver Size</label>
                                            <input 
                                                type="number" 
                                                value={stage.driver} 
                                                onChange={(e) => updateStage(stage.id, 'driver', Number(e.target.value))}
                                                className="w-full bg-slate-950 border border-white/10 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-amber-500 font-mono"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-bold text-slate-500 mb-1.5 uppercase">Driven Size</label>
                                            <input 
                                                type="number" 
                                                value={stage.driven} 
                                                onChange={(e) => updateStage(stage.id, 'driven', Number(e.target.value))}
                                                className="w-full bg-slate-950 border border-white/10 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-amber-500 font-mono"
                                            />
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-4 w-full sm:w-auto mt-2 sm:mt-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-white/5">
                                        <div className="bg-slate-950 px-3 py-1.5 rounded-lg border border-white/5 flex flex-col items-center min-w-[80px]">
                                            <span className="text-[9px] uppercase font-bold text-slate-500">Ratio</span>
                                            <span className="font-mono text-sm text-slate-300">{stageRatio.toFixed(3)}</span>
                                        </div>
                                        
                                        <button 
                                            onClick={() => removeStage(stage.id)}
                                            disabled={stages.length === 1}
                                            className={`p-2 rounded-lg transition-colors ${stages.length === 1 ? 'text-slate-700 cursor-not-allowed' : 'text-slate-500 hover:text-red-400 hover:bg-red-400/10'}`}
                                            title="Remove Stage"
                                        >
                                            <Icons.Trash className="w-5 h-5" />
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </section>

            {/* Result Section */}
            <section className="bg-amber-500/5 rounded-2xl border border-amber-500/20 overflow-hidden relative">
                <div className="absolute top-0 right-0 p-32 opacity-5 pointer-events-none text-amber-500">
                    <SpeedometerIcon />
                </div>
                
                <div className="p-8 flex flex-col md:flex-row items-center justify-between gap-8 relative z-10">
                    <div className="space-y-1">
                        <h4 className="text-sm font-bold text-amber-500 uppercase tracking-widest">Calculated Output</h4>
                        <p className="text-xs text-slate-400 max-w-sm">
                            Final rotational speed after all transmission stages{applyEfficiencyLoss ? ', including a 5% mechanical efficiency loss.' : '.'}
                        </p>
                    </div>

                    <div className="flex gap-6 items-center">
                        <div className="flex flex-col items-end">
                            <span className="text-[10px] font-bold text-slate-500 uppercase mb-1">Overall Ratio</span>
                            <span className="font-mono text-xl text-slate-300 bg-slate-900/50 px-3 py-1 rounded-lg border border-white/5">
                                {totalRatio.toFixed(4)}
                            </span>
                        </div>
                        
                        <div className="h-12 w-px bg-white/10"></div>

                        <div className="flex flex-col items-end">
                            <span className="text-[10px] font-bold text-slate-500 uppercase mb-1">Final RPM</span>
                            <div className="flex items-baseline gap-2">
                                <span className="font-mono text-5xl font-black text-amber-400 tracking-tighter">
                                    {finalRPM.toFixed(1)}
                                </span>
                                <span className="text-amber-500/60 font-bold text-sm uppercase">RPM</span>
                            </div>
                        </div>
                    </div>
                </div>
            </section>
        </div>
    );
};
