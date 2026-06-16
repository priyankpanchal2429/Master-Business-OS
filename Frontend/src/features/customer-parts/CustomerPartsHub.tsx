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
            <div className="h-full bg-[#0f172a] text-white overflow-y-auto pb-24">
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
        <div className="flex flex-col h-full bg-[#0f172a] text-white relative">
            <PageHeader
                title="Customer Parts Sheets"
                subtitle="Manage and print custom parts lists for customers"
                actions={
                    <div className="flex items-center gap-4">
                        <div className="relative">
                            <Icons.Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 pointer-events-none" />
                            <input
                                type="text"
                                placeholder="Search sheets..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="bg-slate-900 border border-slate-700/80 text-white pl-10 pr-4 py-2.5 rounded-xl text-sm font-medium focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/40 transition-all w-64 placeholder:text-slate-600"
                            />
                        </div>
                        <button 
                            onClick={handleCreateNew}
                            className="bg-indigo-600 hover:bg-indigo-500 text-white px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 transition-colors shadow-lg shadow-indigo-500/20 whitespace-nowrap"
                        >
                            <Icons.Plus className="w-5 h-5" />
                            Create New Sheet
                        </button>
                    </div>
                }
            />

            <div className="bg-[#1e293b] rounded-2xl border border-white/5 flex-1 shadow-xl flex flex-col">
                {loading ? (
                    <div className="p-8 text-center text-slate-400 font-medium">Loading sheets...</div>
                ) : sheets.length === 0 ? (
                    <div className="p-16 text-center">
                        <div className="w-16 h-16 bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4 border border-white/5">
                            <Icons.List className="w-8 h-8 text-slate-500" />
                        </div>
                        <h3 className="text-lg font-bold text-white mb-2">No Sheets Found</h3>
                        <p className="text-slate-400 text-sm mb-6 max-w-sm mx-auto">You haven't created any customer parts sheets yet. Click the button above to create your first one.</p>
                        <button 
                            onClick={handleCreateNew}
                            className="bg-slate-800 hover:bg-slate-700 text-white px-4 py-2 rounded-lg font-bold text-sm transition-colors border border-white/10"
                        >
                            Create First Sheet
                        </button>
                    </div>
                ) : (
                    <div className="w-full pb-6">
                        <table className="w-full text-left text-sm text-slate-300">
                            <thead className="bg-slate-800/50 text-xs uppercase text-slate-400 border-b border-white/10">
                                <tr>
                                    <th className="px-6 py-4 font-bold">Customer Name</th>
                                    <th className="px-6 py-4 font-bold">Location</th>
                                    <th className="px-6 py-4 font-bold">Contact Person</th>
                                    <th className="px-6 py-4 font-bold">Machine</th>
                                    <th className="px-6 py-4 font-bold text-center">Parts Count</th>
                                    <th className="px-6 py-4 font-bold">Date</th>
                                    <th className="px-6 py-4 font-bold text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {sheets.filter(s => {
                                    const search = searchQuery.toLowerCase();
                                    return (
                                        s.customer_name?.toLowerCase().includes(search) ||
                                        s.location_name?.toLowerCase().includes(search) ||
                                        s.contact_person?.toLowerCase().includes(search) ||
                                        s.machine_id?.name?.toLowerCase().includes(search) ||
                                        s.model_id?.model_number?.toLowerCase().includes(search)
                                    );
                                }).map((s) => (
                                    <tr key={s._id} className="border-b border-white/5 hover:bg-slate-800/30 transition-colors group">
                                        <td className="px-6 py-4 font-bold text-white">{s.customer_name}</td>
                                        <td className="px-6 py-4">{s.location_name || '-'}</td>
                                        <td className="px-6 py-4">{s.contact_person || '-'}</td>
                                        <td className="px-6 py-4">
                                            {s.machine_id?.name || 'Unknown'} 
                                            {s.model_id?.model_number ? ` - ${s.model_id.model_number}` : ''}
                                        </td>
                                        <td className="px-6 py-4 text-center">
                                            <span className="bg-slate-800 px-2 py-1 rounded text-xs font-bold border border-white/5 text-slate-300">
                                                {s.parts?.length || 0}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-slate-400">
                                            {new Date(s.createdAt!).toLocaleDateString()}
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <div className="flex flex-col gap-1.5 w-[130px] ml-auto relative dropdown-container">
                                                <button 
                                                    onClick={() => handlePrint(s)}
                                                    className="w-full flex items-center justify-center gap-1.5 px-2 py-1.5 text-blue-400 hover:bg-blue-500/10 hover:text-blue-300 rounded-lg transition-colors bg-blue-500/5 border border-blue-500/10 shadow-sm"
                                                    title="Print / View PDF"
                                                >
                                                    <Icons.Printer className="w-3.5 h-3.5" />
                                                    <span className="text-[10px] font-bold">View / Print</span>
                                                </button>
                                                
                                                <div className="grid grid-cols-[1fr_auto] gap-1.5">
                                                    <button 
                                                        onClick={() => handleEdit(s)}
                                                        className="flex items-center justify-center gap-1 px-2 py-1.5 text-emerald-400 hover:bg-emerald-500/10 hover:text-emerald-300 rounded-lg transition-colors bg-emerald-500/5 border border-emerald-500/10 shadow-sm"
                                                        title="Edit Sheet"
                                                    >
                                                        <Icons.Edit className="w-3.5 h-3.5 -mt-0.5" />
                                                        <span className="text-[10px] font-bold">Edit</span>
                                                    </button>

                                                    <button 
                                                        onClick={() => setActiveDropdown(activeDropdown === s._id ? null : s._id!)}
                                                        className="flex items-center justify-center px-2 py-1.5 text-slate-400 hover:bg-white/10 hover:text-white rounded-lg transition-colors bg-white/5 border border-white/5 shadow-sm"
                                                        title="More Actions"
                                                    >
                                                        <Icons.ChevronDown className={`w-4 h-4 transition-transform ${activeDropdown === s._id ? 'rotate-180' : ''}`} />
                                                    </button>
                                                </div>

                                                {activeDropdown === s._id && (
                                                    <div className="absolute top-[105%] right-0 z-50 w-32 bg-slate-800 border border-white/10 rounded-xl shadow-xl overflow-hidden animate-in fade-in slide-in-from-top-2">
                                                        <button 
                                                            onClick={() => {
                                                                setActiveDropdown(null);
                                                                setSheetToDelete(s);
                                                            }}
                                                            className="w-full flex items-center gap-2 px-4 py-2.5 text-left text-red-400 hover:bg-red-500/10 transition-colors"
                                                        >
                                                            <Icons.Trash className="w-4 h-4" />
                                                            <span className="text-[11px] font-bold uppercase tracking-wide">Delete</span>
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Delete Confirmation Modal */}
            {sheetToDelete && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[60] p-4 animate-in fade-in duration-200">
                    <div className="bg-[#1e293b] rounded-3xl w-full max-w-sm shadow-2xl border border-white/10 overflow-hidden animate-in zoom-in-95 duration-200">
                        <div className="p-8 text-center">
                            <div className="w-16 h-16 bg-red-500/10 text-red-400 rounded-full flex items-center justify-center mx-auto mb-4 border border-red-500/20">
                                <Icons.Alert className="w-8 h-8" />
                            </div>
                            <h3 className="text-xl font-black text-white mb-2">Delete Parts Sheet?</h3>
                            <p className="text-sm text-slate-400 mb-8">
                                Are you sure you want to delete the parts sheet for <span className="font-bold text-white">"{sheetToDelete.customer_name}"</span>?
                                <br />This action cannot be undone.
                            </p>
                            <div className="flex gap-3">
                                <button
                                    onClick={() => setSheetToDelete(null)}
                                    className="flex-1 px-4 py-3 rounded-xl font-bold text-slate-400 bg-white/5 hover:bg-white/10 transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={() => handleDelete(sheetToDelete._id!)}
                                    className="flex-1 px-4 py-3 rounded-xl font-bold text-white bg-red-600 hover:bg-red-500 shadow-lg shadow-red-500/20 transition-all transform hover:scale-105"
                                >
                                    Delete
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
