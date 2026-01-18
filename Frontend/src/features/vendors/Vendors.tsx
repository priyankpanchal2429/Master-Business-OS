import React, { useState, useEffect, useCallback } from 'react';
import { PageHeader } from '../../components/ui/PageHeader';
import { GlassCard } from '../../components/ui/GlassCard';
import { Icons } from '../../components/Icons';
import { useCachedFetch } from '../../contexts/DataCacheContext';

import { getVendors, createVendor, updateVendor, deleteVendor, Vendor } from './vendor.service';
import { VendorForm } from './VendorForm';

export const Vendors: React.FC = () => {
    // Stale-while-revalidate: cached data shows instantly
    const fetchVendors = useCallback(async () => {
        const data = await getVendors();
        return Array.isArray(data) ? data : [];
    }, []);

    const { data: vendors, isLoading: loading, refresh: loadVendors, setData: setVendors, error: vendorsError } = useCachedFetch<Vendor[]>(
        'vendors',
        fetchVendors
    );

    const vendorList = vendors || [];

    const [showModal, setShowModal] = useState(false);
    const [editingVendor, setEditingVendor] = useState<Vendor | null>(null);
    // const [activeVendorId, setActiveVendorId] = useState<string | null>(null); // Removed unused
    const [searchQuery, setSearchQuery] = useState('');

    // Delete Modal State
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [deletingVendor, setDeletingVendor] = useState<Vendor | null>(null);

    useEffect(() => {
        const handleClickOutside = () => { }; // setActiveVendorId(null);
        document.addEventListener('click', handleClickOutside);
        return () => document.removeEventListener('click', handleClickOutside);
    }, []);

    const filteredVendors = vendorList.filter(vendor => {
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
        // Optimistic update: Don't wait for refetch to close modal
        if (editingVendor && editingVendor._id) {
            await updateVendor(editingVendor._id, data);
        } else {
            await createVendor(data);
        }

        // Close modal immediately for "instant" feel
        closeModal();

        // Refresh data in background
        loadVendors();
    };

    const handleDeleteClick = (vendor: Vendor) => {
        // Debugging: Confirm click
        console.log('Delete clicked:', vendor);

        if (!vendor._id) {
            console.error('CRITICAL: Vendor ID is missing', vendor);
            alert('Error: This vendor has no ID. Cannot delete.');
            return;
        }

        setDeletingVendor(vendor);
        setShowDeleteConfirm(true);
        setShowDeleteConfirm(true);
        // setActiveVendorId(null);
    };

    const handleDeleteConfirm = async () => {
        if (!deletingVendor || !deletingVendor._id) return;

        const vendorToDelete = deletingVendor;

        // 1. Optimistic Update: Immediately remove from UI
        const updatedList = (vendors || []).filter(v => v._id !== vendorToDelete._id);
        setVendors(updatedList);

        // 2. Close Modal Immediately
        setShowDeleteConfirm(false);
        setDeletingVendor(null);

        // 3. API Call in Background
        try {
            await deleteVendor(vendorToDelete._id);
            // No need to refetch if successful, as we already updated UI
        } catch (err) {
            console.error("Failed to delete", err);
            alert('Failed to delete vendor. refreshing data...');
            // Rollback on failure
            await loadVendors();
        }
    };

    const handleEdit = (vendor: Vendor) => {
        // Debugging: Confirm click
        console.log('Edit clicked:', vendor);

        if (!vendor._id) {
            console.error('CRITICAL: Vendor ID is missing', vendor);
            alert('Error: This vendor has no ID. Cannot edit.');
            return;
        }

        setEditingVendor(vendor);
        setShowModal(true);
        setEditingVendor(vendor);
        setShowModal(true);
        // setActiveVendorId(null);
    };

    const closeModal = () => {
        setShowModal(false);
        setEditingVendor(null);
    };

    return (
        <div className="h-full flex flex-col gap-8">
            <PageHeader
                title="Vendor Management"
                subtitle="Manage your suppliers and partners."
                actions={
                    <button onClick={() => setShowModal(true)} className="bg-blue-600 hover:bg-blue-500 text-white px-6 py-3 rounded-full font-bold shadow-lg shadow-blue-500/30 transition-all transform hover:scale-105 flex items-center gap-2 border border-blue-400/20">
                        <span className="text-xl leading-none">+</span> Add Vendor
                    </button>
                }
            />

            <GlassCard className="flex-1 flex flex-col min-h-0 !bg-[#151e32]/80 backdrop-blur-2xl !border-white/5">
                <div className="p-6 border-b border-white/5 flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4">

                    {/* Left: Title, Search */}
                    <div className="flex flex-col sm:flex-row items-center gap-4 w-full xl:w-auto flex-1">
                        <h3 className="font-bold text-white text-lg flex items-center gap-2 whitespace-nowrap hidden lg:flex">
                            <Icons.Reports className="text-blue-400" />
                            Vendor List
                        </h3>

                        {/* Search Bar */}
                        <div className="relative w-full sm:w-96 lg:w-[500px]">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                <Icons.Search className="text-slate-400 w-4 h-4" />
                            </div>
                            <input
                                type="text"
                                placeholder="Search by name, contact, phone, email..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full bg-[#0f172a]/50 border border-white/10 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all placeholder-slate-500"
                            />
                        </div>
                    </div>

                    {/* Right: Count */}
                    <div className="flex items-center gap-4 shrink-0 border-l border-white/5 pl-4">
                        <span className="text-sm font-bold text-slate-500 uppercase flex items-center gap-2">
                            Total: <span className="text-white text-xl font-black">{String(filteredVendors.length).padStart(2, '0')}</span>
                        </span>
                    </div>
                </div>
                <div className="flex-1 overflow-y-auto p-6 bg-[#0f172a]/20">
                    {loading ? (
                        <div className="text-center text-slate-500 p-10">Loading vendors...</div>
                    ) : vendorsError && !vendors ? (
                        <div className="flex flex-col items-center justify-center h-64 text-center">
                            <div className="w-16 h-16 bg-red-500/10 text-red-500 rounded-full flex items-center justify-center mx-auto mb-4 border border-red-500/20">
                                <Icons.Alert className="w-8 h-8" />
                            </div>
                            <h3 className="text-lg font-medium text-white mb-2">Failed to Load Vendors</h3>
                            <p className="text-sm text-slate-400 mb-6 max-w-md">
                                {vendorsError.message || 'Unable to fetch vendor data. Please check your connection and try again.'}
                            </p>
                            <button
                                onClick={() => loadVendors()}
                                className="px-6 py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-lg font-bold transition-all flex items-center gap-2 shadow-lg shadow-blue-500/20"
                            >
                                <Icons.Refresh className="w-4 h-4" />
                                Retry
                            </button>
                        </div>
                    ) : filteredVendors.length === 0 ? (
                        <div className="flex flex-col items-center justify-center h-64 text-center">
                            <div className="text-slate-600 mb-4"><Icons.Reports width={48} height={48} /></div>
                            <h3 className="text-lg font-medium text-white">
                                {searchQuery ? 'No matching vendors found' : 'No vendors found'}
                            </h3>
                            {!searchQuery && (
                                <p className="text-slate-500 mt-1">Add a new vendor to get started.</p>
                            )}
                        </div>
                    ) : (
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="text-slate-500 text-xs font-bold uppercase border-b border-white/5">
                                    <th className="pb-3 pl-2">Name & Address</th>
                                    <th className="pb-3 px-2">Contact</th>
                                    <th className="pb-3 px-2">Number</th>
                                    <th className="pb-3 px-2">GST No</th>
                                    <th className="pb-3 text-center w-[1%] whitespace-nowrap">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5">
                                {filteredVendors.map((vendor) => (
                                    <tr key={vendor._id} className="group hover:bg-white/5 transition-colors border-b border-white/5 last:border-0 h-16">
                                        <td className="py-2 pl-2">
                                            <div className="flex flex-col">
                                                <span className="font-bold text-white">{vendor.name}</span>
                                                {vendor.address && <span className="text-xs text-slate-500 font-normal line-clamp-1 max-w-xs" title={vendor.address}>{vendor.address}</span>}
                                            </div>
                                        </td>
                                        <td className="py-2 px-2 text-sm text-slate-400">{vendor.contact_person || '-'}</td>
                                        <td className="py-2 px-2 text-sm text-slate-400 font-mono text-xs">{vendor.phone || '-'}</td>
                                        <td className="py-2 px-2 text-sm text-slate-400">
                                            {vendor.tax_id ? <span className="bg-blue-500/10 text-blue-400 px-2 py-1 rounded text-[10px] font-bold border border-blue-500/20">{vendor.tax_id}</span> : '-'}
                                        </td>
                                        <td className="py-2 text-center">
                                            <div className="flex items-center justify-center gap-2">
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        e.preventDefault();
                                                        handleEdit(vendor);
                                                    }}
                                                    className="flex items-center justify-center gap-1.5 px-3 py-1.5 text-slate-400 hover:text-blue-400 hover:bg-blue-500/10 rounded-lg text-xs font-bold transition-all"
                                                    title="Edit Vendor"
                                                >
                                                    <Icons.Edit width={14} height={14} className="pointer-events-none" /> Edit
                                                </button>
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        e.preventDefault();
                                                        handleDeleteClick(vendor);
                                                    }}
                                                    className="flex items-center justify-center gap-1.5 px-3 py-1.5 text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg text-xs font-bold transition-all"
                                                    title="Delete Vendor"
                                                >
                                                    <Icons.Trash width={14} height={14} className="pointer-events-none" /> Delete
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </GlassCard>

            {showModal && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
                    <div className="bg-[#1e293b] rounded-3xl w-full max-w-lg shadow-2xl border border-white/10 p-6 animate-in fade-in zoom-in text-white">
                        <h3 className="text-xl font-black text-white mb-6">{editingVendor ? 'Edit Vendor' : 'Add New Vendor'}</h3>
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
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
                    <div className="bg-[#1e293b] rounded-2xl w-full max-w-sm shadow-2xl border border-white/10 p-6 animate-in fade-in zoom-in">
                        <div className="text-center">
                            <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-4 border border-red-500/20">
                                <Icons.Trash className="w-8 h-8 text-red-500" />
                            </div>
                            <h3 className="text-xl font-bold text-white mb-2">Delete Vendor?</h3>
                            <p className="text-slate-400 text-sm mb-6">
                                Are you sure you want to delete <strong>{deletingVendor.name}</strong>? This action cannot be undone.
                            </p>
                            <div className="flex gap-3">
                                <button
                                    onClick={() => { setShowDeleteConfirm(false); setDeletingVendor(null); }}
                                    className="flex-1 px-4 py-3 rounded-xl font-bold text-slate-300 bg-white/5 hover:bg-white/10 transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleDeleteConfirm}
                                    className="flex-1 px-4 py-3 rounded-xl font-bold text-white bg-red-600 hover:bg-red-700 transition-colors shadow-lg shadow-red-500/20"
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
