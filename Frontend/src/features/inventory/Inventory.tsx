import React, { useState, useEffect } from 'react';
import { Icons } from '../../components/Icons';

interface InventoryItem {
    id: number;
    name: string;
    stock: number;
    value: number;
    category?: string;
    in_use?: boolean;
    hsn_code?: string;
    vendor_name?: string;
    description?: string;
    image_url?: string;
}

export const Inventory: React.FC = () => {
    const API_BASE = import.meta.env.VITE_API_BASE_URL || 'https://master-business-os.onrender.com';
    const [items, setItems] = useState<InventoryItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [viewMode, setViewMode] = useState<'list' | 'grid'>('grid');

    const [showModal, setShowModal] = useState(false);
    const [newItem, setNewItem] = useState<Partial<InventoryItem>>({
        name: '', category: 'General', in_use: false, hsn_code: '', vendor_name: '', description: '', image_url: ''
    });

    // Edit State
    const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);

    useEffect(() => {
        fetchInventory();
    }, []);

    const fetchInventory = () => {
        setLoading(true);
        fetch(`${API_BASE}/api/inventory`)
            .then(res => res.json())
            .then(data => {
                setItems(Array.isArray(data) ? data : []);
                setLoading(false);
            })
            .catch(err => {
                console.error("Failed to fetch inventory", err);
                setLoading(false);
            });
    };

    const handleSaveItem = async (e: React.FormEvent) => {
        e.preventDefault();
        const isEdit = !!editingItem;
        const endpoint = isEdit ? `${API_BASE}/api/inventory/${editingItem.id}` : `${API_BASE}/api/inventory`;
        const method = isEdit ? 'PUT' : 'POST';
        const body = isEdit ? { ...editingItem } : { ...newItem };

        try {
            const res = await fetch(endpoint, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            });

            if (res.ok) {
                await fetchInventory();
                setShowModal(false);
                setEditingItem(null);
                setNewItem({ name: '', category: 'General', in_use: false, hsn_code: '', vendor_name: '', description: '', image_url: '' });
                alert(isEdit ? 'Item updated successfully' : 'Item added successfully');
            } else {
                alert('Failed to save item');
            }
        } catch (err) {
            alert('Error saving item');
        }
    };

    const handleDelete = async (id: number) => {
        if (!confirm('Are you sure you want to delete this item?')) return;
        try {
            const res = await fetch(`${API_BASE}/api/inventory/${id}`, { method: 'DELETE' });
            if (res.ok) {
                setItems(items.filter(i => i.id !== id));
            } else {
                alert('Failed to delete item');
            }
        } catch (err) {
            alert('Error deleting item');
        }
    };

    const openEdit = (item: InventoryItem) => {
        setEditingItem(item);
        setShowModal(true);
    };

    const openAdd = () => {
        setEditingItem(null);
        setNewItem({ name: '', category: 'General', in_use: false, hsn_code: '', vendor_name: '', description: '', image_url: '' });
        setShowModal(true);
    };

    if (loading) {
        return (
            <div className="h-full flex flex-col gap-6 animate-pulse">
                <div className="page-header">
                    <div>
                        <div className="h-8 w-48 bg-gray-200 rounded mb-2"></div>
                        <div className="h-4 w-64 bg-gray-200 rounded"></div>
                    </div>
                </div>
                <div className="grid grid-cols-5 gap-4">
                    {[1, 2, 3, 4, 5].map(i => <div key={i} className="h-64 bg-gray-200 rounded"></div>)}
                </div>
            </div>
        );
    }

    return (
        <div className="h-full flex flex-col gap-6">
            <div className="page-header flex justify-between items-center">
                <div>
                    <h1 className="page-title">Inventory Management</h1>
                    <p className="page-subtitle">Track stock, classifications, and vendors.</p>
                </div>
                <div className="flex items-center gap-4">
                    <div className="flex bg-gray-100 p-1 rounded-lg">
                        <button
                            onClick={() => setViewMode('list')}
                            className={`p-2 rounded ${viewMode === 'list' ? 'bg-white shadow text-blue-600' : 'text-gray-500'}`}
                        >
                            <Icons.Reports /> {/* Using Reports icon as List placeholder if explicit List icon missing */}
                        </button>
                        <button
                            onClick={() => setViewMode('grid')}
                            className={`p-2 rounded ${viewMode === 'grid' ? 'bg-white shadow text-blue-600' : 'text-gray-500'}`}
                        >
                            <Icons.Dashboard /> {/* Using Dashboard icon as Grid placeholder */}
                        </button>
                    </div>
                    <button onClick={openAdd} className="btn btn-primary">
                        + Add Product
                    </button>
                </div>
            </div>

            {items.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center p-12 border-2 border-dashed border-gray-200 rounded-lg bg-gray-50">
                    <div className="text-gray-300 mb-4"><Icons.Inventory /></div>
                    <h3 className="text-lg font-medium text-gray-900">No products added yet</h3>
                    <p className="text-gray-500 mb-6">Add your first product to get started.</p>
                    <button onClick={openAdd} className="btn btn-primary">Add Product</button>
                </div>
            ) : viewMode === 'list' ? (
                <div className="table-container flex-1 bg-white">
                    <table className="table">
                        <thead>
                            <tr>
                                <th>Product Name</th>
                                <th>Category</th>
                                <th>In Use</th>
                                <th>HSN Code</th>
                                <th>Vendor</th>
                                <th className="text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {items.map((item) => (
                                <tr key={item.id}>
                                    <td className="font-medium text-gray-900">{item.name}</td>
                                    <td className="text-gray-500">{item.category || '-'}</td>
                                    <td>
                                        {item.in_use ? (
                                            <span className="px-2 py-0.5 rounded text-xs font-semibold bg-green-100 text-green-700">Yes</span>
                                        ) : (
                                            <span className="px-2 py-0.5 rounded text-xs font-semibold bg-gray-100 text-gray-500">No</span>
                                        )}
                                    </td>
                                    <td className="text-gray-500 font-mono text-xs">{item.hsn_code || '-'}</td>
                                    <td className="text-gray-500">{item.vendor_name || '-'}</td>
                                    <td className="text-right">
                                        <div className="flex justify-end gap-2">
                                            <button onClick={() => openEdit(item)} className="text-blue-600 hover:text-blue-800 text-xs font-medium">Edit</button>
                                            <button onClick={() => handleDelete(item.id)} className="text-red-600 hover:text-red-800 text-xs font-medium">Delete</button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 2xl:grid-cols-6 gap-6 overflow-y-auto pb-6">
                    {items.map(item => (
                        <div key={item.id} className="card bg-white overflow-hidden hover:shadow-md transition-shadow flex flex-col">
                            {/* Image Box */}
                            <div className="h-40 bg-gray-100 relative flex items-center justify-center overflow-hidden">
                                {item.image_url ? (
                                    <img src={item.image_url} alt={item.name} className="w-full h-full object-cover" />
                                ) : (
                                    <div className="text-gray-300"><Icons.Inventory /></div>
                                )}
                                {item.in_use && (
                                    <span className="absolute top-2 right-2 bg-green-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wide shadow-sm">
                                        In Use
                                    </span>
                                )}
                            </div>

                            <div className="p-4 flex flex-col flex-1">
                                <div className="flex justify-between items-start mb-1">
                                    <h3 className="font-bold text-gray-900 text-sm truncate w-full" title={item.name}>{item.name}</h3>
                                </div>
                                <p className="text-xs text-gray-500 line-clamp-2 mb-3 min-h-[2.5em]">{item.description || 'No description'}</p>

                                <div className="flex items-center justify-between text-xs text-gray-400 mb-3 font-mono">
                                    <span>{item.hsn_code || 'No HSN'}</span>
                                    <span>{item.category}</span>
                                </div>

                                <div className="border-t border-gray-100 my-2"></div>

                                <div className="flex justify-between items-center mt-auto">
                                    <span className="text-xs text-gray-600 truncate max-w-[60%] font-medium" title={item.vendor_name}>
                                        {item.vendor_name || 'No Vendor'}
                                    </span>
                                    <div className="flex gap-2">
                                        <button onClick={() => openEdit(item)} className="text-blue-600 hover:bg-blue-50 p-1 rounded"><small>Edit</small></button>
                                        <button onClick={() => handleDelete(item.id)} className="text-red-600 hover:bg-red-50 p-1 rounded"><small>Del</small></button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Add/Edit Modal */}
            {showModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-lg w-full max-w-2xl shadow-xl border border-gray-200 flex flex-col max-h-[90vh]">
                        <div className="p-6 border-b border-gray-100 flex justify-between items-center">
                            <h3 className="text-xl font-bold text-gray-900">{editingItem ? 'Edit Product' : 'Add New Product'}</h3>
                            <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600">&times;</button>
                        </div>

                        <form onSubmit={handleSaveItem} className="p-6 overflow-y-auto">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                {/* Left Column: Basic Info */}
                                <div className="space-y-4">
                                    <div className="form-group">
                                        <label className="form-label">Product Name <span className="text-red-500">*</span></label>
                                        <input
                                            className="form-input"
                                            required
                                            value={editingItem ? editingItem.name : newItem.name}
                                            onChange={e => editingItem ? setEditingItem({ ...editingItem, name: e.target.value }) : setNewItem({ ...newItem, name: e.target.value })}
                                        />
                                    </div>

                                    <div className="form-group">
                                        <label className="form-label">Category</label>
                                        <select
                                            className="form-select"
                                            value={editingItem ? editingItem.category : newItem.category}
                                            onChange={e => editingItem ? setEditingItem({ ...editingItem, category: e.target.value }) : setNewItem({ ...newItem, category: e.target.value })}
                                        >
                                            <option>General</option>
                                            <option>Electronics</option>
                                            <option>Furniture</option>
                                            <option>Office Supplies</option>
                                            <option>Machinery</option>
                                        </select>
                                    </div>

                                    <div className="form-group">
                                        <label className="form-label">HSN Code</label>
                                        <input
                                            className="form-input font-mono"
                                            placeholder="e.g. 8471"
                                            value={editingItem ? editingItem.hsn_code : newItem.hsn_code}
                                            onChange={e => editingItem ? setEditingItem({ ...editingItem, hsn_code: e.target.value }) : setNewItem({ ...newItem, hsn_code: e.target.value })}
                                        />
                                    </div>

                                    <div className="flex items-center gap-3 pt-4">
                                        <label className="flex items-center gap-2 cursor-pointer select-none">
                                            <input
                                                type="checkbox"
                                                className="w-5 h-5 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                                checked={editingItem ? editingItem.in_use : newItem.in_use}
                                                onChange={e => editingItem ? setEditingItem({ ...editingItem, in_use: e.target.checked }) : setNewItem({ ...newItem, in_use: e.target.checked })}
                                            />
                                            <span className="font-medium text-gray-700">Currently In Use?</span>
                                        </label>
                                    </div>
                                </div>

                                {/* Right Column: Details & Vendor */}
                                <div className="space-y-4">
                                    <div className="form-group">
                                        <label className="form-label">Vendor Name</label>
                                        <input
                                            className="form-input"
                                            placeholder="e.g. Acme Corp"
                                            value={editingItem ? editingItem.vendor_name : newItem.vendor_name}
                                            onChange={e => editingItem ? setEditingItem({ ...editingItem, vendor_name: e.target.value }) : setNewItem({ ...newItem, vendor_name: e.target.value })}
                                        />
                                    </div>

                                    <div className="form-group">
                                        <label className="form-label">Image URL</label>
                                        <input
                                            className="form-input"
                                            placeholder="https://..."
                                            value={editingItem ? editingItem.image_url : newItem.image_url}
                                            onChange={e => editingItem ? setEditingItem({ ...editingItem, image_url: e.target.value }) : setNewItem({ ...newItem, image_url: e.target.value })}
                                        />
                                        {(editingItem?.image_url || newItem.image_url) && (
                                            <div className="mt-2 h-20 w-full bg-gray-100 rounded flex items-center justify-center overflow-hidden border border-gray-200">
                                                <img
                                                    src={editingItem?.image_url || newItem.image_url}
                                                    alt="Preview"
                                                    className="h-full object-contain"
                                                    onError={(e) => (e.currentTarget.style.display = 'none')}
                                                />
                                            </div>
                                        )}
                                    </div>

                                    <div className="form-group">
                                        <label className="form-label">Description</label>
                                        <textarea
                                            className="form-input min-h-[80px]"
                                            placeholder="Brief product details..."
                                            rows={2}
                                            value={editingItem ? editingItem.description : newItem.description}
                                            onChange={e => editingItem ? setEditingItem({ ...editingItem, description: e.target.value }) : setNewItem({ ...newItem, description: e.target.value })}
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="flex justify-end gap-3 pt-6 border-t border-gray-100 mt-6">
                                <button type="button" onClick={() => setShowModal(false)} className="btn btn-secondary">Cancel</button>
                                <button type="submit" className="btn btn-primary">{editingItem ? 'Save Changes' : 'Create Product'}</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};
