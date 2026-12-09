import React from 'react';

interface StatWidgetProps {
    label: string;
    value: string | number;
    icon: React.ElementType;
    theme: 'emerald' | 'red' | 'pink' | 'indigo' | 'blue' | 'purple' | 'green' | 'yellow' | 'gray';
    onClick?: () => void;
    valueClassName?: string;
    subtext?: string;
}

const THEME_STYLES = {
    emerald: {
        bg: 'bg-emerald-500',
        ring: 'ring-emerald-50',
        iconBg: 'bg-emerald-500/20 group-hover:bg-emerald-500/30',
        iconColor: 'text-emerald-600'
    },
    red: {
        bg: 'bg-red-500',
        ring: 'ring-red-50',
        iconBg: 'bg-red-500/20 group-hover:bg-red-500/30',
        iconColor: 'text-red-600'
    },
    pink: {
        bg: 'bg-pink-500',
        ring: 'ring-pink-50',
        iconBg: 'bg-pink-500/20 group-hover:bg-pink-500/30',
        iconColor: 'text-pink-600'
    },
    indigo: {
        bg: 'bg-indigo-500',
        ring: 'ring-indigo-50',
        iconBg: 'bg-indigo-500/20 group-hover:bg-indigo-500/30',
        iconColor: 'text-indigo-600'
    },
    blue: {
        bg: 'bg-blue-500',
        ring: 'ring-blue-50',
        iconBg: 'bg-blue-500/20 group-hover:bg-blue-500/30',
        iconColor: 'text-blue-600'
    },
    purple: {
        bg: 'bg-purple-500',
        ring: 'ring-purple-50',
        iconBg: 'bg-purple-500/20 group-hover:bg-purple-500/30',
        iconColor: 'text-purple-600'
    },
    green: {
        bg: 'bg-green-500',
        ring: 'ring-green-50',
        iconBg: 'bg-green-500/20 group-hover:bg-green-500/30',
        iconColor: 'text-green-600'
    },
    yellow: {
        bg: 'bg-yellow-500',
        ring: 'ring-yellow-50',
        iconBg: 'bg-yellow-500/20 group-hover:bg-yellow-500/30',
        iconColor: 'text-yellow-600'
    },
    gray: {
        bg: 'bg-gray-400',
        ring: 'ring-gray-50',
        iconBg: 'bg-gray-400/20 group-hover:bg-gray-400/30',
        iconColor: 'text-gray-600'
    },
};

export const StatWidget: React.FC<StatWidgetProps> = ({ label, value, icon: Icon, theme, onClick, valueClassName, subtext }) => {
    const styles = THEME_STYLES[theme];

    return (
        <div
            onClick={onClick}
            className={`
                group relative px-6 py-5 bg-slate-800/40 backdrop-blur-xl rounded-3xl border border-white/5 shadow-lg shadow-black/10
                transition-all duration-300 ease-out
                overflow-hidden hover:bg-slate-800/60 hover:border-white/10
            `}
        >
            {/* Dynamic Glow Border on Hover */}
            <div className={`absolute inset-0 rounded-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-300 ring-4 ring-offset-0 ring-blue-600/20`} />

            <div className="relative z-10 flex flex-col h-full justify-between gap-3">
                {/* Header: Label + Icon */}
                <div className="flex justify-between items-start">
                    <span className="text-slate-400 font-bold text-[11px] uppercase pt-2 tracking-wider">
                        {label}
                    </span>
                    <div className={`
                        p-3 rounded-2xl ${styles.iconBg} ${styles.iconColor} 
                        group-hover:scale-110 transition-all duration-300
                        shadow-sm
                    `}>
                        <Icon className="w-5 h-5 drop-shadow-lg" strokeWidth={2.5} />
                    </div>
                </div>

                {/* Main Value */}
                <div>
                    <h3 className={`font-black text-white tracking-tighter leading-none ${valueClassName || 'text-4xl'}`}>
                        {value}
                    </h3>
                    {subtext && <p className="text-xs text-slate-500 dark:text-dark-muted font-medium mt-2">{subtext}</p>}
                </div>
            </div>

            {/* Subtle decorative blob */}
            <div className={`absolute -bottom-10 -right-10 w-32 h-32 rounded-full ${styles.bg} opacity-[0.05] group-hover:opacity-[0.15] transition-opacity duration-500 blur-2xl`} />
        </div>
    );
};
