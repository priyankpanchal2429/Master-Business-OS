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
    <GlassCard className="group relative overflow-hidden p-5 transition-all hover:-translate-y-1 hover:shadow-md cursor-pointer" onClick={onClick}>
        <div className="relative z-10 flex justify-between items-start">
            <div className="flex flex-col">
                <div className="text-3xl font-black text-gray-900 tracking-tighter mb-1 leading-none">
                    {value}
                </div>
                <span className="text-gray-400 text-[10px] font-bold uppercase tracking-widest">
                    {label}
                </span>
            </div>
            <div className={`p-2.5 rounded-xl ${color} bg-opacity-10 group-hover:scale-110 transition-transform duration-300`}>
                <Icon className={`w-5 h-5 ${color.replace('bg-', 'text-')}`} strokeWidth={2.5} />
            </div>
        </div>

        {/* Decorative background element to fill whitespace */}
        <div className={`absolute -bottom-6 -right-6 w-24 h-24 rounded-full ${color} opacity-5 blur-2xl group-hover:opacity-10 transition-opacity duration-300`} />
    </GlassCard>
);
