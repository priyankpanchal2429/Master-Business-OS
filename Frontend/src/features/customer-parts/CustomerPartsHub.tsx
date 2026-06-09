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
        if (window.confirm('Are you sure you want to delete this sheet?')) {
            try {
                await deleteSheet(id);
                fetchSheets();
            } catch (error) {
                console.error('Error deleting sheet', error);
            }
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
                    <button 
                        onClick={handleCreateNew}
                        className="bg-indigo-600 hover:bg-indigo-500 text-white px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 transition-colors shadow-lg shadow-indigo-500/20"
                    >
                        <Icons.Plus className="w-5 h-5" />
                        Create New Sheet
                    </button>
                }
            />

            <div className="bg-[#1e293b] rounded-2xl border border-white/5 overflow-hidden flex-1 shadow-xl">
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
                    <div className="overflow-x-auto">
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
                                {sheets.map((s) => (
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
                                            <div className="grid grid-cols-2 gap-1.5 w-[130px] ml-auto">
                                                <button 
                                                    onClick={() => handlePrint(s)}
                                                    className="flex items-center justify-center gap-1 px-2 py-1.5 text-blue-400 hover:bg-blue-500/10 hover:text-blue-300 rounded-lg transition-colors bg-blue-500/5 border border-blue-500/10 shadow-sm"
                                                    title="Print / View PDF"
                                                >
                                                    <Icons.Printer className="w-3.5 h-3.5" />
                                                    <span className="text-[10px] font-bold">Print</span>
                                                </button>
                                                <button 
                                                    onClick={() => handleEdit(s)}
                                                    className="flex items-center justify-center gap-1 px-2 py-1.5 text-emerald-400 hover:bg-emerald-500/10 hover:text-emerald-300 rounded-lg transition-colors bg-emerald-500/5 border border-emerald-500/10 shadow-sm"
                                                    title="Edit Sheet"
                                                >
                                                    <Icons.Edit className="w-3.5 h-3.5 -mt-0.5" />
                                                    <span className="text-[10px] font-bold">Edit</span>
                                                </button>
                                                <button 
                                                    onClick={() => handleDelete(s._id!)}
                                                    className="col-span-2 flex items-center justify-center gap-1.5 px-2 py-1.5 text-red-400 hover:bg-red-500/20 hover:text-red-300 rounded-lg transition-all active:scale-95 bg-red-500/10 border border-red-500/20 shadow-sm shadow-red-900/20"
                                                    title="Delete Sheet"
                                                >
                                                    <Icons.Trash className="w-4 h-4" />
                                                    <span className="text-[11px] font-bold uppercase tracking-wide">Delete</span>
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
};
