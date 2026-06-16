import React, { useMemo } from 'react';
import './PrintStyles.css';
import { ICustomerPartsSheet, ISelectedPart } from '../../services/customerParts.service';
import { Icons } from '../../components/Icons';

interface Props {
    sheet: ICustomerPartsSheet;
    onClose: () => void;
}

export const CustomerPartsPrintView: React.FC<Props> = ({ sheet, onClose }) => {

    // ── Group parts by machine + model ──────────────────────────────────────
    const machineGroups = useMemo(() => {
        const groups: Record<string, { machineName: string; modelName: string; parts: ISelectedPart[] }> = {};

        if (!sheet.parts || sheet.parts.length === 0) return [];

        sheet.parts.forEach(p => {
            const mId  = (p.machine_id  || sheet.machine_id?._id  || sheet.machine_id  || 'unknown_machine').toString();
            const moId = (p.model_id    || sheet.model_id?._id    || sheet.model_id    || 'unknown_model').toString();
            const key  = `${mId}_${moId}`;

            if (!groups[key]) {
                const machName =
                    p.machine_name ||
                    (sheet.machine_id && mId === (sheet.machine_id._id || sheet.machine_id).toString()
                        ? sheet.machine_id.name : '') ||
                    'Unknown Machine';
                const modName =
                    p.model_name ||
                    (sheet.model_id && moId === (sheet.model_id._id || sheet.model_id).toString()
                        ? sheet.model_id.model_number : '') ||
                    'Unknown Model';
                groups[key] = { machineName: machName, modelName: modName, parts: [] };
            }
            groups[key].parts.push(p);
        });

        return Object.values(groups);
    }, [sheet]);

    // ── Total parts count ────────────────────────────────────────────────────
    const totalParts = sheet.parts?.length ?? 0;
    const totalQty   = sheet.parts?.reduce((s, p) => s + (p.quantity || 0), 0) ?? 0;

    // ── WhatsApp share ───────────────────────────────────────────────────────
    const handleWhatsApp = () => {
        let text = `*Customer Parts List*\n`;
        text += `*Customer:* ${sheet.customer_name}\n`;
        if (sheet.contact_person) text += `*Contact:* ${sheet.contact_person}\n`;
        if (sheet.phone_number)   text += `*Phone:* ${sheet.phone_number}\n`;
        text += `\n`;

        machineGroups.forEach((group, gIdx) => {
            text += `*Machine:* ${group.machineName}  |  *Model:* ${group.modelName}\n`;
            group.parts.forEach((p, idx) => {
                text += `${idx + 1}. ${p.part_name}`;
                if (p.manual_size) text += `  (${p.manual_size})`;
                text += `  ×${p.quantity}`;
                if (p.notes)       text += `  — ${p.notes}`;
                text += `\n`;
            });
            if (gIdx < machineGroups.length - 1) text += `\n`;
        });

        window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
    };

    // ── PDF download ─────────────────────────────────────────────────────────
    const handleDownload = () => {
        const originalTitle = document.title;
        document.title = `Parts_Sheet_${sheet.customer_name.replace(/[^a-z0-9]/gi, '_').toLowerCase()}`;
        window.print();
        setTimeout(() => { document.title = originalTitle; }, 1000);
    };

    // ── Format date ──────────────────────────────────────────────────────────
    const printDate = new Date(sheet.createdAt || Date.now()).toLocaleDateString('en-GB', {
        day: '2-digit', month: 'short', year: 'numeric'
    });

    // ─────────────────────────────────────────────────────────────────────────
    return (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex flex-col items-center justify-center p-4 sm:p-8 print:bg-white print:p-0">

            {/* ── Toolbar (hidden on print) ── */}
            <div className="no-print w-full max-w-[900px] flex items-center justify-between mb-3 px-1">
                <div className="flex items-center gap-3">
                    <button
                        onClick={onClose}
                        className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 flex items-center justify-center text-white transition-colors"
                        title="Close"
                    >
                        <Icons.ChevronLeft className="w-4 h-4" />
                    </button>
                    <div>
                        <p className="text-white font-bold text-sm">Parts Sheet Preview</p>
                        <p className="text-slate-400 text-xs">{sheet.customer_name} • {totalParts} parts</p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        onClick={handleWhatsApp}
                        className="flex items-center gap-2 bg-[#25D366]/10 hover:bg-[#25D366]/20 text-[#25D366] px-4 py-2 rounded-xl font-bold text-sm transition-colors border border-[#25D366]/20"
                    >
                        <Icons.MessageCircle className="w-4 h-4" />
                        WhatsApp
                    </button>
                    <button
                        onClick={handleDownload}
                        className="flex items-center gap-2 bg-white/5 hover:bg-white/10 text-slate-300 px-4 py-2 rounded-xl font-bold text-sm transition-colors border border-white/10"
                    >
                        <Icons.Download className="w-4 h-4" />
                        Save PDF
                    </button>
                    <button
                        onClick={() => window.print()}
                        className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white px-5 py-2 rounded-xl font-bold text-sm transition-colors shadow-lg shadow-indigo-600/30"
                    >
                        <Icons.Printer className="w-4 h-4" />
                        Print
                    </button>
                </div>
            </div>

            {/* ── A4 Sheet ── */}
            <div
                id="printable-a4-sheet"
                className="a4-screen-preview print:m-0 print:shadow-none print:border-none"
            >
                {/* ── Document Header ── */}
                <div style={{ borderBottom: '2.5px solid #1e293b', marginBottom: '18px', paddingBottom: '14px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        {/* Left: Title + subtitle */}
                        <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '2px' }}>
                                {/* Accent bar */}
                                <div style={{ width: '5px', height: '36px', background: '#4f46e5', borderRadius: '3px', flexShrink: 0 }} />
                                <div>
                                    <p style={{ fontSize: '9px', fontWeight: 700, letterSpacing: '2px', textTransform: 'uppercase', color: '#64748b', marginBottom: '2px' }}>
                                        Customer Parts List
                                    </p>
                                    <h1 style={{ fontSize: '22px', fontWeight: 900, color: '#0f172a', lineHeight: 1, margin: 0, letterSpacing: '-0.5px' }}>
                                        {sheet.customer_name}
                                    </h1>
                                </div>
                            </div>
                        </div>

                        {/* Right: Date + sheet stats */}
                        <div style={{ textAlign: 'right' }}>
                            <p style={{ fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '3px' }}>
                                Date Issued
                            </p>
                            <p style={{ fontSize: '13px', fontWeight: 800, color: '#0f172a' }}>{printDate}</p>
                            <div style={{ display: 'flex', gap: '12px', marginTop: '6px', justifyContent: 'flex-end' }}>
                                <div style={{ background: '#f1f5f9', borderRadius: '6px', padding: '3px 10px', textAlign: 'center' }}>
                                    <p style={{ fontSize: '8px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '1px' }}>Parts</p>
                                    <p style={{ fontSize: '14px', fontWeight: 900, color: '#1e293b' }}>{totalParts}</p>
                                </div>
                                <div style={{ background: '#f1f5f9', borderRadius: '6px', padding: '3px 10px', textAlign: 'center' }}>
                                    <p style={{ fontSize: '8px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '1px' }}>Total Qty</p>
                                    <p style={{ fontSize: '14px', fontWeight: 900, color: '#1e293b' }}>{totalQty}</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* ── Customer Info Strip ── */}
                <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(4, 1fr)',
                    gap: '0',
                    marginBottom: '18px',
                    border: '1px solid #e2e8f0',
                    borderRadius: '8px',
                    overflow: 'hidden',
                }}>
                    {[
                        { label: 'Contact Person', value: sheet.contact_person || '—' },
                        { label: 'Phone',          value: sheet.phone_number   || '—' },
                        { label: 'Location / Site', value: sheet.location_name || '—' },
                        { label: 'Machines',        value: `${machineGroups.length} machine${machineGroups.length !== 1 ? 's' : ''}` },
                    ].map((item, i) => (
                        <div
                            key={i}
                            style={{
                                padding: '9px 12px',
                                borderRight: i < 3 ? '1px solid #e2e8f0' : 'none',
                                background: i % 2 === 0 ? '#ffffff' : '#f8fafc',
                            }}
                        >
                            <p style={{ fontSize: '7.5px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '1px', color: '#94a3b8', marginBottom: '3px' }}>
                                {item.label}
                            </p>
                            <p style={{ fontSize: '11px', fontWeight: 700, color: '#0f172a' }}>{item.value}</p>
                        </div>
                    ))}
                </div>

                {/* ── Machine / Parts Sections ── */}
                {machineGroups.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '40px', color: '#94a3b8', border: '1px dashed #e2e8f0', borderRadius: '8px' }}>
                        No parts selected for this sheet.
                    </div>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                        {machineGroups.map((group, gIdx) => (
                            <div key={gIdx} className="machine-section" style={{ border: '1px solid #e2e8f0', borderRadius: '8px', overflow: 'hidden' }}>

                                {/* Section header */}
                                <div style={{
                                    background: '#1e293b',
                                    padding: '7px 14px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        <div style={{ width: '3px', height: '16px', background: '#6366f1', borderRadius: '2px' }} />
                                        <p style={{ fontSize: '10px', fontWeight: 800, color: '#ffffff', textTransform: 'uppercase', letterSpacing: '1px', margin: 0 }}>
                                            {group.machineName}
                                        </p>
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                        <span style={{ fontSize: '9px', color: '#94a3b8', fontWeight: 600 }}>
                                            Model: <span style={{ color: '#e2e8f0', fontWeight: 700 }}>{group.modelName}</span>
                                        </span>
                                        <span style={{
                                            background: '#4f46e5',
                                            color: '#ffffff',
                                            fontSize: '8px',
                                            fontWeight: 800,
                                            padding: '2px 7px',
                                            borderRadius: '999px',
                                            letterSpacing: '0.5px',
                                        }}>
                                            {group.parts.length} part{group.parts.length !== 1 ? 's' : ''}
                                        </span>
                                    </div>
                                </div>

                                {/* Parts table */}
                                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '10px', tableLayout: 'fixed' }}>
                                    <colgroup>
                                        <col style={{ width: '32px' }} />
                                        <col />
                                        <col style={{ width: '90px' }} />
                                        <col style={{ width: '45px' }} />
                                        <col style={{ width: '120px' }} />
                                    </colgroup>
                                    <thead>
                                        <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                                            <th style={{ padding: '6px 0', textAlign: 'center', fontSize: '7.5px', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '1px' }}>#</th>
                                            <th style={{ padding: '6px 10px', textAlign: 'left',   fontSize: '7.5px', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '1px' }}>Part Name</th>
                                            <th style={{ padding: '6px 10px', textAlign: 'left',   fontSize: '7.5px', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '1px' }}>Size / Spec</th>
                                            <th style={{ padding: '6px 6px',  textAlign: 'center', fontSize: '7.5px', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '1px' }}>Qty</th>
                                            <th style={{ padding: '6px 10px', textAlign: 'left',   fontSize: '7.5px', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '1px' }}>Notes</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {group.parts.map((part, index) => (
                                            <tr
                                                key={index}
                                                style={{
                                                    borderBottom: index < group.parts.length - 1 ? '1px solid #f1f5f9' : 'none',
                                                    background: index % 2 === 0 ? '#ffffff' : '#fafbfc',
                                                }}
                                            >
                                                <td style={{ padding: '7px 0', textAlign: 'center', color: '#94a3b8', fontFamily: 'monospace', fontSize: '9px' }}>
                                                    {index + 1}
                                                </td>
                                                <td style={{ padding: '7px 10px', fontWeight: 700, color: '#0f172a', fontSize: '10px' }}>
                                                    {part.part_name}
                                                </td>
                                                <td style={{ padding: '7px 10px', color: '#475569', fontSize: '10px' }}>
                                                    {part.manual_size || <span style={{ color: '#cbd5e1' }}>—</span>}
                                                </td>
                                                <td style={{ padding: '7px 6px', textAlign: 'center', fontWeight: 900, color: '#0f172a', fontSize: '12px' }}>
                                                    {part.quantity}
                                                </td>
                                                <td style={{ padding: '7px 10px', color: '#64748b', fontSize: '9.5px', fontStyle: part.notes ? 'normal' : 'italic' }}>
                                                    {part.notes || <span style={{ color: '#cbd5e1' }}>—</span>}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ))}
                    </div>
                )}

                {/* ── Document Footer ── */}
                <div style={{
                    marginTop: '24px',
                    paddingTop: '12px',
                    borderTop: '1px solid #e2e8f0',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                }}>
                    <p style={{ fontSize: '8px', color: '#94a3b8', fontWeight: 600 }}>
                        Master Business OS — Customer Parts Sheet
                    </p>
                    <p style={{ fontSize: '8px', color: '#94a3b8', fontWeight: 600 }}>
                        Generated: {printDate} &nbsp;·&nbsp; {totalParts} parts &nbsp;·&nbsp; {totalQty} qty total
                    </p>
                </div>
            </div>
        </div>
    );
};
