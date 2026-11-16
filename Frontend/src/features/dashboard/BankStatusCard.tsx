import React from 'react';
import { useBankStatus } from '../../hooks/useBankStatus';

export const BankStatusCard: React.FC = () => {
    const { isOpen, ui } = useBankStatus();
    const isTomorrowOpen = ui?.tomorrowStatus.isOpen;

    return (
        <div className="bg-white dark:bg-dark-card rounded-3xl p-6 shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-slate-100 dark:border-dark-card flex flex-col justify-between h-40 relative overflow-hidden shrink-0">
            <div className="flex justify-between items-start mb-4">
                <div className="flex items-center gap-2">
                    <img src="/bob-logo.png" alt="Bank of Baroda" className="h-6 object-contain" />
                    <h3 className="text-slate-500 dark:text-dark-muted font-bold text-[14px]">Bank Status</h3>
                </div>
                <div className="relative">
                    {isOpen ? (
                        <div className="w-8 h-8 rounded-full bg-emerald-50 dark:bg-emerald-950/40 flex items-center justify-center -mr-1 -mt-1">
                            <div className="w-3 h-3 rounded-full bg-emerald-500 animate-pulse"></div>
                        </div>
                    ) : (
                        <div className="w-8 h-8 rounded-full bg-slate-50 dark:bg-dark-bg flex items-center justify-center -mr-1 -mt-1">
                            <div className="w-3 h-3 rounded-full bg-slate-300 dark:bg-zinc-600"></div>
                        </div>
                    )}
                </div>
            </div>
            <div className="flex flex-col justify-end h-full">
                <div className="z-10 pb-1 w-full">
                    <div className="flex items-baseline justify-between w-full mb-2 pb-2 border-b border-slate-200 dark:border-dark-border">
                        <p className={`text-[28px] leading-none font-bold tracking-tight ${isOpen ? 'text-emerald-500' : 'text-slate-400'}`}>
                            {isOpen ? 'Open' : 'Closed'}
                        </p>
                        <p className="text-[13px] font-bold text-slate-500 dark:text-dark-muted tracking-tight">10:00 AM - 4:00 PM</p>
                    </div>
                    <div className="flex items-center justify-between w-full">
                        <p className="text-[13px] font-bold text-slate-500 dark:text-dark-muted">Tomorrow</p>
                        <p className={`text-[13px] font-bold ${isTomorrowOpen ? 'text-emerald-500' : 'text-red-400'}`}>
                            {isTomorrowOpen ? 'Open' : 'Closed'}
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};
