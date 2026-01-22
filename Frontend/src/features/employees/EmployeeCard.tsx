import React, { useState, useRef, useEffect } from 'react';
import { Icons } from '../../components/Icons';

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

    // Get initials for avatar fallback
    const getInitials = (name: string) => {
        return name
            .split(' ')
            .map(n => n[0]?.toUpperCase() || '')
            .slice(0, 2)
            .join('');
    };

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
        <div
            className={`
                group relative border-b border-white/5 last:border-b-0
                hover:bg-[#1e293b]/50 transition-colors
                ${isResignedView ? 'opacity-60 grayscale' : ''}
            `}
        >
            <div className="grid grid-cols-12 gap-4 p-4 items-center">
                {/* 1. Name & Contact (Col Spread: 3) */}
                <div className="col-span-3 flex items-center gap-4">
                    {/* Avatar */}
                    <div className={`
                        w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0
                        bg-blue-500/10 text-blue-400 font-bold text-lg
                        border border-blue-500/20 overflow-hidden
                    `}>
                        {employee.profile_picture ? (
                            <img
                                src={employee.profile_picture}
                                alt={employee.name}
                                className="w-full h-full object-cover"
                                onError={(e) => {
                                    const target = e.currentTarget;
                                    target.style.display = 'none';
                                    const parent = target.parentElement;
                                    if (parent) {
                                        parent.classList.add('bg-blue-500/10', 'text-blue-400');
                                        parent.textContent = getInitials(employee.name);
                                    }
                                }}
                            />
                        ) : (
                            getInitials(employee.name)
                        )}
                    </div>

                    <div className="min-w-0">
                        <h3 className="font-bold text-white text-sm truncate leading-tight">
                            {employee.name}
                        </h3>
                        {employee.mobile_number && (
                            <div className="flex items-center gap-1.5 text-xs text-slate-400 mt-1">
                                <Icons.Phone className="w-3 h-3 text-slate-500" />
                                {employee.mobile_number}
                            </div>
                        )}
                    </div>
                </div>

                {/* 2. Shift Timing (Col Spread: 2) */}
                <div className="col-span-2 flex justify-center">
                    {employee.shift_start_time && employee.shift_end_time ? (
                        <div className="flex flex-col items-center gap-1">
                            <div className="flex items-center gap-2 text-sm font-medium text-slate-200">
                                <Icons.Clock className="w-4 h-4 text-slate-500" />
                                <span className="truncate">{formatTo12Hour(employee.shift_start_time)} - {formatTo12Hour(employee.shift_end_time)}</span>
                            </div>
                            <span className="text-[10px] text-slate-500 uppercase tracking-wide font-bold">Daily Shift</span>
                        </div>
                    ) : (
                        <span className="text-slate-500 text-sm">-</span>
                    )}
                </div>

                {/* 3. Salary (Col Spread: 2) */}
                <div className="col-span-2 flex justify-center text-center">
                    {employee.per_day_salary ? (
                        <div className="flex flex-col items-center">
                            <span className="text-sm font-bold text-white">
                                ₹{Number(employee.per_day_salary).toLocaleString()} <span className="text-slate-500 font-normal text-xs">/ day</span>
                            </span>
                            <span className="text-xs text-slate-400 mt-0.5">
                                ≈ ₹{Math.round(Number(employee.per_day_salary) / 9).toLocaleString()} / hr
                            </span>
                        </div>
                    ) : (
                        <span className="text-slate-500 text-sm">-</span>
                    )}
                </div>

                {/* 4. Loan (Col Spread: 2) */}
                <div className="col-span-2 flex justify-center">
                    <button
                        onClick={onManageLoans}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all text-xs font-bold border ${employee.hasActiveLoan
                            ? 'bg-amber-500/10 text-amber-400 border-amber-500/20 hover:bg-amber-500/20'
                            : 'bg-violet-500/10 text-violet-400 border-violet-500/20 hover:bg-violet-500/20'
                            }`}
                    >
                        <Icons.Landmark className="w-3.5 h-3.5" />
                        {employee.hasActiveLoan ? 'Active Loan' : 'Loans'}
                    </button>
                </div>

                {/* 4. Status (Col Spread: 1) */}
                <div className="col-span-1 flex items-center justify-center">
                    <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border ${statusStyles.bg} ${statusStyles.text}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${statusStyles.dot} ${employee.status === 'Active' ? 'animate-pulse' : ''}`}></span>
                        {employee.status}
                    </div>
                </div>

                {/* 5. Actions (Col Spread: 2) - BUTTONS */}
                <div className="col-span-2 flex items-center justify-end gap-2 pr-2">
                    <button
                        onClick={onEdit}
                        className="p-2 rounded-lg text-blue-400 hover:bg-blue-500/10 hover:text-blue-300 transition-colors"
                        title="Edit Details"
                    >
                        <Icons.Edit className="w-4 h-4" />
                    </button>

                    {!isResignedView && (
                        <button
                            onClick={onResign}
                            className="p-2 rounded-lg text-amber-400 hover:bg-amber-500/10 hover:text-amber-300 transition-colors"
                            title="Mark as Resigned"
                        >
                            <Icons.LogOut className="w-4 h-4" />
                        </button>
                    )}

                    <button
                        onClick={onDelete}
                        className="p-2 rounded-lg text-red-400 hover:bg-red-500/10 hover:text-red-300 transition-colors"
                        title="Delete Employee"
                    >
                        <Icons.Trash className="w-4 h-4" />
                    </button>
                </div>
            </div>
        </div>
    );
};
