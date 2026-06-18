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
        <div className="font-['DM_Sans',sans-serif]">
            {/* Header Area */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between mb-8 gap-4 px-2">
                <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                    <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-dark-text tracking-tight">Vendor Management</h1>
                </div>
                {/* Controls */}
                <button onClick={() => setShowModal(true)} className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2.5 rounded-xl font-bold shadow-sm transition-all flex items-center justify-center gap-2">
                    <Icons.Plus className="w-4 h-4" /> Add Vendor
                </button>
            </div>

            {/* Main Content Area */}
            <div className="w-full bg-white dark:bg-dark-card rounded-3xl shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-slate-100 dark:border-dark-card flex flex-col min-h-[500px]">
                <div className="p-6 border-b border-slate-100 dark:border-dark-card flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4">
                    {/* Left: Title, Search */}
                    <div className="flex flex-col sm:flex-row items-center gap-4 w-full xl:w-auto flex-1">
                        <h3 className="font-bold text-slate-800 dark:text-white text-lg flex items-center gap-2 whitespace-nowrap hidden lg:flex">
                            <Icons.Reports className="text-blue-600" />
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
                                className="w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-dark-text focus:outline-none focus:ring-4 focus:ring-blue-50 focus:border-blue-400 transition-all placeholder-slate-400 font-medium"
                            />
                        </div>
                    </div>

                    {/* Right: Count */}
                    <div className="flex items-center gap-4 shrink-0 border-l border-slate-200 dark:border-dark-border pl-4">
                        <span className="text-sm font-bold text-slate-500 dark:text-dark-muted uppercase flex items-center gap-2">
                            Total: <span className="text-slate-900 dark:text-dark-text text-xl font-black">{String(filteredVendors.length).padStart(2, '0')}</span>
                        </span>
                    </div>
                </div>

                <div className="flex-1 overflow-x-auto p-0">
                    {loading ? (
                        <div className="flex items-center justify-center p-10 gap-3 text-slate-500 dark:text-dark-muted font-bold">
                            <Icons.Refresh className="w-5 h-5 animate-spin" /> Loading vendors...
                        </div>
                    ) : vendorsError && !vendors ? (
                        <div className="flex flex-col items-center justify-center h-64 text-center">
                            <div className="w-16 h-16 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto mb-4 border border-red-100 shadow-sm">
                                <Icons.Alert className="w-8 h-8" />
                            </div>
                            <h3 className="text-lg font-bold text-slate-900 dark:text-dark-text mb-2">Failed to Load Vendors</h3>
                            <p className="text-sm font-medium text-slate-500 dark:text-dark-muted mb-6 max-w-md">
                                {vendorsError.message || 'Unable to fetch vendor data. Please check your connection and try again.'}
                            </p>
                            <button
                                onClick={() => loadVendors()}
                                className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold transition-all flex items-center gap-2 shadow-sm"
                            >
                                <Icons.Refresh className="w-4 h-4" />
                                Retry
                            </button>
                        </div>
                    ) : filteredVendors.length === 0 ? (
                        <div className="flex flex-col items-center justify-center h-64 text-center">
                            <div className="w-16 h-16 bg-slate-50 dark:bg-dark-bg text-slate-300 rounded-full flex items-center justify-center mx-auto mb-4 border border-slate-100 dark:border-dark-card shadow-sm">
                                <Icons.Reports width={32} height={32} />
                            </div>
                            <h3 className="text-lg font-bold text-slate-800 dark:text-white">
                                {searchQuery ? 'No matching vendors found' : 'No vendors found'}
                            </h3>
                            {!searchQuery && (
                                <p className="text-slate-500 dark:text-dark-muted font-medium mt-1">Add a new vendor to get started.</p>
                            )}
                        </div>
                    ) : (
                        <table className="w-full text-left border-collapse min-w-[800px]">
                            <thead className="bg-slate-50 dark:bg-dark-bg/50 border-b border-slate-100 dark:border-dark-card sticky top-0 z-10">
                                <tr className="text-slate-400 text-xs font-bold uppercase tracking-wider">
                                    <th className="py-4 pl-6">Name & Address</th>
                                    <th className="py-4 px-4">Contact</th>
                                    <th className="py-4 px-4">Number</th>
                                    <th className="py-4 px-4">GST No</th>
                                    <th className="py-4 pr-6 text-right w-48">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {filteredVendors.map((vendor) => (
                                    <tr key={vendor._id} className="group hover:bg-slate-50 dark:hover:bg-dark-hover transition-colors">
                                        <td className="py-4 pl-6">
                                            <div className="flex flex-col">
                                                <span className="font-bold text-slate-900 dark:text-dark-text text-[15px] group-hover:text-blue-600 transition-colors">{vendor.name}</span>
                                                {vendor.address && <span className="text-[13px] font-medium text-slate-500 dark:text-dark-muted line-clamp-1 max-w-xs" title={vendor.address}>{vendor.address}</span>}
                                            </div>
                                        </td>
                                        <td className="py-4 px-4 text-[14px] font-bold text-slate-700">{vendor.contact_person || '-'}</td>
                                        <td className="py-4 px-4 text-[13px] font-bold text-slate-500 dark:text-dark-muted flex items-center gap-1.5 mt-2">
                                            {vendor.phone ? <><Icons.Phone className="w-3.5 h-3.5 text-slate-400" /> {vendor.phone}</> : '-'}
                                        </td>
                                        <td className="py-4 px-4">
                                            {vendor.tax_id ? <span className="bg-emerald-50 text-emerald-600 px-2 py-1 rounded-md text-xs font-bold border border-emerald-200 tracking-wide uppercase">{vendor.tax_id}</span> : <span className="text-slate-400 font-medium">-</span>}
                                        </td>
                                        <td className="py-4 pr-6 text-right">
                                            <div className="flex items-center justify-end gap-2">
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        e.preventDefault();
                                                        handleEdit(vendor);
                                                    }}
                                                    className="px-3 py-1.5 rounded-lg bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border hover:bg-blue-50 hover:border-blue-200 hover:text-blue-600 text-slate-500 dark:text-dark-muted font-bold text-[12px] flex items-center gap-1.5 transition-all shadow-sm"
                                                    title="Edit Vendor"
                                                >
                                                    <Icons.Edit className="w-3.5 h-3.5" /> Edit
                                                </button>
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        e.preventDefault();
                                                        handleDeleteClick(vendor);
                                                    }}
                                                    className="px-3 py-1.5 rounded-lg bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border hover:bg-red-50 hover:border-red-200 hover:text-red-600 text-slate-500 dark:text-dark-muted font-bold text-[12px] flex items-center gap-1.5 transition-all shadow-sm"
                                                    title="Delete Vendor"
                                                >
                                                    <Icons.Trash className="w-3.5 h-3.5" /> Delete
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>

            {showModal && (
                <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
                    <div className="bg-white dark:bg-dark-card rounded-3xl w-full max-w-lg shadow-[0_20px_60px_-15px_rgba(0,0,0,0.1)] border border-slate-100 dark:border-dark-card p-8 animate-in fade-in zoom-in-95 text-slate-900 dark:text-dark-text">
                        <h3 className="text-2xl font-black text-slate-900 dark:text-dark-text tracking-tight mb-8">{editingVendor ? 'Edit Vendor' : 'Add New Vendor'}</h3>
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
                <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
                    <div className="bg-white dark:bg-dark-card rounded-3xl w-full max-w-sm shadow-[0_20px_60px_-15px_rgba(0,0,0,0.1)] border border-slate-100 dark:border-dark-card p-8 animate-in fade-in zoom-in-95">
                        <div className="text-center">
                            <div className="w-16 h-16 bg-red-50 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-sm">
                                <Icons.Trash className="w-8 h-8 text-red-500" />
                            </div>
                            <h3 className="text-2xl font-black text-slate-900 dark:text-dark-text tracking-tight mb-2">Delete Vendor?</h3>
                            <p className="text-slate-500 dark:text-dark-muted text-sm font-medium mb-8 leading-relaxed">
                                Are you sure you want to delete <strong className="text-slate-900 dark:text-dark-text">{deletingVendor.name}</strong>? This action cannot be undone.
                            </p>
                            <div className="flex gap-3">
                                <button
                                    onClick={() => { setShowDeleteConfirm(false); setDeletingVendor(null); }}
                                    className="flex-1 px-4 py-3 rounded-xl font-bold text-slate-600 dark:text-slate-300 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border hover:bg-slate-50 dark:hover:bg-dark-hover transition-colors shadow-sm"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleDeleteConfirm}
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
