import React from 'react';

interface GlassCardProps {
    children: React.ReactNode;
    className?: string;
    onClick?: () => void;
}

export const GlassCard: React.FC<GlassCardProps> = ({ children, className = "", onClick }) => (
    <div
        onClick={onClick}
        className={`relative overflow-hidden bg-[#1e293b]/60 backdrop-blur-xl border border-white/10 rounded-3xl transition-all duration-300 hover:border-blue-500/30 hover:shadow-lg hover:shadow-blue-900/20 ${className}`}
    >
        {children}
    </div>
);
