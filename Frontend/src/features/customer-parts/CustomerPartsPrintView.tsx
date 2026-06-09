import React, { useMemo } from 'react';
import './PrintStyles.css';
import { ICustomerPartsSheet, ISelectedPart } from '../../services/customerParts.service';
import { Icons } from '../../components/Icons';

interface Props {
    sheet: ICustomerPartsSheet;
    onClose: () => void;
}

export const CustomerPartsPrintView: React.FC<Props> = ({ sheet, onClose }) => {
    
    // Group parts by machine and model
    const machineGroups = useMemo(() => {
        const groups: Record<string, { machineName: string; modelName: string; parts: ISelectedPart[] }> = {};
        
        if (!sheet.parts || sheet.parts.length === 0) {
            return [];
        }

        sheet.parts.forEach(p => {
            const mId = p.machine_id || sheet.machine_id?._id || sheet.machine_id || 'unknown_machine';
            const moId = p.model_id || sheet.model_id?._id || sheet.model_id || 'unknown_model';
            const key = `${mId}_${moId}`;

            if (!groups[key]) {
                const machName = p.machine_name || sheet.machine_id?.name || 'Unknown Machine';
                const modName = p.model_name || sheet.model_id?.model_number || 'Unknown Model';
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

    const handleWhatsApp = () => {
        let text = `*Customer Parts List*\n`;
        text += `*Customer:* ${sheet.customer_name}\n\n`;
        
        machineGroups.forEach((group, gIdx) => {
            text += `*Machine:* ${group.machineName} (Model: ${group.modelName})\n`;
            group.parts.forEach((p, idx) => {
                text += `${idx + 1}. ${p.part_name} - ${p.quantity} qty`;
                if (p.manual_size) text += ` (${p.manual_size})`;
                text += `\n`;
            });
            if (gIdx < machineGroups.length - 1) text += `\n`;
        });
        
        const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
        window.open(url, '_blank');
    };

    const handleDownload = () => {
        const originalTitle = document.title;
        const filename = `Parts_Sheet_${sheet.customer_name.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.pdf`;
        document.title = filename;
        window.print();
        
        setTimeout(() => {
            document.title = originalTitle;
        }, 1000);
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
                        <div className="mb-8 bg-slate-50 p-6 rounded-lg border border-slate-200">
                            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-4 border-b border-slate-200 pb-2">Customer Details</h3>
                            <div className="grid grid-cols-2 gap-4 text-sm">
                                <p><span className="font-semibold text-slate-700 inline-block w-24">Name:</span> <span className="font-bold text-slate-900">{sheet.customer_name}</span></p>
                                <p><span className="font-semibold text-slate-700 inline-block w-24">Contact:</span> <span className="text-slate-800">{sheet.contact_person || 'N/A'}</span></p>
                                <p><span className="font-semibold text-slate-700 inline-block w-24">Phone:</span> <span className="text-slate-800">{sheet.phone_number || 'N/A'}</span></p>
                                <p><span className="font-semibold text-slate-700 inline-block w-24">Location:</span> <span className="text-slate-800">{sheet.location_name || 'N/A'}</span></p>
                            </div>
                        </div>

                        {/* Parts Tables grouped by Machine */}
                        {machineGroups.length === 0 ? (
                            <div className="text-center py-12 text-slate-500 border border-slate-300 rounded-lg">
                                No parts selected for this sheet.
                            </div>
                        ) : (
                            <div className="space-y-8">
                                {machineGroups.map((group, gIdx) => (
                                    <div key={gIdx}>
                                        <div className="bg-slate-800 text-white px-4 py-2 rounded-t-lg flex justify-between items-center">
                                            <h3 className="text-sm font-bold uppercase tracking-wider">
                                                Machine: <span className="text-indigo-300">{group.machineName}</span>
                                            </h3>
                                            <p className="text-xs font-medium text-slate-300">
                                                Model: <span className="text-white">{group.modelName}</span>
                                            </p>
                                        </div>
                                        <table className="w-full text-sm text-left">
                                            <thead className="bg-slate-100 text-slate-700 uppercase text-[10px] font-bold">
                                                <tr>
                                                    <th className="px-4 py-2 border border-slate-300 w-12 text-center">#</th>
                                                    <th className="px-4 py-2 border border-slate-300">Part Name</th>
                                                    <th className="px-4 py-2 border border-slate-300 w-32">Size/Spec</th>
                                                    <th className="px-4 py-2 border border-slate-300 w-20 text-center">Qty</th>
                                                    <th className="px-4 py-2 border border-slate-300 w-48">Notes</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {group.parts.map((part, index) => (
                                                    <tr key={index} className="border-b border-slate-200">
                                                        <td className="px-4 py-2 border border-slate-300 text-center font-mono text-slate-500 text-xs">{index + 1}</td>
                                                        <td className="px-4 py-2 border border-slate-300 font-bold text-slate-800">{part.part_name}</td>
                                                        <td className="px-4 py-2 border border-slate-300 text-slate-600">{part.manual_size || '-'}</td>
                                                        <td className="px-4 py-2 border border-slate-300 text-center font-bold text-slate-900">{part.quantity}</td>
                                                        <td className="px-4 py-2 border border-slate-300 text-slate-600 text-xs">{part.notes || ''}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                ))}
                            </div>
                        )}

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
                            className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 px-5 py-2.5 rounded-xl font-bold transition-colors border border-indigo-500/20"
                        >
                            <Icons.Download className="w-4 h-4" />
                            Download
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
