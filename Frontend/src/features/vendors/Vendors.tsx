import React, { useState, useEffect, useCallback } from 'react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { Icons } from '../../components/Icons';
import { useCachedFetch } from '../../contexts/DataCacheContext';
import { useToast } from '../../components/ui/Toast';

import { getVendors, createVendor, updateVendor, deleteVendor, Vendor } from './vendor.service';
import { VendorForm } from './VendorForm';

export const Vendors: React.FC = () => {
    const { showToast } = useToast();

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
    const [searchQuery, setSearchQuery] = useState('');

    // Delete Confirmation State
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [deletingVendor, setDeletingVendor] = useState<Vendor | null>(null);

    // Close any open popovers on outside click
    useEffect(() => {
        const handleClickOutside = () => { };
        document.addEventListener('click', handleClickOutside);
        return () => document.removeEventListener('click', handleClickOutside);
    }, []);

    const filteredVendors = vendorList.filter(vendor => {
        const query = searchQuery.toLowerCase();
        return (
            vendor.name?.toLowerCase().includes(query) ||
            vendor.contact_person?.toLowerCase().includes(query) ||
            vendor.phone?.toLowerCase().includes(query) ||
            vendor.tax_id?.toLowerCase().includes(query) ||
            vendor.gstin?.toLowerCase().includes(query) ||
            vendor.pan_number?.toLowerCase().includes(query) ||
            vendor.address?.toLowerCase().includes(query)
        );
    });

    const handleSave = async (data: Partial<Vendor>) => {
        if (editingVendor && editingVendor._id) {
            await updateVendor(editingVendor._id, data);
        } else {
            await createVendor(data);
        }
        closeModal();
        loadVendors();
    };

    const handleDeleteClick = (vendor: Vendor) => {
        if (!vendor._id) {
            console.error('CRITICAL: Vendor ID is missing', vendor);
            showToast('Error: This vendor has no ID. Cannot delete.', 'error');
            return;
        }
        setDeletingVendor(vendor);
        setShowDeleteConfirm(true);
    };

    const handleDeleteConfirm = async () => {
        if (!deletingVendor || !deletingVendor._id) return;

        const vendorToDelete = deletingVendor;

        // 1. Optimistic Update: Immediately remove from UI
        const updatedList = (vendors || []).filter(v => v._id !== vendorToDelete._id);
        setVendors(updatedList);

        // 2. Close Dialog Immediately
        setShowDeleteConfirm(false);
        setDeletingVendor(null);

        // 3. API Call in Background
        try {
            await deleteVendor(vendorToDelete._id);
        } catch (err) {
            console.error('Failed to delete', err);
            showToast('Failed to delete vendor. Refreshing data...', 'error');
            await loadVendors();
        }
    };

    const handleEdit = (vendor: Vendor) => {
        if (!vendor._id) {
            console.error('CRITICAL: Vendor ID is missing', vendor);
            showToast('Error: This vendor has no ID. Cannot edit.', 'error');
            return;
        }
        setEditingVendor(vendor);
        setShowModal(true);
    };

    const closeModal = () => {
        setShowModal(false);
        setEditingVendor(null);
    };

    return (
        <div className="font-['DM_Sans',sans-serif]">
            {/* ── Page Header ── */}
            <PageHeader
                title="Vendor Management"
                actions={
                    <Button onClick={() => setShowModal(true)} icon={<Icons.Plus className="w-4 h-4" />}>
                        Add Vendor
                    </Button>
                }
            />

            {/* ── Main Content Area ── */}
            <div className="w-full bg-white dark:bg-dark-card rounded-2xl shadow-sm border border-slate-200 dark:border-dark-border flex flex-col min-h-[500px]">
                {/* Toolbar: Search + Count */}
                <div className="p-5 border-b border-slate-100 dark:border-dark-border flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4">
                    <div className="flex flex-col sm:flex-row items-center gap-4 w-full xl:w-auto flex-1">
                        <h3 className="font-bold text-slate-800 dark:text-white text-base flex items-center gap-2 whitespace-nowrap hidden lg:flex">
                            <Icons.Reports className="text-blue-600 w-5 h-5" />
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
                                className="w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-dark-text focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 transition-all duration-200 placeholder-slate-400 font-medium"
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

                {/* Table Content */}
                <div className="flex-1 overflow-x-auto p-0">
                    {loading ? (
                        <div className="flex items-center justify-center p-10 gap-3 text-slate-500 dark:text-dark-muted font-bold">
                            <Icons.Refresh className="w-5 h-5 animate-spin" /> Loading vendors...
                        </div>
                    ) : vendorsError && !vendors ? (
                        <EmptyState
                            icon={<Icons.Alert className="w-7 h-7 text-red-400" />}
                            title="Failed to Load Vendors"
                            message={vendorsError.message || 'Unable to fetch vendor data. Please check your connection.'}
                            action={
                                <Button onClick={() => loadVendors()} icon={<Icons.Refresh className="w-4 h-4" />}>
                                    Retry
                                </Button>
                            }
                        />
                    ) : filteredVendors.length === 0 ? (
                        <EmptyState
                            icon={<Icons.Reports className="w-7 h-7 text-slate-300" />}
                            title={searchQuery ? 'No matching vendors found' : 'No vendors found'}
                            message={!searchQuery ? 'Add a new vendor to get started.' : undefined}
                        />
                    ) : (
                        <table className="w-full text-left border-collapse min-w-[1000px]">
                            <thead className="bg-slate-50/50 dark:bg-dark-bg text-[12.5px] font-semibold text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-dark-border sticky top-0 z-10">
                                <tr>
                                    <th className="pl-6 pr-2 py-3.5 font-semibold text-left w-[50px]">No.</th>
                                    <th className="pl-6 pr-6 py-3.5 font-semibold w-[22%]">Company Name</th>
                                    <th className="px-6 py-3.5 font-semibold w-[15%]">Contact Person</th>
                                    <th className="px-6 py-3.5 font-semibold w-[13%]">Contact No</th>
                                    <th className="px-6 py-3.5 font-semibold w-[18%]">Address</th>
                                    <th className="px-6 py-3.5 font-semibold text-center w-[11%]">GSTIN</th>
                                    <th className="px-6 py-3.5 font-semibold text-center w-[11%]">PAN</th>
                                    <th className="px-4 py-3.5 font-semibold text-center w-[140px]">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-dark-border/40">
                                {filteredVendors.map((vendor, index) => {
                                    const fullIndex = vendorList.findIndex(item => item._id === vendor._id);
                                    const sequenceNo = (fullIndex !== -1 ? fullIndex : index) + 1;
                                    const vendorNo = sequenceNo.toString().padStart(2, '0');
                                    const gstinVal = vendor.gstin || vendor.tax_id;
                                    const panVal = vendor.pan_number || (gstinVal && gstinVal.length >= 12 ? gstinVal.substring(2, 12) : null);

                                    return (
                                        <tr key={vendor._id} className="hover:bg-slate-50/60 dark:hover:bg-dark-hover transition-colors duration-200 group">
                                            <td className="pl-6 pr-2 py-3.5 font-semibold text-slate-700 dark:text-slate-300 text-[13px]">
                                                {vendorNo}
                                            </td>
                                            <td className="pl-6 pr-6 py-3.5">
                                                <div className="font-semibold text-slate-900 dark:text-dark-text text-[14px] group-hover:text-blue-600 transition-colors duration-200">
                                                    {vendor.name}
                                                </div>
                                            </td>
                                            <td className="px-6 py-3.5 font-medium text-slate-700 dark:text-slate-300 text-[13px]">
                                                {vendor.contact_person || '-'}
                                            </td>
                                            <td className="px-6 py-3.5 font-medium text-slate-600 dark:text-slate-300 text-[13px]">
                                                {vendor.phone ? (
                                                    <div className="inline-flex items-center gap-1.5">
                                                        <Icons.Phone className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                                        <span>{vendor.phone}</span>
                                                    </div>
                                                ) : '-'}
                                            </td>
                                            <td className="px-6 py-3.5 font-medium text-slate-600 dark:text-slate-300 text-[13px]">
                                                <span className="line-clamp-2 max-w-xs" title={vendor.address || ''}>{vendor.address || '-'}</span>
                                            </td>
                                            <td className="px-6 py-3.5 text-center">
                                                {gstinVal ? (
                                                    <span className="bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400 px-2.5 py-1 rounded-md text-xs font-bold border border-emerald-200 dark:border-emerald-500/20 uppercase tracking-wide">
                                                        {gstinVal}
                                                    </span>
                                                ) : (
                                                    <span className="text-slate-400 font-medium">-</span>
                                                )}
                                            </td>
                                            <td className="px-6 py-3.5 text-center">
                                                {panVal ? (
                                                    <span className="bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400 px-2.5 py-1 rounded-md text-xs font-bold border border-blue-200 dark:border-blue-500/20 uppercase tracking-wide">
                                                        {panVal}
                                                    </span>
                                                ) : (
                                                    <span className="text-slate-400 font-medium">-</span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3.5 text-center">
                                                <div className="flex items-center justify-center gap-1.5 max-w-[140px] mx-auto">
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={(e) => { e.stopPropagation(); handleEdit(vendor); }}
                                                        icon={<Icons.Edit className="w-3.5 h-3.5 text-slate-400" />}
                                                    >
                                                        Edit
                                                    </Button>
                                                    <button
                                                        onClick={(e) => { e.stopPropagation(); handleDeleteClick(vendor); }}
                                                        className="h-8 w-8 flex items-center justify-center rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-card hover:bg-red-50 hover:border-red-200 hover:text-red-600 text-slate-500 dark:text-dark-muted transition-all duration-200"
                                                        title="Delete Vendor"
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
                    )}
                </div>
            </div>

            {/* ── Add/Edit Vendor Modal ── */}
            <Modal
                isOpen={showModal}
                onClose={closeModal}
                title={editingVendor ? 'Edit Vendor' : 'Add New Vendor'}
                size="md"
            >
                <Modal.Body>
                    <VendorForm
                        initialData={editingVendor || undefined}
                        onSubmit={handleSave}
                        onCancel={closeModal}
                    />
                </Modal.Body>
            </Modal>

            {/* ── Delete Confirmation ── */}
            <ConfirmDialog
                isOpen={showDeleteConfirm && !!deletingVendor}
                title="Delete Vendor?"
                message={`Are you sure you want to delete "${deletingVendor?.name}"? This action cannot be undone.`}
                confirmLabel="Delete"
                variant="danger"
                onConfirm={handleDeleteConfirm}
                onCancel={() => { setShowDeleteConfirm(false); setDeletingVendor(null); }}
            />
        </div>
    );
};
