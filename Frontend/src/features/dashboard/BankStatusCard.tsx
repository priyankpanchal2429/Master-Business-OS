import React from 'react';
import { Icons } from '../../components/Icons';
import { useBankStatus } from '../../hooks/useBankStatus';

export const BankStatusCard: React.FC = () => {
    const { isOpen, statusText, isHoliday, nextOpen, payday } = useBankStatus();

    // Visual Config based on Open/Closed Status
    const bgGradient = isOpen
        ? 'bg-gradient-to-br from-emerald-500 to-teal-600'
        : 'bg-gradient-to-br from-gray-800 to-gray-900';

    const statusBadgeClass = isOpen
        ? 'bg-white/20 text-white'
        : 'bg-red-500/20 text-red-100 border border-red-500/30';

    return (
        <div className={`relative overflow-hidden rounded-3xl p-6 h-full flex flex-col justify-between transition-all duration-300 hover:scale-[1.02] hover:shadow-lg ${bgGradient} text-white group`}>

            {/* Header: Icon & Open/Closed Badge */}
            <div className="flex justify-between items-start z-10 relative">
                <div className="bg-white/20 p-3 rounded-2xl backdrop-blur-md">
                    <Icons.Rupee className="w-6 h-6 text-white" />
                </div>
                <div className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${statusBadgeClass}`}>
                    {isOpen ? 'Open Now' : 'Closed'}
                </div>
            </div>

            {/* Body: Main Status */}
            <div className="mt-4 z-10 relative">
                <h3 className="text-3xl font-black tracking-tight mb-1">
                    {isOpen ? 'Bank Active' : 'Bank Offline'}
                </h3>
                <div className="flex flex-col gap-1">
                    <p className="text-sm font-medium opacity-90 flex items-center gap-2">
                        {isHoliday && <Icons.Alert className="w-4 h-4 text-orange-300" />}
                        {statusText}
                    </p>
                    {!isOpen && nextOpen && (
                        <p className="text-xs opacity-60 font-mono uppercase tracking-widest mt-1">
                            Opens: {nextOpen}
                        </p>
                    )}
                </div>
            </div>

            {/* Payday Warning Banner (If within 2 days) */}
            {payday.isClose && (
                <div className="mt-4 bg-white/10 backdrop-blur-sm rounded-xl p-3 border border-white/10">
                    <div className="flex items-center gap-2 mb-1">
                        <Icons.Payroll className="w-4 h-4 text-yellow-300" />
                        <span className="text-xs font-bold text-yellow-300 uppercase">Payday Incoming</span>
                    </div>
                    <p className="text-xs opacity-80">
                        {payday.daysLeft} left ({payday.date}). Ensure funds are ready.
                    </p>
                </div>
            )}

            {/* Footer Link */}
            <div className="mt-auto pt-4 flex items-center gap-2 opacity-60 hover:opacity-100 transition-opacity cursor-pointer group-hover:translate-x-1 duration-300">
                <span className="text-xs font-bold uppercase tracking-wider">Branch Details</span>
                <span className="text-xs">→</span>
            </div>

            {/* Background Decor */}
            <div className="absolute -bottom-10 -right-10 w-40 h-40 bg-white/5 rounded-full blur-3xl pointer-events-none"></div>
        </div>
    );
};
