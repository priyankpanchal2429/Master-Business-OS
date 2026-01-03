import React from 'react';

interface GlassCardProps {
    children: React.ReactNode;
    className?: string;
    onClick?: () => void;
}

export const GlassCard: React.FC<GlassCardProps> = ({ children, className = "", onClick }) => (
    <div
        onClick={onClick}
        className={`relative overflow-hidden bg-white border border-gray-100 rounded-3xl transition-all duration-300 hover:border-blue-200 hover:shadow-soft hover:scale-[1.01] ${className}`}
    >
        {children}
    </div>
);
