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

export const PageHeader: React.FC<PageHeaderProps> = ({ title, subtitle, date, actions, backButton, className = 'mb-10' }) => {
    const navigate = useNavigate();

    return (
        <header className={`${className} flex flex-col md:flex-row md:items-end justify-between gap-4`}>
            <div className="flex items-center gap-4">
                {backButton && (
                    <button
                        onClick={() => navigate(-1)}
                        className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
                    >
                        <Icons.ArrowLeft className="w-5 h-5" />
                    </button>
                )}
                <div>
                    <h1 className="text-6xl font-black text-white tracking-tighter mb-0 drop-shadow-2xl">
                        {title}
                    </h1>
                    {subtitle && (
                        <p className="text-xl text-slate-400 font-light mt-1">
                            {subtitle}
                        </p>
                    )}
                </div>
            </div>
            <div className="flex items-center gap-4">
                {date && (
                    <div className="flex items-center gap-3 bg-slate-800/50 backdrop-blur-md px-5 py-3 rounded-full shadow-lg border border-white/10">
                        <div className="w-3 h-3 bg-emerald-500 rounded-full animate-pulse shadow-[0_0_10px_rgba(16,185,129,0.5)]"></div>
                        <span className="text-slate-300 font-medium text-sm">
                            {date}
                        </span>
                    </div>
                )}
                {actions}
            </div>
        </header>
    );
};
