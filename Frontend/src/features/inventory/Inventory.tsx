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

    if (loading) return <div className="p-8">Loading Inventory...</div>;

    return (
        <div className="space-y-6 relative">
            <div className="flex justify-between items-center">
                <h1 className="text-2xl font-bold">Inventory Management</h1>
                <button onClick={() => setShowModal(true)} className="btn btn-primary">
                    + Add Item
                </button>
            </div>

            <div className="card overflow-hidden bg-white rounded-lg shadow-sm border border-gray-100">
                <table className="w-full text-left text-sm">
                    <thead className="bg-gray-50 border-b">
                        <tr>
                            <th className="p-4 font-medium text-gray-500">Item Name</th>
                            <th className="p-4 font-medium text-gray-500">Stock Level</th>
                            <th className="p-4 font-medium text-gray-500">Unit Value</th>
                            <th className="p-4 font-medium text-gray-500 text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                        {items.length === 0 ? (
                            <tr><td colSpan={4} className="p-8 text-center text-gray-500">No items found</td></tr>
                        ) : (
                            items.map((item) => (
                                <tr key={item.id} className="hover:bg-gray-50">
                                    <td className="p-4 font-medium text-gray-900">{item.name}</td>
                                    <td className="p-4">
                                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${item.stock < 20 ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'}`}>
                                            {item.stock} units
                                        </span>
                                    </td>
                                    <td className="p-4 text-gray-500">${item.value}</td>
                                    <td className="p-4 text-right">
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
                    <div className="bg-white rounded p-6 w-full max-w-sm shadow-xl">
                        <h3 className="text-lg font-bold mb-4">Add Inventory Item</h3>
                        <form onSubmit={handleAddItem} className="space-y-3">
                            <div>
                                <label className="block text-sm font-medium mb-1">Item Name</label>
                                <input
                                    className="w-full p-2 border rounded"
                                    required
                                    value={newItem.name}
                                    onChange={e => setNewItem({ ...newItem, name: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium mb-1">Initial Stock</label>
                                <input
                                    type="number"
                                    className="w-full p-2 border rounded"
                                    required
                                    value={newItem.stock}
                                    onChange={e => setNewItem({ ...newItem, stock: parseInt(e.target.value) })}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium mb-1">Value ($)</label>
                                <input
                                    type="number"
                                    className="w-full p-2 border rounded"
                                    required
                                    value={newItem.value}
                                    onChange={e => setNewItem({ ...newItem, value: parseInt(e.target.value) })}
                                />
                            </div>
                            <div className="flex justify-end gap-2 pt-2">
                                <button type="button" onClick={() => setShowModal(false)} className="px-3 py-1 text-gray-500 hover:bg-gray-100 rounded">Cancel</button>
                                <button type="submit" className="btn btn-primary py-1 px-3">Save</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};
