import { useNavigate } from 'react-router-dom';
import { Icons } from '../Icons';

interface PageHeaderProps {
    title: string;
    subtitle?: string;
    date?: string;
    actions?: React.ReactNode;
    className?: string;
    backButton?: boolean;
}

export const PageHeader: React.FC<PageHeaderProps> = ({ title, subtitle, date, actions, backButton, className = 'mb-8 px-2' }) => {
    const navigate = useNavigate();

    return (
        <header className={`${className} flex flex-col lg:flex-row lg:items-center justify-between gap-4`}>
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                {backButton && (
                    <button
                        onClick={() => navigate(-1)}
                        className="w-10 h-10 rounded-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border flex items-center justify-center hover:bg-slate-50 dark:hover:bg-dark-hover text-slate-600 dark:text-slate-300 shadow-sm shrink-0"
                    >
                        <Icons.ChevronLeft className="w-5 h-5 -ml-0.5" />
                    </button>
                )}
                <div className="flex flex-col">
                    <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-dark-text tracking-tight">
                        {title}
                    </h1>
                    {subtitle && (
                        <span className="text-[14px] font-bold text-slate-400 tracking-tight mt-1">
                            {subtitle}
                        </span>
                    )}
                </div>
            </div>
            <div className="flex items-center gap-4">
                {date && (
                    <div className="flex items-center gap-2 text-slate-500 dark:text-dark-muted text-sm font-medium">
                        <Icons.Clock className="w-4 h-4" />
                        <span>{date}</span>
                    </div>
                )}
                {actions}
            </div>
        </header>
    );
};
