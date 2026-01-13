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

    // Role badge colors
    const getRoleBadge = (role: string) => {
        const roleColors: Record<string, string> = {
            'OWNER': 'bg-amber-100 text-amber-700 border border-amber-200',
            'ADMIN': 'bg-purple-100 text-purple-700 border border-purple-200',
            'STAFF': 'bg-gray-100 text-gray-600 border border-gray-200'
        };
        return roleColors[role] || roleColors['STAFF'];
    };

    // Status indicator
    const getStatusStyles = (status: string) => {
        if (status === 'Active') return { dot: 'bg-emerald-500', text: 'text-emerald-600', bg: 'bg-emerald-50 border-emerald-100' };
        if (status === 'Resigned') return { dot: 'bg-red-500', text: 'text-red-600', bg: 'bg-red-50 border-red-100' };
        return { dot: 'bg-amber-500', text: 'text-amber-600', bg: 'bg-amber-50 border-amber-100' };
    };

    const statusStyles = getStatusStyles(employee.status);

    return (
        <div
            className={`
                group relative bg-white rounded-xl border border-gray-100 
                transition-all duration-200
                hover:shadow-md hover:border-gray-200
                ${isResignedView ? 'opacity-60' : ''}
            `}
        >
            {/* List Row Layout */}
            <div className="flex items-center gap-5 p-4">
                {/* Large Avatar */}
                <div className={`
                    w-16 h-16 rounded-xl flex items-center justify-center flex-shrink-0
                    bg-gray-100 text-gray-500 font-bold text-xl
                    border border-gray-200 overflow-hidden
                `}>
                    {employee.profile_picture ? (
                        <img
                            src={employee.profile_picture}
                            alt={employee.name}
                            className="w-full h-full object-cover"
                        />
                    ) : (
                        getInitials(employee.name)
                    )}
                </div>

                {/* Main Info */}
                <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-1">
                        <h3 className={`font-bold text-gray-900 text-lg truncate ${isResignedView ? 'line-through decoration-gray-400' : ''}`}>
                            {employee.name}
                        </h3>
                        <span className={`flex-shrink-0 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${getRoleBadge(employee.role)}`}>
                            {employee.role}
                        </span>
                    </div>
                    <div className="flex items-center gap-4 text-sm text-gray-500">
                        {employee.mobile_number && (
                            <span className="flex items-center gap-1.5">
                                <Icons.Phone className="w-3.5 h-3.5 text-gray-400" />
                                {employee.mobile_number}
                            </span>
                        )}
                        <span className="flex items-center gap-1.5 truncate">
                            <Icons.Mail className="w-3.5 h-3.5 text-gray-400" />
                            <span className="truncate">{employee.email}</span>
                        </span>
                    </div>
                </div>

                {/* Shift Times */}
                {employee.shift_start_time && employee.shift_end_time && (
                    <div className="hidden md:flex items-center gap-2 text-sm text-gray-500 flex-shrink-0">
                        <Icons.Clock className="w-4 h-4 text-gray-400" />
                        <span className="font-medium">{employee.shift_start_time} - {employee.shift_end_time}</span>
                    </div>
                )}

                {/* Per Day Salary */}
                {employee.per_day_salary && (
                    <div className="hidden lg:flex items-center gap-1 text-sm font-bold text-gray-700 flex-shrink-0">
                        <span>₹{Number(employee.per_day_salary).toLocaleString()}</span>
                        <span className="text-gray-400 font-normal text-xs">/day</span>
                    </div>
                )}

                {/* Status */}
                <div className={`flex-shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border ${statusStyles.bg} ${statusStyles.text}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${statusStyles.dot} ${employee.status === 'Active' ? 'animate-pulse' : ''}`}></span>
                    {employee.status}
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1 flex-shrink-0">
                    <button
                        onClick={onEdit}
                        className="p-2 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                        title="Edit"
                    >
                        <Icons.Edit className="w-4 h-4" />
                    </button>
                    <div className="relative" ref={menuRef}>
                        <button
                            onClick={() => setShowMenu(!showMenu)}
                            className="p-2 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
                        >
                            <Icons.MoreVertical className="w-4 h-4" />
                        </button>
                        {showMenu && (
                            <div className="absolute right-0 top-full mt-1 w-40 bg-white rounded-xl shadow-xl border border-gray-100 py-1 z-20 animate-in fade-in zoom-in-95 duration-150">
                                {!isResignedView && (
                                    <button
                                        onClick={() => { onResign(); setShowMenu(false); }}
                                        className="w-full px-4 py-2 text-left text-sm font-medium text-amber-600 hover:bg-amber-50 flex items-center gap-2"
                                    >
                                        <Icons.LogOut className="w-4 h-4" />
                                        Mark Resigned
                                    </button>
                                )}
                                <button
                                    onClick={() => { onDelete(); setShowMenu(false); }}
                                    className="w-full px-4 py-2 text-left text-sm font-medium text-red-600 hover:bg-red-50 flex items-center gap-2"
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
