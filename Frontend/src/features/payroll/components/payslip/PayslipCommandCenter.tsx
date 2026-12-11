import React, { useState } from 'react';
import { Icons } from '../../../../components/Icons';
import { useToast } from '../../../../components/ui/Toast';
import { openWhatsAppChatUrl } from '../../../../utils/whatsappPdfShare';
import { extractApiErrorMessage } from '../../../dashboard/vehicleInsurance.service';
import { PayslipRecord } from '../../types';

interface PayslipCommandCenterProps {
    record: PayslipRecord;
    periodLabel: string;
    printFileName: string;
    netPay: number;
    onClose: () => void;
}

export const PayslipCommandCenter: React.FC<PayslipCommandCenterProps> = ({
    record,
    periodLabel,
    printFileName,
    netPay,
    onClose,
}) => {
    const { showToast } = useToast();
    const [isSharingWhatsApp, setIsSharingWhatsApp] = useState(false);

    const handleDownloadPdf = () => {
        const originalTitle = document.title;
        document.title = printFileName;
        window.print();
        setTimeout(() => {
            document.title = originalTitle;
        }, 100);
    };

    const handleWhatsAppShare = async () => {
        if (isSharingWhatsApp) return;
        setIsSharingWhatsApp(true);
        try {
            const { shareOrDownloadPayslipPdf } = await import('../../payslipPdf');
            const result = await shareOrDownloadPayslipPdf({
                record,
                periodLabel,
                printFileName,
                netPay,
            });

            if (result.mode === 'shared') {
                showToast(`Shared ${result.filename}`, 'success');
            } else if (result.mode === 'downloaded') {
                const opened = openWhatsAppChatUrl(result.whatsappUrl);
                showToast(
                    opened
                        ? `Downloaded ${result.filename} — attach it in the opened WhatsApp chat`
                        : `Downloaded ${result.filename} — allow popups to open WhatsApp Web`,
                    opened ? 'success' : 'warning'
                );
            }
        } catch (err) {
            console.error('Failed to prepare payslip PDF for WhatsApp:', err);
            showToast(extractApiErrorMessage(err, 'Failed to prepare payslip PDF for WhatsApp'), 'error');
        } finally {
            setIsSharingWhatsApp(false);
        }
    };

    return (
        <div className="no-print sticky top-10 flex flex-col gap-3 animate-in fade-in slide-in-from-right-4 duration-500 z-[210]">
            <div className="flex flex-col gap-3 p-3 bg-white dark:bg-dark-card/90 backdrop-blur-2xl border border-slate-200 dark:border-dark-border rounded-[24px] shadow-xl ring-1 ring-slate-900/5">
                {/* Download PDF */}
                <button
                    onClick={handleDownloadPdf}
                    className="w-12 h-12 flex items-center justify-center bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white rounded-2xl shadow-lg shadow-blue-600/20 transition-all hover:scale-105 active:scale-95 group relative"
                    title="Download PDF"
                >
                    <Icons.Download className="w-5 h-5 group-hover:scale-110 transition-transform" />
                    <span className="absolute left-full ml-3 px-3 py-1.5 bg-white dark:bg-dark-card text-slate-900 dark:text-dark-text text-[10px] font-bold uppercase tracking-widest rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap border border-slate-200 dark:border-dark-border shadow-xl">
                        Download PDF
                    </span>
                </button>

                {/* Divider */}
                <div className="h-px bg-slate-200 dark:bg-dark-border mx-1" />

                {/* WhatsApp */}
                <button
                    onClick={handleWhatsAppShare}
                    disabled={isSharingWhatsApp}
                    className="w-12 h-12 flex items-center justify-center bg-[#25D366] hover:bg-[#22c35e] active:bg-[#1da851] disabled:opacity-70 disabled:cursor-wait text-white rounded-2xl shadow-lg shadow-green-600/20 transition-all hover:scale-105 active:scale-95 group relative"
                    title={isSharingWhatsApp ? 'Preparing PDF...' : 'Send WhatsApp'}
                >
                    {isSharingWhatsApp ? (
                        <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                        <Icons.Whatsapp className="w-5 h-5 group-hover:scale-110 transition-transform" />
                    )}
                    <span className="absolute left-full ml-3 px-3 py-1.5 bg-white dark:bg-dark-card text-slate-900 dark:text-dark-text text-[10px] font-bold uppercase tracking-widest rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap border border-slate-200 dark:border-dark-border shadow-xl">
                        {isSharingWhatsApp ? 'Preparing PDF...' : 'Send WhatsApp'}
                    </span>
                </button>

                {/* Divider */}
                <div className="h-px bg-slate-200 dark:bg-dark-border mx-1" />

                {/* Close */}
                <button
                    onClick={onClose}
                    className="w-12 h-12 flex items-center justify-center bg-slate-50 dark:bg-dark-bg hover:bg-slate-100 dark:hover:bg-dark-hover active:bg-slate-200 text-slate-500 dark:text-dark-muted hover:text-slate-900 dark:hover:text-white rounded-2xl transition-all border border-slate-200 dark:border-dark-border hover:border-slate-300 group relative"
                    title="Close Viewer"
                >
                    <Icons.X className="w-5 h-5" />
                    <span className="absolute left-full ml-3 px-3 py-1.5 bg-white dark:bg-dark-card text-slate-900 dark:text-dark-text text-[10px] font-bold uppercase tracking-widest rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap border border-slate-200 dark:border-dark-border shadow-xl">
                        Close Viewer
                    </span>
                </button>
            </div>

            {/* Net Pay mini badge */}
            <div className="p-2.5 bg-white dark:bg-dark-card backdrop-blur-xl border border-slate-200 dark:border-dark-border rounded-2xl flex flex-col items-center gap-0.5 shadow-sm">
                <span className="text-[8px] font-black text-slate-500 dark:text-dark-muted uppercase tracking-tighter">
                    Net Pay
                </span>
                <span className="text-[11px] font-black text-emerald-600">₹{Math.round(netPay).toLocaleString()}</span>
            </div>
        </div>
    );
};
