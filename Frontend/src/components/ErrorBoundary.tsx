import React, { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { AlertTriangle, RefreshCw, Home, ChevronDown, ChevronUp } from 'lucide-react';

interface Props {
    children: ReactNode;
    fallback?: ReactNode;
    onReset?: () => void;
    resetKey?: unknown;
    contained?: boolean;
}

interface State {
    hasError: boolean;
    error?: Error;
    errorInfo?: ErrorInfo;
    showDetails: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
    public state: State = {
        hasError: false,
        showDetails: false
    };

    public static getDerivedStateFromError(error: Error): State {
        return { hasError: true, error, showDetails: false };
    }

    public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
        console.error('[Global ErrorBoundary caught exception]:', error, errorInfo);
        this.setState({ errorInfo });
    }

    public componentDidUpdate(prevProps: Props) {
        // Automatically reset error boundary when resetKey changes (e.g., user navigates to another page)
        if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
            this.setState({ hasError: false, error: undefined, errorInfo: undefined });
        }
    }

    private handleReset = () => {
        this.setState({ hasError: false, error: undefined, errorInfo: undefined });
        if (this.props.onReset) {
            this.props.onReset();
        }
    };

    private handleGoHome = () => {
        this.setState({ hasError: false, error: undefined });
        window.location.href = '/dashboard';
    };

    public render() {
        if (this.state.hasError) {
            if (this.props.fallback) {
                return this.props.fallback;
            }

            return (
                <div
                    className={`${
                        this.props.contained ? 'min-h-[420px] rounded-3xl' : 'min-h-screen'
                    } flex items-center justify-center bg-bg-app dark:bg-dark-bg p-4 sm:p-6 font-['DM_Sans',sans-serif] transition-colors`}
                >
                    <div className="max-w-lg w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-2xl shadow-xl p-6 sm:p-8 text-center transition-all">
                        {/* Icon Badge */}
                        <div className="w-14 h-14 mx-auto mb-5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/40 text-amber-600 dark:text-amber-400 flex items-center justify-center shadow-sm">
                            <AlertTriangle className="w-7 h-7" />
                        </div>

                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-dark-muted">
                            Master Business OS • System Safeguard
                        </span>
                        <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-1 mb-2 tracking-tight">
                            Application Encountered an Issue
                        </h1>
                        <p className="text-sm text-slate-600 dark:text-dark-muted mb-6 leading-relaxed">
                            A component failed to render. The error has been captured and isolated to protect your data.
                        </p>

                        {/* Action Buttons */}
                        <div className="flex flex-col sm:flex-row gap-3 justify-center mb-6">
                            <button
                                type="button"
                                onClick={this.handleReset}
                                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 font-bold text-xs shadow-sm transition-all active:scale-95"
                            >
                                <RefreshCw className="w-3.5 h-3.5" />
                                Try Recovering
                            </button>
                            <button
                                type="button"
                                onClick={this.handleGoHome}
                                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-dark-hover text-slate-700 dark:text-slate-200 font-bold text-xs border border-slate-200 dark:border-dark-border transition-all active:scale-95"
                            >
                                <Home className="w-3.5 h-3.5" />
                                Return to Dashboard
                            </button>
                        </div>

                        {/* Collapsible Technical Details */}
                        {this.state.error && (
                            <div className="text-left border-t border-slate-100 dark:border-dark-border/60 pt-4">
                                <button
                                    type="button"
                                    onClick={() => this.setState((prev) => ({ showDetails: !prev.showDetails }))}
                                    className="flex items-center justify-between w-full text-xs font-bold text-slate-500 dark:text-dark-muted hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
                                >
                                    <span>Technical diagnostic info</span>
                                    {this.state.showDetails ? (
                                        <ChevronUp className="w-4 h-4" />
                                    ) : (
                                        <ChevronDown className="w-4 h-4" />
                                    )}
                                </button>
                                {this.state.showDetails && (
                                    <div className="mt-3 p-3.5 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200/80 dark:border-dark-border text-[11px] font-mono text-rose-600 dark:text-rose-400 overflow-auto max-h-48 leading-relaxed whitespace-pre-wrap">
                                        <div className="font-bold mb-1">{this.state.error.name}: {this.state.error.message}</div>
                                        {this.state.error.stack && (
                                            <div className="text-slate-500 dark:text-dark-muted text-[10px] opacity-80 mt-2">
                                                {this.state.error.stack}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            );
        }

        return this.props.children;
    }
}

/**
 * Route-aware ErrorBoundary wrapper that automatically resets caught errors
 * when the user navigates to a different page/route.
 */
export const RouteAwareErrorBoundary: React.FC<{
    children: ReactNode;
    fallback?: ReactNode;
    onReset?: () => void;
    contained?: boolean;
}> = ({ children, fallback, onReset, contained }) => {
    const location = useLocation();
    return (
        <ErrorBoundary
            resetKey={location.pathname}
            fallback={fallback}
            onReset={onReset}
            contained={contained}
        >
            {children}
        </ErrorBoundary>
    );
};
