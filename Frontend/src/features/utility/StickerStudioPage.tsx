'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icons } from '../../components/Icons';
import { LabelPrintStudio } from './LabelPrintStudio';
import { 
    getBatches, 
    createBatch, 
    updateBatch, 
    deleteBatch, 
    IStickerBatch 
} from '../../services/stickerBatch.service';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';

export const StickerStudioPage: React.FC = () => {
    const navigate = useNavigate();
    const [pageTab, setPageTab] = useState<'history' | 'designer'>('history');
    const [batches, setBatches] = useState<IStickerBatch[]>([]);
    const [loading, setLoading] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [typeFilter, setTypeFilter] = useState<string>('all');
    
    // Active batch loaded into designer
    const [activeBatch, setActiveBatch] = useState<IStickerBatch | null>(null);

    const loadBatches = useCallback(async () => {
        setLoading(true);
        try {
            const data = await getBatches(typeFilter === 'all' ? undefined : typeFilter);
            setBatches(data);
        } catch (err) {
            console.error('Failed to load sticker batches', err);
        } finally {
            setLoading(false);
        }
    }, [typeFilter]);

    useEffect(() => {
        if (pageTab === 'history') {
            loadBatches();
        }
    }, [pageTab, loadBatches]);

    const handleSaveBatchToDb = async (batchData: Partial<IStickerBatch>) => {
        try {
            if (activeBatch && activeBatch._id && activeBatch.batchName === batchData.batchName) {
                // Update existing if editing exact batch
                await updateBatch(activeBatch._id, batchData);
            } else {
                // Create new batch history record
                await createBatch(batchData);
            }
            // Switch to history tab and reload
            setPageTab('history');
            await loadBatches();
        } catch (err) {
            console.error('Error saving batch to MongoDB:', err);
            throw err;
        }
    };

    const handleClone = (batch: IStickerBatch) => {
        // Clone without _id so it creates a new record on save
        const cloned: IStickerBatch = { ...batch };
        delete cloned._id;
        cloned.batchName = `Copy of ${batch.batchName}`;
        setActiveBatch(cloned);
        setPageTab('designer');
    };

    const handleEdit = (batch: IStickerBatch) => {
        setActiveBatch(batch);
        setPageTab('designer');
    };

    const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
    const [batchToDelete, setBatchToDelete] = useState<{id: string, name: string} | null>(null);

    const handleDeleteClick = (id: string, name: string) => {
        setBatchToDelete({ id, name });
        setIsDeleteConfirmOpen(true);
    };

    const confirmDelete = async () => {
        if (!batchToDelete) return;
        try {
            await deleteBatch(batchToDelete.id);
            await loadBatches();
        } catch (err) {
            console.error('Failed to delete batch', err);
        } finally {
            setIsDeleteConfirmOpen(false);
            setBatchToDelete(null);
        }
    };

    const handleCreateNew = () => {
        setActiveBatch(null);
        setPageTab('designer');
    };

    const filteredBatches = batches.filter(b => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase();
        return (
            (b.batchName && b.batchName.toLowerCase().includes(q)) ||
            (b.customerOrConsignee && b.customerOrConsignee.toLowerCase().includes(q))
        );
    });

    return (
        <div className="min-h-screen bg-slate-100/60 dark:bg-dark-bg p-6 space-y-6">
            {/* Page Header */}
            <div className="bg-white dark:bg-dark-card border border-slate-200/80 dark:border-dark-border rounded-2xl p-6 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                    <button
                        onClick={() => navigate('/utility-hub')}
                        className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-slate-100 dark:bg-dark-hover hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold transition-all shadow-sm"
                        title="Back to Utility Hub"
                    >
                        <Icons.ChevronLeft className="w-5 h-5" /> Back
                    </button>
                    <div className="w-12 h-12 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-md shadow-blue-500/20">
                        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                        </svg>
                    </div>
                    <div>
                        <h1 className="text-xl font-black text-slate-900 dark:text-dark-text leading-tight">Unified Sticker Studio & Packing Orders</h1>
                        <p className="text-xs text-slate-500 dark:text-dark-muted font-medium mt-0.5">Manage industrial labels, duplicate past shipments, and print batch barcodes instantly.</p>
                    </div>
                </div>

                {/* Page View Tabs */}
                <div className="flex items-center gap-2 bg-slate-100 dark:bg-dark-bg p-1.5 rounded-xl border border-slate-200/60 dark:border-dark-border">
                    <button
                        onClick={() => setPageTab('history')}
                        className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${
                            pageTab === 'history'
                                ? 'bg-white dark:bg-dark-card text-blue-600 shadow-sm'
                                : 'text-slate-600 dark:text-dark-muted hover:text-slate-900 dark:hover:text-white'
                        }`}
                    >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        Batch History & Saved Orders
                    </button>
                    <button
                        onClick={() => setPageTab('designer')}
                        className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${
                            pageTab === 'designer'
                                ? 'bg-white dark:bg-dark-card text-blue-600 shadow-sm'
                                : 'text-slate-600 dark:text-dark-muted hover:text-slate-900 dark:hover:text-white'
                        }`}
                    >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                        </svg>
                        Active Designer ({activeBatch ? 'Editing Order' : 'New Order'})
                    </button>
                </div>
            </div>

            {/* Tab 1: History List View */}
            {pageTab === 'history' && (
                <div className="bg-white dark:bg-dark-card border border-slate-200/80 dark:border-dark-border rounded-2xl p-6 shadow-sm space-y-6">
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
                        <div className="flex flex-wrap items-center gap-2">
                            <button
                                onClick={() => setTypeFilter('all')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${typeFilter === 'all' ? 'bg-blue-600 text-white shadow-sm' : 'bg-slate-100 dark:bg-dark-bg text-slate-600 dark:text-dark-muted hover:bg-slate-200'}`}
                            >
                                All Orders
                            </button>
                            <button
                                onClick={() => setTypeFilter('part-label')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${typeFilter === 'part-label' ? 'bg-blue-600 text-white shadow-sm' : 'bg-slate-100 dark:bg-dark-bg text-slate-600 dark:text-dark-muted hover:bg-slate-200'}`}
                            >
                                Part Label
                            </button>
                            <button
                                onClick={() => setTypeFilter('packing-item')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${typeFilter === 'packing-item' ? 'bg-blue-600 text-white shadow-sm' : 'bg-slate-100 dark:bg-dark-bg text-slate-600 dark:text-dark-muted hover:bg-slate-200'}`}
                            >
                                Box Item (Inner)
                            </button>
                            <button
                                onClick={() => setTypeFilter('packing-box')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${typeFilter === 'packing-box' ? 'bg-blue-600 text-white shadow-sm' : 'bg-slate-100 dark:bg-dark-bg text-slate-600 dark:text-dark-muted hover:bg-slate-200'}`}
                            >
                                Box Sticker (Outer)
                            </button>
                        </div>

                        <div className="flex items-center gap-3">
                            <div className="relative w-full sm:w-64">
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={e => setSearchQuery(e.target.value)}
                                    placeholder="Search order title or customer..."
                                    className="w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl pl-9 pr-4 py-2 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                                <svg className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                </svg>
                            </div>
                            <button
                                onClick={handleCreateNew}
                                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl flex items-center gap-2 shadow-sm whitespace-nowrap transition-all"
                            >
                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                                </svg>
                                + Create New Order
                            </button>
                        </div>
                    </div>

                    {loading ? (
                        <div className="py-16 flex flex-col items-center justify-center text-slate-400 dark:text-dark-muted gap-3">
                            <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                            <span className="text-xs font-bold">Loading past packing orders...</span>
                        </div>
                    ) : filteredBatches.length === 0 ? (
                        <div className="py-16 bg-slate-50 dark:bg-dark-bg/40 border border-dashed border-slate-200 dark:border-dark-border rounded-2xl flex flex-col items-center justify-center text-center p-6">
                            <div className="w-12 h-12 rounded-full bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center text-blue-600 dark:text-blue-400 mb-3">
                                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                </svg>
                            </div>
                            <h3 className="text-base font-bold text-slate-800 dark:text-dark-text">No Saved Packing Orders Yet</h3>
                            <p className="text-xs text-slate-500 dark:text-dark-muted max-w-md mt-1">
                                Create a batch of labels or box stickers in the Active Designer tab and hit <span className="font-bold text-emerald-600">Save Order / Batch</span> to store them permanently for instant duplicate reprinting.
                            </p>
                            <button
                                onClick={handleCreateNew}
                                className="mt-4 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl transition-all shadow-sm"
                            >
                                Design First Order
                            </button>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="border-b border-slate-200 dark:border-dark-border text-[11px] font-extrabold text-slate-400 dark:text-dark-muted uppercase tracking-wider">
                                        <th className="pb-3 pl-4">Order / Batch Title</th>
                                        <th className="pb-3">Sticker Type</th>
                                        <th className="pb-3">Customer / Consignee</th>
                                        <th className="pb-3 text-center">Sticker Count</th>
                                        <th className="pb-3 text-center">Layout</th>
                                        <th className="pb-3">Saved Date</th>
                                        <th className="pb-3 pr-4 text-right">One-Click Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-dark-border text-xs">
                                    {filteredBatches.map(batch => (
                                        <tr key={batch._id} className="hover:bg-slate-50/80 dark:hover:bg-dark-hover/50 transition-colors">
                                            <td className="py-3.5 pl-4 font-bold text-slate-900 dark:text-dark-text">
                                                {batch.batchName}
                                            </td>
                                            <td className="py-3.5">
                                                <span className={`px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-wide ${
                                                    batch.stickerType === 'part-label' ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-200/60' :
                                                    batch.stickerType === 'packing-item' ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200/60' :
                                                    'bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border border-purple-200/60'
                                                }`}>
                                                    {batch.stickerType === 'part-label' ? 'Part Label' : batch.stickerType === 'packing-item' ? 'Box Item (Inner)' : 'Box Sticker (Outer)'}
                                                </span>
                                            </td>
                                            <td className="py-3.5 font-semibold text-slate-700 dark:text-slate-300">
                                                {batch.customerOrConsignee || '—'}
                                            </td>
                                            <td className="py-3.5 text-center font-bold text-slate-900 dark:text-dark-text">
                                                {batch.rows ? batch.rows.reduce((sum, r) => sum + (r.qty || 1), 0) : 0} Stickers
                                            </td>
                                            <td className="py-3.5 text-center">
                                                <span className="px-2 py-0.5 bg-slate-100 dark:bg-dark-bg text-slate-600 dark:text-slate-300 font-bold rounded text-[10px]">
                                                    {batch.layoutPreset || '2x2'}
                                                </span>
                                            </td>
                                            <td className="py-3.5 text-slate-500 dark:text-dark-muted font-medium">
                                                {batch.createdAt ? new Date(batch.createdAt).toLocaleDateString() : '—'}
                                            </td>
                                            <td className="py-3.5 pr-4 text-right">
                                                <div className="flex items-center justify-end gap-2">
                                                    <button
                                                        onClick={() => handleClone(batch)}
                                                        className="px-3 py-1.5 bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/50 rounded-lg font-bold text-xs flex items-center gap-1 transition-colors"
                                                        title="Duplicate order to active studio for instant repeat dispatch"
                                                    >
                                                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                                                        </svg>
                                                        Duplicate / Clone
                                                    </button>
                                                    <button
                                                        onClick={() => handleEdit(batch)}
                                                        className="px-2.5 py-1.5 bg-slate-100 dark:bg-dark-bg text-slate-700 dark:text-slate-300 hover:bg-slate-200 rounded-lg font-bold text-xs transition-colors"
                                                        title="Edit this saved order"
                                                    >
                                                        Edit
                                                    </button>
                                                    <button
                                                        onClick={() => handleDeleteClick(batch._id!, batch.batchName || 'Untitled')}
                                                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                                        title="Delete History"
                                                    >
                                                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                                        </svg>
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}

            {/* Tab 2: Active Designer View */}
            {pageTab === 'designer' && (
                <div className="w-full">
                    <LabelPrintStudio
                        isEmbedded={true}
                        initialBatch={activeBatch}
                        onSaveBatch={handleSaveBatchToDb}
                    />
                </div>
            )}
            
            <ConfirmDialog
                isOpen={isDeleteConfirmOpen}
                title="Delete Batch History"
                message={`Are you sure you want to delete "${batchToDelete?.name}" from packing history?`}
                confirmLabel="Delete"
                variant="danger"
                onConfirm={confirmDelete}
                onCancel={() => { setIsDeleteConfirmOpen(false); setBatchToDelete(null); }}
            />
        </div>
    );
};
