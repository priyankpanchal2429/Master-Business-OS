import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { PageHeader } from '../../components/ui/PageHeader';
import { GlassCard } from '../../components/ui/GlassCard';
import { Icons } from '../../components/Icons';
import { useCachedFetch } from '../../contexts/DataCacheContext';

import { getVendors, createVendor, updateVendor, deleteVendor, Vendor } from './vendor.service';
import { getInventoryItems, InventoryItem } from '../inventory/inventory.service';
import { VendorForm } from './VendorForm';

export const Vendors: React.FC = () => {
    // Stale-while-revalidate: cached data shows instantly
    const fetchVendors = useCallback(async () => {
        const data = await getVendors();
        return Array.isArray(data) ? data : [];
    }, []);

    const { data: vendors, isLoading: loading, refresh: loadVendors, setData: setVendors } = useCachedFetch<Vendor[]>(
        'vendors',
        fetchVendors
    );

    // Fetch Inventory for deriving stats
    const fetchInventory = useCallback(async () => {
        const data = await getInventoryItems();
        return Array.isArray(data) ? data : [];
    }, []);

    const { data: inventoryItems } = useCachedFetch<InventoryItem[]>(
        'inventory',
        fetchInventory
    );

    const vendorList = vendors || [];

    const [showModal, setShowModal] = useState(false);
    const [editingVendor, setEditingVendor] = useState<Vendor | null>(null);
    const [activeVendorId, setActiveVendorId] = useState<string | null>(null); // Updated to string for _id
    const [searchQuery, setSearchQuery] = useState('');
    const [sortBy, setSortBy] = useState<'name_asc' | 'name_desc'>('name_asc');
    const [filterCategory, setFilterCategory] = useState<string>('');
    const [filterStatus, setFilterStatus] = useState<'all' | 'in_use' | 'unused'>('all');
    const [showFilters, setShowFilters] = useState(false);

    // Delete Modal State
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [deletingVendor, setDeletingVendor] = useState<Vendor | null>(null);

    useEffect(() => {
        const handleClickOutside = () => setActiveVendorId(null);
        document.addEventListener('click', handleClickOutside);
        return () => document.removeEventListener('click', handleClickOutside);
    }, []);

    // Derived Vendor Stats (In Use & Categories)
    const vendorStats = useMemo(() => {
        const stats = new Map<string, { inUse: boolean; categories: Set<string> }>();

        if (inventoryItems) {
            inventoryItems.forEach(item => {
                if (!item.vendor_name) return;
                const vName = item.vendor_name; // Case sensitive match relying on exact name

                if (!stats.has(vName)) {
                    stats.set(vName, { inUse: true, categories: new Set() });
                }
                if (item.category) {
                    stats.get(vName)?.categories.add(item.category);
                }
            });
        }
        return stats;
    }, [inventoryItems]);

    // Derived Lists for Dropdowns
    const allCategories = useMemo(() => {
        const categories = new Set<string>();
        if (inventoryItems) {
            inventoryItems.forEach(item => {
                if (item.category) categories.add(item.category);
            });
        }
        return Array.from(categories).sort();
    }, [inventoryItems]);

    const filteredVendors = useMemo(() => {
        let result = vendorList;

        // 1. Search
        if (searchQuery) {
            const query = searchQuery.toLowerCase();
            result = result.filter(vendor =>
                vendor.name?.toLowerCase().includes(query) ||
                vendor.contact_person?.toLowerCase().includes(query) ||
                vendor.phone?.toLowerCase().includes(query) ||
                vendor.email?.toLowerCase().includes(query) ||
                vendor.tax_id?.toLowerCase().includes(query) ||
                vendor.address?.toLowerCase().includes(query)
            );
        }

        // 2. Category Filter
        if (filterCategory) {
            result = result.filter(vendor => {
                const stats = vendorStats.get(vendor.name);
                return stats && stats.categories.has(filterCategory);
            });
        }

        // 3. Status Filter
        if (filterStatus !== 'all') {
            result = result.filter(vendor => {
                const isInUse = vendorStats.has(vendor.name);
                return filterStatus === 'in_use' ? isInUse : !isInUse;
            });
        }

        // 4. Sort
        result.sort((a, b) => {
            if (sortBy === 'name_asc') return a.name.localeCompare(b.name);
            if (sortBy === 'name_desc') return b.name.localeCompare(a.name);
            return 0;
        });

        return result;
    }, [vendorList, searchQuery, filterCategory, filterStatus, sortBy, vendorStats]);

    const resetFilters = () => {
        setSearchQuery('');
        setSortBy('name_asc');
        setFilterCategory('');
        setFilterStatus('all');
    };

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
        setActiveVendorId(null);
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
        setActiveVendorId(null);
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
                    <button onClick={() => setShowModal(true)} className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-full font-bold shadow-lg transition-all transform hover:scale-105 flex items-center gap-2">
                        <span className="text-xl leading-none">+</span> Add Vendor
                    </button>
                }
            />

            <GlassCard className="flex-1 flex flex-col min-h-0">
                <div className="p-6 border-b border-gray-200 flex flex-col gap-4">
                    <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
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
                    </div>

                    {/* Filters Row */}
                    <div className="flex flex-wrap items-center gap-3 w-full">
                        {/* Sort */}
                        <div className="relative">
                            <select
                                value={sortBy}
                                onChange={(e) => setSortBy(e.target.value as any)}
                                className="appearance-none bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 pr-8 text-sm font-medium text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 cursor-pointer hover:bg-gray-100 transition-colors"
                            >
                                <option value="name_asc">Name (A-Z)</option>
                                <option value="name_desc">Name (Z-A)</option>
                            </select>
                            <Icons.ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                        </div>

                        {/* Status Filter */}
                        <div className="relative">
                            <select
                                value={filterStatus}
                                onChange={(e) => setFilterStatus(e.target.value as any)}
                                className="appearance-none bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 pr-8 text-sm font-medium text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 cursor-pointer hover:bg-gray-100 transition-colors"
                            >
                                <option value="all">All Status</option>
                                <option value="in_use">In Use</option>
                                <option value="unused">Not In Use</option>
                            </select>
                            <Icons.ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                        </div>

                        {/* Category Filter */}
                        <div className="relative">
                            <select
                                value={filterCategory}
                                onChange={(e) => setFilterCategory(e.target.value)}
                                className="appearance-none bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 pr-8 text-sm font-medium text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 max-w-[150px] cursor-pointer hover:bg-gray-100 transition-colors"
                            >
                                <option value="">All Categories</option>
                                {allCategories.map(cat => (
                                    <option key={cat} value={cat}>{cat}</option>
                                ))}
                            </select>
                            <Icons.ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                        </div>

                        {/* Reset */}
                        {(searchQuery || filterCategory || filterStatus !== 'all') && (
                            <button
                                onClick={resetFilters}
                                className="text-sm text-red-500 hover:text-red-700 font-bold px-2 flex items-center gap-1 animate-in fade-in"
                            >
                                <Icons.Refresh width={14} height={14} /> Reset Filters
                            </button>
                        )}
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
                    ) : (
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="text-gray-400 text-xs font-bold uppercase border-b border-gray-100">
                                    <th className="pb-3 pl-2">Name & Address</th>
                                    <th className="pb-3 px-2">Contact</th>
                                    <th className="pb-3 px-2">Number</th>
                                    <th className="pb-3 px-2">GST No</th>
                                    <th className="pb-3 text-center w-[1%] whitespace-nowrap">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {filteredVendors.map((vendor) => (
                                    <tr key={vendor._id} className="group hover:bg-white transition-colors border-b border-gray-50/50 last:border-0 h-16">
                                        <td className="py-2 pl-2">
                                            <div className="flex flex-col">
                                                <div className="flex items-center gap-2">
                                                    <span className="font-bold text-gray-900">{vendor.name}</span>
                                                    {vendorStats.has(vendor.name) && (
                                                        <span className="text-[10px] font-bold bg-green-50 text-green-600 border border-green-100 px-1.5 py-0.5 rounded-full">
                                                            IN USE
                                                        </span>
                                                    )}
                                                </div>
                                                {vendor.address && <span className="text-xs text-gray-400 font-normal line-clamp-1 max-w-xs" title={vendor.address}>{vendor.address}</span>}
                                            </div>
                                        </td>
                                        <td className="py-2 px-2 text-sm text-gray-600">{vendor.contact_person || '-'}</td>
                                        <td className="py-2 px-2 text-sm text-gray-600 font-mono text-xs">{vendor.phone || '-'}</td>
                                        <td className="py-2 px-2 text-sm text-gray-600">
                                            {vendor.tax_id ? <span className="bg-blue-50 text-blue-600 px-2 py-1 rounded text-[10px] font-bold">{vendor.tax_id}</span> : '-'}
                                        </td>
                                        <td className="py-2 text-center">
                                            <div className="flex items-center justify-center gap-2">
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        e.preventDefault();
                                                        handleEdit(vendor);
                                                    }}
                                                    className="flex items-center justify-center gap-1.5 px-3 py-1.5 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg text-xs font-bold transition-all"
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
                                                    className="flex items-center justify-center gap-1.5 px-3 py-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg text-xs font-bold transition-all"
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
                <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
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
                <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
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
