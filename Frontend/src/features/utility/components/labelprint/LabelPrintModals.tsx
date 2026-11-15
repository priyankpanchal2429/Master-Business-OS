import React from 'react';
import { Icons } from '../../../../components/Icons';

interface SaveOrderModalProps {
    isOpen: boolean;
    onClose: () => void;
    saveBatchName: string;
    setSaveBatchName: (name: string) => void;
    onConfirm: () => Promise<void>;
    savingBatch: boolean;
}

export const SaveOrderModal: React.FC<SaveOrderModalProps> = ({
    isOpen,
    onClose,
    saveBatchName,
    setSaveBatchName,
    onConfirm,
    savingBatch,
}) => {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
            <div className="bg-white dark:bg-dark-card rounded-2xl p-6 w-full max-w-md shadow-2xl border border-slate-200 dark:border-dark-border space-y-4">
                <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-900/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                        <Icons.Save className="w-4 h-4" />
                    </div>
                    <div>
                        <h3 className="text-base font-bold text-slate-900 dark:text-dark-text">
                            Save Order to History
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-dark-muted">
                            Save sticker rows and layout for instant future reprinting.
                        </p>
                    </div>
                </div>
                <div>
                    <label className="block text-xs font-bold mb-1 text-slate-700 dark:text-slate-300">
                        Order / Batch Title
                    </label>
                    <input
                        type="text"
                        value={saveBatchName}
                        onChange={e => setSaveBatchName(e.target.value)}
                        placeholder="e.g., Tata Motors - Inner Boxes Lot #402"
                        className="w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-lg px-3 py-2 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                    <button
                        onClick={onClose}
                        className="px-4 py-2 rounded-lg text-xs font-bold text-slate-500 bg-slate-100 dark:bg-dark-bg hover:bg-slate-200 dark:hover:bg-dark-hover transition-colors"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={onConfirm}
                        disabled={savingBatch}
                        className="px-4 py-2 rounded-lg text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors disabled:opacity-50"
                    >
                        {savingBatch ? 'Saving...' : 'Confirm & Save Order'}
                    </button>
                </div>
            </div>
        </div>
    );
};

interface SequenceGeneratorModalProps {
    isOpen: boolean;
    onClose: () => void;
    seqTotalBoxes: number;
    setSeqTotalBoxes: (v: number) => void;
    seqConsignee: string;
    setSeqConsignee: (v: string) => void;
    seqPoRef: string;
    setSeqPoRef: (v: string) => void;
    seqGrossWt: string;
    setSeqGrossWt: (v: string) => void;
    seqNetWt: string;
    setSeqNetWt: (v: string) => void;
    onGenerate: () => void;
}

export const SequenceGeneratorModal: React.FC<SequenceGeneratorModalProps> = ({
    isOpen,
    onClose,
    seqTotalBoxes,
    setSeqTotalBoxes,
    seqConsignee,
    setSeqConsignee,
    seqPoRef,
    setSeqPoRef,
    seqGrossWt,
    setSeqGrossWt,
    seqNetWt,
    setSeqNetWt,
    onGenerate,
}) => {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
            <div className="bg-white dark:bg-dark-card rounded-2xl p-6 w-full max-w-md shadow-2xl border border-slate-200 dark:border-dark-border space-y-4">
                <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center text-blue-600 dark:text-blue-400">
                        <Icons.List className="w-4 h-4" />
                    </div>
                    <div>
                        <h3 className="text-base font-bold text-slate-900 dark:text-dark-text">
                            Auto-Generate Box Sequence
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-dark-muted">
                            Create sequential outer box stickers automatically.
                        </p>
                    </div>
                </div>

                <div className="space-y-3 text-xs">
                    <div>
                        <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                            Total Boxes in Shipment
                        </label>
                        <input
                            type="number"
                            min="1"
                            max="100"
                            value={seqTotalBoxes}
                            onChange={e => setSeqTotalBoxes(parseInt(e.target.value) || 1)}
                            className="w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-lg px-3 py-2 text-sm font-bold"
                        />
                    </div>
                    <div>
                        <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                            Consignee Address
                        </label>
                        <textarea
                            rows={2}
                            value={seqConsignee}
                            onChange={e => setSeqConsignee(e.target.value)}
                            placeholder="Customer & Shipping Address"
                            className="w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-lg px-3 py-1.5 resize-none"
                        />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                        <div>
                            <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                                PO / DC Ref No.
                            </label>
                            <input
                                value={seqPoRef}
                                onChange={e => setSeqPoRef(e.target.value)}
                                placeholder="PO-2026-001"
                                className="w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-lg px-3 py-1.5"
                            />
                        </div>
                        <div>
                            <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                                Gross Weight per Box
                            </label>
                            <input
                                value={seqGrossWt}
                                onChange={e => setSeqGrossWt(e.target.value)}
                                placeholder="e.g. 25.5 kg"
                                className="w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-lg px-3 py-1.5"
                            />
                        </div>
                    </div>
                    <div>
                        <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                            Net Weight per Box
                        </label>
                        <input
                            value={seqNetWt}
                            onChange={e => setSeqNetWt(e.target.value)}
                            placeholder="e.g. 24.0 kg"
                            className="w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-lg px-3 py-1.5"
                        />
                    </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                    <button
                        onClick={onClose}
                        className="px-4 py-2 rounded-lg text-xs font-bold text-slate-500 bg-slate-100 dark:bg-dark-bg hover:bg-slate-200 dark:hover:bg-dark-hover transition-colors"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={onGenerate}
                        className="px-4 py-2 rounded-lg text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-colors"
                    >
                        Generate {seqTotalBoxes} Stickers
                    </button>
                </div>
            </div>
        </div>
    );
};
