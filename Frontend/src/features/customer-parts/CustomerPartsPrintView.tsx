import React, { useState, useMemo } from 'react';
import './PrintStyles.css';
import { ICustomerPartsSheet, ISelectedPart } from '../../services/customerParts.service';
import { Icons } from '../../components/Icons';
import { formatIndianDate } from '../../utils/dateUtils';

interface Props {
    sheet: ICustomerPartsSheet;
    onClose: () => void;
}

interface IPageGroup {
    machineName: string;
    modelName: string;
    parts: ISelectedPart[];
    isContinuation?: boolean;
}

interface IPage {
    pageNum: number;
    groups: IPageGroup[];
}

export const CustomerPartsPrintView: React.FC<Props> = ({ sheet, onClose }) => {
    
    // Group parts by machine and model first
    const machineGroups = useMemo(() => {
        const groups: Record<string, { machineName: string; modelName: string; parts: ISelectedPart[] }> = {};
        
        if (!sheet.parts || sheet.parts.length === 0) {
            return [];
        }

        sheet.parts.forEach(p => {
            const mId = (p.machine_id || sheet.machine_id?._id || sheet.machine_id || 'unknown_machine').toString();
            const moId = (p.model_id || sheet.model_id?._id || sheet.model_id || 'unknown_model').toString();
            const key = `${mId}_${moId}`;

            if (!groups[key]) {
                const machName = p.machine_name || 
                    (sheet.machine_id && mId === (sheet.machine_id._id || sheet.machine_id).toString() ? sheet.machine_id.name : '') || 
                    'Unknown Machine';
                const modName = p.model_name || 
                    (sheet.model_id && moId === (sheet.model_id._id || sheet.model_id).toString() ? sheet.model_id.model_number : '') || 
                    'Unknown Model';
                groups[key] = {
                    machineName: machName,
                    modelName: modName,
                    parts: []
                };
            }
            groups[key].parts.push(p);
        });

        return Object.values(groups);
    }, [sheet]);

    const totalPartsCount = useMemo(() => {
        return (sheet.parts || []).reduce((sum, p) => sum + (Number(p.quantity) || 0), 0);
    }, [sheet.parts]);

    // Dynamic A4 Page Partitioning Algorithm
    // Page 1 budget: ~188mm available (due to main header + customer details box)
    // Page 2+ budget: ~245mm available (only has compact page header)
    // Machine header height cost: ~18mm | Part row height cost: ~8.5mm
    const pages = useMemo(() => {
        if (machineGroups.length === 0) {
            return [{ pageNum: 1, groups: [] }];
        }

        const paginatedPages: IPage[] = [];
        let currentPage: IPage = { pageNum: 1, groups: [] };
        let currentHeight = 0;
        const page1MaxHeight = 184;
        const pageNMaxHeight = 244;

        const getAvailableHeight = (pNum: number) => pNum === 1 ? page1MaxHeight : pageNMaxHeight;

        for (const group of machineGroups) {
            const headerCost = 18;
            const rowCost = 8.5;

            // Check if even the header and 1 row fit on the current page
            if (currentHeight + headerCost + rowCost > getAvailableHeight(currentPage.pageNum)) {
                if (currentPage.groups.length > 0) {
                    paginatedPages.push(currentPage);
                    currentPage = { pageNum: paginatedPages.length + 1, groups: [] };
                    currentHeight = 0;
                }
            }

            // Add machine group to current page
            let currentGroupInPage: IPageGroup = {
                machineName: group.machineName,
                modelName: group.modelName,
                parts: [],
                isContinuation: false
            };
            currentPage.groups.push(currentGroupInPage);
            currentHeight += headerCost;

            for (const part of group.parts) {
                if (currentHeight + rowCost > getAvailableHeight(currentPage.pageNum)) {
                    // Push current page and start a new page
                    paginatedPages.push(currentPage);
                    currentPage = { pageNum: paginatedPages.length + 1, groups: [] };
                    currentHeight = headerCost;

                    // Repeat machine header on new page with continuation indicator
                    currentGroupInPage = {
                        machineName: group.machineName,
                        modelName: group.modelName,
                        parts: [],
                        isContinuation: true
                    };
                    currentPage.groups.push(currentGroupInPage);
                }

                currentGroupInPage.parts.push(part);
                currentHeight += rowCost;
            }
        }

        if (currentPage.groups.length > 0 || paginatedPages.length === 0) {
            paginatedPages.push(currentPage);
        }

        return paginatedPages;
    }, [machineGroups]);

    const handleWhatsApp = () => {
        let text = `*Job Card / Customer Parts List*\n`;
        text += `*Customer:* ${sheet.customer_name}\n`;
        if (sheet.location_name) text += `*Site/Location:* ${sheet.location_name}\n`;
        text += `*Date:* ${formatIndianDate(sheet.createdAt || Date.now())}\n\n`;
        
        machineGroups.forEach((group, gIdx) => {
            text += `*▪ ${group.machineName}* (Model: ${group.modelName})\n`;
            group.parts.forEach((p, idx) => {
                text += `   ${idx + 1}. ${p.part_name} — *${p.quantity} qty*`;
                if (p.manual_size) text += ` [Spec: ${p.manual_size}]`;
                if (p.notes) text += ` (${p.notes})`;
                text += `\n`;
            });
            if (gIdx < machineGroups.length - 1) text += `\n`;
        });
        
        const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
        window.open(url, '_blank');
    };

    const handleDownload = () => {
        const originalTitle = document.title;
        const filename = `JobCard_${sheet.customer_name.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.pdf`;
        document.title = filename;
        window.print();
        
        setTimeout(() => {
            document.title = originalTitle;
        }, 1000);
    };

    const formattedDate = new Date(sheet.createdAt || Date.now()).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
    });

    const baseId = sheet.job_card_no || `REJOB${(sheet._id || '001').toString().slice(-3).toUpperCase().padStart(3, '0')}`;
    const yearSuffix = new Date(sheet.createdAt || Date.now()).getFullYear().toString().slice(-2);
    const jobCardRef = `${baseId}/${yearSuffix}`;

    const [zoom, setZoom] = useState<number>(1);

    return (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 print:bg-white print:p-0 font-['DM_Sans',sans-serif]">
            {/* Studio Outer Box */}
            <div className="bg-white dark:bg-dark-card w-full max-w-5xl h-[92vh] rounded-3xl shadow-[0_25px_70px_-15px_rgba(0,0,0,0.3)] flex flex-col border border-slate-100 dark:border-dark-border print:border-none print:shadow-none print:h-auto print:rounded-none overflow-hidden">
                
                {/* Studio Header Bar (Not Printed) */}
                <div className="px-6 py-4 border-b border-slate-100 dark:border-dark-border bg-slate-50/80 dark:bg-dark-bg flex justify-between items-center no-print shrink-0">
                    <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 flex items-center justify-center shadow-sm">
                            <Icons.Grid className="w-4 h-4" />
                        </div>
                        <div>
                            <h2 className="text-base font-extrabold text-slate-900 dark:text-dark-text leading-tight">
                                Job Card Studio Preview
                            </h2>
                            <p className="text-xs font-medium text-slate-500 dark:text-dark-muted">
                                {pages.length} {pages.length === 1 ? 'Page' : 'Pages'} • Auto-paginating discrete A4 layout
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        {/* Zoom Controls */}
                        <div className="hidden sm:flex items-center gap-1 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl p-1 shadow-2xs">
                            <button
                                onClick={() => setZoom((z: number) => Math.max(0.5, parseFloat((z - 0.1).toFixed(2))))}
                                className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-dark-hover text-slate-600 dark:text-slate-300 transition-colors font-bold text-sm"
                                title="Zoom Out"
                            >
                                -
                            </button>
                            <span className="text-xs font-bold text-slate-700 dark:text-slate-200 w-12 text-center select-none font-mono">
                                {Math.round(zoom * 100)}%
                            </span>
                            <button
                                onClick={() => setZoom((z: number) => Math.min(1.5, parseFloat((z + 0.1).toFixed(2))))}
                                className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-dark-hover text-slate-600 dark:text-slate-300 transition-colors font-bold text-sm"
                                title="Zoom In"
                            >
                                +
                            </button>
                            {zoom !== 1 && (
                                <button
                                    onClick={() => setZoom(1)}
                                    className="text-[11px] font-bold text-blue-600 dark:text-blue-400 px-2 py-1 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-md transition-colors"
                                    title="Reset Zoom"
                                >
                                    Reset
                                </button>
                            )}
                        </div>

                        <button 
                            onClick={onClose}
                            className="p-2 text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-dark-hover rounded-xl transition-all"
                            title="Close Studio"
                        >
                            <Icons.X className="w-5 h-5" />
                        </button>
                    </div>
                </div>

                {/* Body containing Discrete A4 Paper Pages */}
                <div id="printable-a4-sheet" className="flex-1 overflow-y-auto bg-slate-100/90 dark:bg-[#0c1017] p-4 sm:p-8 custom-scrollbar print:p-0 print:bg-white print:overflow-visible">
                    <div 
                        className="flex flex-col items-center origin-top transition-transform duration-150"
                        style={{ transform: `scale(${zoom})` }}
                    >
                        {pages.map((page) => (
                        <div 
                            key={page.pageNum}
                            className="a4-page-card bg-white dark:bg-white text-slate-900 font-sans"
                            style={{ fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" }}
                        >
                            {/* Page Content Container */}
                            <div>
                                {/* ── PAGE 1: FULL DOCUMENT BRAND & CUSTOMER INFO BAND ── */}
                                {page.pageNum === 1 ? (
                                    <>
                                        <div className="pb-4 mb-4 border-b-2 border-slate-900 flex flex-col sm:flex-row sm:items-baseline justify-between gap-3">
                                            <div>
                                                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-slate-900 text-white text-[10px] font-mono font-bold tracking-wider uppercase mb-1.5">
                                                    <span>JOB CARD REF: {jobCardRef}</span>
                                                </div>
                                                <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight uppercase leading-none">
                                                    Customer Job Card
                                                </h1>
                                            </div>

                                            <div className="flex sm:flex-col items-start sm:items-end justify-between sm:justify-center gap-2 sm:gap-0.5 text-right">
                                                <div>
                                                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block">Date Created</span>
                                                    <span className="text-xs font-extrabold text-slate-900">{formattedDate}</span>
                                                </div>
                                                <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-700 text-[10px] font-bold mt-1">
                                                    <span>Total Items:</span>
                                                    <span className="text-slate-900 font-black">{totalPartsCount}</span>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Customer Details Grid */}
                                        <div className="mb-5 grid grid-cols-2 md:grid-cols-4 border border-slate-200 rounded-xl overflow-hidden bg-slate-50/60">
                                            {[
                                                { label: 'Customer Name', value: sheet.customer_name },
                                                { label: 'Contact Person', value: sheet.contact_person || '—' },
                                                { label: 'Phone Number', value: sheet.phone_number || '—' },
                                                { label: 'Site / Location', value: sheet.location_name || '—' },
                                            ].map((item, i) => (
                                                <div 
                                                    key={i} 
                                                    className={`p-3 ${i < 3 ? 'border-r border-slate-200/80' : ''}`}
                                                >
                                                    <p className="text-[8.5px] font-extrabold text-slate-400 uppercase tracking-widest mb-0.5">{item.label}</p>
                                                    <p className="text-xs font-bold text-slate-900 truncate" title={item.value}>{item.value}</p>
                                                </div>
                                            ))}
                                        </div>
                                    </>
                                ) : (
                                    /* ── PAGE 2+: COMPACT MINI-HEADER ── */
                                    <div className="pb-3 mb-4 border-b border-slate-200 flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <span className="font-mono text-xs font-black text-slate-900">JOB CARD REF: {jobCardRef}</span>
                                            <span className="text-slate-300">•</span>
                                            <span className="text-xs font-bold text-slate-600 truncate max-w-[250px]">{sheet.customer_name}</span>
                                        </div>
                                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                                            Continuation Sheet
                                        </span>
                                    </div>
                                )}

                                {/* ── PARTS TABLES FOR THIS PAGE ── */}
                                {page.groups.length === 0 ? (
                                    <div className="text-center py-10 border-2 border-dashed border-slate-200 rounded-xl text-slate-400 font-medium text-xs">
                                        No parts assigned on this page.
                                    </div>
                                ) : (
                                    <div className="space-y-5">
                                        {page.groups.map((group, gIdx) => (
                                            <div 
                                                key={gIdx} 
                                                className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-2xs"
                                            >
                                                {/* Machine Bar */}
                                                <div className="bg-white text-slate-900 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 border-b-2 border-slate-900">
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-[9px] uppercase font-bold tracking-widest text-slate-400">Machine</span>
                                                        <span className="text-xs font-black text-slate-900">
                                                            {group.machineName} {group.isContinuation && <span className="text-slate-500 font-normal">(Cont.)</span>}
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="text-[9px] uppercase font-bold tracking-widest text-slate-400">Model</span>
                                                        <span className="text-[11px] font-extrabold text-slate-900 font-mono">
                                                            {group.modelName}
                                                        </span>
                                                    </div>
                                                </div>

                                                {/* Compact Table */}
                                                <table className="w-full text-left border-collapse">
                                                    <thead>
                                                        <tr className="bg-slate-50/80 border-b border-slate-200 text-[9.5px] font-extrabold text-slate-500 uppercase tracking-wider">
                                                            <th className="py-2 px-2.5 text-center w-10 border-r border-slate-200/60">#</th>
                                                            <th className="py-2 px-3 border-r border-slate-200/60">Part Name & Description</th>
                                                            <th className="py-2 px-3 text-center w-36 border-r border-slate-200/60">Specification / Size</th>
                                                            <th className="py-2 px-2.5 text-center w-14 border-r border-slate-200/60">Qty</th>
                                                            <th className="py-2 px-2.5 w-24">Notes</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-slate-100 text-xs">
                                                        {group.parts.map((part, index) => (
                                                            <tr 
                                                                key={index} 
                                                                className="hover:bg-slate-50/60 transition-colors"
                                                            >
                                                                <td className="py-2 px-2.5 text-center font-bold text-slate-400 border-r border-slate-100">{index + 1}</td>
                                                                <td className="py-2 px-3 font-bold text-slate-900 border-r border-slate-100">{part.part_name}</td>
                                                                <td className="py-2 px-3 text-center border-r border-slate-100">
                                                                    {part.manual_size ? (
                                                                        <span className="font-mono text-[11px] font-bold text-slate-800">
                                                                            {part.manual_size}
                                                                        </span>
                                                                    ) : (
                                                                        <span className="text-slate-300 font-medium">—</span>
                                                                    )}
                                                                </td>
                                                                <td className="py-2 px-2.5 text-center border-r border-slate-100">
                                                                    <span className="font-bold text-slate-900 text-xs">
                                                                        {part.quantity}
                                                                    </span>
                                                                </td>
                                                                <td className="py-2 px-2.5 text-slate-600 font-medium text-[10.5px] truncate max-w-[96px]" title={part.notes || ''}>
                                                                    {part.notes || <span className="text-slate-300 italic">—</span>}
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* ── CLEAN COMPACT FOOTER (NO SIGNATURE/VERIFICATION) ── */}
                            <div className="mt-auto pt-3 border-t border-slate-200 flex items-center justify-between text-[9.5px] text-slate-400 font-semibold">
                                <div>
                                    <span>Generated by Master Business OS • Official Requisition</span>
                                </div>
                                <div className="bg-slate-100 text-slate-700 font-extrabold px-2 py-0.5 rounded border border-slate-200/60">
                                    Page {page.pageNum} of {pages.length}
                                </div>
                            </div>
                        </div>
                    ))}
                    </div>
                </div>

                {/* Studio Footer Bar (Not Printed) */}
                <div className="px-6 py-4 border-t border-slate-100 dark:border-dark-border bg-slate-50/90 dark:bg-dark-bg flex flex-col sm:flex-row items-center justify-between gap-3 no-print shrink-0">
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-dark-muted">
                        <Icons.Check className="w-4 h-4 text-emerald-500" />
                        <span>A4 Portrait Layout • {pages.length} {pages.length === 1 ? 'Page' : 'Pages'} cleanly partitioned</span>
                    </div>
                    <div className="flex items-center gap-2.5 w-full sm:w-auto">
                        <button 
                            onClick={handleWhatsApp}
                            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 bg-[#25D366] hover:bg-[#1fbe5b] text-white px-5 py-2 rounded-xl font-bold text-xs transition-all shadow-xs"
                        >
                            <Icons.MessageCircle className="w-4 h-4" />
                            <span>WhatsApp</span>
                        </button>
                        <button 
                            onClick={handleDownload}
                            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-5 py-2 rounded-xl font-bold text-xs transition-all shadow-xs"
                        >
                            <Icons.Download className="w-4 h-4" />
                            <span>Save PDF</span>
                        </button>
                        <button 
                            onClick={() => window.print()}
                            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 text-white px-6 py-2 rounded-xl font-bold text-xs transition-all shadow-xs"
                        >
                            <Icons.Printer className="w-4 h-4" />
                            <span>Print Job Card</span>
                        </button>
                    </div>
                </div>

            </div>
        </div>
    );
};
