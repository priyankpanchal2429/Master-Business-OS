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
            const mId  = (p.machine_id  || sheet.machine_id?._id  || sheet.machine_id  || 'unknown').toString();
            const moId = (p.model_id    || sheet.model_id?._id    || sheet.model_id    || 'unknown').toString();
            const key  = `${mId}_${moId}`;

            if (!groups[key]) {
                const machName =
                    p.machine_name ||
                    (sheet.machine_id && mId === (sheet.machine_id._id || sheet.machine_id).toString()
                        ? sheet.machine_id.name : '') || 'Unknown Machine';
                const modName =
                    p.model_name ||
                    (sheet.model_id && moId === (sheet.model_id._id || sheet.model_id).toString()
                        ? sheet.model_id.model_number : '') || 'Unknown Model';
                groups[key] = { machineName: machName, modelName: modName, parts: [] };
            }
            groups[key].parts.push(p);
        });

        return Object.values(groups);
    }, [sheet]);

    // ── Totals ──────────────────────────────────────────────────────────────
    const totalParts = sheet.parts?.length ?? 0;
    const totalQty   = sheet.parts?.reduce((s, p) => s + (p.quantity || 0), 0) ?? 0;

    // ── Formatted date ──────────────────────────────────────────────────────
    const printDate = new Date(sheet.createdAt || Date.now()).toLocaleDateString('en-GB', {
        day: '2-digit', month: 'long', year: 'numeric',
    });

    // ── WhatsApp share ──────────────────────────────────────────────────────
    const handleWhatsApp = () => {
        let text = `*Customer Parts List*\n*Customer:* ${sheet.customer_name}\n`;
        if (sheet.contact_person) text += `*Contact:* ${sheet.contact_person}\n`;
        if (sheet.phone_number)   text += `*Phone:* ${sheet.phone_number}\n`;
        text += `\n`;
        machineGroups.forEach((group, gIdx) => {
            text += `*${group.machineName}* — Model: ${group.modelName}\n`;
            group.parts.forEach((p, i) => {
                text += `${i + 1}. ${p.part_name}`;
                if (p.manual_size) text += ` (${p.manual_size})`;
                text += ` ×${p.quantity}`;
                if (p.notes) text += ` — ${p.notes}`;
                text += `\n`;
            });
            if (gIdx < machineGroups.length - 1) text += `\n`;
        });
        window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
    };

    // ── PDF download ────────────────────────────────────────────────────────
    const handleDownload = () => {
        const orig = document.title;
        document.title = `Parts_${sheet.customer_name.replace(/[^a-z0-9]/gi, '_').toLowerCase()}`;
        window.print();
        setTimeout(() => { document.title = orig; }, 1000);
    };

    // ── Shared inline style tokens (B&W safe) ──────────────────────────────
    const border  = '1px solid #000';
    const border2 = '2px solid #000';
    const labelStyle: React.CSSProperties = {
        fontSize: '7px', fontWeight: 700, textTransform: 'uppercase',
        letterSpacing: '1.5px', color: '#000', marginBottom: '3px',
    };
    const valueStyle: React.CSSProperties = {
        fontSize: '11px', fontWeight: 700, color: '#000',
    };

    // ───────────────────────────────────────────────────────────────────────
    return (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex flex-col items-center justify-center p-4 sm:p-8 print:bg-white print:p-0">

            {/* ── Screen toolbar (hidden on print) ── */}
            <div className="no-print w-full max-w-[860px] flex items-center justify-between mb-3 px-1">
                <div className="flex items-center gap-3">
                    <button
                        onClick={onClose}
                        className="flex items-center gap-2 text-slate-300 hover:text-white px-3 py-2 rounded-xl hover:bg-white/10 transition-colors text-sm font-bold"
                    >
                        <Icons.ChevronLeft className="w-4 h-4" />
                        Back
                    </button>
                    <div className="h-5 w-px bg-white/20" />
                    <div>
                        <p className="text-white font-bold text-sm leading-tight">{sheet.customer_name}</p>
                        <p className="text-slate-400 text-xs">{totalParts} parts · {totalQty} total qty</p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        onClick={handleWhatsApp}
                        className="flex items-center gap-1.5 text-[#25D366] bg-[#25D366]/10 hover:bg-[#25D366]/20 border border-[#25D366]/30 px-3 py-2 rounded-xl font-bold text-sm transition-colors"
                    >
                        <Icons.MessageCircle className="w-4 h-4" />
                        WhatsApp
                    </button>
                    <button
                        onClick={handleDownload}
                        className="flex items-center gap-1.5 text-slate-300 bg-white/5 hover:bg-white/10 border border-white/10 px-3 py-2 rounded-xl font-bold text-sm transition-colors"
                    >
                        <Icons.Download className="w-4 h-4" />
                        Save PDF
                    </button>
                    <button
                        onClick={() => window.print()}
                        className="flex items-center gap-1.5 text-white bg-indigo-600 hover:bg-indigo-500 px-4 py-2 rounded-xl font-bold text-sm transition-colors shadow-lg shadow-indigo-600/30"
                    >
                        <Icons.Printer className="w-4 h-4" />
                        Print
                    </button>
                </div>
            </div>

            {/* ══ A4 Sheet ════════════════════════════════════════════════════ */}
            <div id="printable-a4-sheet" className="a4-screen-preview">

                {/* ── Top Header ── */}
                <div style={{ borderBottom: border2, paddingBottom: '10px', marginBottom: '12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>

                        {/* Left — document type + customer */}
                        <div>
                            <p style={{ fontSize: '8px', fontWeight: 700, letterSpacing: '2px', textTransform: 'uppercase', marginBottom: '4px' }}>
                                Customer Parts List
                            </p>
                            <p style={{ fontSize: '20px', fontWeight: 900, letterSpacing: '-0.5px', lineHeight: 1.1 }}>
                                {sheet.customer_name}
                            </p>
                        </div>

                        {/* Right — date + summary */}
                        <div style={{ textAlign: 'right' }}>
                            <p style={labelStyle}>Date</p>
                            <p style={{ ...valueStyle, fontSize: '12px', marginBottom: '8px' }}>{printDate}</p>
                            <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                                <div style={{ border, padding: '4px 10px', textAlign: 'center' }}>
                                    <p style={labelStyle}>Total Parts</p>
                                    <p style={{ fontSize: '16px', fontWeight: 900 }}>{totalParts}</p>
                                </div>
                                <div style={{ border, padding: '4px 10px', textAlign: 'center' }}>
                                    <p style={labelStyle}>Total Qty</p>
                                    <p style={{ fontSize: '16px', fontWeight: 900 }}>{totalQty}</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* ── Customer Info Row ── */}
                <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(4, 1fr)',
                    border,
                    marginBottom: '16px',
                }}>
                    {[
                        { label: 'Contact Person', value: sheet.contact_person || '—' },
                        { label: 'Phone',          value: sheet.phone_number   || '—' },
                        { label: 'Location',       value: sheet.location_name  || '—' },
                        { label: 'Machines',       value: `${machineGroups.length}` },
                    ].map((item, i) => (
                        <div key={i} style={{
                            padding: '8px 10px',
                            borderRight: i < 3 ? border : 'none',
                        }}>
                            <p style={labelStyle}>{item.label}</p>
                            <p style={valueStyle}>{item.value}</p>
                        </div>
                    ))}
                </div>

                {/* ── Machine Sections ── */}
                {machineGroups.length === 0 ? (
                    <p style={{ textAlign: 'center', padding: '32px', border, fontSize: '11px' }}>
                        No parts selected for this sheet.
                    </p>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                        {machineGroups.map((group, gIdx) => (
                            <div key={gIdx} className="machine-section" style={{ border }}>

                                {/* Section label row */}
                                <div style={{
                                    borderBottom: border2,
                                    padding: '6px 10px',
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'baseline',
                                }}>
                                    <p style={{ fontSize: '11px', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                        {group.machineName}
                                    </p>
                                    <p style={{ fontSize: '9px', fontWeight: 600 }}>
                                        Model: <span style={{ fontWeight: 800 }}>{group.modelName}</span>
                                        &nbsp;·&nbsp;
                                        <span style={{ fontWeight: 600 }}>{group.parts.length} part{group.parts.length !== 1 ? 's' : ''}</span>
                                    </p>
                                </div>

                                {/* Parts table */}
                                <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
                                    <colgroup>
                                        <col style={{ width: '30px' }} />
                                        <col />
                                        <col style={{ width: '85px' }} />
                                        <col style={{ width: '40px' }} />
                                        <col style={{ width: '110px' }} />
                                    </colgroup>
                                    <thead>
                                        <tr style={{ borderBottom: border }}>
                                            {['#', 'Part Name', 'Size / Spec', 'Qty', 'Notes'].map((h, i) => (
                                                <th key={i} style={{
                                                    padding: '5px 8px',
                                                    fontSize: '7.5px',
                                                    fontWeight: 800,
                                                    textTransform: 'uppercase',
                                                    letterSpacing: '1.2px',
                                                    textAlign: i === 0 || i === 3 ? 'center' : 'left',
                                                    borderRight: i < 4 ? border : 'none',
                                                }}>
                                                    {h}
                                                </th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {group.parts.map((part, idx) => (
                                            <tr key={idx} style={{
                                                borderBottom: idx < group.parts.length - 1 ? '1px solid #ccc' : 'none',
                                            }}>
                                                {/* # */}
                                                <td style={{ padding: '6px 8px', textAlign: 'center', fontSize: '9px', borderRight: border }}>
                                                    {idx + 1}
                                                </td>
                                                {/* Part Name */}
                                                <td style={{ padding: '6px 8px', fontSize: '10px', fontWeight: 700, borderRight: border }}>
                                                    {part.part_name}
                                                </td>
                                                {/* Size / Spec */}
                                                <td style={{ padding: '6px 8px', fontSize: '10px', borderRight: border }}>
                                                    {part.manual_size || '—'}
                                                </td>
                                                {/* Qty */}
                                                <td style={{ padding: '6px 8px', textAlign: 'center', fontSize: '12px', fontWeight: 900, borderRight: border }}>
                                                    {part.quantity}
                                                </td>
                                                {/* Notes */}
                                                <td style={{ padding: '6px 8px', fontSize: '9.5px' }}>
                                                    {part.notes || '—'}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ))}
                    </div>
                )}

                {/* ── Footer ── */}
                <div style={{
                    marginTop: '20px',
                    paddingTop: '8px',
                    borderTop: border,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                }}>
                    <p style={{ fontSize: '7.5px', fontWeight: 600 }}>Master Business OS — Customer Parts Sheet</p>
                    <p style={{ fontSize: '7.5px', fontWeight: 600 }}>
                        {printDate} &nbsp;·&nbsp; {totalParts} parts &nbsp;·&nbsp; {totalQty} qty
                    </p>
                </div>
            </div>
        </div>
    );
};
