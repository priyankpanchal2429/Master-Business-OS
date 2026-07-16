import React, { useState, useEffect } from 'react';
import { Icons } from '../../components/Icons';
import api from '../../services/api';
import { getSheets, deleteSheet, ICustomerPartsSheet } from '../../services/customerParts.service';
import { CustomerPartsForm } from './CustomerPartsForm';
import { CustomerPartsPrintView } from './CustomerPartsPrintView';
import { PageHeader } from '../../components/ui/PageHeader';

export const CustomerPartsHub: React.FC = () => {
    const [sheets, setSheets] = useState<ICustomerPartsSheet[]>([]);
    const [loading, setLoading] = useState(true);
    const [activeSheet, setActiveSheet] = useState<ICustomerPartsSheet | null>(null);
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [printSheet, setPrintSheet] = useState<ICustomerPartsSheet | null>(null);
    const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [sheetToDelete, setSheetToDelete] = useState<ICustomerPartsSheet | null>(null);

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (!(e.target as Element).closest('.dropdown-container')) {
                setActiveDropdown(null);
            }
        };
        document.addEventListener('click', handleClickOutside);
        return () => document.removeEventListener('click', handleClickOutside);
    }, []);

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
            setSheetToDelete(null);
            fetchSheets();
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

    const handlePrint = (sheet: ICustomerPartsSheet) => {
        setPrintSheet(sheet);
    };

    if (printSheet) {
        return <CustomerPartsPrintView sheet={printSheet} onClose={() => setPrintSheet(null)} />;
    }

    if (isFormOpen) {
        return (
            <div className="h-full bg-white dark:bg-dark-card text-slate-900 dark:text-dark-text overflow-y-auto pb-24">
                <CustomerPartsForm 
                    sheet={activeSheet} 
                    onClose={() => setIsFormOpen(false)} 
                    onSaved={() => {
                        setIsFormOpen(false);
                        fetchSheets();
                    }} 
                />
            </div>
        );
    }

    return (
        <div className="font-['DM_Sans',sans-serif] h-full flex flex-col">
            {/* Header Area */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between mb-8 gap-4 px-2">
                <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                    <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-dark-text tracking-tight">Job Cards</h1>
                </div>
                {/* Controls */}
                <div className="flex items-center gap-4">
                    <div className="relative">
                        <Icons.Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                        <input
                            type="text"
                            placeholder="Search sheets..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border text-slate-900 dark:text-dark-text pl-10 pr-4 py-2.5 rounded-xl text-sm font-medium focus:outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50 transition-all w-64 placeholder:text-slate-400 shadow-sm"
                        />
                    </div>
                    <button 
                        onClick={handleCreateNew}
                        className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 transition-colors shadow-sm whitespace-nowrap"
                    >
                        <Icons.Plus className="w-4 h-4" /> Create New Sheet
                    </button>
                </div>
            </div>

            {/* Main Content Area */}
            <div className="bg-white dark:bg-dark-card rounded-2xl border border-slate-200/80 dark:border-dark-card shadow-2xs flex flex-col h-auto overflow-hidden">
                {loading ? (
                    <div className="p-8 text-center text-slate-500 dark:text-dark-muted font-bold flex items-center justify-center gap-2">
                        <Icons.Refresh className="w-5 h-5 animate-spin" /> Loading sheets...
                    </div>
                ) : sheets.length === 0 ? (
                    <div className="p-16 text-center">
                        <div className="w-16 h-16 bg-slate-50 dark:bg-dark-bg rounded-full flex items-center justify-center mx-auto mb-4 border border-slate-200 dark:border-dark-border shadow-sm">
                            <Icons.List className="w-8 h-8 text-slate-400" />
                        </div>
                        <h3 className="text-lg font-bold text-slate-900 dark:text-dark-text mb-2">No Sheets Found</h3>
                        <p className="text-slate-500 dark:text-dark-muted text-sm mb-6 max-w-sm mx-auto">You haven't created any customer parts sheets yet. Click the button above to create your first one.</p>
                        <button 
                            onClick={handleCreateNew}
                            className="bg-white dark:bg-dark-card hover:bg-slate-50 dark:hover:bg-dark-hover text-slate-600 dark:text-slate-300 px-4 py-2 rounded-lg font-bold text-sm transition-colors border border-slate-200 dark:border-dark-border shadow-sm"
                        >
                            Create First Sheet
                        </button>
                    </div>
                ) : (
                    <div className="w-full overflow-x-auto">
                        <table className="w-full text-left text-sm text-slate-600 dark:text-slate-300">
                            <thead className="bg-white dark:bg-dark-card text-[12.5px] font-semibold text-slate-500 dark:text-slate-400 border-b border-slate-200/70 dark:border-dark-border">
                                <tr>
                                    <th className="px-6 py-3.5 font-semibold text-left w-[8%]">No.</th>
                                    <th className="px-6 py-3.5 font-semibold w-[22%]">Customer Name</th>
                                    <th className="px-6 py-3.5 font-semibold w-[13%]">Location</th>
                                    <th className="px-6 py-3.5 font-semibold w-[18%]">Contact Person</th>
                                    <th className="px-6 py-3.5 font-semibold w-[22%]">Plant Name</th>
                                    <th className="px-6 py-3.5 font-semibold text-center w-[10%]">Date</th>
                                    <th className="px-4 py-3.5 font-semibold text-center w-[170px]">Actions</th>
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
                                        <tr key={s._id} className="border-b border-slate-100 dark:border-dark-card hover:bg-slate-50/60 dark:hover:bg-dark-hover transition-colors group">
                                            <td className="px-6 py-3.5 font-semibold text-slate-700 dark:text-slate-300 text-[13px]">
                                                {jobCardNo}
                                            </td>
                                            <td className="px-6 py-3.5">
                                                <div className="font-semibold text-slate-900 dark:text-dark-text text-[14px] group-hover:text-blue-600 transition-colors">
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
                                            <td className="px-4 py-3.5 text-center">
                                                <div className="flex flex-col gap-1 w-full max-w-[150px] mx-auto">
                                                    <button 
                                                        onClick={() => handlePrint({ ...s, job_card_no: jobCardNo })}
                                                        className="w-full px-3 py-1 rounded-lg bg-white dark:bg-dark-card border border-slate-200/70 dark:border-dark-border hover:bg-slate-50 hover:border-slate-300 hover:text-slate-900 text-slate-700 dark:text-dark-text font-semibold text-[11.5px] flex items-center justify-center gap-1.5 whitespace-nowrap transition-all shadow-2xs"
                                                        title="View / Print PDF"
                                                    >
                                                        <Icons.Printer className="w-3 h-3 shrink-0 text-slate-400" /> View / Print
                                                    </button>
                                                    <div className="flex items-center gap-1 w-full">
                                                        <button 
                                                            onClick={() => handleEdit(s)}
                                                            className="flex-1 px-3 py-1 rounded-lg bg-white dark:bg-dark-card border border-slate-200/70 dark:border-dark-border hover:bg-slate-50 hover:border-slate-300 hover:text-slate-900 text-slate-700 dark:text-dark-text font-semibold text-[11.5px] flex items-center justify-center gap-1.5 whitespace-nowrap transition-all shadow-2xs"
                                                            title="Edit Sheet"
                                                        >
                                                            <Icons.Edit className="w-3 h-3 shrink-0 text-slate-400" /> Edit
                                                        </button>
                                                        <button 
                                                            onClick={() => setSheetToDelete(s)}
                                                            className="px-2 py-1 rounded-lg bg-white dark:bg-dark-card border border-slate-200/70 dark:border-dark-border hover:bg-red-50 hover:border-red-200 hover:text-red-600 text-slate-600 dark:text-dark-text flex items-center justify-center transition-all shadow-2xs shrink-0"
                                                            title="Delete Sheet"
                                                        >
                                                            <Icons.Trash className="w-3 h-3 shrink-0" />
                                                        </button>
                                                    </div>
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

            {/* Delete Confirmation Modal */}
            {sheetToDelete && (
                <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-[60] p-4 animate-in fade-in duration-200">
                    <div className="bg-white dark:bg-dark-card rounded-3xl w-full max-w-sm shadow-[0_20px_60px_-15px_rgba(0,0,0,0.1)] border border-slate-100 dark:border-dark-card overflow-hidden animate-in zoom-in-95 duration-200">
                        <div className="p-8 text-center">
                            <div className="w-16 h-16 bg-red-50 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-sm">
                                <Icons.Alert className="w-8 h-8 text-red-500" />
                            </div>
                            <h3 className="text-2xl font-black text-slate-900 dark:text-dark-text tracking-tight mb-2">Delete Parts Sheet?</h3>
                            <p className="text-slate-500 dark:text-dark-muted text-sm font-medium mb-8 leading-relaxed">
                                Are you sure you want to delete the parts sheet for <strong className="text-slate-900 dark:text-dark-text">"{sheetToDelete.customer_name}"</strong>?
                                <br />This action cannot be undone.
                            </p>
                            <div className="flex gap-3">
                                <button
                                    onClick={() => setSheetToDelete(null)}
                                    className="flex-1 px-4 py-3 rounded-xl font-bold text-slate-600 dark:text-slate-300 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border hover:bg-slate-50 dark:hover:bg-dark-hover transition-colors shadow-sm"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={() => handleDelete(sheetToDelete._id!)}
                                    className="flex-1 px-4 py-3 rounded-xl font-bold text-white bg-red-600 hover:bg-red-700 transition-colors shadow-sm flex items-center justify-center gap-2"
                                >
                                    <Icons.Trash className="w-4 h-4" /> Delete
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
