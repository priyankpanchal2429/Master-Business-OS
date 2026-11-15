import React from 'react';
import { Icons } from '../../../../components/Icons';
import { LabelRenderer } from '../../LabelRenderer';
import { PackingBoxRenderer } from '../../PackingBoxRenderer';
import {
    StudioTab,
    StudioRow,
    GlobalSettings,
    LayoutPreset,
    PrintOrientation,
} from '../../types/labelPrint.types';

interface LabelPrintPreviewProps {
    activeTab: StudioTab;
    orientation: PrintOrientation;
    setOrientation: (o: PrintOrientation) => void;
    layoutPreset: LayoutPreset;
    setLayoutPreset: (p: LayoutPreset) => void;
    zoom: number;
    setZoom: React.Dispatch<React.SetStateAction<number>>;
    paginatedLabels: StudioRow[][];
    globalSettings: GlobalSettings;
    totalStickers: number;
    previewRef: React.RefObject<HTMLDivElement | null>;
    onSaveBatch?: () => void;
}

export const LabelPrintPreview: React.FC<LabelPrintPreviewProps> = ({
    activeTab,
    orientation,
    setOrientation,
    layoutPreset,
    setLayoutPreset,
    zoom,
    setZoom,
    paginatedLabels,
    globalSettings,
    totalStickers,
    previewRef,
    onSaveBatch,
}) => {
    const getLayoutStyles = (): React.CSSProperties => {
        const width = orientation === 'portrait' ? 210 : 297;
        const height = orientation === 'portrait' ? 297 : 210;

        const gridCols =
            layoutPreset === '2x2'
                ? '1fr 1fr'
                : layoutPreset === '1x2' && orientation === 'landscape'
                  ? '1fr 1fr'
                  : '1fr';
        const gridRows =
            layoutPreset === '2x2'
                ? '1fr 1fr'
                : layoutPreset === '1x2' && orientation === 'portrait'
                  ? '1fr 1fr'
                  : '1fr';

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
            gridTemplateRows: gridRows,
        };
    };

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
                    margin: 0 auto !important;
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

        const sheets = content.querySelectorAll('.sheet');
        sheets.forEach(sheet => {
            const clone = sheet.cloneNode(true) as HTMLElement;
            clone.style.transform = 'none';
            clone.style.position = 'relative';
            clone.style.top = 'auto';
            clone.style.left = 'auto';
            clone.style.margin = '0';
            clone.style.boxShadow = 'none';
            clone.style.border = 'none';
            printWindow.document.write(clone.outerHTML);
        });
        printWindow.document.write('</body></html>');
        printWindow.document.close();

        setTimeout(() => {
            printWindow.focus();
            printWindow.print();
            printWindow.close();
        }, 500);
    };

    return (
        <div className="flex-1 flex flex-col bg-slate-100 dark:bg-dark-card border-l border-slate-200 dark:border-dark-border min-w-0">
            {/* Top Toolbar */}
            <div className="p-3 bg-white dark:bg-dark-card border-b border-slate-200 dark:border-dark-border flex flex-wrap items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-3">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300">Layout:</span>
                    <div className="flex bg-slate-100 dark:bg-dark-bg p-0.5 rounded-lg border border-slate-200 dark:border-dark-border">
                        <button
                            onClick={() => setLayoutPreset('1x1')}
                            className={`px-2.5 py-1 text-xs font-bold rounded ${layoutPreset === '1x1' ? 'bg-white dark:bg-dark-card text-blue-600 shadow-xs' : 'text-slate-500'}`}
                        >
                            Full Page (1x1)
                        </button>
                        <button
                            onClick={() => setLayoutPreset('1x2')}
                            className={`px-2.5 py-1 text-xs font-bold rounded ${layoutPreset === '1x2' ? 'bg-white dark:bg-dark-card text-blue-600 shadow-xs' : 'text-slate-500'}`}
                        >
                            Half Page (1x2)
                        </button>
                        <button
                            onClick={() => setLayoutPreset('2x2')}
                            className={`px-2.5 py-1 text-xs font-bold rounded ${layoutPreset === '2x2' ? 'bg-white dark:bg-dark-card text-blue-600 shadow-xs' : 'text-slate-500'}`}
                        >
                            Quarter (2x2)
                        </button>
                    </div>

                    <div className="flex bg-slate-100 dark:bg-dark-bg p-0.5 rounded-lg border border-slate-200 dark:border-dark-border">
                        <button
                            onClick={() => setOrientation('portrait')}
                            className={`px-2.5 py-1 text-xs font-bold rounded ${orientation === 'portrait' ? 'bg-white dark:bg-dark-card text-blue-600 shadow-xs' : 'text-slate-500'}`}
                        >
                            Portrait
                        </button>
                        <button
                            onClick={() => setOrientation('landscape')}
                            className={`px-2.5 py-1 text-xs font-bold rounded ${orientation === 'landscape' ? 'bg-white dark:bg-dark-card text-blue-600 shadow-xs' : 'text-slate-500'}`}
                        >
                            Landscape
                        </button>
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    {/* Zoom Controller */}
                    <div className="flex items-center bg-slate-100 dark:bg-dark-bg rounded-lg border border-slate-200 dark:border-dark-border px-1">
                        <button
                            onClick={() => setZoom(z => Math.max(10, z - 10))}
                            className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors"
                            title="Zoom Out"
                        >
                            <Icons.Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="text-[10px] text-slate-700 dark:text-slate-300 font-bold w-8 text-center">
                            {zoom}%
                        </span>
                        <button
                            onClick={() => setZoom(z => Math.min(200, z + 10))}
                            className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors"
                            title="Zoom In"
                        >
                            <Icons.Plus className="w-3.5 h-3.5" />
                        </button>
                    </div>
                    <div className="flex items-center gap-2">
                        {onSaveBatch && (
                            <button
                                onClick={onSaveBatch}
                                className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg flex items-center gap-1.5 transition-colors whitespace-nowrap shadow-sm"
                            >
                                <Icons.Save className="w-3.5 h-3.5" /> Save Order / Batch
                            </button>
                        )}
                        <button
                            onClick={handlePrint}
                            className="px-5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-lg flex items-center gap-1.5 transition-colors whitespace-nowrap shadow-sm"
                        >
                            <Icons.Printer className="w-4 h-4" /> Print Stickers ({totalStickers})
                        </button>
                    </div>
                </div>
            </div>

            {/* Preview Area */}
            <div
                ref={previewRef}
                className="flex-1 overflow-auto p-6 flex flex-col items-center gap-6 bg-slate-200/50 dark:bg-dark-bg"
            >
                <div id="print-container" className="flex flex-col items-center">
                    {paginatedLabels.map((pageLabels, pageIdx) => {
                        const widthMm = orientation === 'portrait' ? 210 : 297;
                        const heightMm = orientation === 'portrait' ? 297 : 210;
                        const scale = zoom / 100;
                        return (
                            <div
                                key={`page-wrapper-${pageIdx}`}
                                style={{
                                    width: `${widthMm * scale}mm`,
                                    height: `${heightMm * scale}mm`,
                                    marginBottom: '24px',
                                    position: 'relative',
                                    flexShrink: 0,
                                }}
                            >
                                <div
                                    key={`page-${pageIdx}`}
                                    className="sheet"
                                    style={{
                                        ...getLayoutStyles(),
                                        transform: `scale(${scale})`,
                                        transformOrigin: 'top left',
                                        position: 'absolute',
                                        top: 0,
                                        left: 0,
                                        margin: 0,
                                    }}
                                >
                                    {pageLabels.map((labelInfo, idx) => (
                                        <div
                                            key={idx}
                                            className="label-cell"
                                            style={{
                                                width: '100%',
                                                height: '100%',
                                                borderRight:
                                                    (layoutPreset === '2x2' && idx % 2 === 0) ||
                                                    (layoutPreset === '1x2' &&
                                                        orientation === 'landscape' &&
                                                        idx === 0)
                                                        ? '1px dashed #ddd'
                                                        : 'none',
                                                borderBottom:
                                                    (layoutPreset === '2x2' && idx < 2) ||
                                                    (layoutPreset === '1x2' &&
                                                        orientation === 'portrait' &&
                                                        idx === 0)
                                                        ? '1px dashed #ddd'
                                                        : 'none',
                                                padding: '2mm',
                                            }}
                                        >
                                            {activeTab === 'part-label' && (
                                                <LabelRenderer
                                                    labelData={{
                                                        companyName: globalSettings.companyName,
                                                        mfgDate: globalSettings.mfgDate,
                                                        customerName: labelInfo.customerName || '',
                                                        plantName: labelInfo.plantName || '',
                                                        location: labelInfo.location || '',
                                                        partName: labelInfo.partName || '',
                                                        modelNumber: labelInfo.modelNumber || '',
                                                    }}
                                                    fontScale={labelInfo.fontScale || 1.0}
                                                    showDate={globalSettings.showDate}
                                                />
                                            )}

                                            {activeTab === 'packing-box' && (
                                                <PackingBoxRenderer
                                                    boxData={{
                                                        companyName: globalSettings.companyName,
                                                        companyAddress: globalSettings.companyAddress,
                                                        companyPhone: globalSettings.companyPhone,
                                                        shipTo1: labelInfo.shipTo1 || '',
                                                        shipTo2: labelInfo.shipTo2 || '',
                                                        boxNumber: labelInfo.boxNumber || '',
                                                        totalItems:
                                                            (labelInfo.boxPartItems || []).reduce(
                                                                (sum, p) => sum + (Number(p.qty) || 0),
                                                                0
                                                            ) || undefined,
                                                        machineName: labelInfo.boxMachineName || '',
                                                        modelNumber: labelInfo.boxModelNumber || '',
                                                        partItems: labelInfo.boxPartItems || [],
                                                        partImageUrl: labelInfo.boxPartImageUrl || '',
                                                        netWeight: labelInfo.netWeight || '',
                                                        grossWeight: labelInfo.grossWeight || '',
                                                    }}
                                                    fontScale={labelInfo.fontScale || 1.0}
                                                />
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
};
