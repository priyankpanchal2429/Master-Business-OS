import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
    buildWhatsAppChatUrl,
    normalizeIndianPhoneForWhatsApp,
    shareOrDownloadJsPdf
} from '../../../utils/whatsappPdfShare';
import {
    buildPayslipPdfFilename,
    buildPayslipWhatsAppMessage,
    generatePayslipPdfDoc
} from '../payslipPdf';

describe('Individual Payslip PDF & WhatsApp Share', () => {
    const originalNavigator = globalThis.navigator;

    beforeEach(() => {
        vi.restoreAllMocks();
    });

    afterEach(() => {
        Object.defineProperty(globalThis, 'navigator', {
            value: originalNavigator,
            configurable: true
        });
    });

    it('sanitizes payslip filename and avoids duplicate .pdf extensions', () => {
        expect(buildPayslipPdfFilename('01 - Hitesh Halapati - Nov Week 1-2')).toBe(
            '01 - Hitesh Halapati - Nov Week 1-2.pdf'
        );
        expect(buildPayslipPdfFilename('01 / Test: Name?.pdf')).toBe('01 _ Test_ Name_.pdf');
        expect(buildPayslipPdfFilename('')).toBe('Payslip.pdf');
    });

    it('builds individual employee WhatsApp caption and normalizes phone numbers', () => {
        const message = buildPayslipWhatsAppMessage(
            { first_name: 'Hitesh', last_name: 'Halapati' },
            'Nov 2026 • Week 3-4',
            14250.4
        );
        expect(message).toContain('Hitesh Halapati');
        expect(message).toContain('Nov 2026 • Week 3-4');
        expect(message).toContain('₹14,250');

        expect(normalizeIndianPhoneForWhatsApp('9876543210')).toBe('919876543210');
        expect(normalizeIndianPhoneForWhatsApp('09876543210')).toBe('919876543210');
        expect(buildWhatsAppChatUrl(message, '9876543210')).toContain('https://wa.me/919876543210?text=');
        expect(buildWhatsAppChatUrl(message, '')).toContain('https://wa.me/?text=');
    });

    it('shares actual PDF File via navigator.share when supported without downloading', async () => {
        const shareMock = vi.fn().mockResolvedValue(undefined);
        const canShareMock = vi.fn().mockReturnValue(true);
        Object.defineProperty(globalThis, 'navigator', {
            value: { share: shareMock, canShare: canShareMock },
            configurable: true
        });

        const saveSpy = vi.fn();
        const mockDoc = {
            output: vi.fn().mockReturnValue(new Blob(['pdf-bytes'], { type: 'application/pdf' })),
            save: saveSpy
        } as any;

        const result = await shareOrDownloadJsPdf({
            doc: mockDoc,
            filename: 'Payslip_Hitesh.pdf',
            title: 'Payslip - Hitesh',
            text: 'Hello Hitesh',
            whatsappUrl: 'https://wa.me/919876543210'
        });

        expect(result.mode).toBe('shared');
        expect(canShareMock).toHaveBeenCalledTimes(1);
        expect(shareMock).toHaveBeenCalledWith(
            expect.objectContaining({
                title: 'Payslip - Hitesh',
                text: 'Hello Hitesh',
                files: [expect.any(File)]
            })
        );
        const sharedFile = shareMock.mock.calls[0][0].files[0] as File;
        expect(sharedFile.name).toBe('Payslip_Hitesh.pdf');
        expect(sharedFile.type).toBe('application/pdf');
        expect(saveSpy).not.toHaveBeenCalled();
    });

    it('returns cancelled without downloading when user dismisses native share sheet', async () => {
        const abortErr = Object.assign(new Error('Share cancelled'), { name: 'AbortError' });
        Object.defineProperty(globalThis, 'navigator', {
            value: {
                share: vi.fn().mockRejectedValue(abortErr),
                canShare: vi.fn().mockReturnValue(true)
            },
            configurable: true
        });

        const saveSpy = vi.fn();
        const mockDoc = {
            output: vi.fn().mockReturnValue(new Blob(['pdf-bytes'], { type: 'application/pdf' })),
            save: saveSpy
        } as any;

        const result = await shareOrDownloadJsPdf({
            doc: mockDoc,
            filename: 'Payslip_Hitesh.pdf',
            title: 'Payslip - Hitesh',
            text: 'Hello Hitesh',
            whatsappUrl: 'https://wa.me/919876543210'
        });

        expect(result.mode).toBe('cancelled');
        expect(saveSpy).not.toHaveBeenCalled();
    });

    it('downloads PDF automatically when file Web Share is unsupported (desktop fallback)', async () => {
        Object.defineProperty(globalThis, 'navigator', {
            value: {},
            configurable: true
        });

        const saveSpy = vi.fn();
        const mockDoc = {
            output: vi.fn(),
            save: saveSpy
        } as any;

        const result = await shareOrDownloadJsPdf({
            doc: mockDoc,
            filename: 'Payslip_Hitesh.pdf',
            title: 'Payslip - Hitesh',
            text: 'Hello Hitesh',
            whatsappUrl: 'https://wa.me/919876543210'
        });

        expect(result.mode).toBe('downloaded');
        expect(saveSpy).toHaveBeenCalledWith('Payslip_Hitesh.pdf');
    });

    it('throws a clear error when payslip DOM preview is missing', async () => {
        await expect(generatePayslipPdfDoc({ page1El: null, page2El: null })).rejects.toThrow(
            /Unable to locate payslip preview/
        );
    });
});
