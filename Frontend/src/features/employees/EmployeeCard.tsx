import React, { useState, useRef, useEffect } from 'react';
import { Icons } from '../../components/Icons';

import { LazyAvatar } from '../../components/ui/LazyAvatar';

interface EmployeeCardProps {
    employee: {
        id: string;
        name: string;
        role: string;
        status: 'Active' | 'Inactive' | 'Resigned';
        email: string;
        mobile_number?: string;
        profile_picture?: string;
        department?: string;
        shift_start_time?: string;
        shift_end_time?: string;
        per_day_salary?: string;
        hasActiveLoan?: boolean;
    };
    onEdit: () => void;
    onManageLoans: () => void;
    onResign: () => void;
    onDelete: () => void;
    isResignedView?: boolean;
}

export const EmployeeCard: React.FC<EmployeeCardProps> = ({
    employee,
    onEdit,
    onManageLoans,
    onResign,
    onDelete,
    isResignedView = false
}) => {
    const [showMenu, setShowMenu] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);

    // Close menu on outside click
    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
                setShowMenu(false);
            }
        };
        if (showMenu) document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [showMenu]);

    // Status indicator - Dark Theme
    const getStatusStyles = (status: string) => {
        if (status === 'Active') return { dot: 'bg-emerald-500', text: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/20' };
        if (status === 'Resigned') return { dot: 'bg-red-500', text: 'text-red-400', bg: 'bg-red-500/10 border-red-500/20' };
        return { dot: 'bg-amber-500', text: 'text-amber-400', bg: 'bg-amber-500/10 border-amber-500/20' };
    };

    const statusStyles = getStatusStyles(employee.status);

    const formatTo12Hour = (time: string) => {
        if (!time) return '';
        const [hours, minutes] = time.split(':');
        const h = parseInt(hours, 10);
        const ampm = h >= 12 ? 'PM' : 'AM';
        const h12 = h % 12 || 12;
        return `${h12}:${minutes} ${ampm}`;
    };

    return (
        <div className={`grid grid-cols-1 xl:grid-cols-[minmax(250px,2fr)_minmax(150px,1fr)_minmax(150px,1fr)_auto] items-center gap-4 group p-3 hover:bg-slate-50 dark:hover:bg-dark-hover rounded-2xl transition-colors border-b border-transparent hover:border-slate-100 ${isResignedView ? 'opacity-60 grayscale' : ''}`}>
            
            {/* 1. Avatar & Name */}
            <div className="flex items-center gap-4 min-w-0">
                <div className="relative shrink-0">
                    <LazyAvatar
                        employeeId={employee.id}
                        name={employee.name}
                        size={48}
                        shape="square"
                        className="rounded-xl bg-slate-100 dark:bg-dark-hover object-cover"
                    />
                    <div className={`absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full border-2 border-white flex items-center justify-center ${employee.status === 'Active' ? 'bg-emerald-500' : employee.status === 'Resigned' ? 'bg-red-500' : 'bg-amber-500'}`}>
                        {employee.status === 'Active' && <div className="w-1.5 h-1.5 bg-white dark:bg-dark-card rounded-full animate-pulse" />}
                    </div>
                </div>
                <div className="min-w-0">
                    <h4 className="font-bold text-slate-900 dark:text-dark-text text-[15px] group-hover:text-blue-600 transition-colors cursor-pointer truncate">
                        {employee.name}
                    </h4>
                    <div className="flex items-center gap-2 mt-0.5">
                        {employee.mobile_number ? (
                            <p className="text-[13px] font-bold text-slate-400 flex items-center gap-1 truncate">
                                <Icons.Phone className="w-3 h-3 shrink-0" /> {employee.mobile_number}
                            </p>
                        ) : (
                            <p className="text-[13px] font-bold text-slate-400 truncate">{employee.role}</p>
                        )}
                        {employee.hasActiveLoan && (
                            <span className="shrink-0 text-[9px] font-bold text-amber-600 bg-amber-100 px-1.5 py-0.5 rounded uppercase tracking-wider">Loan</span>
                        )}
                    </div>
                </div>
            </div>

            {/* 2. Shift Details */}
            <div className="hidden xl:block text-left">
                <p className="text-[12px] font-bold text-slate-400 mb-0.5 uppercase tracking-wider">Shift</p>
                <p className="font-bold text-slate-900 dark:text-dark-text text-[14px]">
                    {employee.shift_start_time ? `${formatTo12Hour(employee.shift_start_time)} - ${employee.shift_end_time ? formatTo12Hour(employee.shift_end_time) : '?'}` : '-'}
                </p>
            </div>

            {/* 3. Daily Salary */}
            <div className="hidden xl:block text-left">
                <p className="text-[12px] font-bold text-slate-400 mb-0.5 uppercase tracking-wider">Pay / Day</p>
                <p className="font-bold text-slate-900 dark:text-dark-text text-[14px]">
                    {employee.per_day_salary ? `₹${Number(employee.per_day_salary).toLocaleString()}` : '-'}
                </p>
            </div>

            {/* 4. Actions */}
            <div className="flex items-center justify-end gap-2 flex-wrap sm:flex-nowrap">
                <button
                    onClick={onEdit}
                    className="px-3 py-2 rounded-xl bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border hover:bg-blue-50 hover:border-blue-200 hover:text-blue-600 text-slate-600 dark:text-slate-300 font-bold text-[13px] flex items-center gap-2 transition-all shadow-sm"
                    title="Edit"
                >
                    <Icons.Edit className="w-3.5 h-3.5" /> Edit
                </button>
                <button
                    onClick={onManageLoans}
                    className={`px-3 py-2 rounded-xl border flex items-center gap-2 transition-all shadow-sm font-bold text-[13px] ${employee.hasActiveLoan ? 'bg-amber-50 border-amber-200 text-amber-600 hover:bg-amber-100' : 'bg-white dark:bg-dark-card border-slate-200 dark:border-dark-border hover:bg-slate-50 dark:hover:bg-dark-hover text-slate-600 dark:text-slate-300'}`}
                    title="Loans"
                >
                    <Icons.Landmark className="w-3.5 h-3.5" /> Loans
                </button>
                {!isResignedView && (
                    <button
                        onClick={onResign}
                        className="px-3 py-2 rounded-xl bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border hover:bg-amber-50 hover:border-amber-200 hover:text-amber-600 text-slate-600 dark:text-slate-300 font-bold text-[13px] flex items-center gap-2 transition-all shadow-sm"
                        title="Resign"
                    >
                        <Icons.LogOut className="w-3.5 h-3.5" /> Resign
                    </button>
                )}
                <button
                    onClick={onDelete}
                    className="px-3 py-2 rounded-xl bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border hover:bg-red-50 hover:border-red-200 hover:text-red-600 text-slate-600 dark:text-slate-300 font-bold text-[13px] flex items-center gap-2 transition-all shadow-sm"
                    title="Delete"
                >
                    <Icons.Trash className="w-3.5 h-3.5" /> Delete
                </button>
            </div>
        </div>
    );
};
