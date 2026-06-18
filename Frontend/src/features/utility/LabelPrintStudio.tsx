'use client';

import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { LabelRenderer } from './LabelRenderer';

// --- Types ---
interface LabelRow {
    id: number;
    customerName: string;
    location: string;
    plantName: string;
    partName: string;
    modelNumber: string;
    qty: number;
    fontScale: number;
}

interface GlobalSettings {
    companyName: string;
    mfgDate: string;
}

// --- Icons ---
const PlusIcon = () => (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
    </svg>
);

const TrashIcon = () => (
    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
    </svg>
);

const CopyIcon = () => (
    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
    </svg>
);

const ZoomInIcon = () => (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v6m3-3H7" />
    </svg>
);

const ZoomOutIcon = () => (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM13 10H7" />
    </svg>
);

const PrinterIcon = () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
    </svg>
);

const CloseIcon = () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
    </svg>
);

// --- Component ---
interface LabelPrintStudioProps {
    onClose: () => void;
}

export const LabelPrintStudio: React.FC<LabelPrintStudioProps> = ({ onClose }) => {
    // Global Settings
    const [globalSettings, setGlobalSettings] = useState<GlobalSettings>({
        companyName: 'YOUR COMPANY NAME',
        mfgDate: new Date().toISOString().split('T')[0]
    });

    // Batch Rows
    const [batchRows, setBatchRows] = useState<LabelRow[]>([
        { id: 1, customerName: '', location: '', plantName: '', partName: '', modelNumber: '', qty: 1, fontScale: 1.0 }
    ]);

    // Print Settings
    const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');
    const [layoutPreset, setLayoutPreset] = useState<'1x1' | '1x2' | '2x2'>('1x1');
    const [zoom, setZoom] = useState(60);
    const [globalFontScale, setGlobalFontScale] = useState(1.0);

    const previewRef = useRef<HTMLDivElement>(null);

    // --- Helpers ---
    const addRow = useCallback(() => {
        setBatchRows(prev => {
            const lastRow = prev[prev.length - 1];
            return [...prev, {
                ...lastRow,
                id: Date.now(),
                partName: '',
                modelNumber: '',
                qty: 1,
                fontScale: lastRow.fontScale || 1.0
            }];
        });
    }, []);

    const updateRow = (id: number, field: keyof LabelRow, value: string | number) => {
        setBatchRows(prev => prev.map(r => r.id === id ? { ...r, [field]: value } : r));
    };

    const deleteRow = (id: number) => {
        if (batchRows.length > 1) setBatchRows(prev => prev.filter(r => r.id !== id));
    };

    const duplicateRow = useCallback((row: LabelRow) => {
        setBatchRows(prev => [...prev, { ...row, id: Date.now() }]);
    }, []);

    const handleGlobalScaleChange = useCallback((val: string) => {
        const newVal = parseFloat(val);
        setGlobalFontScale(newVal);
        setBatchRows(prev => prev.map(r => ({ ...r, fontScale: newVal })));
    }, []);

    // --- Mouse Wheel Zoom ---
    useEffect(() => {
        const handleWheel = (e: WheelEvent) => {
            if (e.ctrlKey || e.metaKey) {
                e.preventDefault();
                e.stopPropagation();

                // Zoom
                const delta = e.deltaY > 0 ? -5 : 5;
                setZoom(prev => {
                    const next = prev + delta;
                    return Math.min(200, Math.max(10, next));
                });
            }
        };

        const el = previewRef.current;
        if (el) {
            el.addEventListener('wheel', handleWheel, { passive: false });
        }

        return () => {
            if (el) {
                el.removeEventListener('wheel', handleWheel);
            }
        };
    }, []);

    // --- Layout Logic ---
    const getLayoutStyles = (): React.CSSProperties => {
        const width = orientation === 'portrait' ? 210 : 297;
        const height = orientation === 'portrait' ? 297 : 210;
        // ... (rest of getLayoutStyles)

        const gridCols = layoutPreset === '2x2' ? '1fr 1fr' :
            (layoutPreset === '1x2' && orientation === 'landscape') ? '1fr 1fr' : '1fr';
        const gridRows = layoutPreset === '2x2' ? '1fr 1fr' :
            (layoutPreset === '1x2' && orientation === 'portrait') ? '1fr 1fr' : '1fr';

        return {
            width: `${width}mm`,
            height: `${height}mm`,
            background: 'white',
            display: 'grid',
            boxSizing: 'border-box' as const,
            padding: '5mm',
            gap: '0',
            border: '1px solid #ddd',
            margin: '0 auto',
            boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
            gridTemplateColumns: gridCols,
            gridTemplateRows: gridRows
        };
    };

    const getPaginatedLabels = useMemo(() => {
        const all = batchRows.flatMap(row => Array(row.qty).fill(row));
        let perPage = 1;
        if (layoutPreset === '1x2') perPage = 2;
        if (layoutPreset === '2x2') perPage = 4;

        const pages: LabelRow[][] = [];
        for (let i = 0; i < all.length; i += perPage) {
            pages.push(all.slice(i, i + perPage));
        }
        if (pages.length === 0) return [[]];
        return pages;
    }, [batchRows, layoutPreset]);

    // --- Print ---
    const handlePrint = () => {
        const content = document.getElementById('print-container');
        if (!content) return;

        const printWindow = window.open('', '', 'height=800,width=1000');
        if (!printWindow) return;

        printWindow.document.write('<html><head><title>Print Labels</title>');
        printWindow.document.write(`
            <style>
                @page { size: a4 ${orientation}; margin: 0; }
                body { margin: 0; padding: 0; -webkit-print-color-adjust: exact; }
                .sheet {
                    width: ${orientation === 'portrait' ? '210mm' : '297mm'};
                    height: ${orientation === 'portrait' ? '297mm' : '210mm'};
                    page-break-after: always;
                    display: grid;
                    box-sizing: border-box;
                    padding: 5mm; 
                    background: white;
                }
                .label-cell {
                    border: 1px dashed #ccc; 
                    overflow: hidden;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    padding: 2mm;
                }
                @media print {
                   .label-cell { border-color: #eee; } 
                }
            </style>
        `);
        printWindow.document.write('</head><body>');

        const containerClone = content.cloneNode(true) as HTMLElement;
        const sheets = containerClone.querySelectorAll('.sheet');
        sheets.forEach(sheet => {
            (sheet as HTMLElement).style.transform = 'none';
            (sheet as HTMLElement).style.margin = '0';
            (sheet as HTMLElement).style.boxShadow = 'none';
            (sheet as HTMLElement).style.border = 'none';
        });

        printWindow.document.write(containerClone.innerHTML);
        printWindow.document.write('</body></html>');
        printWindow.document.close();

        setTimeout(() => {
            printWindow.focus();
            printWindow.print();
            printWindow.close();
        }, 500);
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            {/* Backdrop */}
            <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={onClose} />

            {/* Modal */}
            <div className={`relative bg-white dark:bg-dark-card border border-slate-100 dark:border-dark-card rounded-3xl shadow-xl w-full max-h-[90vh] overflow-hidden flex flex-col transition-all duration-300 ${orientation === 'landscape' ? 'max-w-[95vw]' : 'max-w-6xl'}`}>
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-dark-card">
                    <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-dark-hover flex items-center justify-center text-slate-550">
                            <PrinterIcon />
                        </div>
                        <div>
                            <h2 className="text-lg font-bold text-slate-900 dark:text-dark-text leading-tight">Label Print Studio</h2>
                            <p className="text-xs text-slate-500 dark:text-dark-muted">Industrial Batch Printing</p>
                        </div>
                    </div>
                    <button
                        onClick={onClose}
                        className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-dark-hover text-slate-400 hover:text-slate-750 transition-colors"
                    >
                        <CloseIcon />
                    </button>
                </div>

                {/* Body */}
                <div className="flex flex-1 overflow-hidden">
                    {/* Left Panel - Data Entry */}
                    <div className="w-[320px] bg-slate-50 dark:bg-dark-bg/50 border-r border-slate-150 flex flex-col flex-shrink-0">
                        {/* Global Settings */}
                        <div className="p-4 border-b border-slate-150">
                            <h3 className="text-[10px] font-bold text-slate-550 uppercase tracking-wider mb-3">Global Settings</h3>
                            <div className="space-y-3">
                                <div>
                                    <label className="block text-[10px] font-medium text-slate-500 dark:text-dark-muted mb-1">Company Name</label>
                                    <input
                                        value={globalSettings.companyName}
                                        onChange={(e) => setGlobalSettings({ ...globalSettings, companyName: e.target.value })}
                                        className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-dark-text focus:outline-none focus:border-slate-400"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-medium text-slate-500 dark:text-dark-muted mb-1">Date</label>
                                    <input
                                        type="date"
                                        value={globalSettings.mfgDate}
                                        onChange={(e) => setGlobalSettings({ ...globalSettings, mfgDate: e.target.value })}
                                        className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-dark-text focus:outline-none focus:border-slate-400"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Labels Queue */}
                        <div className="flex-1 overflow-y-auto p-4">
                            <h3 className="text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-3">Labels Queue</h3>
                            <div className="space-y-3">
                                {batchRows.map((row, idx) => (
                                    <div key={row.id} className="bg-white dark:bg-dark-card rounded-xl p-3.5 border border-slate-200 dark:border-dark-border/60 shadow-[0_2px_8px_rgba(0,0,0,0.01)]">
                                        <div className="flex justify-between items-center mb-2">
                                            <span className="text-[10px] font-bold text-slate-400">#{idx + 1}</span>
                                            <div className="flex gap-1">
                                                <button onClick={() => duplicateRow(row)} className="p-1 text-slate-450 hover:text-slate-900 transition-colors">
                                                    <CopyIcon />
                                                </button>
                                                <button onClick={() => deleteRow(row.id)} className="p-1 text-slate-450 hover:text-red-500 transition-colors">
                                                    <TrashIcon />
                                                </button>
                                            </div>
                                        </div>

                                        <input
                                            value={row.customerName}
                                            onChange={(e) => updateRow(row.id, 'customerName', e.target.value)}
                                            placeholder="Customer Name"
                                            className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded px-2 py-1.5 text-xs text-slate-900 dark:text-dark-text placeholder:text-slate-400 mb-2 focus:outline-none focus:border-slate-450"
                                        />
                                        <div className="grid grid-cols-2 gap-2 mb-2">
                                            <input
                                                value={row.plantName}
                                                onChange={(e) => updateRow(row.id, 'plantName', e.target.value)}
                                                placeholder="Plant / Project"
                                                className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded px-2 py-1.5 text-xs text-slate-900 dark:text-dark-text placeholder:text-slate-400 focus:outline-none focus:border-slate-450"
                                            />
                                            <input
                                                value={row.location}
                                                onChange={(e) => updateRow(row.id, 'location', e.target.value)}
                                                placeholder="Location"
                                                className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded px-2 py-1.5 text-xs text-slate-900 dark:text-dark-text placeholder:text-slate-400 focus:outline-none focus:border-slate-455"
                                            />
                                        </div>
                                        <input
                                            value={row.partName}
                                            onChange={(e) => updateRow(row.id, 'partName', e.target.value)}
                                            placeholder="PART NAME"
                                            className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded px-2 py-1.5 text-xs text-slate-900 dark:text-dark-text placeholder:text-slate-400 font-bold mb-2 focus:outline-none focus:border-slate-455"
                                        />
                                        <div className="grid grid-cols-3 gap-2 mb-2">
                                            <input
                                                value={row.modelNumber}
                                                onChange={(e) => updateRow(row.id, 'modelNumber', e.target.value)}
                                                placeholder="Model"
                                                className="col-span-2 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded px-2 py-1.5 text-xs text-slate-900 dark:text-dark-text placeholder:text-slate-400 focus:outline-none focus:border-slate-455"
                                            />
                                            <input
                                                type="number"
                                                min="1"
                                                value={row.qty}
                                                onChange={(e) => updateRow(row.id, 'qty', parseInt(e.target.value) || 1)}
                                                className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded px-2 py-1.5 text-xs text-slate-900 dark:text-dark-text text-center focus:outline-none focus:border-slate-455"
                                                placeholder="Qty"
                                            />
                                        </div>

                                        {/* Font Scale */}
                                        <div className="flex items-center gap-2 bg-slate-50 dark:bg-dark-bg rounded px-2 py-1.5 border border-slate-100 dark:border-dark-card">
                                            <span className="text-[10px] text-slate-500 dark:text-dark-muted font-medium">Font:</span>
                                            <input
                                                type="range"
                                                min="0.5"
                                                max="7.0"
                                                step="0.1"
                                                value={row.fontScale}
                                                onChange={(e) => updateRow(row.id, 'fontScale', parseFloat(e.target.value))}
                                                className="flex-1 h-1 accent-slate-500"
                                            />
                                            <span className="text-[10px] font-bold text-slate-655 w-8 text-right">
                                                {(row.fontScale * 100).toFixed(0)}%
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                            <button
                                onClick={addRow}
                                className="mt-3 w-full py-2.5 rounded-lg border border-dashed border-slate-300 text-slate-500 dark:text-dark-muted font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-slate-100 dark:hover:bg-dark-hover hover:text-slate-700 transition-colors"
                            >
                                <PlusIcon /> Add Label
                            </button>
                        </div>
                    </div>

                    {/* Right Panel - Preview */}
                    <div className="flex-1 flex flex-col bg-slate-50 dark:bg-dark-bg min-w-0 overflow-hidden">
                        {/* Toolbar */}
                        <div className="min-h-12 bg-white dark:bg-dark-card border-b border-slate-150 flex flex-wrap items-center justify-between px-4 py-2 gap-3 flex-shrink-0">
                            <div className="flex items-center gap-3 flex-wrap">
                                <select
                                    value={orientation}
                                    onChange={(e) => setOrientation(e.target.value as 'portrait' | 'landscape')}
                                    className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded px-2.5 py-1 text-slate-700 text-xs focus:outline-none focus:border-slate-400"
                                >
                                    <option value="portrait">Portrait</option>
                                    <option value="landscape">Landscape</option>
                                </select>

                                <select
                                    value={layoutPreset}
                                    onChange={(e) => setLayoutPreset(e.target.value as '1x1' | '1x2' | '2x2')}
                                    className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded px-2.5 py-1 text-slate-700 text-xs focus:outline-none focus:border-slate-400"
                                >
                                    <option value="1x1">1 Label</option>
                                    <option value="1x2">2 Labels</option>
                                    <option value="2x2">4 Labels</option>
                                </select>

                                <div className="flex items-center gap-2 border-l border-slate-200 dark:border-dark-border pl-3">
                                    <span className="text-[10px] text-slate-500 dark:text-dark-muted font-medium">All:</span>
                                    <input
                                        type="range"
                                        min="0.5"
                                        max="7.0"
                                        step="0.1"
                                        value={globalFontScale}
                                        onChange={(e) => handleGlobalScaleChange(e.target.value)}
                                        className="w-16 h-1 accent-slate-500"
                                    />
                                    <span className="text-[10px] text-slate-500 dark:text-dark-muted font-bold">{(globalFontScale * 100).toFixed(0)}%</span>
                                </div>
                            </div>

                            <div className="flex items-center gap-2 flex-shrink-0">
                                <div className="flex items-center gap-1 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded px-1.5 py-0.5">
                                    <button onClick={() => setZoom(z => Math.max(20, z - 10))} className="p-1 text-slate-450 hover:text-slate-900 transition-colors">
                                        <ZoomOutIcon />
                                    </button>
                                    <span className="text-[10px] text-slate-655 font-bold w-7 text-center">{zoom}%</span>
                                    <button onClick={() => setZoom(z => Math.min(200, z + 10))} className="p-1 text-slate-450 hover:text-slate-900 transition-colors">
                                        <ZoomInIcon />
                                    </button>
                                </div>
                                <button
                                    onClick={handlePrint}
                                    className="px-4 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-lg flex items-center gap-1.5 transition-colors whitespace-nowrap shadow-sm"
                                >
                                    <PrinterIcon /> Print
                                </button>
                            </div>
                        </div>

                        {/* Preview Area */}
                        <div ref={previewRef} className="flex-1 overflow-auto p-6 flex flex-col items-center gap-6 bg-slate-200/30">
                            <div id="print-container">
                                {getPaginatedLabels.map((pageLabels, pageIdx) => (
                                    <div
                                        key={`page-${pageIdx}`}
                                        className="sheet"
                                        style={{
                                            ...getLayoutStyles(),
                                            transform: `scale(${zoom / 100})`,
                                            transformOrigin: 'top center',
                                            marginBottom: '20px'
                                        }}
                                    >
                                        {pageLabels.map((labelInfo, idx) => (
                                            <div
                                                key={idx}
                                                className="label-cell"
                                                style={{
                                                    width: '100%',
                                                    height: '100%',
                                                    borderRight: (layoutPreset === '2x2' && idx % 2 === 0) || (layoutPreset === '1x2' && orientation === 'landscape' && idx === 0) ? '1px dashed #ddd' : 'none',
                                                    borderBottom: (layoutPreset === '2x2' && idx < 2) || (layoutPreset === '1x2' && orientation === 'portrait' && idx === 0) ? '1px dashed #ddd' : 'none',
                                                    padding: '1mm'
                                                }}
                                            >
                                                <LabelRenderer
                                                    labelData={{ ...labelInfo, ...globalSettings }}
                                                    fontScale={labelInfo.fontScale || 1.0}
                                                />
                                            </div>
                                        ))}
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
