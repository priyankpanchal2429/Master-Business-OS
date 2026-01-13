import React, { useState, useEffect } from 'react';
import { Icons } from '../../components/Icons';
import { useToast } from '../../components/ui/Toast';
import { lookupGST, Vendor } from './vendor.service';

interface VendorFormProps {
    initialData?: Vendor;
    onSubmit: (data: Partial<Vendor>) => Promise<void>;
    onCancel: () => void;
}

export const VendorForm: React.FC<VendorFormProps> = ({ initialData, onSubmit, onCancel }) => {
    const { showToast } = useToast();
    const [formData, setFormData] = useState<Partial<Vendor>>({});
    const [fetchingGST, setFetchingGST] = useState(false);

    useEffect(() => {
        if (initialData) {
            setFormData(initialData);
        } else {
            setFormData({});
        }
    }, [initialData]);

    const handleFetchGST = async () => {
        if (!formData.tax_id || formData.tax_id.length !== 15) {
            showToast('Please enter a valid 15-character GST Number first', 'error');
            return;
        }

        setFetchingGST(true);
        try {
            const data = await lookupGST(formData.tax_id);
            setFormData(prev => ({
                ...prev,
                name: data.name || prev.name,
                address: data.address || prev.address,
                contact_person: data.contact_person || prev.contact_person,
                email: data.email || prev.email,
                phone: data.phone || prev.phone
            }));
            showToast('GST Details fetched successfully', 'success');
        } catch (err) {
            console.error("GST Fetch error:", err);
            showToast('Failed to fetch GST details', 'error');
        } finally {
            setFetchingGST(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            await onSubmit(formData);
        } catch (error) {
            console.error(error);
            showToast('Failed to save vendor', 'error');
        }
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-4">
            <div>
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">GST Number</label>
                <div className="flex gap-2">
                    <input
                        className="flex-1 bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 font-mono text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all uppercase"
                        placeholder="e.g. 29ABCDE1234F1Z5"
                        maxLength={15}
                        value={formData.tax_id || ''}
                        onChange={e => setFormData({ ...formData, tax_id: e.target.value.toUpperCase() })}
                    />
                    <button
                        type="button"
                        onClick={handleFetchGST}
                        disabled={fetchingGST || !formData.tax_id || formData.tax_id.length !== 15}
                        className="bg-blue-600 text-white px-4 rounded-xl font-bold text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-blue-700 transition-colors"
                    >
                        {fetchingGST ? '...' : 'Fetch'}
                    </button>
                </div>
            </div>

            <div>
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Vendor Name <span className="text-red-500">*</span></label>
                <input
                    required
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                    value={formData.name || ''}
                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                />
            </div>

            <div>
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Contact Person</label>
                <input
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                    value={formData.contact_person || ''}
                    onChange={e => setFormData({ ...formData, contact_person: e.target.value })}
                />
            </div>

            <div className="grid grid-cols-2 gap-4">
                <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Phone</label>
                    <input
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                        value={formData.phone || ''}
                        onChange={e => setFormData({ ...formData, phone: e.target.value })}
                    />
                </div>
                <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Email</label>
                    <input
                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                        value={formData.email || ''}
                        onChange={e => setFormData({ ...formData, email: e.target.value })}
                    />
                </div>
            </div>

            <div>
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Address</label>
                <textarea
                    rows={2}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all resize-none"
                    value={formData.address || ''}
                    onChange={e => setFormData({ ...formData, address: e.target.value })}
                />
            </div>

            <div className="flex justify-end gap-3 mt-6">
                <button type="button" onClick={onCancel} className="px-6 py-3 rounded-xl font-bold text-gray-500 hover:bg-gray-100 transition-colors">Cancel</button>
                <button type="submit" className="px-6 py-3 rounded-xl font-bold bg-blue-600 text-white hover:bg-blue-700 shadow-lg shadow-blue-200 transition-all transform hover:scale-105">
                    {initialData ? 'Update Vendor' : 'Save Vendor'}
                </button>
            </div>
        </form>
    );
};
