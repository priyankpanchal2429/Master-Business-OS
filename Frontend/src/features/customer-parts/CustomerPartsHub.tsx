import React, { useState, useEffect } from 'react';
import { Icons } from '../../components/Icons';
import api from '../../services/api';
import { getSheets, deleteSheet, ICustomerPartsSheet } from '../../services/customerParts.service';
import { CustomerPartsForm } from './CustomerPartsForm';
import { CustomerPartsPrintView } from './CustomerPartsPrintView';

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
            <div className="flex items-center justify-between gap-3 mb-6">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-indigo-600/20 rounded-xl flex items-center justify-center border border-indigo-500/20">
                        <Icons.Users className="w-5 h-5 text-indigo-400" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold text-white tracking-tight">Customer Parts Sheets</h1>
                        <p className="text-sm text-slate-400">Manage and print custom parts lists for customers</p>
                    </div>
                </div>
                <button 
                    onClick={handleCreateNew}
                    className="bg-indigo-600 hover:bg-indigo-500 text-white px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 transition-colors shadow-lg shadow-indigo-500/20"
                >
                    <Icons.Plus className="w-5 h-5" />
                    Create New Sheet
                </button>
            </div>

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
                                            <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                <button 
                                                    onClick={() => handlePrint(s)}
                                                    className="p-2 bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 rounded-lg transition-colors tooltip-trigger relative"
                                                    title="Print / View PDF"
                                                >
                                                    <Icons.Printer className="w-4 h-4" />
                                                </button>
                                                <button 
                                                    onClick={() => handleEdit(s)}
                                                    className="p-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg transition-colors"
                                                    title="Edit Sheet"
                                                >
                                                    <Icons.Edit className="w-4 h-4" />
                                                </button>
                                                <button 
                                                    onClick={() => handleDelete(s._id!)}
                                                    className="p-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-lg transition-colors"
                                                    title="Delete Sheet"
                                                >
                                                    <Icons.Trash className="w-4 h-4" />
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
