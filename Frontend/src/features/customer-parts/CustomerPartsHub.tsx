import React, { useState, useEffect } from 'react';
import { Icons } from '../../components/Icons';
import api from '../../services/api';
import { getSheets, deleteSheet, ICustomerPartsSheet } from '../../services/customerParts.service';
import { CustomerPartsForm } from './CustomerPartsForm';
import { CustomerPartsPrintView } from './CustomerPartsPrintView';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { Modal } from '../../components/ui/Modal';

export const CustomerPartsHub: React.FC = () => {
    const [sheets, setSheets] = useState<ICustomerPartsSheet[]>([]);
    const [loading, setLoading] = useState(true);
    const [activeSheet, setActiveSheet] = useState<ICustomerPartsSheet | null>(null);
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [printSheet, setPrintSheet] = useState<ICustomerPartsSheet | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [sheetToDelete, setSheetToDelete] = useState<ICustomerPartsSheet | null>(null);

    const fetchSheets = async () => {
        try {
            setLoading(true);
            const data = await getSheets();
            setSheets(data);
        } catch (error) {
            console.error('Error fetching sheets', error);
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
            setSheets(sheets.filter(s => s._id !== id));
            setSheetToDelete(null);
        } catch (error) {
            console.error('Error deleting sheet', error);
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
        fetchSheets();
    };

    const handlePrint = (sheet: ICustomerPartsSheet) => {
        setPrintSheet(sheet);
    };

    if (printSheet) {
        return (
            <CustomerPartsPrintView 
                sheet={printSheet} 
                onClose={() => setPrintSheet(null)} 
            />
        );
    }

    return (
        <div className="h-full flex flex-col gap-8 relative font-['DM_Sans',sans-serif]">
            <PageHeader
                title="Customer Parts Sheets"
                subtitle="Track and print custom machinery parts and requirements for clients."
                actions={
                    <div className="flex items-center gap-3">
                        <div className="relative">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                <Icons.Search className="text-slate-400 w-4 h-4" />
                            </div>
                            <input 
                                type="text"
                                placeholder="Search sheets..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border text-slate-900 dark:text-dark-text pl-10 pr-4 py-2.5 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 transition-all w-64 placeholder:text-slate-400 shadow-2xs"
                            />
                        </div>
                        <Button 
                            onClick={handleCreateNew}
                            icon={<Icons.Plus className="w-4 h-4" />}
                        >
                            Create New Sheet
                        </Button>
                    </div>
                }
            />

            {/* Main Content Area */}
            <div className="bg-white dark:bg-dark-card rounded-2xl border border-slate-200 dark:border-dark-border flex-1 shadow-sm flex flex-col min-h-0">
                {loading ? (
                    <div className="p-8 text-center text-slate-500 dark:text-dark-muted font-bold flex items-center justify-center gap-2">
                        <Icons.Refresh className="w-5 h-5 animate-spin" /> Loading sheets...
                    </div>
                ) : sheets.length === 0 ? (
                    <EmptyState
                        icon={<Icons.List className="w-8 h-8 text-slate-400" />}
                        title="No Sheets Found"
                        message="You haven't created any customer parts sheets yet. Click the button to create your first one."
                        action={
                            <Button 
                                variant="ghost"
                                onClick={handleCreateNew}
                            >
                                Create First Sheet
                            </Button>
                        }
                    />
                ) : (
                    <div className="w-full overflow-x-auto flex-1">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50/50 dark:bg-dark-bg text-slate-500 dark:text-dark-muted text-[11px] font-bold uppercase tracking-wider border-b border-slate-200 dark:border-dark-border sticky top-0 z-10">
                                    <th className="px-6 py-3.5 font-semibold text-left w-[8%]">No.</th>
                                    <th className="px-6 py-3.5 font-semibold w-[22%]">Customer Name</th>
                                    <th className="px-6 py-3.5 font-semibold w-[13%]">Location</th>
                                    <th className="px-6 py-3.5 font-semibold w-[18%]">Contact Person</th>
                                    <th className="px-6 py-3.5 font-semibold w-[22%]">Plant Name</th>
                                    <th className="px-6 py-3.5 font-semibold text-center w-[10%]">Date</th>
                                    <th className="px-4 py-3.5 font-semibold text-right pr-6 w-[170px]">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-dark-border/40">
                                {sheets.filter(s => {
                                    const search = searchQuery.toLowerCase();
                                    return (
                                        s.customer_name?.toLowerCase().includes(search) ||
                                        s.location_name?.toLowerCase().includes(search) ||
                                        s.contact_person?.toLowerCase().includes(search) ||
                                        s.machine_id?.name?.toLowerCase().includes(search) ||
                                        s.model_id?.model_number?.toLowerCase().includes(search)
                                    );
                                }).map((s, index) => {
                                    const fullIndex = sheets.findIndex(item => item._id === s._id);
                                    const chronologicalIndex = sheets.length - (fullIndex !== -1 ? fullIndex : index);
                                    const jobCardNo = `REJOB${chronologicalIndex.toString().padStart(3, '0')}`;

                                    const d = new Date(s.createdAt!);
                                    const day = d.getDate().toString().padStart(2, '0');
                                    const month = d.toLocaleString('en-IN', { month: 'long' });
                                    const year = d.getFullYear();
                                    const formattedDate = `${day}/${month}/${year}`;

                                    const plantNameText = [s.machine_id?.name, s.model_id?.model_number].filter(Boolean).join(' ');

                                    return (
                                        <tr key={s._id} className="group hover:bg-slate-50/60 dark:hover:bg-dark-hover transition-colors duration-200">
                                            <td className="px-6 py-3.5 font-semibold text-slate-700 dark:text-slate-300 text-[13px]">
                                                {jobCardNo}
                                            </td>
                                            <td className="px-6 py-3.5">
                                                <div className="font-bold text-slate-900 dark:text-dark-text text-[14px] group-hover:text-blue-600 transition-colors">
                                                    {s.customer_name}
                                                </div>
                                                {s.phone_number && (
                                                    <div className="inline-flex items-center gap-1 mt-0.5 text-slate-400 font-medium text-[11.5px]">
                                                        <Icons.Phone className="w-3 h-3 text-emerald-600" />
                                                        <span>{s.phone_number}</span>
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-6 py-3.5 font-medium text-slate-600 dark:text-slate-300 text-[13px]">{s.location_name || '-'}</td>
                                            <td className="px-6 py-3.5 font-medium text-slate-700 dark:text-slate-300 text-[13px]">{s.contact_person || '-'}</td>
                                            <td className="px-6 py-3.5 font-medium text-slate-700 dark:text-slate-300 text-[13px]">
                                                {plantNameText || '-'}
                                            </td>
                                            <td className="px-6 py-3.5 text-[13px] font-medium text-center text-slate-600 dark:text-dark-muted">
                                                {formattedDate}
                                            </td>
                                            <td className="px-4 py-3.5 text-right pr-6 whitespace-nowrap align-middle">
                                                <div className="flex justify-end gap-1.5">
                                                    <Button 
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() => handlePrint({ ...s, job_card_no: jobCardNo })}
                                                        icon={<Icons.Printer className="w-3.5 h-3.5 text-slate-400" />}
                                                    >
                                                        Print
                                                    </Button>
                                                    <Button 
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() => handleEdit(s)}
                                                        icon={<Icons.Edit className="w-3.5 h-3.5 text-slate-400" />}
                                                    >
                                                        Edit
                                                    </Button>
                                                    <button 
                                                        onClick={() => setSheetToDelete(s)}
                                                        className="h-8 w-8 flex items-center justify-center rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-card hover:bg-red-50 hover:border-red-200 hover:text-red-600 text-slate-500 dark:text-dark-muted transition-all duration-200"
                                                        title="Delete Sheet"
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

            {/* Form Modal */}
            <Modal
                isOpen={isFormOpen}
                onClose={() => setIsFormOpen(false)}
                title={activeSheet ? "Edit Parts Sheet" : "Create Parts Sheet"}
                size="lg"
            >
                <Modal.Body className="p-0">
                    <CustomerPartsForm
                        sheet={activeSheet}
                        onSaved={handleFormSubmit}
                        onClose={() => setIsFormOpen(false)}
                    />
                </Modal.Body>
            </Modal>

            {/* Delete Confirmation Dialog */}
            <ConfirmDialog
                isOpen={!!sheetToDelete}
                title="Delete Parts Sheet?"
                message={`Are you sure you want to delete the parts sheet for "${sheetToDelete?.customer_name}"? This action cannot be undone.`}
                confirmLabel="Delete"
                variant="danger"
                onConfirm={() => { if (sheetToDelete) handleDelete(sheetToDelete._id!); }}
                onCancel={() => setSheetToDelete(null)}
            />
        </div>
    );
};
