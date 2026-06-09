import React, { useState } from 'react';
import './PrintStyles.css';
import { ICustomerPartsSheet } from '../../services/customerParts.service';
import { Icons } from '../../components/Icons';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';

interface Props {
    sheet: ICustomerPartsSheet;
    onClose: () => void;
}

export const CustomerPartsPrintView: React.FC<Props> = ({ sheet, onClose }) => {
    const handleWhatsApp = () => {
        let text = `*Customer Parts List*\n`;
        text += `*Customer:* ${sheet.customer_name}\n`;
        if (sheet.machine_id?.name) {
            text += `*Machine:* ${sheet.machine_id.name}\n`;
        }
        text += `\n*Parts Required:*\n`;
        sheet.parts.forEach((p, idx) => {
            text += `${idx + 1}. ${p.part_name} - ${p.quantity} qty`;
            if (p.manual_size) text += ` (${p.manual_size})`;
            text += `\n`;
        });
        
        const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
        window.open(url, '_blank');
    };

    const [isDownloading, setIsDownloading] = useState(false);

    const handleDownload = async () => {
        const element = document.getElementById('printable-a4-sheet');
        if (!element) return;
        
        try {
            setIsDownloading(true);
            const canvas = await html2canvas(element, {
                scale: 2,
                useCORS: true,
                logging: false,
                backgroundColor: '#ffffff'
            });
            
            const imgData = canvas.toDataURL('image/jpeg', 1.0);
            
            const pdf = new jsPDF({
                orientation: 'portrait',
                unit: 'mm',
                format: 'a4'
            });
            
            const pdfWidth = pdf.internal.pageSize.getWidth();
            const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
            
            pdf.addImage(imgData, 'JPEG', 0, 0, pdfWidth, pdfHeight);
            
            const filename = `Parts_Sheet_${sheet.customer_name.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.pdf`;
            pdf.save(filename);
        } catch (error) {
            console.error('Error generating PDF:', error);
            alert('Failed to generate PDF. Please try using the Print button instead.');
        } finally {
            setIsDownloading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 sm:p-8 print:bg-white print:p-0">
            {/* Modal Box */}
            <div className="bg-slate-900 w-full max-w-5xl h-[90vh] rounded-2xl shadow-2xl flex flex-col border border-white/10 print:border-none print:shadow-none print:h-auto print:rounded-none">
                
                {/* Header (Not Printed) */}
                <div className="px-6 py-4 border-b border-white/10 bg-slate-800/80 flex justify-between items-center no-print">
                    <div>
                        <h2 className="text-lg font-bold text-white flex items-center gap-2">
                            <Icons.List className="w-5 h-5 text-indigo-400" />
                            Parts Sheet Preview
                        </h2>
                        <p className="text-xs text-slate-400 mt-0.5">Reference: {sheet._id || 'DRAFT'}</p>
                    </div>
                    <button 
                        onClick={onClose}
                        className="p-2 text-slate-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
                        title="Close"
                    >
                        <Icons.X className="w-5 h-5" />
                    </button>
                </div>

                {/* Body with A4 Sheet */}
                <div className="flex-1 overflow-y-auto bg-slate-950/50 p-4 sm:p-8 flex justify-center custom-scrollbar print:p-0 print:bg-white print:overflow-visible">
                    {/* A4 Sheet Container */}
                    <div id="printable-a4-sheet" className="a4-screen-preview shrink-0 bg-white text-slate-900 font-sans shadow-xl border border-slate-200">
                        {/* Header */}
                        <div className="border-b-2 border-slate-800 pb-6 mb-6">
                            <div className="flex justify-between items-start">
                                <div>
                                    <h1 className="text-3xl font-black text-slate-900 uppercase tracking-tight">Customer Parts List</h1>
                                    <p className="text-slate-500 mt-1 font-mono text-sm">Reference ID: {sheet._id || 'DRAFT'}</p>
                                </div>
                                <div className="text-right">
                                    <p className="font-bold text-slate-800 text-lg">{new Date(sheet.createdAt || Date.now()).toLocaleDateString()}</p>
                                </div>
                            </div>
                        </div>

                        {/* Customer Info */}
                        <div className="grid grid-cols-2 gap-8 mb-8 bg-slate-50 p-6 rounded-lg border border-slate-200">
                            <div>
                                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-4 border-b border-slate-200 pb-2">Customer Details</h3>
                                <div className="space-y-2 text-sm">
                                    <p><span className="font-semibold text-slate-700 inline-block w-24">Name:</span> <span className="font-bold text-slate-900">{sheet.customer_name}</span></p>
                                    <p><span className="font-semibold text-slate-700 inline-block w-24">Contact:</span> <span className="text-slate-800">{sheet.contact_person || 'N/A'}</span></p>
                                    <p><span className="font-semibold text-slate-700 inline-block w-24">Phone:</span> <span className="text-slate-800">{sheet.phone_number || 'N/A'}</span></p>
                                    <p><span className="font-semibold text-slate-700 inline-block w-24">Location:</span> <span className="text-slate-800">{sheet.location_name || 'N/A'}</span></p>
                                </div>
                            </div>
                            <div>
                                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-4 border-b border-slate-200 pb-2">Machine Reference</h3>
                                <div className="space-y-2 text-sm">
                                    <p><span className="font-semibold text-slate-700 inline-block w-24">Machine:</span> <span className="font-bold text-slate-900">{sheet.machine_id?.name || 'Unknown'}</span></p>
                                    <p><span className="font-semibold text-slate-700 inline-block w-24">Model:</span> <span className="font-bold text-slate-900">{sheet.model_id?.model_number || 'Unknown'}</span></p>
                                </div>
                            </div>
                        </div>

                        {/* Parts Table */}
                        <div>
                            <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-4 border-b-2 border-slate-800 pb-2">Required Parts</h3>
                            <table className="w-full text-sm text-left">
                                <thead className="bg-slate-100 text-slate-700 uppercase text-xs">
                                    <tr>
                                        <th className="px-4 py-3 border border-slate-300 w-16 text-center">#</th>
                                        <th className="px-4 py-3 border border-slate-300">Part Name</th>
                                        <th className="px-4 py-3 border border-slate-300 w-32">Size/Spec</th>
                                        <th className="px-4 py-3 border border-slate-300 w-24 text-center">Qty</th>
                                        <th className="px-4 py-3 border border-slate-300 w-48">Notes</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {sheet.parts.map((part, index) => (
                                        <tr key={index} className="border-b border-slate-200">
                                            <td className="px-4 py-3 border border-slate-300 text-center font-mono text-slate-500">{index + 1}</td>
                                            <td className="px-4 py-3 border border-slate-300 font-bold text-slate-800">{part.part_name}</td>
                                            <td className="px-4 py-3 border border-slate-300 text-slate-600">{part.manual_size || '-'}</td>
                                            <td className="px-4 py-3 border border-slate-300 text-center font-bold text-slate-900">{part.quantity}</td>
                                            <td className="px-4 py-3 border border-slate-300 text-slate-600 text-xs">{part.notes || ''}</td>
                                        </tr>
                                    ))}
                                    {sheet.parts.length === 0 && (
                                        <tr>
                                            <td colSpan={5} className="px-4 py-8 text-center text-slate-500 border border-slate-300">No parts selected for this sheet.</td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {/* Footer / Signatures */}
                        <div className="mt-24 grid grid-cols-2 gap-16 pt-8 border-t border-slate-200">
                            <div className="text-center">
                                <div className="border-b border-slate-400 w-48 mx-auto mb-2 h-8"></div>
                                <p className="text-xs font-bold text-slate-500 uppercase">Prepared By</p>
                            </div>
                            <div className="text-center">
                                <div className="border-b border-slate-400 w-48 mx-auto mb-2 h-8"></div>
                                <p className="text-xs font-bold text-slate-500 uppercase">Customer Signature</p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Footer Actions (Not Printed) */}
                <div className="px-6 py-4 border-t border-white/10 bg-slate-800 flex items-center justify-between no-print">
                    <p className="text-xs text-slate-400 hidden sm:block">A4 size • Ensure background graphics are enabled.</p>
                    <div className="flex items-center gap-3 w-full sm:w-auto overflow-x-auto pb-2 sm:pb-0 hide-scrollbar">
                        <button 
                            onClick={handleWhatsApp}
                            className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-[#25D366]/10 hover:bg-[#25D366]/20 text-[#25D366] px-5 py-2.5 rounded-xl font-bold transition-colors border border-[#25D366]/20"
                        >
                            <Icons.MessageCircle className="w-4 h-4" />
                            WhatsApp
                        </button>
                        <button 
                            onClick={handleDownload}
                            disabled={isDownloading}
                            className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-bold transition-all border ${
                                isDownloading 
                                ? 'bg-indigo-500/5 text-indigo-400/50 border-indigo-500/10 cursor-not-allowed'
                                : 'bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 border-indigo-500/20'
                            }`}
                        >
                            {isDownloading ? (
                                <Icons.Loader className="w-4 h-4 animate-spin" />
                            ) : (
                                <Icons.Download className="w-4 h-4" />
                            )}
                            {isDownloading ? 'Generating...' : 'Download'}
                        </button>
                        <button 
                            onClick={() => window.print()}
                            className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-6 py-2.5 rounded-xl font-bold transition-colors shadow-lg shadow-blue-600/20"
                        >
                            <Icons.Printer className="w-4 h-4" />
                            Print
                        </button>
                    </div>
                </div>

            </div>
        </div>
    );
};
