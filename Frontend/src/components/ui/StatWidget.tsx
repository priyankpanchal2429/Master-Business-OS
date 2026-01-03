import React from 'react';
import { GlassCard } from './GlassCard';

interface StatWidgetProps {
    label: string;
    value: string | number;
    icon: any;
    color: string;
    onClick?: () => void;
}

export const StatWidget: React.FC<StatWidgetProps> = ({ label, value, icon: Icon, color, onClick }) => (
    <GlassCard className="p-6 flex items-center gap-6 cursor-pointer" onClick={onClick}>
        <div className={`p-4 rounded-2xl ${color} bg-opacity-10 shrink-0`}>
            <Icon className={`w-8 h-8 ${color.replace('bg-', 'text-')}`} />
        </div>
        <div>
            <span className="text-gray-400 text-xs font-bold uppercase tracking-wider block mb-1">{label}</span>
            <div className="text-3xl font-black text-gray-900 tracking-tight">{value}</div>
        </div>
    </GlassCard>
);
