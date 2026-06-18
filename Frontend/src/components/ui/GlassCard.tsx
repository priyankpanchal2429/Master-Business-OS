import React from 'react';

interface GlassCardProps {
    children: React.ReactNode;
    className?: string;
    onClick?: () => void;
}

export const GlassCard: React.FC<GlassCardProps> = ({ children, className = "", onClick }) => (
    <div
        onClick={onClick}
        className={`relative overflow-hidden bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-[2rem] shadow-sm transition-all duration-300 hover:border-blue-200 hover:shadow-md ${className}`}
    >
        {children}
    </div>
);
