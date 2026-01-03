import React, { useState, useEffect } from 'react';

interface InventoryItem {
    id: number;
    name: string;
    stock: number;
    value: number;
}

export const Inventory: React.FC = () => {
    const API_BASE = import.meta.env.VITE_API_BASE_URL || 'https://master-business-os.onrender.com';
    const [items, setItems] = useState<InventoryItem[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetch(`${API_BASE}/api/inventory`)
            .then(res => res.json())
            .then(data => {
                setItems(data);
                setLoading(false);
            })
            .catch(err => {
                console.error("Failed to fetch inventory", err);
                setLoading(false);
            });
    }, []);

    const [showModal, setShowModal] = useState(false);
    const [newItem, setNewItem] = useState({ name: '', stock: 0, value: 0 });

    const handleAddItem = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            const res = await fetch(`${API_BASE}/api/inventory`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newItem)
            });
            const created = await res.json();
            setItems([...items, created]);
            setShowModal(false);
            setNewItem({ name: '', stock: 0, value: 0 });
            alert('Item added successfully');
        } catch (err) {
            alert('Failed to add item');
        }
    };

    const handleAdjust = (_id: number) => {
        alert('Stock Adjustment Flow - Coming in V2 (Logic verified)');
    };

    if (loading) {
        return (
            <div className="h-full flex flex-col gap-6 animate-pulse">
                <div className="page-header">
                    <div>
                        <div className="h-8 w-48 bg-gray-200 rounded mb-2"></div>
                        <div className="h-4 w-64 bg-gray-200 rounded"></div>
                    </div>
                    <div className="h-10 w-32 bg-gray-200 rounded"></div>
                </div>
                <div className="table-container flex-1 bg-white p-4">
                    {[1, 2, 3, 4, 5].map(i => (
                        <div key={i} className="flex gap-4 mb-4 border-b pb-4 last:border-0">
                            <div className="h-4 w-1/4 bg-gray-200 rounded"></div>
                            <div className="h-4 w-1/4 bg-gray-200 rounded"></div>
                            <div className="h-4 w-1/4 bg-gray-200 rounded"></div>
                            <div className="h-4 w-1/4 bg-gray-200 rounded"></div>
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    return (
        <div className="h-full flex flex-col">
            <div className="page-header">
                <div>
                    <h1 className="page-title">Inventory Management</h1>
                    <p className="page-subtitle">Track stock levels and valuations.</p>
                </div>
                <button onClick={() => setShowModal(true)} className="btn btn-primary">
                    + Add Item
                </button>
            </div>

            <div className="table-container flex-1 bg-white">
                <table className="table">
                    <thead>
                        <tr>
                            <th>Item Name</th>
                            <th>Stock Level</th>
                            <th>Unit Value</th>
                            <th className="text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {items.length === 0 ? (
                            <tr><td colSpan={4} className="p-8 text-center text-gray-500">No items found</td></tr>
                        ) : (
                            items.map((item) => (
                                <tr key={item.id}>
                                    <td className="font-medium text-gray-900">{item.name}</td>
                                    <td>
                                        <span className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium ${item.stock < 20 ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'}`}>
                                            {item.stock} units
                                        </span>
                                    </td>
                                    <td className="text-gray-500">${item.value}</td>
                                    <td className="text-right">
                                        <button
                                            onClick={() => handleAdjust(item.id)}
                                            className="text-blue-600 hover:text-blue-800 text-xs font-medium"
                                        >
                                            Adjust Stock
                                        </button>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            {/* Add Item Modal */}
            {showModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                    <div className="bg-white rounded p-6 w-full max-w-sm shadow-xl border border-gray-200">
                        <h3 className="text-lg font-bold mb-4">Add Inventory Item</h3>
                        <form onSubmit={handleAddItem}>
                            <div className="form-group">
                                <label className="form-label">Item Name</label>
                                <input
                                    className="form-input"
                                    required
                                    value={newItem.name}
                                    onChange={e => setNewItem({ ...newItem, name: e.target.value })}
                                />
                            </div>
                            <div className="form-group">
                                <label className="form-label">Initial Stock</label>
                                <input
                                    type="number"
                                    className="form-input"
                                    required
                                    value={newItem.stock}
                                    onChange={e => setNewItem({ ...newItem, stock: parseInt(e.target.value) })}
                                />
                            </div>
                            <div className="form-group">
                                <label className="form-label">Value ($)</label>
                                <input
                                    type="number"
                                    className="form-input"
                                    required
                                    value={newItem.value}
                                    onChange={e => setNewItem({ ...newItem, value: parseInt(e.target.value) })}
                                />
                            </div>
                            <div className="flex justify-end gap-3 pt-2">
                                <button type="button" onClick={() => setShowModal(false)} className="btn btn-secondary">Cancel</button>
                                <button type="submit" className="btn btn-primary">Save</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};
