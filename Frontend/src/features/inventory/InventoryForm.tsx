import React, { useState, useEffect, useRef } from 'react';
import { Icons } from '../../components/Icons';
import { useToast } from '../../components/ui/Toast';
import { InventoryItem } from './inventory.service';
import { Vendor } from '../vendors/vendor.service';

interface InventoryFormProps {
    initialData?: InventoryItem;
    vendors: Vendor[];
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

export const InventoryForm: React.FC<InventoryFormProps> = ({ initialData, vendors, onSubmit, onCancel }) => {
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

        setIsSubmitting(true);
        try {
            // 2. Prepare Payload
            const payload: Partial<InventoryItem> = {
                ...formData,
                unit_price: formData.unit_price || 0,
                reorder_level: formData.reorder_level || 5,
                // Ensure empty strings are treated as undefined/null if backend logic prefers, 
                // but Mongoose usually handles empty strings okay unless unique.
                // SKU is unique, so if empty, we should not send it or send as undefined.
                // Current backend service checks `if (!sku) generateSku()`, so empty string is falsy. Good.
            };

            await onSubmit(payload);
            // Success handled by parent (closing modal)
        } catch (error) {
            console.error(error);
            showToast('Failed to save product. Please try again.', 'error');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="p-8 overflow-y-auto custom-scrollbar">
            <div className="space-y-6">
                {/* Image Section */}
                <div className="space-y-2">
                    <label className="block text-xs font-bold text-slate-400 uppercase">Product Image</label>
                    <div
                        className="border-2 border-dashed border-white/10 rounded-xl p-4 flex flex-col items-center justify-center text-center hover:bg-white/5 transition-colors cursor-pointer group relative overflow-hidden bg-[#0f172a]/30"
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
                            <div className="w-full flex flex-col items-center">
                                <div className="w-full h-40 mb-4 bg-[#0f172a] rounded-lg border border-white/10 flex items-center justify-center overflow-hidden relative">
                                    <img
                                        src={formData.image_url}
                                        alt="Preview"
                                        className="w-full h-full object-contain"
                                        onError={(e) => (e.currentTarget.style.display = 'none')}
                                    />
                                </div>
                                <p className="text-xs text-emerald-400 font-bold mb-2 flex items-center gap-1">
                                    <span className="w-2 h-2 rounded-full bg-emerald-500"></span> Image Loaded
                                </p>
                            </div>
                        ) : (
                            <>
                                <div className="w-12 h-12 bg-blue-500/10 text-blue-400 rounded-full flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                                    <Icons.Inventory className="w-6 h-6" />
                                </div>
                                <p className="text-sm font-medium text-slate-300">Drop your image here, or <span className="text-blue-400">browse</span></p>
                                <p className="text-xs text-slate-500 mt-1">Supports JPG, PNG</p>
                            </>
                        )}

                        <input
                            type="url"
                            placeholder="Paste Image URL here..."
                            className="mt-2 w-full bg-[#0f172a]/50 border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/50 text-center"
                            value={formData.image_url || ''}
                            onClick={(e) => e.stopPropagation()}
                            onChange={e => setFormData({ ...formData, image_url: e.target.value })}
                        />
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Product Name - Full Width */}
                    <div className="col-span-1 md:col-span-2">
                        <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Product Name</label>
                        <input
                            required
                            className="w-full bg-[#0f172a]/50 border border-white/10 rounded-xl px-4 py-3 text-white font-bold focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all placeholder-slate-500"
                            value={formData.name || ''}
                            onChange={e => setFormData({ ...formData, name: e.target.value })}
                            placeholder="e.g. Industrial Cutter X200"
                        />
                    </div>

                    {/* Row 1: Category & Vendor */}
                    <div>
                        <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Category</label>
                        <input
                            className="w-full bg-[#0f172a]/50 border border-white/10 rounded-xl px-4 py-3 text-white font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all placeholder-slate-500"
                            placeholder="e.g. Electronics"
                            value={formData.category || ''}
                            onChange={e => setFormData({ ...formData, category: e.target.value })}
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Vendor</label>
                        <div className="relative">
                            <select
                                className="w-full bg-[#0f172a]/50 border border-white/10 rounded-xl px-4 py-3 text-white font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all appearance-none"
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
                                <option value="" className="bg-[#1e293b]">Select Vendor</option>
                                {vendors.map((v: Vendor) => (
                                    <option key={v._id} value={v._id} className="bg-[#1e293b]">{v.name}</option>
                                ))}
                            </select>
                            <div className="absolute inset-y-0 right-0 flex items-center pr-4 pointer-events-none text-slate-500">
                                <Icons.ChevronDown className="w-4 h-4" />
                            </div>
                        </div>
                    </div>

                    {/* Row 2: HSN Code & Used In */}
                    <div>
                        <label className="block text-xs font-bold text-slate-400 uppercase mb-1">HSN Code</label>
                        <input
                            className="w-full bg-[#0f172a]/50 border border-white/10 rounded-xl px-4 py-3 text-white font-medium font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all placeholder-slate-500"
                            value={formData.hsn_code || ''}
                            onChange={e => setFormData({ ...formData, hsn_code: e.target.value })}
                            placeholder="e.g. 8479"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Used In (Machine/Location)</label>
                        <input
                            className="w-full bg-[#0f172a]/50 border border-white/10 rounded-xl px-4 py-3 text-white font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all placeholder-slate-500"
                            placeholder="e.g. Machine A"
                            value={formData.in_use || ''}
                            onChange={e => setFormData({ ...formData, in_use: e.target.value })}
                        />
                    </div>

                    {/* Description - Full Width */}
                    <div className="col-span-1 md:col-span-2">
                        <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Description</label>
                        <textarea
                            rows={3}
                            className="w-full bg-[#0f172a]/50 border border-white/10 rounded-xl px-4 py-3 text-white font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all resize-none placeholder-slate-500"
                            value={formData.description || ''}
                            onChange={e => setFormData({ ...formData, description: e.target.value })}
                            placeholder="Enter product details..."
                        />
                    </div>
                </div>
            </div>

            <div className="mt-8 flex justify-end gap-3 pt-6 border-t border-white/5">
                <button type="button" onClick={onCancel} className="px-6 py-3 rounded-xl font-bold text-slate-400 hover:bg-white/5 transition-colors">Cancel</button>
                <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-6 py-3 rounded-xl font-bold bg-blue-600 text-white hover:bg-blue-500 shadow-lg shadow-blue-500/20 transition-all transform hover:scale-105 disabled:opacity-50"
                >
                    {initialData ? 'Update Product' : 'Create Product'}
                </button>
            </div>
        </form>
    );
};
