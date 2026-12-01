import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import api from '../../services/api';
import { Icons } from '../../components/Icons';
import { useToast } from '../../components/ui/Toast';
import { getInventoryItemImages, InventoryItem } from './inventory.service';
import { compressImageFileToDataUrl } from '../../utils/imageCompression';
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
    size: '',
    model_number: '',
    unit_price: 0,
    gst_rate: 18,
    margin_rate: 20,
    hsn_code: '',
    vendor_id: '',
    vendor_name: '',
    description: '',
    image_url: ''
};

const formatPrice = (amount: number) => Math.round(amount || 0).toLocaleString('en-IN');

export const parseNumericField = (value: unknown, fallback: number): number => {
    if (value === undefined || value === null || value === '') return fallback;
    const parsed = Number(value);
    return Number.isNaN(parsed) ? fallback : parsed;
};

export const buildSubmitPayload = (
    formData: Partial<InventoryItem>,
    options?: { omitImageUrl?: boolean }
): Partial<InventoryItem> => {
    const payload: Partial<InventoryItem> = {
        name: formData.name?.trim() || '',
        category: formData.category?.trim() || '',
        description: formData.description?.trim() ?? '',
        unit_price: parseNumericField(formData.unit_price, 0),
        reorder_level: parseNumericField(formData.reorder_level, 5),
        size: formData.size?.trim() || '',
        model_number: formData.model_number?.trim() || '',
        hsn_code: formData.hsn_code?.trim() || '',
        in_use: formData.in_use ?? '',
        gst_rate: parseNumericField(formData.gst_rate, 18),
        margin_rate: parseNumericField(formData.margin_rate, 20),
    };

    if (!options?.omitImageUrl) {
        payload.image_url = formData.image_url?.trim() || '';
    }

    if (formData.vendor_id) {
        payload.vendor_id = formData.vendor_id;
        payload.vendor_name = formData.vendor_name || '';
    }

    return payload;
};

export const InventoryForm: React.FC<InventoryFormProps> = ({ initialData, vendors, items, onSubmit, onCancel }) => {
    const { showToast } = useToast();
    const fileInputRef = useRef<HTMLInputElement>(null);
    const hasEditedCategoryRef = useRef(false);
    const hasTouchedImageRef = useRef(false);

    const [formData, setFormData] = useState<Partial<InventoryItem>>(defaultState);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [activeTab, setActiveTab] = useState<'general' | 'specs'>('general');
    const [availableMachines, setAvailableMachines] = useState<any[]>([]);
    const [machineModelsMap, setMachineModelsMap] = useState<Record<string, any[]>>({});
    const [selectedFleetId, setSelectedFleetId] = useState<string>('');
    const [customTagInput, setCustomTagInput] = useState('');
    const [isCustomCategory, setIsCustomCategory] = useState<boolean>(false);

    // Initialize form only when initialData changes — never let async /machines fetch overwrite user edits
    useEffect(() => {
        hasEditedCategoryRef.current = false;
        hasTouchedImageRef.current = false;
        setActiveTab('general');
        if (initialData) {
            setFormData({ ...defaultState, ...initialData });
            if (initialData._id && initialData.has_inline_image && !initialData.image_url) {
                getInventoryItemImages([initialData._id])
                    .then(images => {
                        const fetchedUrl = images[String(initialData._id)];
                        if (fetchedUrl && !hasTouchedImageRef.current) {
                            setFormData(prev => ({ ...prev, image_url: fetchedUrl }));
                        }
                    })
                    .catch(() => {});
            }
        } else {
            setFormData(defaultState);
            setIsCustomCategory(false);
        }
    }, [initialData]);

    // Sync custom category toggle once availableMachines resolves, unless user already changed category
    useEffect(() => {
        if (!initialData?.category || hasEditedCategoryRef.current) return;
        const inMachines = availableMachines.some(
            m => (m.name || '').trim().toLowerCase() === initialData.category!.trim().toLowerCase()
        );
        setIsCustomCategory(!inMachines);
    }, [initialData?.category, availableMachines]);

    useEffect(() => {
        api.get('/machines').then(async res => {
            if (res.data && res.data.data) {
                const machines = res.data.data;
                setAvailableMachines(machines);
                const modelsMap: Record<string, any[]> = {};
                await Promise.all(
                    machines.map(async (m: any) => {
                        try {
                            const id = m._id || m.id;
                            const modelsRes = await api.get(`/machines/${id}/models`);
                            if (modelsRes.data && modelsRes.data.data) {
                                const models = modelsRes.data.data;
                                if (m._id) modelsMap[String(m._id)] = models;
                                if (m.id) modelsMap[String(m.id)] = models;
                            }
                        } catch (err) {
                            console.error(`Error fetching models for machine ${m.name}:`, err);
                        }
                    })
                );
                setMachineModelsMap(modelsMap);
            }
        }).catch(err => console.error('Error fetching machines for Used In tags:', err));
    }, []);

    const categoryMachine = availableMachines.find(m => (m.name || '').trim().toLowerCase() === (formData.category || '').trim().toLowerCase());
    const activeFleetId = selectedFleetId || (categoryMachine ? String(categoryMachine._id || categoryMachine.id) : '');
    const activeFleetMachine = availableMachines.find(m => String(m._id || m.id) === activeFleetId);

    const selectedTags = formData.in_use
        ? formData.in_use.split(',').map(s => s.trim()).filter(Boolean)
        : [];

    const addTag = (tag: string) => {
        const trimmed = tag.trim();
        if (!trimmed) return;
        if (!selectedTags.includes(trimmed)) {
            setFormData({ ...formData, in_use: [...selectedTags, trimmed].join(', ') });
        }
        setCustomTagInput('');
    };

    const removeTag = (tagToRemove: string) => {
        const updated = selectedTags.filter(t => t !== tagToRemove);
        setFormData({ ...formData, in_use: updated.join(', ') });
    };

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        if (file.size > 5 * 1024 * 1024) {
            showToast('File size must be less than 5MB', 'error');
            return;
        }

        try {
            const compressedDataUrl = await compressImageFileToDataUrl(file);
            hasTouchedImageRef.current = true;
            setFormData(prev => ({ ...prev, image_url: compressedDataUrl }));
        } catch {
            showToast('Unable to process selected image.', 'error');
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        // 1. Validation (switch to General Info tab if a General tab field fails)
        if (!formData.name?.trim()) {
            setActiveTab('general');
            showToast('Product name is required', 'error');
            return;
        }

        if (!formData.category?.trim()) {
            setActiveTab('general');
            showToast('Please select or enter a category.', 'error');
            return;
        }

        if (!formData.vendor_id && (!initialData || initialData.vendor_id)) {
            setActiveTab('general');
            showToast('Please select the vendor.', 'error');
            return;
        }

        if (formData.unit_price === undefined || formData.unit_price === null || Number.isNaN(Number(formData.unit_price)) || formData.unit_price < 0) {
            setActiveTab('specs');
            showToast('Please enter a valid purchase price.', 'error');
            return;
        }

        // Local duplicate name pre-validation (case-insensitive)
        const newName = formData.name.trim().toLowerCase();
        const isDuplicate = items.some(item => 
            item.name.trim().toLowerCase() === newName && 
            (!initialData || String(item._id) !== String(initialData._id))
        );

        if (isDuplicate) {
            setActiveTab('general');
            showToast(`An item with name "${formData.name.trim()}" already exists in inventory.`, 'error');
            return;
        }

        setIsSubmitting(true);
        try {
            // 2. Prepare clean DTO payload without immutable Mongo metadata
            const omitImageUrl =
                !hasTouchedImageRef.current &&
                Boolean(initialData?.has_inline_image) &&
                !formData.image_url;
            const payload = buildSubmitPayload(formData, { omitImageUrl });

            await onSubmit(payload);
            // Success handled by parent (closing modal)
        } catch (error: any) {
            console.error(error);
            showToast(error.message || 'Failed to save product. Please try again.', 'error');
        } finally {
            setIsSubmitting(false);
        }
    };

    // Render helpers for tabs
    const renderGeneralInfo = () => (
        <motion.div
            key="general"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="flex flex-col gap-6"
        >
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                {/* Left Column: Image Section */}
                <div className="md:col-span-4 flex flex-col gap-3">
                    <label className="block text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider">Product Image</label>
                    <div
                        className="relative aspect-square w-full border-2 border-dashed border-slate-200 dark:border-dark-border rounded-2xl flex flex-col items-center justify-center text-center hover:bg-slate-50/50 dark:hover:bg-dark-hover hover:border-blue-400 dark:hover:border-blue-500 transition-all duration-300 cursor-pointer overflow-hidden bg-slate-50/30 dark:bg-dark-bg shadow-sm group"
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
                                <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-xs font-bold text-white gap-2">
                                    <Icons.Upload className="w-6 h-6" />
                                    <span>Change Image</span>
                                </div>
                            </>
                        ) : (
                            <div className="flex flex-col items-center p-4">
                                <div className="w-12 h-12 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border text-slate-400 rounded-full flex items-center justify-center mb-3 group-hover:scale-110 group-hover:text-blue-600 group-hover:border-blue-200 group-hover:shadow-md transition-all duration-300 shadow-sm">
                                    <Icons.Inventory className="w-6 h-6" />
                                </div>
                                <p className="text-sm font-bold text-slate-700 dark:text-slate-200">Upload Image</p>
                                <p className="text-[10px] font-medium text-slate-400 mt-1">Click to browse or drag & drop</p>
                            </div>
                        )}
                    </div>

                    <input
                        type="url"
                        placeholder="Or paste Image URL..."
                        className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-3 py-2 text-xs font-medium text-slate-900 dark:text-dark-text placeholder-slate-400 focus:outline-none focus:ring-4 focus:ring-blue-50 dark:focus:ring-blue-900/20 focus:border-blue-400 transition-all text-center shadow-sm"
                        value={formData.image_url || ''}
                        onClick={(e) => e.stopPropagation()}
                        onChange={e => {
                            hasTouchedImageRef.current = true;
                            const val = e.target.value;
                            setFormData(prev => ({ ...prev, image_url: val }));
                        }}
                    />
                </div>

                {/* Right Column: Fields Section */}
                <div className="md:col-span-8 flex flex-col gap-5">
                    {/* Product Name */}
                    <div>
                        <label className="block text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-1.5">Product Name <span className="text-red-500">*</span></label>
                        <input
                            required
                            className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-4 py-2.5 text-sm font-bold text-slate-900 dark:text-dark-text focus:outline-none focus:ring-4 focus:ring-blue-50 dark:focus:ring-blue-900/20 focus:border-blue-400 transition-all placeholder-slate-400 shadow-sm"
                            value={formData.name || ''}
                            onChange={e => setFormData({ ...formData, name: e.target.value })}
                            placeholder="e.g. Industrial Cutter X200"
                        />
                    </div>

                    {/* Category */}
                    <div>
                        <label className="block text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-1.5">Category <span className="text-red-500">*</span></label>
                        <div className="flex flex-col sm:flex-row gap-3">
                            <div className="flex-1 relative">
                                <select
                                    required={!isCustomCategory}
                                    className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-4 py-2.5 pr-10 text-sm font-bold text-slate-900 dark:text-dark-text focus:outline-none focus:ring-4 focus:ring-blue-50 dark:focus:ring-blue-900/20 focus:border-blue-400 transition-all appearance-none cursor-pointer shadow-sm hover:border-slate-300 dark:hover:border-slate-600"
                                    value={isCustomCategory ? 'CUSTOM' : (formData.category || '')}
                                    onChange={e => {
                                        hasEditedCategoryRef.current = true;
                                        const val = e.target.value;
                                        if (val === 'CUSTOM') {
                                            setIsCustomCategory(true);
                                            setFormData(prev => ({ ...prev, category: '' }));
                                        } else {
                                            setIsCustomCategory(false);
                                            setFormData(prev => ({ ...prev, category: val }));
                                        }
                                    }}
                                >
                                    <option value="" disabled>Select Category / Machine Type...</option>
                                    <optgroup label="Machine Categories (From Machines Hub)">
                                        {availableMachines.map(m => (
                                            <option key={m._id || m.id} value={m.name.trim()}>{m.name}</option>
                                        ))}
                                    </optgroup>
                                    <option value="CUSTOM">+ Add Custom Category (Write-In)...</option>
                                </select>
                                <div className="absolute inset-y-0 right-0 flex items-center pr-3.5 pointer-events-none text-slate-400">
                                    <Icons.ChevronDown className="w-4 h-4" />
                                </div>
                            </div>

                            {isCustomCategory && (
                                <div className="flex-1 animate-fadeIn">
                                    <input
                                        required
                                        type="text"
                                        className="w-full bg-white dark:bg-dark-card border border-blue-300 dark:border-blue-700/50 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-900 dark:text-dark-text focus:outline-none focus:ring-4 focus:ring-blue-50 dark:focus:ring-blue-900/20 focus:border-blue-500 transition-all placeholder-slate-400 shadow-sm"
                                        placeholder="Type custom category..."
                                        value={formData.category || ''}
                                        onChange={e => {
                                            hasEditedCategoryRef.current = true;
                                            const val = e.target.value;
                                            setFormData(prev => ({ ...prev, category: val }));
                                        }}
                                    />
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Vendor */}
                    <div>
                        <label className="block text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-1.5">Vendor <span className="text-red-500">*</span></label>
                        <div className="relative">
                            <select
                                required={!initialData || !!initialData.vendor_id}
                                className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-4 py-2.5 pr-10 text-sm font-bold text-slate-900 dark:text-dark-text focus:outline-none focus:ring-4 focus:ring-blue-50 dark:focus:ring-blue-900/20 focus:border-blue-400 transition-all appearance-none cursor-pointer shadow-sm hover:border-slate-300 dark:hover:border-slate-600"
                                value={formData.vendor_id || ''}
                                onChange={e => {
                                    const selectedId = e.target.value;
                                    const selectedVendor = vendors.find(v => v._id === selectedId);
                                    setFormData(prev => ({
                                        ...prev,
                                        vendor_id: selectedId,
                                        vendor_name: selectedVendor ? selectedVendor.name : ''
                                    }));
                                }}
                            >
                                <option value="" className="bg-white dark:bg-dark-card">Select Vendor</option>
                                {vendors.map((v: Vendor) => (
                                    <option key={v._id} value={v._id} className="bg-white dark:bg-dark-card">{v.name}</option>
                                ))}
                            </select>
                            <div className="absolute inset-y-0 right-0 flex items-center pr-3.5 pointer-events-none text-slate-500 dark:text-dark-muted">
                                <Icons.ChevronDown className="w-4 h-4" />
                            </div>
                        </div>
                    </div>

                </div>
            </div>

            {/* Identifier & Specs — below vendor section */}
            <div className="bg-slate-50/50 dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-2xl p-5 shadow-sm space-y-5">
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2 pb-3 border-b border-slate-200 dark:border-dark-border/60">
                    <Icons.Tag className="w-4 h-4 text-blue-500" /> Identifier &amp; Specs
                </h3>
                <div>
                    <label className="block text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-1.5">Description</label>
                    <textarea
                        rows={2}
                        className="w-full bg-white dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-900 dark:text-dark-text focus:outline-none focus:ring-4 focus:ring-blue-50 dark:focus:ring-blue-900/20 focus:border-blue-400 transition-all placeholder-slate-400 shadow-sm resize-y"
                        value={formData.description || ''}
                        onChange={e => {
                            const val = e.target.value;
                            setFormData(prev => ({ ...prev, description: val }));
                        }}
                        placeholder="e.g. Heavy duty pedestal block bearing for lathe spindle..."
                    />
                </div>
                <div>
                    <label className="block text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-1.5">Size / Dimensions</label>
                    <input
                        className="w-full bg-white dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-900 dark:text-dark-text focus:outline-none focus:ring-4 focus:ring-blue-50 dark:focus:ring-blue-900/20 focus:border-blue-400 transition-all placeholder-slate-400 shadow-sm"
                        value={formData.size || ''}
                        onChange={e => {
                            const val = e.target.value;
                            setFormData(prev => ({ ...prev, size: val }));
                        }}
                        placeholder="e.g. 12 inch / M8x40"
                    />
                </div>
            </div>
        </motion.div>
    );

    const renderSpecs = () => {
        const unitPrice = formData.unit_price || 0;
        const gstRate = formData.gst_rate !== undefined ? formData.gst_rate : 18;
        const marginRate = formData.margin_rate !== undefined ? formData.margin_rate : 20;

        const gstAmount = unitPrice * (gstRate / 100);
        const marginAmount = unitPrice * (marginRate / 100);
        const totalPrice = unitPrice + gstAmount + marginAmount;

        return (
            <motion.div
                key="specs"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
                className="flex flex-col gap-6"
            >
                <div className="bg-slate-50/50 dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-2xl p-5 shadow-sm space-y-5">
                    <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2 pb-3 border-b border-slate-200 dark:border-dark-border/60">
                        <Icons.CreditCard className="w-4 h-4 text-emerald-500" /> Pricing Information
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                    <div>
                        <label className="block text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-1.5">Purchase Price (₹) <span className="text-red-500">*</span></label>
                        <input
                            type="number"
                            step="any"
                            required
                            className="w-full bg-white dark:bg-dark-bg border border-emerald-200 dark:border-emerald-900/50 rounded-xl px-4 py-2.5 text-sm font-bold text-emerald-900 dark:text-emerald-300 focus:outline-none focus:ring-4 focus:ring-emerald-50 dark:focus:ring-emerald-900/20 focus:border-emerald-400 transition-all placeholder-slate-400 shadow-sm"
                            value={formData.unit_price ?? ''}
                            onChange={e => {
                                const val = e.target.value;
                                setFormData({ ...formData, unit_price: val === '' ? undefined : parseFloat(val) });
                            }}
                            onFocus={e => e.target.select()}
                            placeholder="0.00"
                        />
                    </div>
                    <div>
                        <label className="block text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-1.5">Default GST (%)</label>
                        <input
                            type="number"
                            step="any"
                            className="w-full bg-white dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-900 dark:text-dark-text focus:outline-none focus:ring-4 focus:ring-blue-50 dark:focus:ring-blue-900/20 focus:border-blue-400 transition-all placeholder-slate-400 shadow-sm"
                            value={formData.gst_rate ?? ''}
                            onChange={e => {
                                const val = e.target.value;
                                setFormData({ ...formData, gst_rate: val === '' ? undefined : parseFloat(val) });
                            }}
                            onFocus={e => e.target.select()}
                            placeholder="18"
                        />
                    </div>
                    <div>
                        <label className="block text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-1.5">Default Margin (%)</label>
                        <input
                            type="number"
                            step="any"
                            className="w-full bg-white dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-900 dark:text-dark-text focus:outline-none focus:ring-4 focus:ring-blue-50 dark:focus:ring-blue-900/20 focus:border-blue-400 transition-all placeholder-slate-400 shadow-sm"
                            value={formData.margin_rate ?? ''}
                            onChange={e => {
                                const val = e.target.value;
                                setFormData({ ...formData, margin_rate: val === '' ? undefined : parseFloat(val) });
                            }}
                            onFocus={e => e.target.select()}
                            placeholder="20"
                        />
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-200/60 dark:border-dark-border/40">
                    <div className="bg-slate-100/50 dark:bg-dark-bg/30 rounded-xl p-3 border border-slate-100 dark:border-dark-border/30">
                        <span className="block text-[10px] font-bold text-slate-400 dark:text-dark-muted uppercase tracking-wider mb-1">GST Amount</span>
                        <span className="text-sm font-bold text-slate-700 dark:text-slate-300">₹{formatPrice(gstAmount)}</span>
                    </div>
                    <div className="bg-slate-100/50 dark:bg-dark-bg/30 rounded-xl p-3 border border-slate-100 dark:border-dark-border/30">
                        <span className="block text-[10px] font-bold text-slate-400 dark:text-dark-muted uppercase tracking-wider mb-1">Margin Amount</span>
                        <span className="text-sm font-bold text-slate-700 dark:text-slate-300">₹{formatPrice(marginAmount)}</span>
                    </div>
                    <div className="bg-emerald-50 dark:bg-emerald-950/20 rounded-xl p-3 border border-emerald-100 dark:border-emerald-900/30">
                        <span className="block text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider mb-1">Total Price</span>
                        <span className="text-base font-extrabold text-emerald-700 dark:text-emerald-300">₹{formatPrice(totalPrice)}</span>
                    </div>
                </div>
            </div>

            {/* Compatibility — moved here from its own tab */}
            <div className="bg-slate-50/50 dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-2xl p-5 shadow-sm space-y-4">
                <div className="flex flex-col gap-1 mb-2">
                    <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                        <Icons.Zap className="w-4 h-4 text-amber-500" /> Machine Fleet Compatibility
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-dark-muted">Select which machines or locations this product is used in. This helps with filtering and organizing inventory for specific jobs.</p>
                </div>

                {/* Selected Tag Pills */}
                <div className="flex flex-wrap items-center gap-2 min-h-[40px] p-3 bg-white dark:bg-dark-bg rounded-xl border border-slate-200 dark:border-dark-border/60">
                    {selectedTags.length === 0 && (
                        <span className="text-xs text-slate-400 italic">No machines/locations assigned yet.</span>
                    )}
                    <AnimatePresence>
                        {selectedTags.map(tag => (
                            <motion.span
                                key={tag}
                                initial={{ opacity: 0, scale: 0.8 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.8 }}
                                transition={{ duration: 0.15 }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 rounded-lg text-xs font-bold border border-blue-200/60 dark:border-blue-800/60 shadow-sm"
                            >
                                <Icons.Zap className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                                {tag}
                                <button
                                    type="button"
                                    onClick={() => removeTag(tag)}
                                    className="hover:bg-blue-200 dark:hover:bg-blue-800 rounded p-0.5 text-blue-500 hover:text-blue-800 dark:hover:text-white transition-colors ml-1"
                                >
                                    <Icons.X className="w-3.5 h-3.5" />
                                </button>
                            </motion.span>
                        ))}
                    </AnimatePresence>
                </div>

                {/* Controls: 2-Tier Smart Selector & Scoped Write-In */}
                <div className="flex flex-col sm:flex-row gap-3 pt-3">
                    {!activeFleetId && (
                        <div className="flex-1 relative">
                            <select
                                value={selectedFleetId}
                                onChange={(e) => {
                                    const fleetId = e.target.value;
                                    setSelectedFleetId(fleetId);
                                }}
                                className="w-full bg-white dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl px-4 py-2.5 text-sm font-bold text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-4 focus:ring-blue-50 dark:focus:ring-blue-900/20 focus:border-blue-400 cursor-pointer appearance-none pr-10 shadow-sm hover:border-slate-300 dark:hover:border-slate-600"
                            >
                                <option value="">+ Pick Machine Fleet...</option>
                                {availableMachines.map(m => (
                                    <option key={m._id || m.id} value={String(m._id || m.id)}>{m.name}</option>
                                ))}
                            </select>
                            <div className="absolute inset-y-0 right-0 flex items-center pr-3.5 pointer-events-none text-slate-400">
                                <Icons.ChevronDown className="w-4 h-4" />
                            </div>
                        </div>
                    )}

                    {activeFleetId && (
                        <div className="flex-1 relative animate-fadeIn">
                            <select
                                value=""
                                onChange={(e) => {
                                    if (!activeFleetMachine) return;
                                    if (e.target.value === 'ALL') {
                                        addTag(activeFleetMachine.name.trim());
                                    } else {
                                        addTag(e.target.value);
                                    }
                                    if (selectedFleetId) setSelectedFleetId('');
                                }}
                                className="w-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700 rounded-xl px-4 py-2.5 text-sm font-bold text-emerald-800 dark:text-emerald-300 focus:outline-none focus:ring-4 focus:ring-emerald-50 dark:focus:ring-emerald-900/20 focus:border-emerald-500 cursor-pointer appearance-none pr-10 shadow-sm hover:border-emerald-400 dark:hover:border-emerald-600"
                            >
                                <option value="" disabled>+ Pick {activeFleetMachine?.name} Model...</option>
                                <option value="ALL">All Models (General {activeFleetMachine?.name})</option>
                                {(machineModelsMap[activeFleetId] || []).map(mod => (
                                    <option key={mod._id || mod.id} value={mod.model_number}>Model: {mod.model_number}</option>
                                ))}
                                {(machineModelsMap[activeFleetId] || []).length === 0 && (
                                    <option value="" disabled>(No sub-models inside Machines Hub yet — type model in box to right)</option>
                                )}
                            </select>
                            <div className="absolute inset-y-0 right-0 flex items-center pr-3.5 pointer-events-none text-emerald-600 dark:text-emerald-400">
                                <Icons.ChevronDown className="w-4 h-4" />
                            </div>
                        </div>
                    )}

                    {/* Scoped Write-In Box */}
                    <div className="flex items-center gap-2 flex-1 relative">
                        <input
                            type="text"
                            value={customTagInput}
                            onChange={(e) => setCustomTagInput(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                    e.preventDefault();
                                    if (activeFleetMachine && customTagInput.trim()) {
                                        addTag(customTagInput.trim());
                                        if (selectedFleetId) setSelectedFleetId('');
                                    } else if (customTagInput.trim()) {
                                        addTag(customTagInput);
                                    }
                                    setCustomTagInput('');
                                }
                            }}
                            placeholder={activeFleetMachine ? `Type model for ${activeFleetMachine.name}...` : "Type custom tag & press Enter..."}
                            className="w-full bg-white dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl pl-4 pr-[70px] py-2.5 text-sm text-slate-700 dark:text-slate-300 placeholder:text-slate-400 focus:outline-none focus:ring-4 focus:ring-blue-50 dark:focus:ring-blue-900/20 focus:border-blue-400 font-medium shadow-sm"
                        />
                        <button
                            type="button"
                            onClick={() => {
                                if (activeFleetMachine && customTagInput.trim()) {
                                    addTag(customTagInput.trim());
                                    if (selectedFleetId) setSelectedFleetId('');
                                } else if (customTagInput.trim()) {
                                    addTag(customTagInput);
                                }
                                setCustomTagInput('');
                            }}
                            disabled={!customTagInput.trim()}
                            className="absolute right-1.5 top-1.5 bottom-1.5 px-3 bg-blue-50 hover:bg-blue-100 dark:bg-blue-900/40 dark:hover:bg-blue-800 text-blue-600 dark:text-blue-300 rounded-lg text-xs font-bold transition-colors disabled:opacity-50 disabled:bg-slate-100 dark:disabled:bg-slate-800 disabled:text-slate-400 flex items-center gap-1"
                        >
                            <Icons.Plus className="w-3.5 h-3.5" /> Add
                        </button>
                    </div>
                </div>
            </div>
        </motion.div>
        );
    };

    return (
        <form onSubmit={handleSubmit} className="flex flex-col h-full bg-white dark:bg-dark-card overflow-hidden">
            {/* Tabs Header */}
            <div className="flex items-center gap-2 px-6 pt-4 pb-0 border-b border-slate-100 dark:border-dark-border bg-slate-50/50 dark:bg-dark-bg/50">
                {[
                    { id: 'general', label: 'General Info', icon: Icons.Inventory },
                    { id: 'specs', label: 'Pricing & Specs', icon: Icons.Tag },
                ].map(tab => {
                    const isActive = activeTab === tab.id;
                    const Icon = tab.icon;
                    return (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => setActiveTab(tab.id as any)}
                            className={`relative flex items-center gap-2 px-4 py-3 text-xs font-bold transition-colors rounded-t-lg ${isActive ? 'text-blue-600 dark:text-blue-400' : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'}`}
                        >
                            <Icon className={`w-4 h-4 ${isActive ? 'text-blue-500 dark:text-blue-400' : 'text-slate-400'}`} />
                            {tab.label}
                            {isActive && (
                                <motion.div
                                    layoutId="activeTabIndicator"
                                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-600 dark:bg-blue-400 rounded-t-full"
                                    transition={{ type: 'spring', bounce: 0.2, duration: 0.6 }}
                                />
                            )}
                        </button>
                    );
                })}
            </div>

            {/* Tab Content */}
            <div className="flex-1 overflow-y-auto custom-scrollbar p-6 bg-slate-50/20 dark:bg-dark-bg/20">
                <AnimatePresence mode="wait">
                    {activeTab === 'general' && renderGeneralInfo()}
                    {activeTab === 'specs' && renderSpecs()}
                </AnimatePresence>
            </div>

            {/* Footer */}
            <div className="p-4 px-6 border-t border-slate-100 dark:border-dark-border/60 bg-white dark:bg-dark-card flex items-center justify-between shrink-0">
                <button type="button" onClick={onCancel} className="px-5 py-2.5 rounded-xl text-sm font-bold text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-card hover:bg-slate-50 dark:hover:bg-dark-hover transition-colors shadow-sm">Cancel</button>
                
                <div className="flex items-center gap-3">
                    {/* Back Button */}
                    {activeTab === 'specs' && (
                        <button
                            type="button"
                            onClick={() => setActiveTab('general')}
                            className="px-5 py-2.5 rounded-xl text-sm font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-dark-hover hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors shadow-sm flex items-center gap-1.5"
                        >
                            <Icons.ChevronLeft className="w-4 h-4" /> Back
                        </button>
                    )}

                    {/* Next & Submit Buttons */}
                    {activeTab === 'general' && (
                        <button
                            type="button"
                            onClick={() => setActiveTab('specs')}
                            className="px-6 py-2.5 rounded-xl text-sm font-bold bg-blue-600 hover:bg-blue-700 text-white transition-all shadow-sm flex items-center justify-center gap-1.5 min-w-[150px] hover:shadow-md active:scale-98"
                        >
                            Next: Pricing &amp; Specs <Icons.ChevronRight className="w-4 h-4" />
                        </button>
                    )}

                    {activeTab === 'specs' && (
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="px-6 py-2.5 rounded-xl text-sm font-bold bg-blue-600 text-white hover:bg-blue-700 transition-all disabled:opacity-75 disabled:cursor-wait shadow-sm flex items-center justify-center gap-1.5 min-w-[150px] hover:shadow-md active:scale-98"
                        >
                            {isSubmitting ? (
                                <>
                                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                    {initialData ? 'Updating...' : 'Creating...'}
                                </>
                            ) : (
                                initialData ? 'Update Product' : 'Create Product'
                            )}
                        </button>
                    )}
                </div>
            </div>
        </form>
    );
};
