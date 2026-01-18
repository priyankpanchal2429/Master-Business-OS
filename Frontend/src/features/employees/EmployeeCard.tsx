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
        loan_active?: boolean;
        loan_total_amount?: string;
        loan_balance_amount?: string;
    };
    onEdit: () => void;
    onResign: () => void;
    onDelete: () => void;
    isResignedView?: boolean;
}

export const EmployeeCard: React.FC<EmployeeCardProps> = ({
    employee,
    onEdit,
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
                {/* 1. Name & Contact (Col Spread: 4) */}
                <div className="col-span-4 flex items-center gap-4">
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
                <div className="col-span-2">
                    {employee.shift_start_time && employee.shift_end_time ? (
                        <div className="flex flex-col gap-1">
                            <div className="flex items-center gap-2 text-sm font-medium text-slate-200">
                                <Icons.Clock className="w-4 h-4 text-slate-500" />
                                <span className="truncate">{formatTo12Hour(employee.shift_start_time)} - {formatTo12Hour(employee.shift_end_time)}</span>
                            </div>
                            <span className="text-[10px] text-slate-500 pl-6 uppercase tracking-wide font-bold">Daily Shift</span>
                        </div>
                    ) : (
                        <span className="text-slate-500 text-sm">-</span>
                    )}
                </div>

                {/* 3. Salary (Col Spread: 2) */}
                <div className="col-span-2">
                    {employee.per_day_salary ? (
                        <div className="flex flex-col">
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
                <div className="col-span-2">
                    {employee.loan_active ? (
                        <div className="flex flex-col">
                            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-md w-fit mb-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
                                Active
                            </span>
                            <span className="text-xs font-medium text-slate-400">
                                <span className="text-white font-bold">₹{Number(employee.loan_balance_amount || 0).toLocaleString()}</span>
                                <span className="text-slate-500 mx-1">/</span>
                                ₹{Number(employee.loan_total_amount || 0).toLocaleString()}
                            </span>
                        </div>
                    ) : (
                        <span className="text-slate-600 text-sm font-medium">-</span>
                    )}
                </div>

                {/* 4. Status (Col Spread: 1) */}
                <div className="col-span-1 flex items-center">
                    <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border ${statusStyles.bg} ${statusStyles.text}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${statusStyles.dot} ${employee.status === 'Active' ? 'animate-pulse' : ''}`}></span>
                        {employee.status}
                    </div>
                </div>

                {/* 5. Actions (Col Spread: 1) */}
                <div className="col-span-1 flex items-center justify-center">
                    <div className="relative" ref={menuRef}>
                        <button
                            onClick={() => setShowMenu(!showMenu)}
                            className="p-2 rounded-lg text-slate-500 hover:text-white hover:bg-white/10 transition-colors"
                        >
                            <Icons.MoreVertical className="w-4 h-4" />
                        </button>
                        {showMenu && (
                            <div className="absolute right-0 top-full mt-1 w-40 bg-[#1e293b] rounded-xl shadow-xl border border-white/10 py-1 z-20 animate-in fade-in zoom-in-95 duration-150">

                                <button
                                    onClick={() => { onEdit(); setShowMenu(false); }}
                                    className="w-full px-4 py-2 text-left text-sm font-medium text-slate-300 hover:bg-white/5 flex items-center gap-2"
                                >
                                    <Icons.Edit className="w-4 h-4" /> Edit
                                </button>
                                {!isResignedView && (
                                    <button
                                        onClick={() => { onResign(); setShowMenu(false); }}
                                        className="w-full px-4 py-2 text-left text-sm font-medium text-amber-400 hover:bg-amber-500/10 flex items-center gap-2"
                                    >
                                        <Icons.LogOut className="w-4 h-4" />
                                        Mark Resigned
                                    </button>
                                )}
                                <button
                                    onClick={() => { onDelete(); setShowMenu(false); }}
                                    className="w-full px-4 py-2 text-left text-sm font-medium text-red-400 hover:bg-red-500/10 flex items-center gap-2"
                                >
                                    <Icons.Trash className="w-4 h-4" />
                                    Delete
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};
