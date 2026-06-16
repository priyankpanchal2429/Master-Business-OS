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
            const mId = (p.machine_id || sheet.machine_id?._id || sheet.machine_id || 'unknown_machine').toString();
            const moId = (p.model_id || sheet.model_id?._id || sheet.model_id || 'unknown_model').toString();
            const key = `${mId}_${moId}`;

            if (!groups[key]) {
                const machName = p.machine_name || 
                    (sheet.machine_id && mId === (sheet.machine_id._id || sheet.machine_id).toString() ? sheet.machine_id.name : '') || 
                    'Unknown Machine';
                const modName = p.model_name || 
                    (sheet.model_id && moId === (sheet.model_id._id || sheet.model_id).toString() ? sheet.model_id.model_number : '') || 
                    'Unknown Model';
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
                    <div id="printable-a4-sheet" className="a4-screen-preview shrink-0 bg-white font-sans" style={{ fontFamily: "'Segoe UI', Arial, sans-serif" }}>

                        {/* ── TOP HEADER BAND ── */}
                        <div style={{ borderBottom: '3px solid #111', paddingBottom: '12px', marginBottom: '16px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                {/* Left: Title */}
                                <div>
                                    <h1 style={{ margin: 0, fontSize: '22px', fontWeight: 900, color: '#000', letterSpacing: '-0.5px', textTransform: 'uppercase' }}>
                                        Customer Parts List
                                    </h1>
                                    <p style={{ margin: '3px 0 0', fontSize: '11px', color: '#444', fontWeight: 500 }}>
                                        Official Parts Reference Sheet
                                    </p>
                                </div>
                                {/* Right: Date + Doc info */}
                                <div style={{ textAlign: 'right' }}>
                                    <p style={{ margin: 0, fontSize: '11px', fontWeight: 700, color: '#000' }}>
                                        Date: {new Date(sheet.createdAt || Date.now()).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                                    </p>
                                    <p style={{ margin: '3px 0 0', fontSize: '10px', color: '#555' }}>
                                        Total Parts: <strong style={{ color: '#000' }}>{sheet.parts?.length || 0}</strong>
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* ── CUSTOMER INFO GRID ── */}
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 0, border: '1.5px solid #ccc', borderRadius: '6px', overflow: 'hidden', marginBottom: '20px' }}>
                            {[
                                { label: 'Customer', value: sheet.customer_name },
                                { label: 'Contact Person', value: sheet.contact_person || '—' },
                                { label: 'Phone', value: sheet.phone_number || '—' },
                                { label: 'Location / Site', value: sheet.location_name || '—' },
                            ].map((item, i) => (
                                <div key={i} style={{ padding: '10px 12px', borderRight: i < 3 ? '1px solid #ddd' : 'none', backgroundColor: i % 2 === 0 ? '#f9f9f9' : '#fff' }}>
                                    <p style={{ margin: 0, fontSize: '8.5px', fontWeight: 700, color: '#666', textTransform: 'uppercase', letterSpacing: '0.6px' }}>{item.label}</p>
                                    <p style={{ margin: '4px 0 0', fontSize: '12px', fontWeight: 700, color: '#000' }}>{item.value}</p>
                                </div>
                            ))}
                        </div>

                        {/* ── PARTS TABLES (grouped by machine) ── */}
                        {machineGroups.length === 0 ? (
                            <div style={{ textAlign: 'center', padding: '40px', border: '1.5px dashed #ccc', borderRadius: '6px', color: '#666' }}>
                                No parts selected for this sheet.
                            </div>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                                {machineGroups.map((group, gIdx) => (
                                    <div key={gIdx} style={{ border: '1.5px solid #ccc', borderRadius: '6px', overflow: 'hidden', pageBreakInside: 'avoid' }}>

                                        {/* Machine Header */}
                                        <div style={{ backgroundColor: '#111', padding: '8px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                                <span style={{ fontSize: '9px', fontWeight: 700, color: '#aaa', textTransform: 'uppercase', letterSpacing: '0.8px' }}>Machine</span>
                                                <span style={{ fontSize: '13px', fontWeight: 800, color: '#fff' }}>{group.machineName}</span>
                                            </div>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                <span style={{ fontSize: '9px', fontWeight: 700, color: '#aaa', textTransform: 'uppercase', letterSpacing: '0.8px' }}>Model</span>
                                                <span style={{ fontSize: '12px', fontWeight: 700, color: '#fff' }}>{group.modelName}</span>
                                                <span style={{ marginLeft: '10px', fontSize: '9px', fontWeight: 600, color: '#ccc', backgroundColor: '#333', padding: '2px 8px', borderRadius: '20px' }}>
                                                    {group.parts.length} {group.parts.length === 1 ? 'part' : 'parts'}
                                                </span>
                                            </div>
                                        </div>

                                        {/* Parts Table */}
                                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px' }}>
                                            <thead>
                                                <tr style={{ backgroundColor: '#f4f4f4', borderBottom: '1.5px solid #ddd' }}>
                                                    <th style={{ padding: '7px 10px', textAlign: 'center', fontWeight: 700, color: '#000', fontSize: '9.5px', textTransform: 'uppercase', letterSpacing: '0.5px', width: '36px', borderRight: '1px solid #ddd' }}>#</th>
                                                    <th style={{ padding: '7px 12px', textAlign: 'left', fontWeight: 700, color: '#000', fontSize: '9.5px', textTransform: 'uppercase', letterSpacing: '0.5px', borderRight: '1px solid #ddd' }}>Part Name</th>
                                                    <th style={{ padding: '7px 12px', textAlign: 'center', fontWeight: 700, color: '#000', fontSize: '9.5px', textTransform: 'uppercase', letterSpacing: '0.5px', width: '80px', borderRight: '1px solid #ddd' }}>Size / Spec</th>
                                                    <th style={{ padding: '7px 12px', textAlign: 'center', fontWeight: 700, color: '#000', fontSize: '9.5px', textTransform: 'uppercase', letterSpacing: '0.5px', width: '50px', borderRight: '1px solid #ddd' }}>Qty</th>
                                                    <th style={{ padding: '7px 12px', textAlign: 'left', fontWeight: 700, color: '#000', fontSize: '9.5px', textTransform: 'uppercase', letterSpacing: '0.5px', width: '120px' }}>Notes</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {group.parts.map((part, index) => (
                                                    <tr key={index} style={{ borderBottom: '1px solid #eee', backgroundColor: index % 2 === 0 ? '#fff' : '#fafafa' }}>
                                                        <td style={{ padding: '8px 10px', textAlign: 'center', color: '#888', fontWeight: 600, fontSize: '10px', borderRight: '1px solid #eee' }}>{index + 1}</td>
                                                        <td style={{ padding: '8px 12px', fontWeight: 700, color: '#000', fontSize: '11.5px', borderRight: '1px solid #eee' }}>{part.part_name}</td>
                                                        <td style={{ padding: '8px 12px', textAlign: 'center', color: '#333', fontSize: '11px', borderRight: '1px solid #eee' }}>{part.manual_size || '—'}</td>
                                                        <td style={{ padding: '8px 12px', textAlign: 'center', fontWeight: 800, color: '#000', fontSize: '13px', borderRight: '1px solid #eee' }}>{part.quantity}</td>
                                                        <td style={{ padding: '8px 12px', color: '#555', fontSize: '10.5px' }}>{part.notes || '—'}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                            {/* Totals row */}
                                            <tfoot>
                                                <tr style={{ backgroundColor: '#f4f4f4', borderTop: '1.5px solid #ccc' }}>
                                                    <td colSpan={3} style={{ padding: '6px 12px', textAlign: 'right', fontSize: '9.5px', fontWeight: 700, color: '#555', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Total Quantity</td>
                                                    <td style={{ padding: '6px 12px', textAlign: 'center', fontWeight: 800, color: '#000', fontSize: '13px', borderLeft: '1px solid #ddd', borderRight: '1px solid #ddd' }}>
                                                        {group.parts.reduce((s, p) => s + (p.quantity || 0), 0)}
                                                    </td>
                                                    <td style={{ padding: '6px 12px' }}></td>
                                                </tr>
                                            </tfoot>
                                        </table>
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* ── FOOTER ── */}
                        <div style={{ marginTop: '24px', paddingTop: '10px', borderTop: '1px solid #ddd', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <p style={{ margin: 0, fontSize: '9px', color: '#999' }}>Generated by Master Business OS</p>
                            <p style={{ margin: 0, fontSize: '9px', color: '#999' }}>
                                {sheet.customer_name} — {new Date(sheet.createdAt || Date.now()).toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' })}
                            </p>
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
