import jsPDF from 'jspdf';
import { FloorOrder, formatModelAndSize, normalizeVendorName } from './floorOrder.service';

export interface PurchaseOrderPdfSummary {
    filename: string;
    pageCount: number;
    itemCount: number;
    totalQty: number;
}

export function buildPurchaseOrderPdfFilename(vendorName: string, date = new Date()): string {
    const cleanVendor = normalizeVendorName(vendorName)
        .replace(/[^a-zA-Z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '') || 'Vendor';
    const isoDate = date.toISOString().slice(0, 10);
    return `PO_${cleanVendor}_${isoDate}.pdf`;
}

function formatIndianDate(date: Date): string {
    const dd = String(date.getDate()).padStart(2, '0');
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const yyyy = date.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
}

/**
 * Generates an A4 Portrait Purchase Order PDF grouped for a single supplier/vendor.
 * Displays ONLY Item Name, Model/Size/SKU, Qty, and Notes (never pricing or totals).
 */
export function buildVendorPurchaseOrderDoc(
    vendorName: string,
    orders: FloorOrder[],
    date = new Date()
): { doc: jsPDF; summary: PurchaseOrderPdfSummary } {
    if (!Array.isArray(orders) || orders.length === 0) {
        throw new Error('At least one order item is required to generate a Purchase Order PDF.');
    }

    const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
    });

    const pageWidth = doc.internal.pageSize.getWidth(); // 210mm
    const pageHeight = doc.internal.pageSize.getHeight(); // 297mm
    const marginX = 14;
    const contentWidth = pageWidth - marginX * 2; // 182mm
    const cleanVendor = normalizeVendorName(vendorName);
    const totalQty = orders.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);

    // Column layout (total = 182mm)
    const cols = {
        sr: { x: marginX, w: 14 },
        name: { x: marginX + 14, w: 62 },
        spec: { x: marginX + 76, w: 46 },
        qty: { x: marginX + 122, w: 20 },
        notes: { x: marginX + 142, w: 40 }
    };

    const drawHeader = (isFirstPage: boolean) => {
        // Brand bar
        doc.setFillColor(15, 23, 42); // Slate-900
        doc.rect(marginX, 12, contentWidth, isFirstPage ? 20 : 12, 'F');

        doc.setTextColor(255, 255, 255);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(isFirstPage ? 15 : 11);
        doc.text('RAJESH ENGINEERING WORKS', marginX + 5, isFirstPage ? 21 : 19.5);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(148, 163, 184);
        if (isFirstPage) {
            doc.text('PURCHASE REQUIREMENT SLIP', marginX + 5, 27.5);
        }

        doc.setTextColor(255, 255, 255);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.text(`Date: ${formatIndianDate(date)}`, pageWidth - marginX - 5, isFirstPage ? 21 : 19.5, {
            align: 'right'
        });

        if (!isFirstPage) {
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8);
            doc.setTextColor(203, 213, 225);
            doc.text(`Vendor: ${cleanVendor} (cont.)`, marginX + 82, 19.5);
            return 30;
        }

        // Vendor Metadata card
        const metaTop = 36;
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(226, 232, 240);
        doc.roundedRect(marginX, metaTop, contentWidth, 18, 2, 2, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139);
        doc.text('TO SUPPLIER / VENDOR', marginX + 4, metaTop + 6);
        doc.text('ORDER SUMMARY', marginX + contentWidth - 4, metaTop + 6, { align: 'right' });

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(12);
        doc.setTextColor(15, 23, 42);
        doc.text(cleanVendor, marginX + 4, metaTop + 13.5);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(37, 99, 235);
        doc.text(`${orders.length} Items  |  Total Qty: ${totalQty}`, marginX + contentWidth - 4, metaTop + 13.5, {
            align: 'right'
        });

        return metaTop + 24;
    };

    const drawTableHeader = (y: number) => {
        doc.setFillColor(37, 99, 235);
        doc.rect(marginX, y, contentWidth, 9, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(255, 255, 255);

        const textY = y + 6;
        doc.text('Sr.', cols.sr.x + 3, textY);
        doc.text('Item Name', cols.name.x + 2, textY);
        doc.text('Model / Size', cols.spec.x + 2, textY);
        doc.text('Qty Req.', cols.qty.x + cols.qty.w / 2, textY, { align: 'center' });
        doc.text('Notes', cols.notes.x + 2, textY);

        return y + 9;
    };

    let currentY = drawHeader(true);
    currentY = drawTableHeader(currentY);

    orders.forEach((order, index) => {
        const nameLines = doc.splitTextToSize(order.item_name || '-', cols.name.w - 4) as string[];
        const specLines = doc.splitTextToSize(formatModelAndSize(order), cols.spec.w - 4) as string[];
        const noteLines = doc.splitTextToSize(order.notes || '-', cols.notes.w - 4) as string[];

        const maxLines = Math.max(nameLines.length, specLines.length, noteLines.length, 1);
        const rowHeight = Math.max(9, maxLines * 4.5 + 4);

        if (currentY + rowHeight > pageHeight - 24) {
            doc.addPage();
            currentY = drawHeader(false);
            currentY = drawTableHeader(currentY);
        }

        if (index % 2 === 1) {
            doc.setFillColor(248, 250, 252);
            doc.rect(marginX, currentY, contentWidth, rowHeight, 'F');
        }

        doc.setDrawColor(226, 232, 240);
        doc.line(marginX, currentY + rowHeight, marginX + contentWidth, currentY + rowHeight);

        const cellTextY = currentY + 5.5;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(71, 85, 105);
        doc.text(String(index + 1), cols.sr.x + 3, cellTextY);

        doc.setFont('helvetica', 'bold');
        doc.setTextColor(15, 23, 42);
        doc.text(nameLines, cols.name.x + 2, cellTextY);

        doc.setFont('helvetica', 'normal');
        doc.setTextColor(51, 65, 85);
        doc.text(specLines, cols.spec.x + 2, cellTextY);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(15, 23, 42);
        doc.text(String(order.quantity), cols.qty.x + cols.qty.w / 2, cellTextY, { align: 'center' });

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(100, 116, 139);
        doc.text(noteLines, cols.notes.x + 2, cellTextY);

        currentY += rowHeight;
    });

    // Outer table border box & footers on every page
    const pageCount = doc.getNumberOfPages();
    for (let p = 1; p <= pageCount; p += 1) {
        doc.setPage(p);
        doc.setDrawColor(203, 213, 225);
        doc.line(marginX, pageHeight - 15, pageWidth - marginX, pageHeight - 15);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139);
        doc.text(
            'Generated from Rajesh Engineering Works — Master Business OS',
            marginX,
            pageHeight - 10
        );
        doc.text(`Page ${p} of ${pageCount}`, pageWidth - marginX, pageHeight - 10, {
            align: 'right'
        });
    }

    const filename = buildPurchaseOrderPdfFilename(cleanVendor, date);
    return {
        doc,
        summary: {
            filename,
            pageCount,
            itemCount: orders.length,
            totalQty
        }
    };
}

export function exportVendorPurchaseOrderPdf(vendorName: string, orders: FloorOrder[]): PurchaseOrderPdfSummary {
    const { doc, summary } = buildVendorPurchaseOrderDoc(vendorName, orders);
    doc.save(summary.filename);
    return summary;
}

export function normalizeIndianPhoneForWhatsApp(phone?: string | null): string {
    const digits = (phone || '').replace(/\D+/g, '');
    if (digits.length === 10) return `91${digits}`;
    if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
    if (digits.length >= 11) return digits;
    return '';
}

export function buildVendorWhatsAppUrl(
    vendorName: string,
    orders: FloorOrder[],
    phone?: string | null
): string {
    const cleanVendor = normalizeVendorName(vendorName);
    const totalQty = orders.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
    const message = `Hello ${cleanVendor}, please find attached our Purchase Requirement Slip from Rajesh Engineering Works (${orders.length} items, Total Qty: ${totalQty}).`;
    const encoded = encodeURIComponent(message);
    const waDigits = normalizeIndianPhoneForWhatsApp(phone);
    return waDigits ? `https://wa.me/${waDigits}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export async function shareOrDownloadVendorPdf(
    vendorName: string,
    orders: FloorOrder[],
    phone?: string | null
): Promise<{ mode: 'shared' | 'downloaded' | 'cancelled'; summary: PurchaseOrderPdfSummary; whatsappUrl: string }> {
    const { doc, summary } = buildVendorPurchaseOrderDoc(vendorName, orders);
    const whatsappUrl = buildVendorWhatsAppUrl(vendorName, orders, phone);

    if (
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function' &&
        typeof File !== 'undefined'
    ) {
        const blob = doc.output('blob');
        const pdfFile = new File([blob], summary.filename, { type: 'application/pdf' });
        const canShareFile =
            typeof navigator.canShare === 'function' ? navigator.canShare({ files: [pdfFile] }) : false;

        if (canShareFile) {
            try {
                await navigator.share({
                    files: [pdfFile],
                    title: `PO - ${normalizeVendorName(vendorName)}`,
                    text: `Purchase Requirement Slip (${summary.itemCount} items, Qty: ${summary.totalQty})`
                });
                return { mode: 'shared', summary, whatsappUrl };
            } catch (err: any) {
                if (err?.name === 'AbortError') {
                    return { mode: 'cancelled', summary, whatsappUrl };
                }
            }
        }
    }

    doc.save(summary.filename);
    return { mode: 'downloaded', summary, whatsappUrl };
}
