import React, { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import { AlertCircle, RotateCcw } from 'lucide-react';

interface Props {
    title?: string;
    children: ReactNode;
    fallbackHeight?: string;
    onReset?: () => void;
}

interface State {
    hasError: boolean;
    error?: Error;
}

export class WidgetErrorBoundary extends Component<Props, State> {
    public state: State = {
        hasError: false
    };

    public static getDerivedStateFromError(error: Error): State {
        return { hasError: true, error };
    }

    public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
        console.warn(`[WidgetErrorBoundary: ${this.props.title || 'Widget'} caught error]:`, error, errorInfo);
    }

    private handleReset = () => {
        this.setState({ hasError: false, error: undefined });
        if (this.props.onReset) {
            this.props.onReset();
        }
    };

    public render() {
        if (this.state.hasError) {
            return (
                <div
                    className={`w-full p-4 rounded-2xl bg-white dark:bg-dark-card border border-rose-200 dark:border-rose-900/30 flex flex-col items-center justify-center text-center transition-all ${
                        this.props.fallbackHeight || 'min-h-[140px]'
                    }`}
                >
                    <div className="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 flex items-center justify-center mb-2">
                        <AlertCircle className="w-4 h-4" />
                    </div>
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        {this.props.title ? `${this.props.title} Unavailable` : 'Widget Error'}
                    </span>
                    <p className="text-[11px] text-slate-500 dark:text-dark-muted mt-0.5 mb-3 max-w-xs line-clamp-2">
                        {this.state.error?.message || 'Failed to render module.'}
                    </p>
                    <button
                        type="button"
                        onClick={this.handleReset}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-dark-hover text-slate-700 dark:text-slate-200 text-[11px] font-bold border border-slate-200 dark:border-dark-border transition-all active:scale-95"
                    >
                        <RotateCcw className="w-3 h-3" />
                        Retry Module
                    </button>
                </div>
            );
        }

        return this.props.children;
    }
}
