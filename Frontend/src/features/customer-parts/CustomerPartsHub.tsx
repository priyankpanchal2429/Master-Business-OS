import React, { useState, useEffect, useMemo } from 'react';
import { Icons } from '../../components/Icons';
import { getSheets, deleteSheet, ICustomerPartsSheet } from '../../services/customerParts.service';
import { CustomerPartsForm } from './CustomerPartsForm';
import { CustomerPartsPrintView } from './CustomerPartsPrintView';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { useToast } from '../../components/ui/Toast';

export const CustomerPartsHub: React.FC = () => {
    const { showToast } = useToast();
    const [sheets, setSheets] = useState<ICustomerPartsSheet[]>([]);
    const [loading, setLoading] = useState(true);
    const [activeSheet, setActiveSheet] = useState<ICustomerPartsSheet | null>(null);
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [printSheet, setPrintSheet] = useState<ICustomerPartsSheet | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'customer_asc' | 'customer_desc'>('newest');
    const [sheetToDelete, setSheetToDelete] = useState<ICustomerPartsSheet | null>(null);

    const fetchSheets = async () => {
        try {
            setLoading(true);
            const data = await getSheets();
            setSheets(data || []);
        } catch (error) {
            console.error('Error fetching job cards:', error);
            showToast('Failed to load job cards', 'error');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchSheets();
    }, []);

    const handleDelete = async (id: string) => {
        try {
            await deleteSheet(id);
            setSheets(prev => prev.filter(s => s._id !== id));
            setSheetToDelete(null);
            showToast('Job card deleted successfully', 'success');
        } catch (error) {
            console.error('Error deleting job card:', error);
            showToast('Failed to delete job card', 'error');
        }
    };

    const handleCreateNew = () => {
        setActiveSheet(null);
        setIsFormOpen(true);
    };

    const handleEdit = (sheet: ICustomerPartsSheet) => {
        setActiveSheet(sheet);
        setIsFormOpen(true);
    };

    const handleFormSubmit = () => {
        setIsFormOpen(false);
        setActiveSheet(null);
        fetchSheets();
    };

    const handlePrint = (sheet: ICustomerPartsSheet, computedJobCardNo?: string) => {
        setPrintSheet({
            ...sheet,
            job_card_no: sheet.job_card_no || computedJobCardNo
        });
    };

    // ── Metric Calculations ──
    const metrics = useMemo(() => {
        const total = sheets.length;
        const totalUnits = sheets.reduce((acc, s) => {
            return acc + (s.parts || []).reduce((sum, p) => sum + (Number(p.quantity) || 0), 0);
        }, 0);
        const uniqueClients = new Set(
            sheets.map(s => s.customer_name?.trim().toLowerCase()).filter(Boolean)
        ).size;

        const now = new Date();
        const thisMonth = sheets.filter(s => {
            if (!s.createdAt) return false;
            const d = new Date(s.createdAt);
            return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
        }).length;

        return { total, totalUnits, uniqueClients, thisMonth };
    }, [sheets]);

    // ── Search & Filter Logic ──
    const filteredSheets = useMemo(() => {
        const result = sheets.filter(s => {
            if (!searchQuery.trim()) return true;
            const q = searchQuery.toLowerCase().trim();
            const customer = (s.customer_name || '').toLowerCase();
            const location = (s.location_name || '').toLowerCase();
            const contact = (s.contact_person || '').toLowerCase();
            const phone = (s.phone_number || '').toLowerCase();
            const machine = (s.machine_id?.name || '').toLowerCase();
            const model = (s.model_id?.model_number || '').toLowerCase();
            const refNo = (s.job_card_no || '').toLowerCase();

            // Also check nested part names
            const hasMatchingPart = (s.parts || []).some(p => 
                (p.part_name || '').toLowerCase().includes(q) ||
                (p.machine_name || '').toLowerCase().includes(q) ||
                (p.model_name || '').toLowerCase().includes(q)
            );

            return customer.includes(q) ||
                location.includes(q) ||
                contact.includes(q) ||
                phone.includes(q) ||
                machine.includes(q) ||
                model.includes(q) ||
                refNo.includes(q) ||
                hasMatchingPart;
        });

        return result.sort((a, b) => {
            if (sortBy === 'newest') {
                return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
            }
            if (sortBy === 'oldest') {
                return new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime();
            }
            if (sortBy === 'customer_asc') {
                return (a.customer_name || '').localeCompare(b.customer_name || '');
            }
            if (sortBy === 'customer_desc') {
                return (b.customer_name || '').localeCompare(a.customer_name || '');
            }
            return 0;
        });
    }, [sheets, searchQuery, sortBy]);

    // ── Conditional Views (Print Studio or Full-Page Form Builder) ──
    if (printSheet) {
        return (
            <CustomerPartsPrintView 
                sheet={printSheet} 
                onClose={() => setPrintSheet(null)} 
            />
        );
    }

    if (isFormOpen) {
        return (
            <CustomerPartsForm
                sheet={activeSheet}
                onSaved={handleFormSubmit}
                onClose={() => {
                    setIsFormOpen(false);
                    setActiveSheet(null);
                }}
            />
        );
    }

    return (
        <div className="h-full flex flex-col gap-6 relative font-['DM_Sans',sans-serif] pb-12">
            {/* ── Page Header ── */}
            <PageHeader
                title="Job Cards"
                subtitle="Create, track, and print workshop job cards and custom machinery parts requisitions."
                actions={
                    <Button 
                        onClick={handleCreateNew}
                        icon={<Icons.Plus className="w-4 h-4" />}
                    >
                        New Job Card
                    </Button>
                }
            />

            {/* ── Top Metrics Grid ── */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Total Cards */}
                <div className="bg-white dark:bg-dark-card border border-slate-200/80 dark:border-dark-border rounded-2xl p-4 sm:p-5 shadow-2xs hover:shadow-sm transition-all flex items-center justify-between">
                    <div>
                        <p className="text-[11px] font-bold text-slate-400 dark:text-dark-muted uppercase tracking-wider">
                            Total Job Cards
                        </p>
                        <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-dark-text mt-1 tracking-tight">
                            {metrics.total}
                        </h3>
                        <p className="text-[11px] font-medium text-slate-400 dark:text-dark-muted mt-1">
                            All-time records
                        </p>
                    </div>
                    <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/50 flex items-center justify-center shrink-0">
                        <Icons.Grid className="w-6 h-6" />
                    </div>
                </div>

                {/* Parts Requisitioned */}
                <div className="bg-white dark:bg-dark-card border border-slate-200/80 dark:border-dark-border rounded-2xl p-4 sm:p-5 shadow-2xs hover:shadow-sm transition-all flex items-center justify-between">
                    <div>
                        <p className="text-[11px] font-bold text-slate-400 dark:text-dark-muted uppercase tracking-wider">
                            Requisitioned Units
                        </p>
                        <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-dark-text mt-1 tracking-tight">
                            {metrics.totalUnits}
                        </h3>
                        <p className="text-[11px] font-medium text-slate-400 dark:text-dark-muted mt-1">
                            Components queued
                        </p>
                    </div>
                    <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/50 flex items-center justify-center shrink-0">
                        <Icons.Inventory className="w-6 h-6" />
                    </div>
                </div>

                {/* Active Clients */}
                <div className="bg-white dark:bg-dark-card border border-slate-200/80 dark:border-dark-border rounded-2xl p-4 sm:p-5 shadow-2xs hover:shadow-sm transition-all flex items-center justify-between">
                    <div>
                        <p className="text-[11px] font-bold text-slate-400 dark:text-dark-muted uppercase tracking-wider">
                            Active Clients
                        </p>
                        <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-dark-text mt-1 tracking-tight">
                            {metrics.uniqueClients}
                        </h3>
                        <p className="text-[11px] font-medium text-slate-400 dark:text-dark-muted mt-1">
                            Distinct customers
                        </p>
                    </div>
                    <div className="w-12 h-12 rounded-xl bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 border border-purple-100 dark:border-purple-900/50 flex items-center justify-center shrink-0">
                        <Icons.Users className="w-6 h-6" />
                    </div>
                </div>

                {/* This Month */}
                <div className="bg-white dark:bg-dark-card border border-slate-200/80 dark:border-dark-border rounded-2xl p-4 sm:p-5 shadow-2xs hover:shadow-sm transition-all flex items-center justify-between">
                    <div>
                        <p className="text-[11px] font-bold text-slate-400 dark:text-dark-muted uppercase tracking-wider">
                            This Month
                        </p>
                        <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-dark-text mt-1 tracking-tight">
                            {metrics.thisMonth}
                        </h3>
                        <p className="text-[11px] font-medium text-slate-400 dark:text-dark-muted mt-1">
                            Current cycle
                        </p>
                    </div>
                    <div className="w-12 h-12 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-100 dark:border-amber-900/50 flex items-center justify-center shrink-0">
                        <Icons.Reports className="w-6 h-6" />
                    </div>
                </div>
            </div>

            {/* ── Table & Search Toolbar Area ── */}
            <div className="bg-white dark:bg-dark-card rounded-2xl border border-slate-200/80 dark:border-dark-border shadow-2xs flex flex-col flex-1 overflow-hidden">
                {/* Search & Sort Bar */}
                <div className="p-4 sm:px-6 sm:py-4 border-b border-slate-100 dark:border-dark-border flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-slate-50/50 dark:bg-dark-bg/50">
                    <div className="flex items-center gap-3 flex-1 max-w-md">
                        <div className="relative flex-1">
                            <Icons.Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                            <input 
                                type="text"
                                placeholder="Search by customer, location, machine, or part..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border text-slate-900 dark:text-dark-text pl-10 pr-9 py-2 rounded-xl text-sm font-medium focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all placeholder:text-slate-400 shadow-2xs"
                            />
                            {searchQuery && (
                                <button 
                                    onClick={() => setSearchQuery('')}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
                                >
                                    <Icons.X className="w-4 h-4" />
                                </button>
                            )}
                        </div>
                    </div>

                    <div className="flex items-center gap-3 self-end sm:self-auto">
                        {/* Sort Dropdown */}
                        <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-slate-400 dark:text-dark-muted hidden md:inline">
                                Sort:
                            </span>
                            <select
                                value={sortBy}
                                onChange={(e) => setSortBy(e.target.value as any)}
                                className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border text-slate-700 dark:text-slate-200 px-3 py-2 rounded-xl text-xs font-bold focus:outline-none focus:border-blue-500 transition-all shadow-2xs"
                            >
                                <option value="newest">Newest First</option>
                                <option value="oldest">Oldest First</option>
                                <option value="customer_asc">Customer (A–Z)</option>
                                <option value="customer_desc">Customer (Z–A)</option>
                            </select>
                        </div>

                        {searchQuery && (
                            <span className="text-xs font-bold text-slate-500 dark:text-dark-muted px-2.5 py-1 bg-slate-100 dark:bg-dark-hover rounded-lg border border-slate-200 dark:border-dark-border">
                                {filteredSheets.length} found
                            </span>
                        )}
                    </div>
                </div>

                {/* Main Table Content */}
                {loading ? (
                    <div className="w-full overflow-x-auto p-4">
                        <table className="w-full text-left">
                            <tbody className="divide-y divide-slate-100 dark:divide-dark-border/40">
                                {[1, 2, 3, 4, 5].map((idx) => (
                                    <tr key={idx} className="animate-pulse">
                                        <td className="px-6 py-4"><div className="h-4 bg-slate-100 dark:bg-dark-hover rounded w-20"></div></td>
                                        <td className="px-6 py-4"><div className="h-4 bg-slate-100 dark:bg-dark-hover rounded w-44"></div></td>
                                        <td className="px-6 py-4"><div className="h-4 bg-slate-100 dark:bg-dark-hover rounded w-24"></div></td>
                                        <td className="px-6 py-4"><div className="h-4 bg-slate-100 dark:bg-dark-hover rounded w-36"></div></td>
                                        <td className="px-6 py-4"><div className="h-4 bg-slate-100 dark:bg-dark-hover rounded w-16"></div></td>
                                        <td className="px-6 py-4"><div className="h-4 bg-slate-100 dark:bg-dark-hover rounded w-20"></div></td>
                                        <td className="px-6 py-4"><div className="h-8 bg-slate-100 dark:bg-dark-hover rounded w-28 ml-auto"></div></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ) : sheets.length === 0 ? (
                    <EmptyState
                        icon={<Icons.Grid className="w-8 h-8 text-slate-400" />}
                        title="No Job Cards Found"
                        message="You haven't created any workshop job cards yet. Click below to initiate your first requisition."
                        action={
                            <Button 
                                variant="primary"
                                onClick={handleCreateNew}
                                icon={<Icons.Plus className="w-4 h-4" />}
                            >
                                Create First Job Card
                            </Button>
                        }
                    />
                ) : filteredSheets.length === 0 ? (
                    <div className="py-16 text-center">
                        <div className="w-14 h-14 bg-slate-50 dark:bg-dark-bg rounded-2xl border border-slate-200 dark:border-dark-border flex items-center justify-center mx-auto mb-3 shadow-2xs">
                            <Icons.Search className="w-6 h-6 text-slate-400" />
                        </div>
                        <h4 className="text-base font-bold text-slate-900 dark:text-dark-text mb-1">
                            No matching job cards
                        </h4>
                        <p className="text-xs text-slate-500 dark:text-dark-muted mb-4 max-w-sm mx-auto">
                            No records match your search query "{searchQuery}". Try a different keyword or reset filters.
                        </p>
                        <button
                            onClick={() => setSearchQuery('')}
                            className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
                        >
                            Clear search query
                        </button>
                    </div>
                ) : (
                    <div className="w-full overflow-x-auto flex-1">
                        <table className="w-full text-left border-collapse min-w-[900px]">
                            <thead>
                                <tr className="bg-slate-50/80 dark:bg-dark-bg/80 text-slate-500 dark:text-dark-muted text-[11px] font-bold uppercase tracking-wider border-b border-slate-200/80 dark:border-dark-border sticky top-0 z-10">
                                    <th className="px-6 py-3.5 w-[11%]">Job Ref</th>
                                    <th className="px-6 py-3.5 w-[25%]">Customer & Contact</th>
                                    <th className="px-6 py-3.5 w-[14%]">Site / Location</th>
                                    <th className="px-6 py-3.5 w-[20%]">Machine & Model</th>
                                    <th className="px-6 py-3.5 text-center w-[12%]">Items / Qty</th>
                                    <th className="px-6 py-3.5 text-center w-[10%]">Date</th>
                                    <th className="px-6 py-3.5 text-right w-[160px]">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-dark-border/40">
                                {filteredSheets.map((s, index) => {
                                    const fullIndex = sheets.findIndex(item => item._id === s._id);
                                    const chronologicalIndex = sheets.length - (fullIndex !== -1 ? fullIndex : index);
                                    const computedJobCardNo = s.job_card_no || `REJOB${chronologicalIndex.toString().padStart(3, '0')}`;

                                    const d = new Date(s.createdAt || Date.now());
                                    const formattedDate = d.toLocaleDateString('en-GB', {
                                        day: '2-digit',
                                        month: 'short',
                                        year: 'numeric'
                                    });

                                    // Machine & Model calculation (primary + count)
                                    const uniqueMachines = new Set<string>();
                                    (s.parts || []).forEach(p => {
                                        if (p.machine_name) uniqueMachines.add(p.machine_name);
                                    });
                                    if (s.machine_id?.name) uniqueMachines.add(s.machine_id.name);

                                    const primaryMachine = s.machine_id?.name || (s.parts && s.parts[0]?.machine_name) || 'General Equipment';
                                    const primaryModel = s.model_id?.model_number || (s.parts && s.parts[0]?.model_name) || '';
                                    const extraMachinesCount = Math.max(0, uniqueMachines.size - 1);

                                    // Total parts and quantity count
                                    const partsCount = (s.parts || []).length;
                                    const unitsCount = (s.parts || []).reduce((sum, p) => sum + (Number(p.quantity) || 0), 0);

                                    return (
                                        <tr 
                                            key={s._id} 
                                            className="group hover:bg-slate-50/70 dark:hover:bg-dark-hover/50 transition-colors duration-150"
                                        >
                                            {/* Job Ref */}
                                            <td className="px-6 py-4 align-middle">
                                                <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-md bg-slate-100 dark:bg-dark-hover text-slate-800 dark:text-slate-200 border border-slate-200/80 dark:border-dark-border inline-block">
                                                    {computedJobCardNo}
                                                </span>
                                            </td>

                                            {/* Customer & Contact */}
                                            <td className="px-6 py-4 align-middle">
                                                <div className="font-bold text-slate-900 dark:text-dark-text text-sm group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                                                    {s.customer_name}
                                                </div>
                                                <div className="flex items-center gap-2 mt-1 flex-wrap">
                                                    {s.contact_person && (
                                                        <span className="text-xs font-medium text-slate-500 dark:text-dark-muted">
                                                            {s.contact_person}
                                                        </span>
                                                    )}
                                                    {s.phone_number && (
                                                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded border border-emerald-100 dark:border-emerald-900/50">
                                                            <Icons.Phone className="w-2.5 h-2.5" />
                                                            {s.phone_number}
                                                        </span>
                                                    )}
                                                </div>
                                            </td>

                                            {/* Site / Location */}
                                            <td className="px-6 py-4 align-middle text-sm font-medium text-slate-600 dark:text-slate-300">
                                                {s.location_name || <span className="text-slate-400 font-normal">—</span>}
                                            </td>

                                            {/* Machine & Model */}
                                            <td className="px-6 py-4 align-middle">
                                                <div className="text-sm font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5 flex-wrap">
                                                    <span>{primaryMachine}</span>
                                                    {primaryModel && (
                                                        <span className="font-mono text-xs text-slate-500 dark:text-dark-muted bg-slate-100 dark:bg-dark-hover px-1.5 py-0.5 rounded border border-slate-200/60 dark:border-dark-border">
                                                            {primaryModel}
                                                        </span>
                                                    )}
                                                </div>
                                                {extraMachinesCount > 0 && (
                                                    <span className="inline-block mt-1 text-[10.5px] font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 px-2 py-0.5 rounded border border-blue-100 dark:border-blue-900/50">
                                                        +{extraMachinesCount} more {extraMachinesCount === 1 ? 'machine' : 'machines'}
                                                    </span>
                                                )}
                                            </td>

                                            {/* Items / Qty */}
                                            <td className="px-6 py-4 align-middle text-center">
                                                <span className="inline-flex flex-col items-center">
                                                    <span className="text-xs font-bold text-slate-900 dark:text-dark-text">
                                                        {partsCount} {partsCount === 1 ? 'part' : 'parts'}
                                                    </span>
                                                    <span className="text-[11px] font-medium text-slate-400 dark:text-dark-muted">
                                                        {unitsCount} total units
                                                    </span>
                                                </span>
                                            </td>

                                            {/* Date */}
                                            <td className="px-6 py-4 align-middle text-center text-xs font-semibold text-slate-600 dark:text-dark-muted">
                                                {formattedDate}
                                            </td>

                                            {/* Actions */}
                                            <td className="px-6 py-4 align-middle text-right whitespace-nowrap">
                                                <div className="flex items-center justify-end gap-1.5">
                                                    <Button 
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() => handlePrint(s, computedJobCardNo)}
                                                        icon={<Icons.Printer className="w-3.5 h-3.5 text-slate-400" />}
                                                        title="Print or export Job Card"
                                                    >
                                                        Print
                                                    </Button>
                                                    <Button 
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() => handleEdit(s)}
                                                        icon={<Icons.Edit className="w-3.5 h-3.5 text-slate-400" />}
                                                        title="Edit Job Card"
                                                    >
                                                        Edit
                                                    </Button>
                                                    <button 
                                                        onClick={() => setSheetToDelete(s)}
                                                        className="h-8 w-8 flex items-center justify-center rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-card hover:bg-red-50 dark:hover:bg-red-950/30 hover:border-red-200 text-slate-400 hover:text-red-600 dark:hover:text-red-400 transition-all shadow-2xs"
                                                        title="Delete Job Card"
                                                    >
                                                        <Icons.Trash className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* ── Delete Confirmation Dialog ── */}
            <ConfirmDialog
                isOpen={!!sheetToDelete}
                title="Delete Job Card?"
                message={`Are you sure you want to delete the job card for "${sheetToDelete?.customer_name}"? This action cannot be undone.`}
                confirmLabel="Delete Job Card"
                variant="danger"
                onConfirm={() => { if (sheetToDelete?._id) handleDelete(sheetToDelete._id); }}
                onCancel={() => setSheetToDelete(null)}
            />
        </div>
    );
};
