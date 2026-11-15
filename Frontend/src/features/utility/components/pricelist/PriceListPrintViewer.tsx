import React, { useState } from 'react';
import { ChevronLeft, Printer, Minus, Plus, Maximize, Monitor, MessageCircle, Download } from 'lucide-react';
import { ISavedPriceList } from '../../../../services/priceList.service';
import { QuotationRowItem, MachineSection, calculateRowMetrics, calculateSectionSubtotal } from '../../types/priceList.types';

interface PriceListPrintViewerProps {
    printList: ISavedPriceList;
    onClose: () => void;
}

export const PriceListPrintViewer: React.FC<PriceListPrintViewerProps> = ({ printList, onClose }) => {
    const [printZoom, setPrintZoom] = useState<number>(1);

    // ── A4 Page Layout Constants (at 96 DPI) ──
    const A4 = {
        WIDTH: '210mm',
        HEIGHT: '297mm',
        PADDING: '10mm',
        PRINTABLE_HEIGHT_PX: 1045,
        HEADER_H: 75,
        THEAD_H: 22,
        BANNER_H: 26,
        ITEM_H: 22,
        SUBTOTAL_H: 22,
        SUMMARY_H: 70,
        FOOTER_H: 24,
    };

    // ── Compute Grand Totals ──
    let printTotalQty = 0;
    let printTotalPurchase = 0;
    let printTotalGst = 0;
    let printTotalMargin = 0;
    let printTotalFinal = 0;

    (printList.sections || []).forEach((sec: MachineSection) => {
        const sub = calculateSectionSubtotal(sec.items || []);
        printTotalQty += sub.totalQty;
        printTotalPurchase += sub.totalPurchase;
        printTotalGst += sub.totalGst;
        printTotalMargin += sub.totalMargin;
        printTotalFinal += sub.totalFinal;
    });

    const printTimestamp = new Date().toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
    });

    // ── Build Flat Row List from all sections ──
    type PageRow =
        | {
              type: 'banner';
              height: number;
              secIdx: number;
              machineType: string;
              modelNumber: string;
              itemCount: number;
          }
        | {
              type: 'item';
              height: number;
              globalIndex: number;
              item: QuotationRowItem;
              metrics: ReturnType<typeof calculateRowMetrics>;
          }
        | { type: 'subtotal'; height: number; sub: { totalQty: number; totalFinal: number } };

    const allRows: PageRow[] = [];
    let globalItemIndex = 0;

    (printList.sections || []).forEach((sec: MachineSection, secIdx: number) => {
        const sub = calculateSectionSubtotal(sec.items || []);

        allRows.push({
            type: 'banner',
            height: A4.BANNER_H,
            secIdx,
            machineType: sec.machineType || 'General Equipment',
            modelNumber: sec.modelNumber || '',
            itemCount: sec.items?.length || 0,
        });

        (sec.items || []).forEach((item: QuotationRowItem) => {
            globalItemIndex++;
            allRows.push({
                type: 'item',
                height: A4.ITEM_H,
                globalIndex: globalItemIndex,
                item,
                metrics: calculateRowMetrics(item),
            });
        });

        allRows.push({
            type: 'subtotal',
            height: A4.SUBTOTAL_H,
            sub: { totalQty: sub.totalQty, totalFinal: sub.totalFinal },
        });
    });

    // ── Paginate: assign rows to pages ──
    interface PageDef {
        rows: PageRow[];
        hasSummary: boolean;
    }

    const pages: PageDef[] = [];
    let currentPageRows: PageRow[] = [];
    const baseBudget = A4.PRINTABLE_HEIGHT_PX - A4.HEADER_H - A4.FOOTER_H;
    let remainingHeight = baseBudget;

    for (const row of allRows) {
        let rowCost = row.height;

        if (currentPageRows.length === 0) {
            rowCost += A4.THEAD_H;
        } else {
            if (row.type === 'banner') {
                rowCost += A4.THEAD_H;
            }
        }

        if (rowCost > remainingHeight) {
            pages.push({ rows: currentPageRows, hasSummary: false });
            currentPageRows = [];
            remainingHeight = baseBudget;
            rowCost = row.height + A4.THEAD_H;
        }

        currentPageRows.push(row);
        remainingHeight -= rowCost;
    }

    if (remainingHeight >= A4.SUMMARY_H) {
        pages.push({ rows: currentPageRows, hasSummary: true });
    } else {
        pages.push({ rows: currentPageRows, hasSummary: false });
        pages.push({ rows: [], hasSummary: true });
    }

    const totalPages = pages.length;

    /** Company header + customer info — rendered on every page */
    const renderPageHeader = () => (
        <div className="mb-2 shrink-0">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-lg font-black text-slate-900 tracking-tight leading-tight">
                        RAJESH ENGINEERING
                    </h1>
                    <p className="text-[9px] font-semibold text-slate-600">
                        Specialized in Poultry and Cattle Feed Machinery
                    </p>
                    <p className="text-[9px] text-slate-500">
                        Near M.K. Patel High School, Opp. Tulsi Fules, Madhi, Surali, Gujarat 394340
                    </p>
                </div>
                <div className="text-right">
                    <span className="text-[8px] font-black uppercase text-blue-600 tracking-wider block">
                        PRICE LIST / QUOTATION
                    </span>
                    <span className="text-sm font-black text-slate-900 font-mono block">
                        {printList.price_list_no}
                    </span>
                    <span className="text-[9px] font-semibold text-slate-600 block">Date: {printList.date}</span>
                </div>
            </div>
            <div className="flex gap-4 mt-2 p-3 bg-slate-50/50 border border-slate-200 rounded-xl">
                <div className="flex-1">
                    <span className="text-[8px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">
                        Customer Name
                    </span>
                    <span className="text-[11px] font-bold text-slate-900 block">{printList.customer_name}</span>
                </div>
                <div className="flex-1 text-right">
                    <span className="text-[8px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">
                        Site Location
                    </span>
                    <span className="text-[11px] font-bold text-slate-900 block">
                        {printList.location || 'N/A'}
                    </span>
                </div>
            </div>
        </div>
    );

    /** Group row items by machine section and render them in separate cleanly-bordered tables */
    const renderPageGroups = (pageRows: PageRow[]) => {
        const groups: { banner: PageRow | null; rows: PageRow[] }[] = [];
        let currentGroup: { banner: PageRow | null; rows: PageRow[] } | null = null;

        pageRows.forEach(row => {
            if (row.type === 'banner') {
                if (currentGroup) groups.push(currentGroup);
                currentGroup = { banner: row, rows: [] };
            } else {
                if (!currentGroup) {
                    currentGroup = { banner: null, rows: [] };
                }
                currentGroup.rows.push(row);
            }
        });
        if (currentGroup) groups.push(currentGroup);

        return groups.map((group, gIdx) => {
            return (
                <div key={gIdx} className="mb-4 last:mb-0">
                    {group.banner && group.banner.type === 'banner' && (
                        <div className="py-1.5 px-3 bg-[#1E293B] text-white rounded-lg flex items-center justify-between mb-2">
                            <span className="text-[10px] font-bold">
                                {group.banner.secIdx + 1}. Machine Section: {group.banner.machineType}{' '}
                                {group.banner.modelNumber ? `(${group.banner.modelNumber})` : ''}
                            </span>
                            <span className="font-normal text-slate-300 text-[9px]">
                                {group.banner.itemCount} items
                            </span>
                        </div>
                    )}

                    <table className="w-full text-left border border-collapse border-slate-200 table-fixed">
                        <thead>
                            <tr className="bg-slate-50/50">
                                <th className="py-1 px-2 border-b border-slate-200 w-[5%] text-center text-[8px] uppercase tracking-wider text-slate-500 font-bold">
                                    No.
                                </th>
                                <th className="py-1 px-2 border-b border-slate-200 w-[40%] text-left text-[8px] uppercase tracking-wider text-slate-500 font-bold">
                                    Item Description
                                </th>
                                <th className="py-1 px-2 border-b border-slate-200 w-[13%] text-left text-[8px] uppercase tracking-wider text-slate-500 font-bold">
                                    Size / Specs
                                </th>
                                <th className="py-1 px-2 border-b border-slate-200 w-[6%] text-center text-[8px] uppercase tracking-wider text-slate-500 font-bold">
                                    Qty
                                </th>
                                <th className="py-1 px-2 border-b border-slate-200 w-[12%] text-right text-[8px] uppercase tracking-wider text-slate-500 font-bold">
                                    Unit Price
                                </th>
                                <th className="py-1 px-2 border-b border-slate-200 w-[12%] text-right text-[8px] uppercase tracking-wider text-slate-500 font-bold">
                                    GST
                                </th>
                                <th className="py-1 px-2 border-b border-slate-200 w-[12%] text-right text-[8px] uppercase tracking-wider text-slate-500 font-bold">
                                    Final Amount
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {group.rows.map((r, rIdx) => {
                                if (r.type === 'item') {
                                    const m = r.metrics;
                                    return (
                                        <tr key={`i-${r.globalIndex}-${rIdx}`}>
                                            <td className="py-1 px-2 border-b border-slate-200 text-center font-bold text-slate-800 text-[9px]">
                                                {r.globalIndex}
                                            </td>
                                            <td className="py-1 px-2 border-b border-slate-200 font-bold text-slate-900 text-[9px]">
                                                {r.item.name}
                                            </td>
                                            <td className="py-1 px-2 border-b border-slate-200 text-slate-500 text-[9px]">
                                                {r.item.size || '-'}
                                            </td>
                                            <td className="py-1 px-2 border-b border-slate-200 text-center font-bold text-slate-800 text-[9px]">
                                                {m.qty}
                                            </td>
                                            <td className="py-1 px-2 border-b border-slate-200 text-right text-[9px] text-slate-600">
                                                ₹{m.purchasePrice.toFixed(2)}
                                            </td>
                                            <td className="py-1 px-2 border-b border-slate-200 text-right text-[9px] text-slate-600">
                                                {r.item.gst_rate}% (₹{m.gstAmount.toFixed(2)})
                                            </td>
                                            <td className="py-1 px-2 border-b border-slate-200 text-right font-black text-slate-900 text-[9px]">
                                                ₹{m.finalPrice.toFixed(2)}
                                            </td>
                                        </tr>
                                    );
                                }
                                if (r.type === 'subtotal') {
                                    return (
                                        <tr key={`s-${rIdx}`} className="bg-slate-50/30">
                                            <td
                                                colSpan={3}
                                                className="py-1.5 px-2 text-right text-slate-500 font-bold text-[8px] uppercase"
                                            >
                                                Section Subtotal:
                                            </td>
                                            <td className="py-1.5 px-2 text-center font-black text-slate-800 text-[9px]">
                                                {r.sub.totalQty}
                                            </td>
                                            <td
                                                colSpan={2}
                                                className="py-1.5 px-2 text-right text-slate-500 font-bold text-[8px] uppercase"
                                            >
                                                Total + Margin + GST:
                                            </td>
                                            <td className="py-1.5 px-2 text-right text-emerald-700 font-black text-[9px]">
                                                ₹{r.sub.totalFinal.toFixed(2)}
                                            </td>
                                        </tr>
                                    );
                                }
                                return null;
                            })}
                        </tbody>
                    </table>
                </div>
            );
        });
    };

    /** Grand total summary block — appears only on the last page */
    const renderSummary = () => (
        <div className="bg-[#1E293B] text-white p-4 rounded-xl flex items-center justify-between mt-4">
            <div>
                <span className="text-[9px] uppercase tracking-wider text-slate-400 font-bold block mb-1">
                    Grand Quotation Total
                </span>
                <span className="text-2xl font-black text-white block">
                    ₹
                    {printTotalFinal.toLocaleString('en-IN', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                    })}
                </span>
            </div>
            <div className="flex gap-6 text-right pr-2">
                <div>
                    <span className="text-[9px] text-slate-400 font-bold block mb-0.5">Total Items</span>
                    <span className="font-bold text-white text-xs">{printTotalQty} units</span>
                </div>
                <div>
                    <span className="text-[9px] text-slate-400 font-bold block mb-0.5">Base Cost</span>
                    <span className="font-bold text-slate-300 text-xs">₹{printTotalPurchase.toFixed(2)}</span>
                </div>
                <div>
                    <span className="text-[9px] text-slate-400 font-bold block mb-0.5">Total GST</span>
                    <span className="font-bold text-slate-300 text-xs">₹{printTotalGst.toFixed(2)}</span>
                </div>
            </div>
        </div>
    );

    /** Page footer with page number and print timestamp */
    const renderPageFooter = (pageNum: number) => (
        <div className="flex items-center justify-between text-[8px] text-slate-400 pt-2 border-t border-slate-200 mt-auto shrink-0">
            <span>Rajesh Engineering — Confidential Quotation</span>
            <span className="font-bold text-slate-500">
                Page {pageNum} of {totalPages}
            </span>
            <span>Printed: {printTimestamp}</span>
        </div>
    );

    return (
        <div className="font-['DM_Sans',sans-serif] bg-slate-200 dark:bg-slate-800 min-h-screen print:bg-white print:min-h-0">
            <style>{`
                @media print {
                    @page { size: A4 portrait; margin: 0 !important; }
                    body { background: white !important; }
                }
            `}</style>

            {/* Screen-only Toolbar */}
            <div className="max-w-5xl mx-auto py-6 px-4 print:hidden sticky top-0 z-50">
                <div className="flex flex-wrap items-center justify-between bg-white/90 backdrop-blur-md p-3 rounded-2xl border border-slate-200 shadow-[0_4px_20px_rgba(0,0,0,0.05)] gap-4">
                    <div className="flex items-center gap-1.5 sm:gap-2">
                        <button
                            onClick={onClose}
                            className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 font-bold transition-all text-sm"
                        >
                            <ChevronLeft className="w-4 h-4" /> <span className="hidden sm:inline">Back</span>
                        </button>

                        <div className="w-px h-6 bg-slate-200 mx-1 sm:mx-2" />

                        {/* Zoom Controls */}
                        <button
                            onClick={() => setPrintZoom(z => Math.max(0.2, z - 0.1))}
                            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 transition-colors"
                            title="Zoom Out"
                        >
                            <Minus className="w-4 h-4" />
                        </button>
                        <span className="text-xs font-bold text-slate-600 w-12 text-center select-none">
                            {Math.round(printZoom * 100)}%
                        </span>
                        <button
                            onClick={() => setPrintZoom(z => Math.min(2, z + 0.1))}
                            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 transition-colors"
                            title="Zoom In"
                        >
                            <Plus className="w-4 h-4" />
                        </button>

                        <div className="w-px h-6 bg-slate-200 mx-1 sm:mx-2 hidden md:block" />

                        <button
                            onClick={() => setPrintZoom(1)}
                            className="hidden md:flex items-center gap-1.5 px-2 py-1.5 rounded-lg hover:bg-slate-100 text-slate-600 text-xs font-bold transition-colors"
                            title="Fit to Page (100%)"
                        >
                            <Maximize className="w-3.5 h-3.5" /> Fit Page
                        </button>
                        <button
                            onClick={() => {
                                const a4Px = 794;
                                const padding = 64;
                                setPrintZoom(Math.min(2, (window.innerWidth - padding) / a4Px));
                            }}
                            className="hidden md:flex items-center gap-1.5 px-2 py-1.5 rounded-lg hover:bg-slate-100 text-slate-600 text-xs font-bold transition-colors"
                            title="Fit to Width"
                        >
                            <Monitor className="w-3.5 h-3.5" /> Fit Width
                        </button>
                    </div>

                    <div className="flex items-center gap-2 sm:gap-3">
                        <button
                            onClick={() => {
                                const text = `Quotation from RAJESH ENGINEERING\nPrice List No: ${printList.price_list_no}\nTotal Amount: ₹${printTotalFinal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
                                window.open(
                                    `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`,
                                    '_blank'
                                );
                            }}
                            className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#25D366]/10 text-[#25D366] hover:bg-[#25D366]/20 font-bold transition-all text-sm"
                            title="Share via WhatsApp"
                        >
                            <MessageCircle className="w-4 h-4" />{' '}
                            <span className="hidden lg:inline">WhatsApp</span>
                        </button>

                        <button
                            onClick={() => {
                                setTimeout(() => window.print(), 100);
                            }}
                            className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 font-bold transition-all text-sm"
                            title="Download PDF"
                        >
                            <Download className="w-4 h-4" /> <span className="hidden lg:inline">Save PDF</span>
                        </button>

                        <button
                            onClick={() => {
                                setTimeout(() => window.print(), 100);
                            }}
                            className="flex items-center gap-2 px-4 py-1.5 rounded-lg bg-blue-600 text-white hover:bg-blue-700 font-bold shadow-sm transition-all text-sm"
                            title="Print Document"
                        >
                            <Printer className="w-4 h-4" /> <span className="hidden sm:inline">Print</span>
                        </button>
                    </div>
                </div>
            </div>

            {/* A4 Pages (stacked vertically) */}
            <div className="flex justify-center w-full print:block">
                <div
                    className="transition-all duration-200 ease-out print:!w-auto print:!mx-0"
                    style={{ width: `calc(210mm * ${printZoom})` }}
                >
                    <div
                        className="flex flex-col gap-8 pb-12 print:gap-0 print:pb-0 origin-top-left transition-transform duration-200 ease-out print:!transform-none"
                        style={{ transform: `scale(${printZoom})`, width: A4.WIDTH }}
                    >
                        {pages.map((page, pageIdx) => (
                            <div
                                key={pageIdx}
                                className="pl-a4-page bg-white shadow-[0_2px_20px_rgba(0,0,0,0.15)] print:shadow-none"
                                style={{
                                    width: A4.WIDTH,
                                    height: A4.HEIGHT,
                                    padding: A4.PADDING,
                                    boxSizing: 'border-box' as const,
                                }}
                            >
                                <div className="flex flex-col h-full">
                                    {renderPageHeader()}
                                    {page.rows.length > 0 && renderPageGroups(page.rows)}
                                    <div className="flex-grow" />
                                    {page.hasSummary && renderSummary()}
                                    {renderPageFooter(pageIdx + 1)}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};
