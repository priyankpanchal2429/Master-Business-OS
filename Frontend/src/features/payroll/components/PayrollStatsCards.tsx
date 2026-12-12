import React from 'react';
import { Icons } from '../../../components/Icons';
import { LazyAvatar } from '../../../components/ui/LazyAvatar';
import { UIEmployee } from '../types';

interface PayrollStatsCardsProps {
    loading: boolean;
    periodOffset: number;
    totalEstCost: number;
    employees: UIEmployee[];
    paidEmployeeIds: Set<string>;
    dashboardStats: {
        totalBonus: number;
        totalPaid: number;
        totalAdvance: number;
    };
}

export const PayrollStatsCards: React.FC<PayrollStatsCardsProps> = ({
    loading,
    periodOffset,
    totalEstCost,
    employees,
    paidEmployeeIds,
    dashboardStats
}) => {
    return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 font-['DM_Sans',sans-serif]">
            {/* 1. Need to pay Card */}
            <div className="bg-white dark:bg-dark-card border border-slate-100 dark:border-dark-card rounded-3xl p-6 shadow-[0_4px_24px_rgba(0,0,0,0.02)] flex flex-col justify-between h-40">
                <div className="flex justify-between items-start">
                    <h3 className="text-slate-500 dark:text-dark-muted font-bold text-[14px]">Need to pay</h3>
                    <Icons.Rupee className="w-4 h-4 text-slate-400" />
                </div>
                <div className="flex justify-between items-end relative">
                    <div className="z-10 flex flex-col justify-between w-full pr-28">
                        <div className="py-1">
                            {loading ? (
                                periodOffset === 0 && localStorage.getItem('dashboard_totalSalary') ? (
                                    <p className="text-[32px] leading-none font-bold text-slate-900 dark:text-dark-text tracking-tight">
                                        ₹{parseInt(localStorage.getItem('dashboard_totalSalary') || '0', 10).toLocaleString()}
                                    </p>
                                ) : (
                                    <div className="h-8 w-24 bg-slate-200 dark:bg-dark-hover animate-pulse rounded mt-1"></div>
                                )
                            ) : (
                                <p className="text-[32px] leading-none font-bold text-slate-900 dark:text-dark-text tracking-tight">
                                    ₹{totalEstCost.toLocaleString()}
                                </p>
                            )}
                        </div>

                        {/* Apple Dock Style Profile Pics */}
                        <div className="flex justify-start items-center h-8 mt-2 relative w-full">
                            {(() => {
                                const unpaidEmps = employees.filter(emp => !paidEmployeeIds.has(emp.id));
                                return (
                                    <>
                                        {unpaidEmps.map((emp, idx, arr) => {
                                            const isLast = idx === arr.length - 1;
                                            const itemStyle = {
                                                flex: isLast ? '0 0 32px' : '0 1 24px',
                                                minWidth: 0,
                                                zIndex: 10 + idx
                                            };
                                            return (
                                                <div
                                                    key={emp.id}
                                                    className="relative group cursor-pointer hover:!z-50 h-full"
                                                    style={itemStyle}
                                                >
                                                    <div className="w-8 h-8 rounded-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border overflow-hidden shadow-sm group-hover:shadow-[0_4px_20px_rgba(15,23,42,0.15)] group-hover:border-slate-400 group-hover:scale-[1.8] group-hover:-translate-y-2 origin-bottom-left transition-all duration-200 absolute top-0 left-0">
                                                        <LazyAvatar
                                                            employeeId={emp.id}
                                                            name={emp.first_name}
                                                            size={32}
                                                            className="w-full h-full"
                                                            variant="simple"
                                                        />
                                                    </div>
                                                    <div className="absolute bottom-full mb-4 left-4 -translate-x-1/2 bg-white dark:bg-dark-card text-slate-900 dark:text-dark-text text-[8px] font-bold px-2 py-1 rounded-md whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none z-[60] shadow-xl border border-slate-100 dark:border-dark-card">
                                                        {emp.first_name} {emp.last_name}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                        {unpaidEmps.length === 0 && (
                                            <div className="text-xs text-slate-400 font-bold italic pl-1 h-full flex items-center">All paid</div>
                                        )}
                                    </>
                                );
                            })()}
                        </div>
                    </div>

                    {/* Gauge SVG Chart */}
                    {loading && (periodOffset !== 0 || !localStorage.getItem('dashboard_totalSalary')) ? (
                        <div className="absolute right-0 bottom-0 w-28 h-14 overflow-visible opacity-50 bg-slate-100 dark:bg-dark-hover rounded-tl-full rounded-tr-full animate-pulse"></div>
                    ) : (
                        <div className="absolute right-0 bottom-0 w-28 h-14 overflow-visible opacity-80">
                            <svg viewBox="0 0 100 50" className="w-full h-full overflow-visible">
                                <path d="M 10 45 A 40 40 0 0 1 90 45" fill="none" stroke="currentColor" className="text-slate-100 dark:text-dark-border" strokeWidth="6" strokeLinecap="round" />
                                {(() => {
                                    const value = loading ? parseInt(localStorage.getItem('dashboard_totalSalary') || '0', 10) : totalEstCost;
                                    const p = Math.max(Math.min(value / 30000, 1), 0.001);
                                    const angle = Math.PI * (1 - p);
                                    const endX = 50 + 40 * Math.cos(angle);
                                    const endY = 45 - 40 * Math.sin(angle);
                                    return (
                                        <>
                                            <path d={`M 10 45 A 40 40 0 0 1 ${endX} ${endY}`} fill="none" stroke="#3b82f6" strokeWidth="6" strokeLinecap="round" />
                                            <circle cx={endX} cy={endY} r="4" fill="white" stroke="#3b82f6" strokeWidth="2" />
                                        </>
                                    );
                                })()}
                            </svg>
                        </div>
                    )}
                </div>
            </div>

            {/* 2. Total Bonus Card */}
            <div className="bg-white dark:bg-dark-card border border-slate-100 dark:border-dark-card rounded-3xl p-6 shadow-[0_4px_24px_rgba(0,0,0,0.02)] flex flex-col justify-between h-40">
                <div className="flex justify-between items-start">
                    <h3 className="text-slate-500 dark:text-dark-muted font-bold text-[14px]">Total Bonus</h3>
                    <Icons.Star className="w-4 h-4 text-slate-400" />
                </div>
                <div className="flex justify-between items-end relative">
                    <div className="z-10 flex flex-col justify-between">
                        <div className="py-1">
                            {loading ? (
                                periodOffset === 0 && localStorage.getItem('dashboard_totalBonus') ? (
                                    <p className="text-[32px] leading-none font-bold text-slate-900 dark:text-dark-text tracking-tight">
                                        ₹{parseInt(localStorage.getItem('dashboard_totalBonus') || '0', 10).toLocaleString()}
                                    </p>
                                ) : (
                                    <div className="h-8 w-24 bg-slate-200 dark:bg-dark-hover animate-pulse rounded mt-1"></div>
                                )
                            ) : (
                                <p className="text-[32px] leading-none font-bold text-slate-900 dark:text-dark-text tracking-tight">
                                    ₹{(dashboardStats.totalBonus || 0).toLocaleString()}
                                </p>
                            )}
                        </div>
                        <div className="text-[11px] font-bold text-slate-400 mt-2">
                            accumulated till date
                        </div>
                    </div>

                    {/* Dot Chart (Dot Waffle) */}
                    <div className="relative pb-1 pr-1 opacity-80">
                        <div className="grid grid-cols-10 gap-1">
                            {(() => {
                                const totalBonus = dashboardStats.totalBonus || 0;
                                const activeDots = Math.min(Math.floor(totalBonus / 250), 40);
                                return Array.from({ length: 40 }).map((_, i) => (
                                    <div
                                        key={i}
                                        className={`w-1.5 h-1.5 rounded-[2px] ${
                                            i < activeDots ? 'bg-emerald-400' : 'bg-slate-100 dark:bg-dark-border'
                                        }`}
                                    ></div>
                                ));
                            })()}
                        </div>
                    </div>
                </div>
            </div>

            {/* 3. Paid This Period */}
            <div className="bg-white dark:bg-dark-card border border-slate-100 dark:border-dark-card rounded-3xl p-6 shadow-[0_4px_24px_rgba(0,0,0,0.02)] flex flex-col justify-between h-40">
                <div className="flex justify-between items-start">
                    <h3 className="text-slate-500 dark:text-dark-muted font-bold text-[14px]">Paid This Period</h3>
                    <Icons.Check className="w-4 h-4 text-slate-400" />
                </div>
                <div className="flex justify-between items-end relative">
                    <div className="z-10 flex flex-col justify-between w-full pr-28">
                        <div className="py-1">
                            <p className="text-[32px] leading-none font-bold text-slate-900 dark:text-dark-text tracking-tight">{`₹${dashboardStats.totalPaid.toLocaleString()}`}</p>
                        </div>

                        {/* Apple Dock Style Profile Pics */}
                        <div className="flex justify-start items-center h-8 mt-2 relative w-full">
                            {(() => {
                                const paidEmps = employees.filter(emp => paidEmployeeIds.has(emp.id));
                                return (
                                    <>
                                        {paidEmps.map((emp, idx, arr) => {
                                            const isLast = idx === arr.length - 1;
                                            const itemStyle = {
                                                flex: isLast ? '0 0 32px' : '0 1 24px',
                                                minWidth: 0,
                                                zIndex: 10 + idx
                                            };
                                            return (
                                                <div
                                                    key={emp.id}
                                                    className="relative group cursor-pointer hover:!z-50 h-full"
                                                    style={itemStyle}
                                                >
                                                    <div className="w-8 h-8 rounded-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border overflow-hidden shadow-sm group-hover:shadow-[0_4px_20px_rgba(15,23,42,0.15)] group-hover:border-slate-400 group-hover:scale-[1.8] group-hover:-translate-y-2 origin-bottom-left transition-all duration-200 absolute top-0 left-0">
                                                        <LazyAvatar
                                                            employeeId={emp.id}
                                                            name={emp.first_name}
                                                            size={32}
                                                            className="w-full h-full"
                                                            variant="simple"
                                                        />
                                                    </div>
                                                    <div className="absolute bottom-full mb-4 left-4 -translate-x-1/2 bg-white dark:bg-dark-card text-slate-900 dark:text-dark-text text-[8px] font-bold px-2 py-1 rounded-md whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none z-[60] shadow-xl border border-slate-100 dark:border-dark-card">
                                                        {emp.first_name} {emp.last_name}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                        {paidEmps.length === 0 && (
                                            <div className="text-xs text-slate-400 font-bold italic pl-1 h-full flex items-center">None paid</div>
                                        )}
                                    </>
                                );
                            })()}
                        </div>
                    </div>

                    {/* Emerald Wave SVG */}
                    <div className="absolute right-0 bottom-0 w-28 h-12 overflow-hidden opacity-80 pointer-events-none">
                        <svg viewBox="0 0 100 50" preserveAspectRatio="none" className="w-full h-full overflow-visible">
                            <defs>
                                <linearGradient id="emeraldGradient" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor="#10b981" stopOpacity="0.4" />
                                    <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
                                </linearGradient>
                            </defs>
                            <path d="M 0 50 L 0 35 C 20 35, 30 15, 50 25 C 70 35, 85 10, 100 20 L 100 50 Z" fill="url(#emeraldGradient)" />
                            <path d="M 0 35 C 20 35, 30 15, 50 25 C 70 35, 85 10, 100 20" fill="none" stroke="#10b981" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                            <circle cx="100" cy="20" r="4" fill="white" stroke="#10b981" strokeWidth="2" />
                        </svg>
                    </div>
                </div>
            </div>

            {/* 4. Total Advance Salary */}
            <div className="bg-white dark:bg-dark-card border border-slate-100 dark:border-dark-card rounded-3xl p-6 shadow-[0_4px_24px_rgba(0,0,0,0.02)] flex flex-col justify-between h-40">
                <div className="flex justify-between items-start">
                    <h3 className="text-slate-500 dark:text-dark-muted font-bold text-[14px]">Total Advance Salary</h3>
                    <Icons.Rupee className="w-4 h-4 text-slate-400" />
                </div>
                <div className="flex justify-between items-end relative">
                    <div className="z-10 flex flex-col justify-between w-full pr-28">
                        <div className="py-1">
                            <p className="text-[32px] leading-none font-bold text-slate-900 dark:text-dark-text tracking-tight">
                                ₹{dashboardStats.totalAdvance.toLocaleString()}
                            </p>
                        </div>
                        <div className="text-[11px] font-bold text-slate-400 mt-2">
                            Issued this Period
                        </div>
                    </div>

                    {/* Radial Progress Ring */}
                    <div className="absolute right-4 bottom-1 w-14 h-14 opacity-90">
                        <svg viewBox="0 0 36 36" className="w-full h-full transform -rotate-90">
                            <path d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke="currentColor" className="text-slate-100 dark:text-dark-border" strokeWidth="3" />
                            {(() => {
                                const total = totalEstCost + dashboardStats.totalPaid;
                                const p = total > 0 ? Math.max(Math.min(dashboardStats.totalAdvance / total, 1), 0.001) : 0.001;
                                return (
                                    <path 
                                        d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" 
                                        fill="none" 
                                        stroke="#f59e0b" 
                                        strokeWidth="3" 
                                        strokeLinecap="round"
                                        strokeDasharray={`${p * 100}, 100`} 
                                    />
                                );
                            })()}
                        </svg>
                        <div className="absolute inset-0 flex items-center justify-center flex-col">
                            {(() => {
                                const total = totalEstCost + dashboardStats.totalPaid;
                                const p = total > 0 ? Math.max(Math.min(dashboardStats.totalAdvance / total, 1), 0.001) : 0.001;
                                return (
                                    <span className="text-[11px] font-bold text-amber-500 tracking-tighter">
                                        {Math.round(p * 100)}%
                                    </span>
                                );
                            })()}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
