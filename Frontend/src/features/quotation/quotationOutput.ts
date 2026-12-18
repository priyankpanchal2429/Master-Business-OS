import { openWhatsAppChatUrl } from '../../utils/whatsappPdfShare';
import { extractQuotationError } from './quotation.service';
import { calculateQuotationTotals, formatInr, QuotationRecord } from './quotation.types';
import { exportQuotationPdf, shareQuotationToWhatsApp } from './quotationPdf';

export type QuotationToastFn = (
    message: string,
    type?: 'success' | 'error' | 'warning' | 'info'
) => void;

export type QuotationOutputAction = 'save' | 'pdf' | 'whatsapp';

/**
 * Generates and downloads a quotation PDF or shares it via WhatsApp Web Share API,
 * centralizing error extraction and toast feedback across desktop and mobile views.
 */
export async function dispatchQuotationExportAction(
    saved: QuotationRecord,
    action: Exclude<QuotationOutputAction, 'save'>,
    showToast: QuotationToastFn,
    onWhatsAppBusyChange?: (busy: boolean) => void
): Promise<void> {
    if (action === 'pdf') {
        try {
            const filename = exportQuotationPdf(saved);
            showToast(`Saved & downloaded ${filename}`, 'success');
        } catch (error) {
            showToast(extractQuotationError(error, 'Failed to export Quotation PDF'), 'error');
        }
        return;
    }

    onWhatsAppBusyChange?.(true);
    try {
        const result = await shareQuotationToWhatsApp(saved);
        if (result.mode === 'cancelled') return;

        if (result.mode === 'shared') {
            showToast(`Quotation PDF ready in WhatsApp (${result.filename})`, 'success');
            return;
        }

        const opened = openWhatsAppChatUrl(result.whatsappUrl);
        if (opened) {
            showToast(
                `Downloaded ${result.filename} — attach it in the opened WhatsApp chat.`,
                'info'
            );
        } else {
            showToast(
                `Downloaded ${result.filename}. Allow popups if WhatsApp did not open.`,
                'warning'
            );
        }
    } catch (error) {
        showToast(extractQuotationError(error, 'Failed to share Quotation PDF'), 'error');
    } finally {
        onWhatsAppBusyChange?.(false);
    }
}

/**
 * Builds a clean WhatsApp/clipboard-ready plain text breakdown of a quotation.
 */
export function buildQuotationTextSummary(quote: QuotationRecord): string {
    const totals = calculateQuotationTotals(quote.items, quote.discount_amount);
    const lines: string[] = [`RE Quote #${quote.quote_no}`];
    if (quote.customer_name?.trim()) {
        const meta = [quote.customer_name.trim(), quote.customer_location?.trim()]
            .filter(Boolean)
            .join(' · ');
        lines.push(`Party: ${meta}`);
    }
    lines.push('');

    for (const item of quote.items) {
        if (!item.name.trim()) continue;
        const model = item.model_number?.trim() ? `${item.model_number.trim()} · ` : '';
        const lineTotal = (Number(item.qty) || 1) * (Number(item.unit_price) || 0);
        lines.push(
            `${model}${item.name} × ${item.qty} — ₹${formatInr(lineTotal)} (+${item.gst_rate}% GST)`
        );
    }

    lines.push('');
    lines.push(`Subtotal: ₹${formatInr(totals.subtotal)}`);
    if (totals.discount_amount > 0) {
        lines.push(`Discount: -₹${formatInr(totals.discount_amount)}`);
    }
    if (totals.gst_5_total > 0) {
        lines.push(`GST @ 5%: ₹${formatInr(totals.gst_5_total)}`);
    }
    if (totals.gst_18_total > 0) {
        lines.push(`GST @ 18%: ₹${formatInr(totals.gst_18_total)}`);
    }
    lines.push(`Grand Total: ₹${formatInr(totals.grand_total)}`);

    return lines.join('\n');
}
