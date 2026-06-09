import React from 'react';
import './PrintStyles.css';
import { ICustomerPartsSheet } from '../../services/customerParts.service';

interface Props {
    sheet: ICustomerPartsSheet;
    onClose: () => void;
}

export const CustomerPartsPrintView: React.FC<Props> = ({ sheet, onClose }) => {
    return (
        <div className="fixed inset-0 z-50 bg-slate-900/90 flex flex-col overflow-y-auto">
            {/* Top Bar for Actions (Not Printed) */}
            <div className="sticky top-0 z-10 bg-slate-800 p-4 flex justify-between items-center border-b border-white/10 no-print">
                <div className="flex gap-4">
                    <button 
                        onClick={() => window.print()}
                        className="bg-blue-600 hover:bg-blue-500 text-white px-6 py-2 rounded-lg font-bold"
                    >
                        Print / Save as PDF
                    </button>
                    <button 
                        onClick={onClose}
                        className="bg-slate-700 hover:bg-slate-600 text-white px-6 py-2 rounded-lg font-bold"
                    >
                        Close
                    </button>
                </div>
                <div className="text-slate-400 text-sm">
                    Ensure background graphics are enabled in print settings and margins are set to default or none.
                </div>
            </div>

            {/* A4 Sheet Container */}
            <div className="flex-1 p-8">
                <div id="printable-a4-sheet" className="a4-screen-preview mx-auto bg-white text-slate-900 font-sans">
                    {/* Header */}
                    <div className="border-b-2 border-slate-800 pb-6 mb-6">
                        <div className="flex justify-between items-start">
                            <div>
                                <h1 className="text-3xl font-black text-slate-900 uppercase tracking-tight">Customer Parts List</h1>
                                <p className="text-slate-500 mt-1 font-mono text-sm">Reference ID: {sheet._id || 'DRAFT'}</p>
                            </div>
                            <div className="text-right">
                                <p className="font-bold text-slate-800 text-lg">{new Date().toLocaleDateString()}</p>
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
        </div>
    );
};
