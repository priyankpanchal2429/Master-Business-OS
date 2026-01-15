import React, { useState, useEffect } from 'react';
import { PageHeader } from '../../components/ui/PageHeader';
import { GlassCard } from '../../components/ui/GlassCard';
import { Icons } from '../../components/Icons';

import { getVendors, createVendor, updateVendor, deleteVendor, Vendor } from './vendor.service';
import { VendorForm } from './VendorForm';

export const Vendors: React.FC = () => {
    const [vendors, setVendors] = useState<Vendor[]>([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    // const [newVendor, setNewVendor] = useState<Partial<Vendor>>({}); // Removed: Managed by Form
    const [editingVendor, setEditingVendor] = useState<Vendor | null>(null);
    const [activeMenuId, setActiveMenuId] = useState<number | null>(null);
    const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
    const [searchQuery, setSearchQuery] = useState('');

    // Delete Modal State
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [deletingVendor, setDeletingVendor] = useState<Vendor | null>(null);

    useEffect(() => {
        loadVendors();
    }, []);

    useEffect(() => {
        const handleClickOutside = () => setActiveMenuId(null);
        document.addEventListener('click', handleClickOutside);
        return () => document.removeEventListener('click', handleClickOutside);
    }, []);

    const loadVendors = async () => {
        setLoading(true);
        try {
            const data = await getVendors();
            setVendors(Array.isArray(data) ? data : []);
        } catch (err) {
            console.error("Failed to fetch vendors", err);
        } finally {
            setLoading(false);
        }
    };

    const filteredVendors = vendors.filter(vendor => {
        const query = searchQuery.toLowerCase();
        return (
            vendor.name?.toLowerCase().includes(query) ||
            vendor.contact_person?.toLowerCase().includes(query) ||
            vendor.phone?.toLowerCase().includes(query) ||
            vendor.email?.toLowerCase().includes(query) ||
            vendor.tax_id?.toLowerCase().includes(query) ||
            vendor.address?.toLowerCase().includes(query)
        );
    });

    // GST Logic Moved to VendorForm

    const handleSave = async (data: Partial<Vendor>) => {
        try {
            if (editingVendor) {
                await updateVendor(editingVendor.id, data);
            } else {
                await createVendor(data);
            }
            await loadVendors();
            closeModal();
        } catch (err) {
            console.error(err);
        }
    };

    const handleDeleteClick = (vendor: Vendor) => {
        setDeletingVendor(vendor);
        setShowDeleteConfirm(true);
        setActiveMenuId(null);
    };

    const handleDeleteConfirm = async () => {
        if (!deletingVendor) return;

        // Optimistic UI: Immediately remove from list
        const vendorToDelete = deletingVendor;
        setVendors(prev => prev.filter(v => v.id !== vendorToDelete.id));
        setShowDeleteConfirm(false);
        setDeletingVendor(null);

        // Background API call
        try {
            await deleteVendor(vendorToDelete.id);
        } catch (err) {
            console.error("Failed to delete", err);
            await loadVendors(); // Rollback on failure
        }
    };

    const handleEdit = (vendor: Vendor) => {
        setEditingVendor(vendor);
        setShowModal(true);
        setActiveMenuId(null);
    };

    const closeModal = () => {
        setShowModal(false);
        setEditingVendor(null);
    };

    const toggleMenu = (e: React.MouseEvent, id: number) => {
        e.stopPropagation();
        setActiveMenuId(activeMenuId === id ? null : id);
    };

    return (
        <div className="h-full flex flex-col gap-8">
            <PageHeader
                title="Vendor Management"
                subtitle="Manage your suppliers and partners."
                actions={
                    <button onClick={() => setShowModal(true)} className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-full font-bold shadow-lg transition-all transform hover:scale-105 flex items-center gap-2">
                        <span className="text-xl leading-none">+</span> Add Vendor
                    </button>
                }
            />

            <GlassCard className="flex-1 flex flex-col min-h-0">
                <div className="p-6 border-b border-gray-200 flex flex-col sm:flex-row justify-between items-center gap-4">
                    <div className="flex items-center gap-4 w-full sm:w-auto">
                        <h3 className="font-bold text-gray-800 text-lg flex items-center gap-2 whitespace-nowrap">
                            <Icons.Reports className="text-gray-400" />
                            Vendor List
                        </h3>

                        {/* Search Bar */}
                        <div className="relative flex-1 sm:w-80">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                <Icons.Search className="text-gray-400 w-4 h-4" />
                            </div>
                            <input
                                type="text"
                                placeholder="Search vendors..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full sm:w-80 bg-gray-50 border border-gray-200 rounded-xl pl-10 pr-4 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all placeholder-gray-400"
                            />
                        </div>
                    </div>

                    <div className="flex bg-gray-50 p-1 rounded-xl">
                        <button
                            onClick={() => setViewMode('list')}
                            className={`p-2 rounded-lg transition-all ${viewMode === 'list' ? 'bg-white shadow text-blue-600' : 'text-gray-400 hover:text-gray-600'}`}
                        >
                            <Icons.List />
                        </button>
                        <button
                            onClick={() => setViewMode('grid')}
                            className={`p-2 rounded-lg transition-all ${viewMode === 'grid' ? 'bg-white shadow text-blue-600' : 'text-gray-400 hover:text-gray-600'}`}
                        >
                            <Icons.Grid />
                        </button>
                    </div>
                </div>
                <div className="flex-1 overflow-y-auto p-6 bg-gray-50/30">
                    {loading ? (
                        <div className="text-center text-gray-400 p-10">Loading vendors...</div>
                    ) : filteredVendors.length === 0 ? (
                        <div className="flex flex-col items-center justify-center h-64 text-center">
                            <div className="text-gray-300 mb-4"><Icons.Reports width={48} height={48} /></div>
                            <h3 className="text-lg font-medium text-gray-900">
                                {searchQuery ? 'No matching vendors found' : 'No vendors found'}
                            </h3>
                            {!searchQuery && (
                                <p className="text-gray-500 mt-1">Add a new vendor to get started.</p>
                            )}
                        </div>
                    ) : viewMode === 'list' ? (
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="text-gray-400 text-xs font-bold uppercase border-b border-gray-100">
                                    <th className="pb-3 pl-2">Name & Address</th>
                                    <th className="pb-3 px-2">Contact</th>
                                    <th className="pb-3 px-2">Number</th>
                                    <th className="pb-3 px-2">GST No</th>
                                    <th className="pb-3 text-right pr-4">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {filteredVendors.map((vendor) => (
                                    <tr key={vendor.id} className="group hover:bg-white transition-colors border-b border-gray-50/50 last:border-0 h-16">
                                        <td className="py-2 pl-2">
                                            <div className="flex flex-col">
                                                <span className="font-bold text-gray-900">{vendor.name}</span>
                                                {vendor.address && <span className="text-[11px] text-gray-400 font-normal line-clamp-1 max-w-xs" title={vendor.address}>{vendor.address}</span>}
                                            </div>
                                        </td>
                                        <td className="py-2 px-2 text-sm text-gray-600">{vendor.contact_person || '-'}</td>
                                        <td className="py-2 px-2 text-sm text-gray-600 font-mono text-xs">{vendor.phone || '-'}</td>
                                        <td className="py-2 px-2 text-sm text-gray-600">
                                            {vendor.tax_id ? <span className="bg-blue-50 text-blue-600 px-2 py-1 rounded text-[10px] font-bold">{vendor.tax_id}</span> : '-'}
                                        </td>
                                        <td className="py-2 text-right pr-4">
                                            <div className="flex items-center justify-end gap-2">
                                                <button
                                                    onClick={(e) => { e.stopPropagation(); handleEdit(vendor); }}
                                                    className="flex items-center justify-center gap-1.5 px-3 py-1.5 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg text-xs font-bold transition-all"
                                                    title="Edit Vendor"
                                                >
                                                    <Icons.Edit width={14} height={14} /> Edit
                                                </button>
                                                <button
                                                    onClick={(e) => { e.stopPropagation(); handleDeleteClick(vendor); }}
                                                    className="flex items-center justify-center gap-1.5 px-3 py-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg text-xs font-bold transition-all"
                                                    title="Delete Vendor"
                                                >
                                                    <Icons.Trash width={14} height={14} /> Delete
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                            {filteredVendors.map(vendor => (
                                <div key={vendor.id} className="relative bg-white p-6 rounded-2xl border border-gray-200 shadow-sm hover:shadow-md transition-all group">
                                    <div className="flex justify-between items-start mb-2">
                                        <h3 className="font-bold text-lg text-gray-900 pr-8">{vendor.name}</h3>

                                        {/* 3-Dot Menu */}
                                        <div className="absolute top-4 right-4">
                                            <button
                                                onClick={(e) => toggleMenu(e, vendor.id)}
                                                className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-full transition-colors opacity-0 group-hover:opacity-100"
                                            >
                                                <Icons.MoreVertical width={16} height={16} />
                                            </button>

                                            {activeMenuId === vendor.id && (
                                                <div className="absolute right-0 top-8 w-32 bg-white rounded-xl shadow-xl border border-gray-100 z-50 overflow-hidden animate-in fade-in zoom-in duration-200">
                                                    <button onClick={(e) => { e.stopPropagation(); handleEdit(vendor); }} className="w-full text-left px-4 py-2.5 text-xs font-medium text-gray-700 hover:bg-gray-50 flex items-center gap-2">
                                                        <Icons.Edit width={14} height={14} /> Edit
                                                    </button>
                                                    <button onClick={(e) => { e.stopPropagation(); handleDeleteClick(vendor); }} className="w-full text-left px-4 py-2.5 text-xs font-medium text-red-600 hover:bg-red-50 flex items-center gap-2">
                                                        <Icons.Trash width={14} height={14} /> Delete
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    <div className="space-y-2 text-sm text-gray-600">
                                        <div className="flex items-center gap-2"><Icons.Users className="w-4 h-4 text-gray-400" /> {vendor.contact_person || 'N/A'}</div>
                                        <div className="flex items-center gap-2"><Icons.Phone className="w-4 h-4 text-gray-400" /> {vendor.phone || 'N/A'}</div>
                                        <div className="truncate">{vendor.email}</div>
                                        {vendor.tax_id && (
                                            <div className="flex items-center gap-2 pt-2 border-t border-gray-100 mt-2">
                                                <span className="text-xs font-bold bg-blue-50 text-blue-600 px-2 py-1 rounded">GST: {vendor.tax_id}</span>
                                            </div>
                                        )}
                                        {vendor.address && <div className="text-xs text-gray-400 mt-1 line-clamp-2">{vendor.address}</div>}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </GlassCard>

            {showModal && (
                <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-3xl w-full max-w-lg shadow-2xl border border-gray-100 p-6 animate-in fade-in zoom-in">
                        <h3 className="text-xl font-black text-gray-900 mb-6">{editingVendor ? 'Edit Vendor' : 'Add New Vendor'}</h3>
                        <VendorForm
                            initialData={editingVendor || undefined}
                            onSubmit={handleSave}
                            onCancel={closeModal}
                        />
                    </div>
                </div>
            )}

            {/* Delete Confirmation Modal */}
            {showDeleteConfirm && deletingVendor && (
                <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl border border-gray-100 p-6 animate-in fade-in zoom-in">
                        <div className="text-center">
                            <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                                <Icons.Trash className="w-8 h-8 text-red-600" />
                            </div>
                            <h3 className="text-xl font-bold text-gray-900 mb-2">Delete Vendor?</h3>
                            <p className="text-gray-500 text-sm mb-6">
                                Are you sure you want to delete <strong>{deletingVendor.name}</strong>? This action cannot be undone.
                            </p>
                            <div className="flex gap-3">
                                <button
                                    onClick={() => { setShowDeleteConfirm(false); setDeletingVendor(null); }}
                                    className="flex-1 px-4 py-3 rounded-xl font-bold text-gray-600 bg-gray-100 hover:bg-gray-200 transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleDeleteConfirm}
                                    className="flex-1 px-4 py-3 rounded-xl font-bold text-white bg-red-600 hover:bg-red-700 transition-colors"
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
