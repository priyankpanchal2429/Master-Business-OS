import React from 'react';
import { Icons } from '../../components/Icons';
import { useBankStatus } from '../../hooks/useBankStatus';

export const BankStatusCard: React.FC = () => {
    const { isOpen, statusText, isHoliday, nextOpen, payday, ui } = useBankStatus();

    // Visual Config based on Open/Closed Status
    const bgGradient = isOpen
        ? 'bg-gradient-to-br from-emerald-500 to-teal-600'
        : 'bg-gradient-to-br from-gray-800 to-gray-900';

    const statusColor = isOpen ? 'text-emerald-300' : 'text-red-300';

    return (
        <div className={`relative overflow-hidden rounded-3xl p-6 h-auto min-h-full flex flex-col justify-between transition-all duration-300 hover:scale-[1.02] hover:shadow-lg ${bgGradient} text-white group`}>

            {/* Header: Branch Info */}
            <div className="flex justify-between items-start mb-6">
                <div>
                    <h3 className="text-sm font-semibold opacity-80 uppercase tracking-widest mb-1">Bank Status</h3>
                    <h2 className="text-xl font-bold tracking-tight">BOB Madhi</h2>
                    <p className="text-xs opacity-60 font-mono mt-0.5">IFSC: BARB0MADHIX</p>
                </div>
                <div className="bg-white/20 p-3 rounded-full backdrop-blur-md">
                    <Icons.Rupee className="w-5 h-5 text-white" />
                </div>
            </div>

            {/* Body: Today Status */}
            <div className="mb-6">
                <p className="text-xs font-bold opacity-60 uppercase mb-1">{ui?.todayStr || 'TODAY'}</p>
                <div className="flex justify-between items-end">
                    <h3 className={`text-3xl font-black tracking-tight ${isOpen ? 'text-white' : 'text-red-200'}`}>
                        {isOpen ? 'Open' : 'Closed'}
                    </h3>
                    <div className="text-right">
                        <p className="text-lg font-bold leading-none">
                            {isOpen ? '04:00 PM' : ''}
                        </p>
                        <p className="text-xs opacity-80 text-right">
                            {isOpen ? 'Closes' : statusText}
                        </p>
                    </div>
                </div>
            </div>

            {/* Divider */}
            <div className="h-px bg-white/10 w-full mb-4"></div>

            {/* Tomorrow Status */}
            <div className="flex justify-between items-center mb-6">
                <div>
                    <p className="text-xs opacity-60">{ui?.tomorrowStr}</p>
                </div>
                <div className="text-right">
                    <p className={`text-sm font-bold ${ui?.tomorrowStatus.isOpen ? 'text-emerald-200' : 'text-red-200'}`}>
                        {ui?.tomorrowStatus.text}
                    </p>
                    <p className="text-[10px] opacity-60">
                        {ui?.tomorrowStatus.timings}
                    </p>
                </div>
            </div>

            {/* Payday Warning (If critical) */}
            {payday.isClose && (
                <div className="mb-4 bg-white/10 backdrop-blur-sm rounded-xl p-2 border border-white/10 flex items-center gap-2">
                    <Icons.Payroll className="w-4 h-4 text-yellow-300" />
                    <span className="text-xs font-bold text-yellow-300 uppercase">Payday: {payday.daysLeft}</span>
                </div>
            )}

            {/* Footer Link / Location */}
            <div className="mt-auto pt-2 border-t border-white/10">
                <p className="text-xs opacity-50 mt-2">Madhi, Dist Surat</p>
            </div>

            {/* Background Decor */}
            <div className="absolute -bottom-10 -right-10 w-40 h-40 bg-white/5 rounded-full blur-3xl pointer-events-none"></div>
        </div>
    );
};
