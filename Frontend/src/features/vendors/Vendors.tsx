import React, { useState, useEffect } from 'react';
import { PageHeader } from '../../components/ui/PageHeader';
import { GlassCard } from '../../components/ui/GlassCard';
import { Icons } from '../../components/Icons';

interface Vendor {
    id: number;
    name: string;
    contact_person?: string;
    phone?: string;
    email?: string;
    address?: string;
    tax_id?: string;
}

export const Vendors: React.FC = () => {
    const API_BASE = import.meta.env.VITE_API_BASE_URL || 'https://master-business-os.onrender.com';
    const [vendors, setVendors] = useState<Vendor[]>([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [newVendor, setNewVendor] = useState<Partial<Vendor>>({});

    useEffect(() => {
        fetchVendors();
    }, []);

    const fetchVendors = () => {
        setLoading(true);
        fetch(`${API_BASE}/api/vendors`)
            .then(res => res.json())
            .then(data => {
                setVendors(Array.isArray(data) ? data : []);
                setLoading(false);
            })
            .catch(err => {
                console.error("Failed to fetch vendors", err);
                setLoading(false);
            });
    };

    const [fetchingGST, setFetchingGST] = useState(false);

    const handleFetchGST = async () => {
        if (!newVendor.tax_id || newVendor.tax_id.length !== 15) {
            alert('Please enter a valid 15-character GST Number first');
            return;
        }

        setFetchingGST(true);
        try {
            const res = await fetch(`${API_BASE}/api/vendors/lookup/${newVendor.tax_id}`);
            const data = await res.json();

            if (res.ok) {
                setNewVendor(prev => ({
                    ...prev,
                    name: data.name || prev.name,
                    address: data.address || prev.address,
                    contact_person: data.contact_person || prev.contact_person,
                    email: data.email || prev.email,
                    phone: data.phone || prev.phone
                }));
            } else {
                alert(data.error || 'Failed to fetch GST details');
            }
        } catch (err) {
            console.error("GST Fetch error:", err);
            alert('Error connecting to server');
        } finally {
            setFetchingGST(false);
        }
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            const res = await fetch(`${API_BASE}/api/vendors`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newVendor)
            });
            if (res.ok) {
                fetchVendors();
                setShowModal(false);
                setNewVendor({});
            } else {
                alert('Failed to save vendor');
            }
        } catch (err) {
            alert('Error saving vendor');
        }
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
                <div className="p-6 border-b border-gray-200">
                    <h3 className="font-bold text-gray-800 text-lg flex items-center gap-2">
                        <Icons.Reports className="text-gray-400" />
                        Vendor List
                    </h3>
                </div>
                <div className="flex-1 overflow-y-auto p-6 bg-gray-50/30">
                    {loading ? (
                        <div className="text-center text-gray-400 p-10">Loading vendors...</div>
                    ) : vendors.length === 0 ? (
                        <div className="text-center text-gray-500 p-10">No vendors found. Add one to get started.</div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {vendors.map(vendor => (
                                <div key={vendor.id} className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm hover:shadow-md transition-all">
                                    <h3 className="font-bold text-lg text-gray-900 mb-2">{vendor.name}</h3>
                                    <div className="space-y-2 text-sm text-gray-600">
                                        <div className="flex items-center gap-2"><Icons.Users className="w-4 h-4 text-gray-400" /> {vendor.contact_person || 'N/A'}</div>
                                        <div className="flex items-center gap-2"><Icons.Alert className="w-4 h-4 text-gray-400" /> {vendor.phone || 'N/A'}</div>
                                        <div className="truncate">{vendor.email}</div>
                                        {vendor.tax_id && (
                                            <div className="flex items-center gap-2 pt-2 border-t border-gray-100 mt-2">
                                                <span className="text-xs font-bold bg-blue-50 text-blue-600 px-2 py-1 rounded">GST: {vendor.tax_id}</span>
                                            </div>
                                        )}
                                        {vendor.address && <div className="text-xs text-gray-400 mt-1 line-clamp-2">{vendor.address}</div>}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </GlassCard>

            {showModal && (
                <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-3xl w-full max-w-lg shadow-2xl border border-gray-100 p-6 animate-in fade-in zoom-in">
                        <h3 className="text-xl font-black text-gray-900 mb-6">Add New Vendor</h3>
                        <form onSubmit={handleSave} className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">GST Number</label>
                                <div className="flex gap-2">
                                    <input
                                        className="flex-1 bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all uppercase"
                                        placeholder="e.g. 29ABCDE1234F1Z5"
                                        maxLength={15}
                                        value={newVendor.tax_id || ''}
                                        onChange={e => setNewVendor({ ...newVendor, tax_id: e.target.value.toUpperCase() })}
                                    />
                                    <button
                                        type="button"
                                        onClick={handleFetchGST}
                                        disabled={fetchingGST || !newVendor.tax_id || newVendor.tax_id.length !== 15}
                                        className="bg-blue-600 text-white px-4 rounded-xl font-bold text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-blue-700 transition-colors"
                                    >
                                        {fetchingGST ? '...' : 'Fetch'}
                                    </button>
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Vendor Name</label>
                                <input required className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all" value={newVendor.name || ''} onChange={e => setNewVendor({ ...newVendor, name: e.target.value })} />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Contact Person</label>
                                <input className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all" value={newVendor.contact_person || ''} onChange={e => setNewVendor({ ...newVendor, contact_person: e.target.value })} />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Phone</label>
                                    <input className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all" value={newVendor.phone || ''} onChange={e => setNewVendor({ ...newVendor, phone: e.target.value })} />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Email</label>
                                    <input className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all" value={newVendor.email || ''} onChange={e => setNewVendor({ ...newVendor, email: e.target.value })} />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Address</label>
                                <textarea rows={2} className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all resize-none" value={newVendor.address || ''} onChange={e => setNewVendor({ ...newVendor, address: e.target.value })} />
                            </div>

                            <div className="flex justify-end gap-3 mt-6">
                                <button type="button" onClick={() => setShowModal(false)} className="px-6 py-3 rounded-xl font-bold text-gray-500 hover:bg-gray-100 transition-colors">Cancel</button>
                                <button type="submit" className="px-6 py-3 rounded-xl font-bold bg-blue-600 text-white hover:bg-blue-700 shadow-lg shadow-blue-200 transition-all transform hover:scale-105">Save Vendor</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};
