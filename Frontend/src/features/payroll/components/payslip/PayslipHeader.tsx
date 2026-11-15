import React from 'react';
import { LazyAvatar } from '../../../../components/ui/LazyAvatar';
import { formatDecimalAsTime } from '../../salary-utils';
import { PayslipRecord } from '../../types';

interface PayslipHeaderProps {
    record: PayslipRecord;
    periodLabel: string;
    paidDate: string;
    perDaySalary?: number;
    perHourSalary: number;
    presentDays: number;
    totalDays: number;
    otHours: number;
}

export const PayslipHeader: React.FC<PayslipHeaderProps> = ({
    record,
    periodLabel,
    paidDate,
    perDaySalary,
    perHourSalary,
    presentDays,
    totalDays,
    otHours,
}) => {
    return (
        <div className="flex justify-between items-center border-b-2 border-slate-800 pb-2 mb-2">
            <div>
                <h1 className="text-4xl font-black tracking-tighter text-slate-900 dark:text-dark-text uppercase leading-none mb-1">
                    2 Week Payslip
                </h1>
                <p className="text-sm font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider">
                    {periodLabel}
                </p>
                <div className="text-[10px] text-slate-400 font-medium mt-0.5">Generated on {paidDate}</div>
            </div>
            <div className="flex items-center gap-5">
                <div className="text-right flex flex-col items-end">
                    <div className="text-2xl font-black text-slate-900 dark:text-dark-text leading-none mb-1">
                        {record.first_name} {record.last_name}
                    </div>
                    <div className="flex gap-3 text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wide">
                        <span>
                            <span className="text-slate-400">Rate:</span> ₹{perDaySalary?.toLocaleString()}/Day
                        </span>
                        <span className="text-slate-300">•</span>
                        <span>₹{perHourSalary.toLocaleString()}/Hr</span>
                    </div>
                    <div className="text-xs font-medium text-slate-500 dark:text-dark-muted mt-1">
                        <b className="text-slate-900 dark:text-dark-text">{presentDays}</b> / {totalDays} Days Present
                        {otHours > 0 && (
                            <span className="ml-2 text-amber-600 font-bold">• {formatDecimalAsTime(otHours)} Hrs OT</span>
                        )}
                    </div>
                </div>

                <div className="w-24 h-24 rounded-2xl bg-slate-100 dark:bg-dark-hover p-0.5 shadow-sm border border-slate-200 dark:border-dark-border">
                    <div className="w-full h-full rounded-xl overflow-hidden bg-white dark:bg-dark-card flex items-center justify-center">
                        <LazyAvatar
                            employeeId={record.employee_id}
                            name={record.first_name}
                            size={96}
                            variant="simple"
                            className="w-full h-full"
                        />
                    </div>
                </div>
            </div>
        </div>
    );
};
