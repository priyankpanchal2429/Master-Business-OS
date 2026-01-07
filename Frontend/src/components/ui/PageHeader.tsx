import React from 'react';

interface PageHeaderProps {
    title: string;
    subtitle?: string;
    date?: string;
    actions?: React.ReactNode;
    className?: string;
}

export const PageHeader: React.FC<PageHeaderProps> = ({ title, subtitle, date, actions, className = 'mb-10' }) => (
    <header className={`${className} mt-6 flex flex-col md:flex-row md:items-end justify-between gap-4`}>
        <div>
            <h1 className="text-5xl font-black text-gray-900 tracking-tighter mb-2">
                {title}
            </h1>
            {subtitle && (
                <p className="text-xl text-gray-500 font-light">
                    {subtitle}
                </p>
            )}
        </div>
        <div className="flex items-center gap-4">
            {date && (
                <div className="flex items-center gap-3 bg-white px-5 py-3 rounded-full shadow-sm border border-gray-100">
                    <div className="w-3 h-3 bg-emerald-500 rounded-full animate-pulse"></div>
                    <span className="text-gray-600 font-medium text-sm">
                        {date}
                    </span>
                </div>
            )}
            {actions}
        </div>
    </header>
);
