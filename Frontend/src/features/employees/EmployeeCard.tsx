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
            'OWNER': 'bg-gradient-to-r from-amber-500 to-orange-500 text-white',
            'ADMIN': 'bg-gradient-to-r from-purple-500 to-indigo-500 text-white',
            'STAFF': 'bg-gray-100 text-gray-600 border border-gray-200'
        };
        return roleColors[role] || roleColors['STAFF'];
    };

    // Status indicator
    const getStatusStyles = (status: string) => {
        if (status === 'Active') return { dot: 'bg-emerald-500', text: 'text-emerald-600', bg: 'bg-emerald-50' };
        if (status === 'Resigned') return { dot: 'bg-red-500', text: 'text-red-600', bg: 'bg-red-50' };
        return { dot: 'bg-amber-500', text: 'text-amber-600', bg: 'bg-amber-50' };
    };

    const statusStyles = getStatusStyles(employee.status);

    // Avatar gradient based on name hash
    const getAvatarGradient = (name: string) => {
        const gradients = [
            'from-blue-400 to-indigo-500',
            'from-purple-400 to-pink-500',
            'from-emerald-400 to-teal-500',
            'from-orange-400 to-rose-500',
            'from-cyan-400 to-blue-500',
            'from-fuchsia-400 to-purple-500'
        ];
        const hash = name.split('').reduce((a, b) => a + b.charCodeAt(0), 0);
        return gradients[hash % gradients.length];
    };

    return (
        <div
            className={`
                group relative bg-white rounded-2xl border border-gray-100 
                transition-all duration-300 ease-out
                hover:shadow-xl hover:shadow-gray-200/50 hover:-translate-y-1 hover:border-gray-200
                ${isResignedView ? 'opacity-75 grayscale-[30%]' : ''}
            `}
        >
            {/* Card Content */}
            <div className="p-5">
                {/* Top Row: Avatar + Actions */}
                <div className="flex items-start justify-between mb-4">
                    {/* Avatar */}
                    <div className={`
                        w-14 h-14 rounded-xl flex items-center justify-center 
                        text-white font-black text-lg shadow-lg
                        bg-gradient-to-br ${getAvatarGradient(employee.name)}
                        ring-4 ring-white
                    `}>
                        {employee.profile_picture ? (
                            <img
                                src={employee.profile_picture}
                                alt={employee.name}
                                className="w-full h-full object-cover rounded-xl"
                            />
                        ) : (
                            getInitials(employee.name)
                        )}
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-1">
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

                {/* Name + Role */}
                <div className="mb-3">
                    <h3 className={`font-bold text-gray-900 text-lg leading-tight mb-1 ${isResignedView ? 'line-through decoration-gray-400' : ''}`}>
                        {employee.name}
                    </h3>
                    <span className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide ${getRoleBadge(employee.role)}`}>
                        {employee.role}
                    </span>
                </div>

                {/* Status */}
                <div className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-semibold ${statusStyles.bg} ${statusStyles.text} mb-4`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${statusStyles.dot} ${employee.status === 'Active' ? 'animate-pulse' : ''}`}></span>
                    {employee.status}
                </div>

                {/* Contact Info */}
                <div className="space-y-1.5 pt-3 border-t border-gray-100">
                    {employee.mobile_number && (
                        <div className="flex items-center gap-2 text-gray-500 text-sm">
                            <Icons.Phone className="w-3.5 h-3.5 text-gray-400" />
                            <span className="font-medium">{employee.mobile_number}</span>
                        </div>
                    )}
                    <div className="flex items-center gap-2 text-gray-500 text-sm truncate">
                        <Icons.Mail className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />
                        <span className="font-medium truncate">{employee.email}</span>
                    </div>
                    {employee.shift_start_time && employee.shift_end_time && (
                        <div className="flex items-center gap-2 text-gray-500 text-sm">
                            <Icons.Clock className="w-3.5 h-3.5 text-gray-400" />
                            <span className="font-medium">{employee.shift_start_time} - {employee.shift_end_time}</span>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
