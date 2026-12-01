import type jsPDF from 'jspdf';

export interface SharePdfOptions {
    doc: jsPDF;
    filename: string;
    title: string;
    text: string;
    whatsappUrl: string;
}

export interface SharePdfResult {
    mode: 'shared' | 'downloaded' | 'cancelled';
    filename: string;
    whatsappUrl: string;
}

/**
 * Normalizes Indian phone numbers to international WhatsApp format (e.g. 9876543210 -> 919876543210).
 */
export function normalizeIndianPhoneForWhatsApp(phone?: string | null): string {
    const digits = (phone || '').replace(/\D+/g, '');
    if (digits.length === 10) return `91${digits}`;
    if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
    if (digits.length >= 11) return digits;
    return '';
}

/**
 * Builds a pre-filled WhatsApp wa.me URL targeting a phone number when provided.
 */
export function buildWhatsAppChatUrl(message: string, phone?: string | null): string {
    const encoded = encodeURIComponent(message);
    const waDigits = normalizeIndianPhoneForWhatsApp(phone);
    return waDigits ? `https://wa.me/${waDigits}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

/**
 * Opens a pre-filled WhatsApp URL safely, returning false if the browser blocked the popup.
 */
export function openWhatsAppChatUrl(whatsappUrl: string): boolean {
    if (typeof window === 'undefined' || typeof window.open !== 'function') {
        return false;
    }
    const opened = window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
    return opened !== null;
}

/**
 * Shares a generated jsPDF document directly as a File attachment via Web Share API when supported,
 * otherwise downloads the PDF cleanly so it can be attached in the opened WhatsApp chat.
 */
export async function shareOrDownloadJsPdf({
    doc,
    filename,
    title,
    text,
    whatsappUrl
}: SharePdfOptions): Promise<SharePdfResult> {
    if (
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function' &&
        typeof File !== 'undefined'
    ) {
        const blob = doc.output('blob');
        const pdfFile = new File([blob], filename, { type: 'application/pdf' });
        const canShareFile =
            typeof navigator.canShare === 'function' ? navigator.canShare({ files: [pdfFile] }) : false;

        if (canShareFile) {
            try {
                await navigator.share({
                    files: [pdfFile],
                    title,
                    text
                });
                return { mode: 'shared', filename, whatsappUrl };
            } catch (err: any) {
                if (err?.name === 'AbortError') {
                    return { mode: 'cancelled', filename, whatsappUrl };
                }
            }
        }
    }

    doc.save(filename);
    return { mode: 'downloaded', filename, whatsappUrl };
}
