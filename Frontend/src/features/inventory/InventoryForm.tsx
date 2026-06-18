import React, { useState, useEffect, useRef } from 'react';
import { Icons } from '../../components/Icons';
import { useToast } from '../../components/ui/Toast';
import { InventoryItem } from './inventory.service';
import { Vendor } from '../vendors/vendor.service';

interface InventoryFormProps {
    initialData?: InventoryItem;
    vendors: Vendor[];
    items: InventoryItem[];
    onSubmit: (data: Partial<InventoryItem>) => Promise<void>;
    onCancel: () => void;
}

// Default initial state
const defaultState: Partial<InventoryItem> = {
    name: '',
    category: 'General',
    in_use: '',
    hsn_code: '',
    vendor_id: '',
    vendor_name: '',
    description: '',
    image_url: ''
};

export const InventoryForm: React.FC<InventoryFormProps> = ({ initialData, vendors, items, onSubmit, onCancel }) => {
    const { showToast } = useToast();
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [formData, setFormData] = useState<Partial<InventoryItem>>(defaultState);
    const [isSubmitting, setIsSubmitting] = useState(false);

    useEffect(() => {
        if (initialData) {
            setFormData(initialData);
        } else {
            setFormData(defaultState);
        }
    }, [initialData]);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            // Validate file size/type if needed
            if (file.size > 5 * 1024 * 1024) {
                showToast('File size must be less than 5MB', 'error');
                return;
            }

            const reader = new FileReader();
            reader.onloadend = () => {
                const base64String = reader.result as string;
                setFormData(prev => ({ ...prev, image_url: base64String }));
            };
            reader.readAsDataURL(file);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        // 1. Validation
        if (!formData.name?.trim()) {
            showToast('Product name is required', 'error');
            return;
        }

        if (!formData.vendor_id) {
            showToast('Please select the vendor.', 'error');
            return;
        }

        // Local duplicate name pre-validation (case-insensitive)
        const newName = formData.name.trim().toLowerCase();
        const isDuplicate = items.some(item => 
            item.name.trim().toLowerCase() === newName && 
            (!initialData || item._id !== initialData._id)
        );

        if (isDuplicate) {
            showToast(`An item with name "${formData.name.trim()}" already exists in inventory.`, 'error');
            return;
        }

        setIsSubmitting(true);
        try {
            // 2. Prepare Payload
            const payload: Partial<InventoryItem> = {
                ...formData,
                unit_price: formData.unit_price || 0,
                reorder_level: formData.reorder_level || 5,
            };

            await onSubmit(payload);
            // Success handled by parent (closing modal)
        } catch (error: any) {
            console.error(error);
            showToast(error.message || 'Failed to save product. Please try again.', 'error');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto custom-scrollbar">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                {/* Left Column: Image Section */}
                <div className="md:col-span-4 flex flex-col gap-3">
                    <label className="block text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider">Product Image</label>
                    <div
                        className="relative aspect-square w-full border border-slate-200 dark:border-dark-border rounded-2xl flex flex-col items-center justify-center text-center hover:bg-slate-50 dark:hover:bg-dark-hover hover:border-blue-400 transition-all duration-300 cursor-pointer overflow-hidden bg-slate-50 dark:bg-dark-bg shadow-sm group"
                        onClick={() => fileInputRef.current?.click()}
                    >
                        <input
                            type="file"
                            ref={fileInputRef}
                            className="hidden"
                            accept="image/*"
                            onChange={handleFileChange}
                        />

                        {formData.image_url ? (
                            <>
                                <img
                                    src={formData.image_url}
                                    alt="Preview"
                                    className="w-full h-full object-contain p-2"
                                    onError={(e) => (e.currentTarget.style.display = 'none')}
                                />
                                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-xs font-bold text-white">
                                    Change Image
                                </div>
                            </>
                        ) : (
                            <div className="flex flex-col items-center p-4">
                                <div className="w-10 h-10 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border text-slate-400 rounded-full flex items-center justify-center mb-2 group-hover:scale-110 group-hover:text-blue-600 group-hover:border-blue-200 transition-all duration-300 shadow-sm">
                                    <Icons.Inventory className="w-5 h-5" />
                                </div>
                                <p className="text-xs font-bold text-slate-600 dark:text-slate-300">Upload Image</p>
                                <p className="text-[10px] font-medium text-slate-400 mt-1">Click to browse</p>
                            </div>
                        )}
                    </div>

                    <input
                        type="url"
                        placeholder="Or paste Image URL..."
                        className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-3 py-2 text-xs font-medium text-slate-900 dark:text-dark-text placeholder-slate-400 focus:outline-none focus:ring-4 focus:ring-blue-50 focus:border-blue-400 transition-all text-center shadow-sm"
                        value={formData.image_url || ''}
                        onClick={(e) => e.stopPropagation()}
                        onChange={e => setFormData({ ...formData, image_url: e.target.value })}
                    />
                </div>

                {/* Right Column: Fields Section */}
                <div className="md:col-span-8 flex flex-col gap-4">
                    {/* Product Name */}
                    <div>
                        <label className="block text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-1">Product Name</label>
                        <input
                            required
                            className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-4 py-2.5 text-sm font-bold text-slate-900 dark:text-dark-text focus:outline-none focus:ring-4 focus:ring-blue-50 focus:border-blue-400 transition-all placeholder-slate-400 shadow-sm"
                            value={formData.name || ''}
                            onChange={e => setFormData({ ...formData, name: e.target.value })}
                            placeholder="e.g. Industrial Cutter X200"
                        />
                    </div>

                    {/* Category & Used In */}
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-1">Category</label>
                            <input
                                className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-4 py-2.5 text-sm font-bold text-slate-900 dark:text-dark-text focus:outline-none focus:ring-4 focus:ring-blue-50 focus:border-blue-400 transition-all placeholder-slate-400 shadow-sm"
                                placeholder="e.g. Electronics"
                                value={formData.category || ''}
                                onChange={e => setFormData({ ...formData, category: e.target.value })}
                            />
                        </div>
                        <div>
                            <label className="block text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-1">Used In</label>
                            <input
                                className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-4 py-2.5 text-sm font-bold text-slate-900 dark:text-dark-text focus:outline-none focus:ring-4 focus:ring-blue-50 focus:border-blue-400 transition-all placeholder-slate-400 shadow-sm"
                                placeholder="Machine/Location"
                                value={formData.in_use || ''}
                                onChange={e => setFormData({ ...formData, in_use: e.target.value })}
                            />
                        </div>
                    </div>

                    {/* Vendor */}
                    <div>
                        <label className="block text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-1">Vendor *</label>
                        <div className="relative">
                            <select
                                required
                                className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-4 py-2.5 pr-8 text-sm font-bold text-slate-900 dark:text-dark-text focus:outline-none focus:ring-4 focus:ring-blue-50 focus:border-blue-400 transition-all appearance-none cursor-pointer shadow-sm"
                                value={formData.vendor_id || ''}
                                onChange={e => {
                                    const selectedId = e.target.value;
                                    const selectedVendor = vendors.find(v => v._id === selectedId);
                                    setFormData({
                                        ...formData,
                                        vendor_id: selectedId,
                                        vendor_name: selectedVendor ? selectedVendor.name : ''
                                    });
                                }}
                            >
                                <option value="" className="bg-white dark:bg-dark-card">Select Vendor</option>
                                {vendors.map((v: Vendor) => (
                                    <option key={v._id} value={v._id} className="bg-white dark:bg-dark-card">{v.name}</option>
                                ))}
                            </select>
                            <div className="absolute inset-y-0 right-0 flex items-center pr-4 pointer-events-none text-slate-500 dark:text-dark-muted">
                                <Icons.ChevronDown className="w-4 h-4" />
                            </div>
                        </div>
                    </div>

                    {/* Description */}
                    <div>
                        <label className="block text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-1">Description</label>
                        <textarea
                            rows={2}
                            className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-4 py-2.5 text-sm font-medium text-slate-900 dark:text-dark-text focus:outline-none focus:ring-4 focus:ring-blue-50 focus:border-blue-400 transition-all resize-none placeholder-slate-400 shadow-sm"
                            value={formData.description || ''}
                            onChange={e => setFormData({ ...formData, description: e.target.value })}
                            placeholder="Short description..."
                        />
                    </div>
                </div>
            </div>

            <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-dark-card">
                <button type="button" onClick={onCancel} className="px-5 py-2.5 rounded-xl text-sm font-bold text-slate-500 dark:text-dark-muted border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-card hover:bg-slate-50 dark:hover:bg-dark-hover transition-colors shadow-sm">Cancel</button>
                <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-5 py-2.5 rounded-xl text-sm font-bold bg-blue-600 text-white hover:bg-blue-700 transition-all disabled:opacity-50 shadow-sm flex items-center justify-center gap-2"
                >
                    {initialData ? 'Update Product' : 'Create Product'}
                </button>
            </div>
        </form>
    );
};
