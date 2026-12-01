import jsPDF from 'jspdf';
import {
    buildMachineSpecsLines,
    calculateQuotationTotals,
    normalizeGstRate,
    QuotationRecord,
} from './quotation.types';
import {
    buildWhatsAppChatUrl,
    shareOrDownloadJsPdf,
    SharePdfResult,
} from '../../utils/whatsappPdfShare';

export function buildQuotationPdfFilename(quotation: Pick<QuotationRecord, 'quote_no' | 'customer_name'>): string {
    const safeQuote = (quotation.quote_no || 'Quote').replace(/[^a-zA-Z0-9_-]+/g, '_');
    const safeCustomer = (quotation.customer_name || 'Customer')
        .replace(/[^a-zA-Z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '') || 'Customer';
    return `${safeQuote}_${safeCustomer}.pdf`;
}

function formatPdfMoney(value: number): string {
    return `Rs. ${(Number(value) || 0).toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;
}

function formatIndianDateStr(iso?: string): string {
    if (!iso) return '-';
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
    if (match) return `${match[3]}/${match[2]}/${match[1]}`;
    return iso;
}

/**
 * Generates an A4 Portrait vector PDF for a Rajesh Engineering Quotation.
 * Shows machine + accessory descriptions, qty, cost rate, GST (5% / 18%), and grand total.
 */
export function buildQuotationPdfDoc(quotation: QuotationRecord): {
    doc: jsPDF;
    filename: string;
} {
    if (!quotation.items || quotation.items.length === 0) {
        throw new Error('At least one machine or accessory is required to generate a quotation PDF.');
    }

    const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
    });

    const pageWidth = doc.internal.pageSize.getWidth(); // 210mm
    const pageHeight = doc.internal.pageSize.getHeight(); // 297mm
    const marginX = 14;
    const contentWidth = pageWidth - marginX * 2; // 182mm

    const totals = calculateQuotationTotals(quotation.items, quotation.discount_amount);

    const cols = {
        sr: { x: marginX, w: 10 },
        item: { x: marginX + 10, w: 80 },
        qty: { x: marginX + 90, w: 14 },
        rate: { x: marginX + 104, w: 28 },
        gst: { x: marginX + 132, w: 18 },
        amount: { x: marginX + 150, w: 32 },
    };

    const drawHeader = (isFirstPage: boolean): number => {
        doc.setFillColor(15, 23, 42); // Slate-900
        doc.rect(marginX, 12, contentWidth, isFirstPage ? 24 : 13, 'F');

        doc.setTextColor(255, 255, 255);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(isFirstPage ? 15 : 11);
        doc.text('RAJESH ENGINEERING WORKS', marginX + 5, isFirstPage ? 20.5 : 20);

        if (isFirstPage) {
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8);
            doc.setTextColor(203, 213, 225);
            doc.text('Poultry & Cattle Feed Machinery | Madhi, Surali, Gujarat 394340', marginX + 5, 26);
            doc.text('Email / Office Copy • Customer Machine & Accessories Quotation', marginX + 5, 31);
        }

        doc.setTextColor(96, 165, 250);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(isFirstPage ? 11 : 9.5);
        doc.text(
            quotation.quote_no ? `QUOTATION #${quotation.quote_no}` : 'QUOTATION',
            pageWidth - marginX - 5,
            isFirstPage ? 20.5 : 20,
            { align: 'right' }
        );

        if (isFirstPage) {
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8.5);
            doc.setTextColor(226, 232, 240);
            doc.text(`Date: ${formatIndianDateStr(quotation.date)}`, pageWidth - marginX - 5, 26.5, {
                align: 'right',
            });
            if (quotation.valid_until) {
                doc.text(
                    `Valid Until: ${formatIndianDateStr(quotation.valid_until)}`,
                    pageWidth - marginX - 5,
                    31.5,
                    { align: 'right' }
                );
            }
        }

        if (!isFirstPage) {
            return 30;
        }

        // Customer Metadata Block
        const metaTop = 40;
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(226, 232, 240);
        doc.roundedRect(marginX, metaTop, contentWidth, 21, 2, 2, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.setTextColor(100, 116, 139);
        doc.text('QUOTATION FOR (CUSTOMER)', marginX + 4, metaTop + 5.5);
        doc.text('CONTACT / LOCATION', marginX + contentWidth - 4, metaTop + 5.5, { align: 'right' });

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11.5);
        doc.setTextColor(15, 23, 42);
        doc.text(quotation.customer_name || 'Valued Customer', marginX + 4, metaTop + 12.5);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(51, 65, 85);
        const contactParts = [quotation.customer_phone, quotation.customer_location].filter(Boolean);
        doc.text(
            contactParts.length > 0 ? contactParts.join('  |  ') : '-',
            marginX + contentWidth - 4,
            metaTop + 12.5,
            { align: 'right' }
        );

        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139);
        doc.text(
            `${quotation.items.filter(i => i.item_type === 'machine').length} Machine(s)  •  ${
                quotation.items.filter(i => i.item_type === 'accessory').length
            } Accessory Item(s)`,
            marginX + 4,
            metaTop + 18
        );

        return metaTop + 26;
    };

    const drawTableHeader = (y: number): number => {
        doc.setFillColor(37, 99, 235);
        doc.rect(marginX, y, contentWidth, 9, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(255, 255, 255);

        const textY = y + 5.8;
        doc.text('#', cols.sr.x + 3, textY);
        doc.text('Machine / Accessory & Specs', cols.item.x + 2, textY);
        doc.text('Qty', cols.qty.x + cols.qty.w / 2, textY, { align: 'center' });
        doc.text('Unit Rate', cols.rate.x + cols.rate.w - 2, textY, { align: 'right' });
        doc.text('GST', cols.gst.x + cols.gst.w / 2, textY, { align: 'center' });
        doc.text('Total (Incl. GST)', cols.amount.x + cols.amount.w - 2, textY, { align: 'right' });

        return y + 9;
    };

    let currentY = drawHeader(true);
    currentY = drawTableHeader(currentY);

    // Order machines first, then accessories while keeping relative order
    const orderedItems = [
        ...quotation.items.filter(i => i.item_type === 'machine'),
        ...quotation.items.filter(i => i.item_type !== 'machine'),
    ];

    orderedItems.forEach((item, index) => {
        const typeLabel = item.item_type === 'machine' ? '[MACHINE]' : '[ACCESSORY]';
        const titleLine = item.model_number
            ? `${item.name} (Model: ${item.model_number})`
            : item.name;
        const nameLines = doc.splitTextToSize(`${typeLabel} ${titleLine}`, cols.item.w - 4) as string[];
        const detailLinesRaw = [
            ...(item.item_type === 'machine' ? buildMachineSpecsLines(item) : []),
            ...(item.description?.trim() ? [item.description.trim()] : []),
        ];
        const descLines =
            detailLinesRaw.length > 0
                ? (doc.splitTextToSize(detailLinesRaw.join('\n'), cols.item.w - 4) as string[])
                : [];

        const totalTextLines = nameLines.length + descLines.length;
        const rowHeight = Math.max(11, totalTextLines * 4.2 + 5);

        if (currentY + rowHeight > pageHeight - 36) {
            doc.addPage();
            currentY = drawHeader(false);
            currentY = drawTableHeader(currentY);
        }

        if (item.item_type === 'machine') {
            doc.setFillColor(239, 246, 255); // Subtle tint for machines
            doc.rect(marginX, currentY, contentWidth, rowHeight, 'F');
        } else if (index % 2 === 1) {
            doc.setFillColor(248, 250, 252);
            doc.rect(marginX, currentY, contentWidth, rowHeight, 'F');
        }

        doc.setDrawColor(226, 232, 240);
        doc.line(marginX, currentY + rowHeight, marginX + contentWidth, currentY + rowHeight);

        const startTextY = currentY + 5.2;

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(100, 116, 139);
        doc.text(String(index + 1), cols.sr.x + 3, startTextY);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(15, 23, 42);
        doc.text(nameLines, cols.item.x + 2, startTextY);

        if (descLines.length > 0) {
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(7.5);
            doc.setTextColor(71, 85, 105);
            doc.text(descLines, cols.item.x + 2, startTextY + nameLines.length * 4.2);
        }

        const qty = Math.max(1, Number(item.qty) || 1);
        const unitPrice = Math.max(0, Number(item.unit_price) || 0);
        const gstRate = normalizeGstRate(item.gst_rate);
        const lineBase = qty * unitPrice;
        const lineFinal = lineBase * (1 + gstRate / 100);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(15, 23, 42);
        doc.text(String(qty), cols.qty.x + cols.qty.w / 2, startTextY, { align: 'center' });

        doc.setFont('helvetica', 'normal');
        doc.text(formatPdfMoney(unitPrice), cols.rate.x + cols.rate.w - 2, startTextY, {
            align: 'right',
        });

        doc.setFont('helvetica', 'bold');
        doc.setTextColor(37, 99, 235);
        doc.text(`${gstRate}%`, cols.gst.x + cols.gst.w / 2, startTextY, { align: 'center' });

        doc.setFont('helvetica', 'bold');
        doc.setTextColor(15, 23, 42);
        doc.text(formatPdfMoney(lineFinal), cols.amount.x + cols.amount.w - 2, startTextY, {
            align: 'right',
        });

        currentY += rowHeight;
    });

    // Ensure enough room for totals & terms card
    if (currentY + 58 > pageHeight - 20) {
        doc.addPage();
        currentY = drawHeader(false);
    }

    currentY += 6;

    // Left: Notes & Terms; Right: Totals Breakdown
    const leftWidth = 96;
    const rightX = marginX + leftWidth + 6;
    const rightWidth = contentWidth - leftWidth - 6;

    // Totals box
    const rows: Array<{ label: string; value: string; bold?: boolean; highlight?: boolean }> = [
        { label: 'Subtotal (Before GST)', value: formatPdfMoney(totals.subtotal) },
    ];
    if (totals.discount_amount > 0) {
        rows.push({ label: 'Discount', value: `- ${formatPdfMoney(totals.discount_amount)}` });
        rows.push({ label: 'Taxable Amount', value: formatPdfMoney(totals.taxable_subtotal) });
    }
    if (totals.gst_5_total > 0) {
        rows.push({ label: 'GST @ 5%', value: formatPdfMoney(totals.gst_5_total) });
    }
    if (totals.gst_18_total > 0) {
        rows.push({ label: 'GST @ 18%', value: formatPdfMoney(totals.gst_18_total) });
    }
    if (totals.gst_5_total === 0 && totals.gst_18_total === 0) {
        rows.push({ label: 'Total GST', value: formatPdfMoney(totals.total_gst) });
    }

    const summaryHeight = rows.length * 6 + 14;
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(rightX, currentY, rightWidth, summaryHeight, 2, 2, 'FD');

    let sumY = currentY + 6;
    rows.forEach(r => {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(71, 85, 105);
        doc.text(r.label, rightX + 4, sumY);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(15, 23, 42);
        doc.text(r.value, rightX + rightWidth - 4, sumY, { align: 'right' });
        sumY += 6;
    });

    doc.setFillColor(15, 23, 42);
    doc.roundedRect(rightX, sumY - 1, rightWidth, 11, 2, 2, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(255, 255, 255);
    doc.text('GRAND TOTAL', rightX + 4, sumY + 6);
    doc.text(formatPdfMoney(totals.grand_total), rightX + rightWidth - 4, sumY + 6, {
        align: 'right',
    });

    // Terms & Notes on the left
    let noteY = currentY + 4;
    if (quotation.notes?.trim()) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(15, 23, 42);
        doc.text('NOTES', marginX, noteY);
        noteY += 4;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.8);
        doc.setTextColor(71, 85, 105);
        const noteLines = doc.splitTextToSize(quotation.notes.trim(), leftWidth) as string[];
        doc.text(noteLines, marginX, noteY);
        noteY += noteLines.length * 3.8 + 4;
    }

    if (quotation.terms?.trim()) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(15, 23, 42);
        doc.text('TERMS & CONDITIONS', marginX, noteY);
        noteY += 4;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(71, 85, 105);
        const termLines = doc.splitTextToSize(quotation.terms.trim(), leftWidth) as string[];
        doc.text(termLines, marginX, noteY);
    }

    const pageCount = doc.getNumberOfPages();
    for (let p = 1; p <= pageCount; p += 1) {
        doc.setPage(p);
        doc.setDrawColor(203, 213, 225);
        doc.line(marginX, pageHeight - 15, pageWidth - marginX, pageHeight - 15);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139);
        doc.text('Rajesh Engineering Works — Machine & Accessories Quotation', marginX, pageHeight - 10);
        doc.text(`Page ${p} of ${pageCount}`, pageWidth - marginX, pageHeight - 10, {
            align: 'right',
        });
    }

    return {
        doc,
        filename: buildQuotationPdfFilename(quotation),
    };
}

export function exportQuotationPdf(quotation: QuotationRecord): string {
    const { doc, filename } = buildQuotationPdfDoc(quotation);
    doc.save(filename);
    return filename;
}

export async function shareQuotationToWhatsApp(
    quotation: QuotationRecord
): Promise<SharePdfResult> {
    const { doc, filename } = buildQuotationPdfDoc(quotation);
    const totals = calculateQuotationTotals(quotation.items, quotation.discount_amount);
    const customer = quotation.customer_name || 'Customer';
    const message =
        `Hello ${customer}, please find attached your Quotation ${quotation.quote_no || ''} from Rajesh Engineering Works. ` +
        `Total Amount: ₹${Math.round(totals.grand_total).toLocaleString('en-IN')} (Incl. GST).`;

    const whatsappUrl = buildWhatsAppChatUrl(message, quotation.customer_phone);

    return shareOrDownloadJsPdf({
        doc,
        filename,
        title: `Quotation ${quotation.quote_no || ''} - ${customer}`,
        text: message,
        whatsappUrl,
    });
}
