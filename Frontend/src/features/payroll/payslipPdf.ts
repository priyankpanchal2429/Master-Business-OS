import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { PayslipRecord } from './types';
import {
    buildWhatsAppChatUrl,
    SharePdfResult,
    shareOrDownloadJsPdf
} from '../../utils/whatsappPdfShare';

/**
 * Produces a clean safe .pdf filename for an individual employee payslip.
 */
export function buildPayslipPdfFilename(printFileName: string): string {
    const sanitized = Array.from(printFileName || 'Payslip')
        .map((ch) => (ch.charCodeAt(0) < 32 ? '_' : ch))
        .join('');
    const cleaned = sanitized
        .replace(/[<>:"/\\|?*]+/g, '_')
        .replace(/\s+/g, ' ')
        .trim();
    const base = cleaned || 'Payslip';
    return base.toLowerCase().endsWith('.pdf') ? base : `${base}.pdf`;
}

/**
 * Formats the WhatsApp pre-filled caption for an individual employee's payslip.
 */
export function buildPayslipWhatsAppMessage(
    record: Pick<PayslipRecord, 'first_name' | 'last_name'>,
    periodLabel: string,
    netPay: number
): string {
    const cleanName = `${record.first_name || ''} ${record.last_name || ''}`.trim() || 'Team Member';
    const amount = Math.round(Math.abs(netPay) < 0.01 ? 0 : netPay).toLocaleString('en-IN');
    return `Hello ${cleanName}, please find attached your payslip for ${periodLabel}. Net Pay: ₹${amount}.`;
}

/**
 * Normalizes a cloned document inside html2canvas so screen zoom and dark mode
 * never alter the A4/A5 white print design of the payslip cards.
 */
function prepareClonedDocumentForPrint(clonedDoc: Document): void {
    clonedDoc.documentElement.classList.remove('dark');
    clonedDoc.documentElement.style.colorScheme = 'only light';

    const wrapper = clonedDoc.getElementById('pages-wrapper');
    if (wrapper) {
        wrapper.style.zoom = '1';
    }

    const page1 = clonedDoc.getElementById('payslip-card');
    if (page1) {
        page1.style.boxShadow = 'none';
        page1.style.backgroundColor = '#ffffff';
    }

    const page2 = clonedDoc.getElementById('earnings-report-card');
    if (page2) {
        page2.style.boxShadow = 'none';
        page2.style.backgroundColor = '#ffffff';
    }
}

async function captureElementAsJpeg(element: HTMLElement): Promise<string> {
    const canvas = await html2canvas(element, {
        backgroundColor: '#ffffff',
        scale: 2,
        useCORS: true,
        logging: false,
        onclone: prepareClonedDocumentForPrint
    });
    return canvas.toDataURL('image/jpeg', 0.94);
}

/**
 * Renders the currently mounted individual payslip (#payslip-card and optional #earnings-report-card)
 * into an A4 Portrait PDF preserving its exact print formatting.
 */
export async function generatePayslipPdfDoc(options?: {
    page1El?: HTMLElement | null;
    page2El?: HTMLElement | null;
}): Promise<jsPDF> {
    const page1El =
        options?.page1El ?? (typeof document !== 'undefined' ? document.getElementById('payslip-card') : null);
    const page2El =
        options?.page2El ??
        (typeof document !== 'undefined' ? document.getElementById('earnings-report-card') : null);

    if (!page1El) {
        throw new Error('Unable to locate payslip preview to generate PDF.');
    }

    const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
    });

    const page1Img = await captureElementAsJpeg(page1El);
    const a4Width = doc.internal.pageSize.getWidth(); // 210mm
    const a4Height = doc.internal.pageSize.getHeight(); // 297mm
    doc.addImage(page1Img, 'JPEG', 0, 0, a4Width, a4Height);

    if (page2El) {
        const page2Img = await captureElementAsJpeg(page2El);
        doc.addPage([210, 148], 'landscape');
        const p2Width = doc.internal.pageSize.getWidth(); // 210mm
        const p2Height = doc.internal.pageSize.getHeight(); // 148mm
        doc.addImage(page2Img, 'JPEG', 0, 0, p2Width, p2Height);
    }

    return doc;
}

export interface SharePayslipPdfParams {
    record: PayslipRecord;
    periodLabel: string;
    printFileName: string;
    netPay: number;
}

/**
 * Generates an individual employee's payslip PDF and shares it via WhatsApp/OS share sheet
 * (or downloads and opens WhatsApp chat cleanly on desktop fallback).
 */
export async function shareOrDownloadPayslipPdf({
    record,
    periodLabel,
    printFileName,
    netPay
}: SharePayslipPdfParams): Promise<SharePdfResult> {
    const doc = await generatePayslipPdfDoc();
    const filename = buildPayslipPdfFilename(printFileName);
    const message = buildPayslipWhatsAppMessage(record, periodLabel, netPay);
    const whatsappUrl = buildWhatsAppChatUrl(message, record.mobile_number);
    const fullName = `${record.first_name || ''} ${record.last_name || ''}`.trim() || 'Employee';

    return await shareOrDownloadJsPdf({
        doc,
        filename,
        title: `Payslip - ${fullName}`,
        text: message,
        whatsappUrl
    });
}
