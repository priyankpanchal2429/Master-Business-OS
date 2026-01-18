import React from 'react';
import { PageHeader } from '../../components/ui/PageHeader';
import { GlassCard } from '../../components/ui/GlassCard';
import { Icons } from '../../components/Icons';
import { AttendanceRegister } from './AttendanceRegister';

export const UtilityHub: React.FC = () => {
    return (
        <div className="h-full flex flex-col gap-6">
            <div className="no-print">
                <PageHeader
                    title="Utility Hub"
                    subtitle="Tools for manual operations and printing."
                />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 no-print">
                {/* Tool Card */}
                <GlassCard className="p-6 flex flex-col gap-4 hover:shadow-lg hover:shadow-blue-500/10 transition-all cursor-default border-l-4 border-l-blue-500 !bg-[#1e293b]/50 !border-t-white/5 !border-r-white/5 !border-b-white/5">
                    <div className="flex items-center gap-3">
                        <div className="p-3 bg-blue-500/10 text-blue-400 rounded-lg border border-blue-500/20">
                            <Icons.List width={24} height={24} />
                        </div>
                        <div>
                            <h3 className="font-bold text-white">Attendance Register</h3>
                            <p className="text-xs text-slate-400">Manual Print Format</p>
                        </div>
                    </div>
                    <p className="text-sm text-slate-400">
                        Generate a 4-week manual attendance register for physical signature logging.
                    </p>
                    <button
                        onClick={() => document.getElementById('attendance-register-section')?.scrollIntoView({ behavior: 'smooth' })}
                        className="mt-auto w-full py-2 bg-white/5 text-blue-400 font-bold rounded-lg hover:bg-white/10 transition-colors text-sm border border-white/5"
                    >
                        Open Tool
                    </button>
                </GlassCard>
            </div>

            {/* Expanded Tool Section */}
            <div id="attendance-register-section" className="flex-1 min-h-0 bg-[#0f172a] rounded-2xl shadow-sm border border-white/10 overflow-hidden flex flex-col">
                <AttendanceRegister />
            </div>
        </div>
    );
};
