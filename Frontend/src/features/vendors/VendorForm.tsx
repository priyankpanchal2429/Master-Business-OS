import React, { useState, useEffect } from 'react';
import { useToast } from '../../components/ui/Toast';
import { Vendor } from './vendor.service';

interface VendorFormProps {
    initialData?: Vendor;
    onSubmit: (data: Partial<Vendor>) => Promise<void>;
    onCancel: () => void;
}

export const VendorForm: React.FC<VendorFormProps> = ({ initialData, onSubmit, onCancel }) => {
    const { showToast } = useToast();
    const [formData, setFormData] = useState<Partial<Vendor>>({});

    const [isSubmitting, setIsSubmitting] = useState(false);

    useEffect(() => {
        if (initialData) {
            setFormData(initialData);
        } else {
            setFormData({});
        }
    }, [initialData]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);
        try {
            await onSubmit(formData);
        } catch (error) {
            console.error(error);
            showToast('Failed to save vendor', 'error');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-5">
            <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-2">Company Name <span className="text-red-500">*</span></label>
                <input
                    required
                    className="w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl px-4 py-3 font-medium text-slate-900 dark:text-dark-text focus:outline-none focus:ring-4 focus:ring-blue-50 focus:border-blue-400 transition-all placeholder-slate-400"
                    placeholder="Enter company / vendor name"
                    value={formData.name || ''}
                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                />
            </div>

            <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-2">Contact Person</label>
                <input
                    className="w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl px-4 py-3 font-medium text-slate-900 dark:text-dark-text focus:outline-none focus:ring-4 focus:ring-blue-50 focus:border-blue-400 transition-all placeholder-slate-400"
                    placeholder="Enter primary contact person"
                    value={formData.contact_person || ''}
                    onChange={e => setFormData({ ...formData, contact_person: e.target.value })}
                />
            </div>

            <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-2">Contact No</label>
                <input
                    className="w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl px-4 py-3 font-medium text-slate-900 dark:text-dark-text focus:outline-none focus:ring-4 focus:ring-blue-50 focus:border-blue-400 transition-all placeholder-slate-400"
                    placeholder="e.g. +91 98765 43210"
                    value={formData.phone || ''}
                    onChange={e => setFormData({ ...formData, phone: e.target.value })}
                />
            </div>

            <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-2">Address</label>
                <textarea
                    rows={2}
                    className="w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl px-4 py-3 font-medium text-slate-900 dark:text-dark-text focus:outline-none focus:ring-4 focus:ring-blue-50 focus:border-blue-400 transition-all resize-none placeholder-slate-400"
                    placeholder="Enter complete address details"
                    value={formData.address || ''}
                    onChange={e => setFormData({ ...formData, address: e.target.value })}
                />
            </div>

            <div className="grid grid-cols-2 gap-4 pt-1">
                <div>
                    <label className="block text-[11px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-2">GSTIN</label>
                    <input
                        className="w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl px-4 py-3 font-mono font-medium text-slate-900 dark:text-dark-text focus:outline-none focus:ring-4 focus:ring-blue-50 focus:border-blue-400 transition-all uppercase placeholder-slate-400"
                        placeholder="e.g. 29ABCDE1234F1Z5"
                        maxLength={15}
                        value={formData.gstin || formData.tax_id || ''}
                        onChange={e => {
                            const val = e.target.value.toUpperCase();
                            const autoPan = val.length >= 12 ? val.substring(2, 12) : formData.pan_number;
                            setFormData({
                                ...formData,
                                tax_id: val,
                                gstin: val,
                                pan_number: autoPan || ''
                            });
                        }}
                    />
                </div>
                <div>
                    <label className="block text-[11px] font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wider mb-2">PAN</label>
                    <input
                        className="w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl px-4 py-3 font-mono font-medium text-slate-900 dark:text-dark-text focus:outline-none focus:ring-4 focus:ring-blue-50 focus:border-blue-400 transition-all uppercase placeholder-slate-400"
                        placeholder="e.g. ABCDE1234F"
                        maxLength={10}
                        value={formData.pan_number || ''}
                        onChange={e => setFormData({ ...formData, pan_number: e.target.value.toUpperCase() })}
                    />
                </div>
            </div>

            <div className="flex justify-end gap-3 mt-8">
                <button
                    type="button"
                    onClick={onCancel}
                    className="px-6 py-3 rounded-xl font-bold text-slate-600 dark:text-slate-300 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border hover:bg-slate-50 dark:hover:bg-dark-hover transition-colors"
                    disabled={isSubmitting}
                >
                    Cancel
                </button>
                <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-6 py-3 rounded-xl font-bold bg-blue-600 text-white hover:bg-blue-700 shadow-sm transition-all disabled:opacity-70 disabled:cursor-wait flex items-center justify-center gap-2 min-w-[140px]"
                >
                    {isSubmitting ? (
                        <>
                            <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            {initialData ? 'Updating...' : 'Saving...'}
                        </>
                    ) : (
                        initialData ? 'Update Vendor' : 'Save Vendor'
                    )}
                </button>
            </div>
        </form>
    );
};
