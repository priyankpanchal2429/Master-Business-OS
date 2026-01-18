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
        <form onSubmit={handleSubmit} className="space-y-4">
            <div>
                <label className="block text-xs font-bold text-slate-400 uppercase mb-1">GST Number</label>
                <input
                    className="w-full bg-[#0f172a]/50 border border-white/10 rounded-xl px-4 py-3 font-mono text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all uppercase placeholder-slate-600"
                    placeholder="e.g. 29ABCDE1234F1Z5"
                    maxLength={15}
                    value={formData.tax_id || ''}
                    onChange={e => setFormData({ ...formData, tax_id: e.target.value.toUpperCase() })}
                />
            </div>

            <div>
                <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Vendor Name <span className="text-red-500">*</span></label>
                <input
                    required
                    className="w-full bg-[#0f172a]/50 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all placeholder-slate-600"
                    value={formData.name || ''}
                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                />
            </div>

            <div>
                <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Contact Person</label>
                <input
                    className="w-full bg-[#0f172a]/50 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all placeholder-slate-600"
                    value={formData.contact_person || ''}
                    onChange={e => setFormData({ ...formData, contact_person: e.target.value })}
                />
            </div>

            <div className="grid grid-cols-2 gap-4">
                <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Phone</label>
                    <input
                        className="w-full bg-[#0f172a]/50 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all placeholder-slate-600"
                        value={formData.phone || ''}
                        onChange={e => setFormData({ ...formData, phone: e.target.value })}
                    />
                </div>
                <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Email</label>
                    <input
                        className="w-full bg-[#0f172a]/50 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all placeholder-slate-600"
                        value={formData.email || ''}
                        onChange={e => setFormData({ ...formData, email: e.target.value })}
                    />
                </div>
            </div>

            <div>
                <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Address</label>
                <textarea
                    rows={2}
                    className="w-full bg-[#0f172a]/50 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all resize-none placeholder-slate-600"
                    value={formData.address || ''}
                    onChange={e => setFormData({ ...formData, address: e.target.value })}
                />
            </div>

            <div className="flex justify-end gap-3 mt-6">
                <button
                    type="button"
                    onClick={onCancel}
                    className="px-6 py-3 rounded-xl font-bold text-slate-400 hover:bg-white/5 transition-colors"
                    disabled={isSubmitting}
                >
                    Cancel
                </button>
                <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-6 py-3 rounded-xl font-bold bg-blue-600 text-white hover:bg-blue-500 shadow-lg shadow-blue-500/30 transition-all transform hover:scale-105 disabled:opacity-70 disabled:scale-100 disabled:cursor-wait flex items-center gap-2"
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
