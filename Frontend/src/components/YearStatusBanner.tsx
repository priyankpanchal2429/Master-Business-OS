import React from 'react';
import { AlertTriangle, Clock, ArrowRight, Palmtree } from 'lucide-react';
import { useBusinessYear } from '../contexts/BusinessYearContext';
import { formatIndianDate } from '../utils/dateUtils';

export const YearStatusBanner: React.FC = () => {
    const {
        selectedYear,
        activeYear,
        isHistorical,
        isFrozen,
        freezeStatus,
        switchYear,
    } = useBusinessYear();

    if (!isHistorical && !isFrozen) {
        return null;
    }

    return (
        <div className="w-full max-w-[1800px] mx-auto px-4 lg:px-8 pt-3">
            {/* Freeze / Vacation Banner */}
            {isFrozen && (
                <div className="bg-gradient-to-r from-amber-500/15 via-orange-500/15 to-amber-500/15 border border-amber-500/30 text-amber-900 dark:text-amber-200 px-4 py-2.5 rounded-2xl flex items-center justify-between shadow-sm mb-2">
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-amber-500/20 flex items-center justify-center shrink-0">
                            <Palmtree className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                        </div>
                        <div>
                            <span className="font-bold text-xs uppercase tracking-wider text-amber-700 dark:text-amber-400 block">
                                Annual Business Shutdown / Vacation
                            </span>
                            <span className="text-xs font-medium">
                                Operations are 100% frozen. New transactions and attendance will resume on{' '}
                                <strong className="font-bold underline">
                                    {formatIndianDate(freezeStatus.resumeDate)}
                                </strong>
                                .
                            </span>
                        </div>
                    </div>
                </div>
            )}

            {/* Historical Year Banner */}
            {isHistorical && selectedYear && (
                <div className="bg-gradient-to-r from-blue-500/10 via-indigo-500/10 to-blue-500/10 border border-blue-500/25 text-blue-900 dark:text-blue-200 px-4 py-2.5 rounded-2xl flex items-center justify-between shadow-sm">
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-blue-500/20 flex items-center justify-center shrink-0">
                            <Clock className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                        </div>
                        <div>
                            <span className="font-bold text-xs uppercase tracking-wider text-blue-700 dark:text-blue-400 block">
                                Historical Archive Mode ({selectedYear.name})
                            </span>
                            <span className="text-xs font-medium">
                                You are viewing archived records ({formatIndianDate(selectedYear.startDate)} to{' '}
                                {selectedYear.endDate ? formatIndianDate(selectedYear.endDate) : 'Ongoing'}). All edits are locked.
                            </span>
                        </div>
                    </div>

                    {activeYear && (
                        <button
                            type="button"
                            onClick={() => switchYear(activeYear._id)}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm transition-all active:scale-95 shrink-0 ml-4"
                        >
                            Return to Current Live Year ({activeYear.name})
                            <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                    )}
                </div>
            )}
        </div>
    );
};
