import React, { useState, useEffect, useRef } from 'react';
import api from '../../services/api';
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

export const InventoryForm: React.FC<InventoryFormProps> = ({ initialData, vendors, items, onSubmit, onCancel }) => {
    const { showToast } = useToast();
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [formData, setFormData] = useState<Partial<InventoryItem>>(defaultState);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [availableMachines, setAvailableMachines] = useState<any[]>([]);
    const [machineModelsMap, setMachineModelsMap] = useState<Record<string, any[]>>({});
    const [selectedFleetId, setSelectedFleetId] = useState<string>('');
    const [customTagInput, setCustomTagInput] = useState('');
    const [isCustomCategory, setIsCustomCategory] = useState<boolean>(false);

    useEffect(() => {
        if (initialData) {
            setFormData(initialData);
            const inMachines = availableMachines.some(m => (m.name || '').trim().toLowerCase() === (initialData.category || '').trim().toLowerCase());
            if (initialData.category && !inMachines) {
                setIsCustomCategory(true);
            } else {
                setIsCustomCategory(false);
            }
        } else {
            setFormData(defaultState);
            setIsCustomCategory(false);
        }
    }, [initialData, availableMachines]);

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
                unit_price: Number(formData.unit_price) || 0,
                reorder_level: Number(formData.reorder_level) || 5,
                size: formData.size?.trim() || '',
                model_number: formData.model_number?.trim() || '',
                gst_rate: Number(formData.gst_rate) || 18,
                margin_rate: Number(formData.margin_rate) || 20,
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

                    {/* Category */}
                    <div>
                        <label className="block text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-1">Category *</label>
                        <div className="flex flex-col sm:flex-row gap-2">
                            <div className="flex-1 relative">
                                <select
                                    required={!isCustomCategory}
                                    className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-4 py-2.5 pr-8 text-sm font-bold text-slate-900 dark:text-dark-text focus:outline-none focus:ring-4 focus:ring-blue-50 focus:border-blue-400 transition-all appearance-none cursor-pointer shadow-sm"
                                    value={isCustomCategory ? 'CUSTOM' : (formData.category || '')}
                                    onChange={e => {
                                        const val = e.target.value;
                                        if (val === 'CUSTOM') {
                                            setIsCustomCategory(true);
                                            setFormData({ ...formData, category: '' });
                                        } else {
                                            setIsCustomCategory(false);
                                            setFormData({ ...formData, category: val });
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
                                <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none text-slate-400">
                                    <Icons.ChevronDown className="w-4 h-4" />
                                </div>
                            </div>

                            {isCustomCategory && (
                                <div className="flex-1 animate-fadeIn">
                                    <input
                                        required
                                        type="text"
                                        className="w-full bg-white dark:bg-dark-card border border-blue-300 dark:border-blue-700 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-900 dark:text-dark-text focus:outline-none focus:ring-4 focus:ring-blue-50 focus:border-blue-500 transition-all placeholder-slate-400 shadow-sm"
                                        placeholder="Type custom category..."
                                        value={formData.category || ''}
                                        onChange={e => setFormData({ ...formData, category: e.target.value })}
                                    />
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Used In / Machine Compatibility Multi-Select Tag Pills */}
                    <div>
                        <label className="block text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-1">Used In (Machine Fleet Compatibility)</label>
                        <div className="p-3 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl shadow-sm space-y-3">
                            {/* Selected Tag Pills */}
                            <div className="flex flex-wrap items-center gap-2 min-h-[32px]">
                                {selectedTags.length === 0 && (
                                    <span className="text-xs text-slate-400 italic">No machines/locations assigned yet. Select from fleet below or type custom tag.</span>
                                )}
                                {selectedTags.map(tag => (
                                    <span
                                        key={tag}
                                        className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-blue-50 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 rounded-lg text-xs font-bold border border-blue-200/60 dark:border-blue-800/60"
                                    >
                                        <Icons.Zap className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                                        {tag}
                                        <button
                                            type="button"
                                            onClick={() => removeTag(tag)}
                                            className="hover:bg-blue-200 dark:hover:bg-blue-800 rounded p-0.5 text-blue-500 hover:text-blue-800 dark:hover:text-white transition-colors"
                                        >
                                            <Icons.X className="w-3 h-3" />
                                        </button>
                                    </span>
                                ))}
                            </div>

                            {/* Controls: Always-On 2-Tier Smart Selector & Scoped Write-In */}
                            <div className="flex flex-col sm:flex-row gap-2 border-t border-slate-100 dark:border-dark-border/60 pt-2.5">
                                {/* Tier 1: Fleet Picker (Hidden when a machine is already selected above in Category) */}
                                {!activeFleetId && (
                                    <div className="flex-1 relative">
                                        <select
                                            value={selectedFleetId}
                                            onChange={(e) => {
                                                const fleetId = e.target.value;
                                                setSelectedFleetId(fleetId);
                                            }}
                                            className="w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-lg px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-300 focus:outline-none focus:border-blue-500 cursor-pointer appearance-none pr-8"
                                        >
                                            <option value="">+ Pick Machine Fleet...</option>
                                            {availableMachines.map(m => (
                                                <option key={m._id || m.id} value={String(m._id || m.id)}>{m.name}</option>
                                            ))}
                                        </select>
                                        <div className="absolute inset-y-0 right-0 flex items-center pr-2.5 pointer-events-none text-slate-400">
                                            <Icons.ChevronDown className="w-3.5 h-3.5" />
                                        </div>
                                    </div>
                                )}

                                {/* Tier 2: Model Picker (Automatically activates when Category or Step 1 is selected) */}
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
                                            className="w-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700 rounded-lg px-3 py-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300 focus:outline-none focus:border-emerald-500 cursor-pointer appearance-none pr-8 shadow-sm"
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
                                        <div className="absolute inset-y-0 right-0 flex items-center pr-2.5 pointer-events-none text-emerald-600 dark:text-emerald-400">
                                            <Icons.ChevronDown className="w-3.5 h-3.5" />
                                        </div>
                                    </div>
                                )}

                                {/* Scoped Write-In Box */}
                                <div className="flex items-center gap-1.5 flex-1">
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
                                        placeholder={activeFleetMachine ? `Type model for ${activeFleetMachine.name} & Enter...` : "Type custom tag & press Enter..."}
                                        className="w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-lg px-3 py-1.5 text-xs text-slate-700 dark:text-slate-300 placeholder:text-slate-400 focus:outline-none focus:border-blue-500 font-medium"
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
                                        className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-dark-hover dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-lg text-xs font-bold transition-colors disabled:opacity-50 flex items-center gap-1 shrink-0"
                                    >
                                        <Icons.Plus className="w-3.5 h-3.5 shrink-0" /> Add
                                    </button>
                                </div>
                            </div>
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

                    {/* Specifications Grid: Size, Model Number, Purchase Price, GST, Margin */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                            <label className="block text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-1">Size</label>
                            <input
                                className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-3 py-2 text-sm font-semibold text-slate-900 dark:text-dark-text focus:outline-none focus:ring-4 focus:ring-blue-50 focus:border-blue-400 transition-all placeholder-slate-400 shadow-sm"
                                value={formData.size || ''}
                                onChange={e => setFormData({ ...formData, size: e.target.value })}
                                placeholder="e.g. 12 inch / M8x40"
                            />
                        </div>
                        <div>
                            <label className="block text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-1">Model Number / SKU</label>
                            <input
                                className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-3 py-2 text-sm font-semibold text-slate-900 dark:text-dark-text focus:outline-none focus:ring-4 focus:ring-blue-50 focus:border-blue-400 transition-all placeholder-slate-400 shadow-sm"
                                value={formData.model_number || ''}
                                onChange={e => setFormData({ ...formData, model_number: e.target.value })}
                                placeholder="e.g. REG-1816-M"
                            />
                        </div>
                        <div>
                            <label className="block text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-1">Purchase Price (₹) *</label>
                            <input
                                type="number"
                                step="any"
                                required
                                className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-3 py-2 text-sm font-bold text-slate-900 dark:text-dark-text focus:outline-none focus:ring-4 focus:ring-blue-50 focus:border-blue-400 transition-all placeholder-slate-400 shadow-sm"
                                value={formData.unit_price ?? ''}
                                onChange={e => setFormData({ ...formData, unit_price: parseFloat(e.target.value) || 0 })}
                                placeholder="0.00"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="block text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-1">Default GST (%)</label>
                            <input
                                type="number"
                                step="any"
                                className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-3 py-2 text-sm font-semibold text-slate-900 dark:text-dark-text focus:outline-none focus:ring-4 focus:ring-blue-50 focus:border-blue-400 transition-all placeholder-slate-400 shadow-sm"
                                value={formData.gst_rate ?? 18}
                                onChange={e => setFormData({ ...formData, gst_rate: parseFloat(e.target.value) || 0 })}
                                placeholder="18"
                            />
                        </div>
                        <div>
                            <label className="block text-[10px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-1">Default Margin (%)</label>
                            <input
                                type="number"
                                step="any"
                                className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-3 py-2 text-sm font-semibold text-slate-900 dark:text-dark-text focus:outline-none focus:ring-4 focus:ring-blue-50 focus:border-blue-400 transition-all placeholder-slate-400 shadow-sm"
                                value={formData.margin_rate ?? 20}
                                onChange={e => setFormData({ ...formData, margin_rate: parseFloat(e.target.value) || 0 })}
                                placeholder="20"
                            />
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
                    className="px-6 py-2.5 rounded-xl text-sm font-bold bg-blue-600 text-white hover:bg-blue-700 transition-all disabled:opacity-75 disabled:cursor-wait shadow-sm flex items-center justify-center gap-2 min-w-[150px]"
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
            </div>
        </form>
    );
};
