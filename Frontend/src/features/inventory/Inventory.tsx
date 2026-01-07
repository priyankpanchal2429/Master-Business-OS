import React, { useState, useEffect, useRef } from 'react';
import { Icons } from '../../components/Icons';
import api from '../../services/api';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatWidget } from '../../components/ui/StatWidget';
import { GlassCard } from '../../components/ui/GlassCard';

import { getInventoryItems, createItem, updateItem, deleteItem, InventoryItem } from './inventory.service';

interface Vendor {
    id: string;
    name: string;
}

export const Inventory: React.FC = () => {
    // const API_BASE = import.meta.env.VITE_API_BASE_URL || 'https://master-business-os.onrender.com'; // Handled by service now
    const [items, setItems] = useState<InventoryItem[]>([]);
    const [vendors, setVendors] = useState<Vendor[]>([]);
    const [loading, setLoading] = useState(true);
    const [viewMode, setViewMode] = useState<'list' | 'grid'>('grid');

    const [searchQuery, setSearchQuery] = useState('');

    const [showModal, setShowModal] = useState(false);
    const [newItem, setNewItem] = useState<Partial<InventoryItem>>({
        name: '', category: 'General', in_use: '', hsn_code: '', vendor_name: '', description: '', image_url: ''
    });

    // Edit State
    const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
    const [itemToDelete, setItemToDelete] = useState<InventoryItem | null>(null);

    // Menu & Zoom State
    const [activeMenuId, setActiveMenuId] = useState<string | number | null>(null);
    const [zoomedImage, setZoomedImage] = useState<string | null>(null);

    useEffect(() => {
        loadInventory();
        fetchVendors();
    }, []);

    // ...

    // ...

    const fetchVendors = async () => {
        // TODO: Move to VendorService
        try {
            const res = await api.get('/vendors');
            // Assuming backend returns { success: true, data: [...] }
            const data = res.data.data || res.data;
            setVendors(Array.isArray(data) ? data : []);
        } catch { console.error("Failed to fetch vendors"); }
    };

    const loadInventory = async () => {
        setLoading(true);
        try {
            const data = await getInventoryItems();
            setItems(Array.isArray(data) ? data : []);
        } catch {
            console.error("Failed to fetch inventory");
        } finally {
            setLoading(false);
        }
    };

    // Filter items based on search query
    const filteredItems = items.filter(item =>
        item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (item.vendor_name && item.vendor_name.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (item.category && item.category.toLowerCase().includes(searchQuery.toLowerCase()))
    );

    // Stats Calculation
    const totalProducts = items.length;
    const totalCategories = new Set(items.map(i => i.category)).size;
    const inUseItems = items.filter(i => i.in_use).length;

    const handleSaveItem = async (e: React.FormEvent) => {
        e.preventDefault();

        try {
            if (editingItem) {
                await updateItem(editingItem.id, editingItem);
            } else {
                await createItem(newItem);
            }
            await loadInventory();
            setShowModal(false);
            setEditingItem(null);
            setNewItem({ name: '', category: 'General', in_use: '', hsn_code: '', vendor_name: '', description: '', image_url: '' });
        } catch (err) {
            console.error("Error saving item:", err);
            alert('Error saving item');
        }
    };

    const handleDelete = (item: InventoryItem) => {
        setItemToDelete(item);
    };

    const confirmDelete = async () => {
        if (!itemToDelete) return;
        try {
            await deleteItem(itemToDelete.id);
            setItems(items.filter(i => i.id !== itemToDelete.id));
            setItemToDelete(null);
        } catch {
            alert('Error deleting item');
        }
    };

    const openEdit = (item: InventoryItem) => {
        setEditingItem(item);
        setShowModal(true);
    };

    const openAdd = () => {
        setEditingItem(null);
        setNewItem({ name: '', category: 'General', in_use: '', hsn_code: '', vendor_name: '', description: '', image_url: '' });
        setShowModal(true);
    };

    // const [activeMenuId, setActiveMenuId] = useState<string | number | null>(null); // Moved to top

    // Close menu when clicking outside
    useEffect(() => {
        const handleClickOutside = () => setActiveMenuId(null);
        document.addEventListener('click', handleClickOutside);
        return () => document.removeEventListener('click', handleClickOutside);
    }, []);

    const toggleMenu = (e: React.MouseEvent, id: string | number) => {
        e.stopPropagation();
        setActiveMenuId(activeMenuId === id ? null : id);
    };

    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                const base64String = reader.result as string;
                if (editingItem) {
                    setEditingItem({ ...editingItem, image_url: base64String });
                } else {
                    setNewItem({ ...newItem, image_url: base64String });
                }
            };
            reader.readAsDataURL(file);
        }
    };

    if (loading) {
        return <div className="p-10 text-center text-gray-400 animate-pulse">Loading inventory...</div>;
    }

    // Helper to get current image URL safely
    const currentImageUrl = editingItem ? editingItem.image_url : newItem.image_url;

    return (
        <div className="h-full flex flex-col gap-8 relative">
            {/* Zoom Modal */}
            {zoomedImage && (
                <div
                    className="fixed inset-0 bg-black/90 z-[100] flex items-center justify-center p-8 backdrop-blur-sm animate-in fade-in duration-200"
                    onClick={() => setZoomedImage(null)}
                >
                    <button
                        onClick={() => setZoomedImage(null)}
                        className="absolute top-4 right-4 text-white hover:text-gray-300 p-2"
                    >
                        <Icons.X className="w-8 h-8" />
                    </button>
                    <img
                        src={zoomedImage}
                        alt="Zoomed Product"
                        className="max-w-full max-h-full object-contain rounded-lg shadow-2xl scale-100 animate-in zoom-in-95 duration-300"
                        onClick={(e) => e.stopPropagation()}
                    />
                </div>
            )}

            <PageHeader
                title="Inventory Management"
                subtitle="Track stock, classifications, and vendors."
                className="mb-6"
                actions={
                    <button onClick={openAdd} className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-full font-bold shadow-lg transition-all transform hover:scale-105 flex items-center gap-2">
                        <span className="text-xl leading-none">+</span> Add Product
                    </button>
                }
            />

            {/* Main Content Area */}
            <GlassCard className="flex-1 flex flex-col min-h-0">
                <div className="p-6 border-b border-gray-100 flex flex-col sm:flex-row justify-between items-center gap-4">
                    <div className="flex items-center gap-4 w-full sm:w-auto">
                        <h3 className="font-bold text-gray-800 text-lg flex items-center gap-2 whitespace-nowrap">
                            <Icons.Inventory className="text-gray-400" />
                            Product List
                        </h3>
                        {/* Search Bar */}
                        <div className="relative flex-1 sm:w-96">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                <Icons.Search className="text-gray-400 w-4 h-4" />
                            </div>
                            <input
                                type="text"
                                placeholder="Search products..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full sm:w-96 bg-gray-50 border border-gray-200 rounded-lg pl-10 pr-4 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all placeholder-gray-400"
                            />
                        </div>
                    </div>

                    <div className="flex items-center gap-4">
                        <span className="text-xl font-bold text-gray-400 uppercase flex items-center gap-2">
                            Total: <span className="text-gray-900 text-2xl font-black">{String(totalProducts).padStart(2, '0')}</span>
                        </span>

                        <div className="flex bg-gray-50 p-1 rounded-xl">
                            <button
                                onClick={() => setViewMode('list')}
                                className={`p-2 rounded-lg transition-all ${viewMode === 'list' ? 'bg-white shadow text-blue-600' : 'text-gray-400 hover:text-gray-600'}`}
                            >
                                <Icons.List />
                            </button>
                            <button
                                onClick={() => setViewMode('grid')}
                                className={`p-2 rounded-lg transition-all ${viewMode === 'grid' ? 'bg-white shadow text-blue-600' : 'text-gray-400 hover:text-gray-600'}`}
                            >
                                <Icons.Grid />
                            </button>
                        </div>
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4 bg-gray-50/30">
                    {filteredItems.length === 0 ? (
                        <div className="flex flex-col items-center justify-center h-64 text-center">
                            <div className="text-gray-300 mb-4"><Icons.Inventory /></div>
                            <h3 className="text-lg font-medium text-gray-900">
                                {searchQuery ? 'No matching products found' : 'No products added yet'}
                            </h3>
                            {!searchQuery && (
                                <button onClick={openAdd} className="mt-4 text-blue-600 font-bold hover:underline">Create your first product</button>
                            )}
                        </div>
                    ) : viewMode === 'list' ? (
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="text-gray-400 text-xs font-bold uppercase border-b border-gray-100">
                                    <th className="pb-3 pl-2">Product</th>
                                    <th className="pb-3">Category</th>
                                    <th className="pb-3">Using?</th>
                                    <th className="pb-3 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {filteredItems.map((item) => (
                                    <tr key={item.id} className="group hover:bg-white transition-colors">
                                        <td className="py-4 pl-2">
                                            <div className="font-bold text-gray-800">{item.name}</div>
                                            <div className="text-xs text-gray-400">{item.vendor_name}</div>
                                        </td>
                                        <td className="py-4 text-sm text-gray-500">
                                            <span className="bg-gray-100 text-gray-600 px-2 py-1 rounded text-xs font-medium">{item.category}</span>
                                        </td>
                                        <td className="py-4">
                                            {item.in_use ? (
                                                <span className="text-xs font-medium text-blue-600 bg-blue-50 px-2 py-1 rounded-lg border border-blue-100">{item.in_use}</span>
                                            ) : (
                                                <span className="text-xs text-gray-400">-</span>
                                            )}
                                        </td>
                                        <td className="py-4 text-right">
                                            <div className="flex justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                <button onClick={() => openEdit(item)} className="text-blue-600 hover:bg-blue-50 p-2 rounded-lg transition-colors"><Icons.Edit width={16} height={16} /></button>
                                                <button onClick={() => handleDelete(item)} className="text-red-600 hover:bg-red-50 p-2 rounded-lg transition-colors"><Icons.Trash width={16} height={16} /></button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                            {filteredItems.map(item => (
                                <div key={item.id} className="group bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-lg hover:border-blue-100 transition-all duration-300 flex flex-row h-40 relative overflow-visible">

                                    {/* Left: Image Area (Click to Zoom) */}
                                    <div
                                        className="w-36 h-full bg-gray-50/50 flex flex-col items-center justify-center p-1 relative flex-shrink-0 border-r border-gray-50 cursor-zoom-in group/image"
                                        onClick={() => item.image_url && setZoomedImage(item.image_url)}
                                    >
                                        {item.image_url ? (
                                            <img src={item.image_url} alt={item.name} className="w-full h-full object-contain mix-blend-multiply transition-transform duration-300 group-hover/image:scale-110" />
                                        ) : (
                                            <Icons.Inventory className="w-10 h-10 text-gray-300 opacity-50" />
                                        )}

                                        {/* Badge */}
                                        {item.in_use && (
                                            <div className="absolute top-2 left-2 pointer-events-none">
                                                <span className="text-[9px] font-black text-blue-600 bg-blue-50 border border-blue-100 px-2 py-0.5 rounded-full shadow-sm">{item.in_use}</span>
                                            </div>
                                        )}

                                        {!item.image_url && <span className="absolute bottom-2 text-[9px] text-gray-400">No Image</span>}
                                    </div>

                                    {/* Right: Info Area */}
                                    <div className="flex-1 p-4 flex flex-col min-w-0 relative">

                                        {/* 1. Name & Menu Row */}
                                        <div className="flex justify-between items-start mb-1 gap-2">
                                            <h4 className="font-bold text-gray-900 text-base leading-tight line-clamp-2" title={item.name}>{item.name}</h4>

                                            {/* 3-Dot Menu Button */}
                                            <button
                                                onClick={(e) => toggleMenu(e, item.id)}
                                                className="p-1 -mt-1 -mr-1 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-full transition-colors flex-shrink-0"
                                            >
                                                <Icons.MoreVertical className="w-5 h-5" />
                                            </button>

                                            {/* Dropdown Menu */}
                                            {activeMenuId === item.id && (
                                                <div className="absolute right-4 top-8 w-32 bg-white rounded-xl shadow-xl border border-gray-100 z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-200" onClick={(e) => e.stopPropagation()}>
                                                    <button onClick={(e) => { e.stopPropagation(); setActiveMenuId(null); openEdit(item); }} className="w-full text-left px-4 py-2.5 text-xs font-medium text-gray-700 hover:bg-gray-50 flex items-center gap-2">
                                                        <Icons.Edit className="w-3.5 h-3.5" /> Edit
                                                    </button>
                                                    <button onClick={(e) => { e.stopPropagation(); setActiveMenuId(null); handleDelete(item); }} className="w-full text-left px-4 py-2.5 text-xs font-medium text-red-600 hover:bg-red-50 flex items-center gap-2">
                                                        <Icons.Trash className="w-3.5 h-3.5" /> Delete
                                                    </button>
                                                </div>
                                            )}
                                        </div>

                                        {/* 2. Description */}
                                        <p className="text-xs text-gray-500 line-clamp-2 leading-relaxed mb-2" title={item.description}>
                                            {item.description || 'No description available.'}
                                        </p>

                                        {/* 3. Category */}
                                        <div className="mb-1.5">
                                            <span className="text-[10px] uppercase font-bold text-gray-500 bg-gray-100 px-2 py-0.5 rounded border border-gray-100">
                                                {item.category}
                                            </span>
                                        </div>

                                        {/* 4. HSN - Removed */}
                                        {/* {item.hsn_code && (
                                            <p className="text-[10px] text-gray-400 font-mono mb-2">HSN: {item.hsn_code}</p>
                                        )} */}

                                        {/* 5. Vendor */}
                                        <div className="mt-auto pt-2 border-t border-gray-50 flex items-center gap-2">
                                            <Icons.Users className="w-3.5 h-3.5 text-gray-300" />
                                            <p className="text-xs text-gray-500 font-medium truncate">{item.vendor_name || 'No Vendor Assigned'}</p>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </GlassCard>

            {/* Modal (Simplified for brevity, kept largely same logic but updated UI classes) */}
            {showModal && (
                <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-3xl w-full max-w-2xl shadow-2xl border border-gray-100 flex flex-col max-h-[90vh] overflow-hidden animate-in fade-in zoom-in duration-200">
                        <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
                            <h3 className="text-xl font-black text-gray-900">{editingItem ? 'Edit Product' : 'New Product'}</h3>
                            <button onClick={() => setShowModal(false)} className="w-8 h-8 flex items-center justify-center rounded-full bg-gray-200 hover:bg-gray-300 text-gray-600 transition-colors">&times;</button>
                        </div>
                        <form onSubmit={handleSaveItem} className="p-8 overflow-y-auto custom-scrollbar">
                            {/* Refactored Form Layout */}
                            <div className="space-y-6">
                                {/* Image Section */}
                                <div className="space-y-2">
                                    <label className="block text-xs font-bold text-gray-500 uppercase">Product Image</label>
                                    <div
                                        className="border-2 border-dashed border-gray-200 rounded-xl p-4 flex flex-col items-center justify-center text-center hover:bg-gray-50 transition-colors cursor-pointer group relative overflow-hidden bg-gray-50/50"
                                        onClick={() => fileInputRef.current?.click()}
                                    >
                                        <input
                                            type="file"
                                            ref={fileInputRef}
                                            className="hidden"
                                            accept="image/*"
                                            onChange={handleFileChange}
                                        />

                                        {currentImageUrl ? (
                                            <div className="w-full flex flex-col items-center">
                                                <div className="w-full h-40 mb-4 bg-white rounded-lg border border-gray-100 flex items-center justify-center overflow-hidden relative">
                                                    <img
                                                        src={currentImageUrl}
                                                        alt="Preview"
                                                        className="w-full h-full object-contain"
                                                        onError={(e) => (e.currentTarget.style.display = 'none')}
                                                    />
                                                </div>
                                                <p className="text-xs text-green-600 font-bold mb-2 flex items-center gap-1">
                                                    <span className="w-2 h-2 rounded-full bg-green-500"></span> Image Loaded
                                                </p>
                                            </div>
                                        ) : (
                                            <>
                                                <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                                                    <Icons.Inventory className="w-6 h-6" />
                                                </div>
                                                <p className="text-sm font-medium text-gray-700">Drop your image here, or <span className="text-blue-600">browse</span></p>
                                                <p className="text-xs text-gray-400 mt-1">Supports JPG, PNG</p>
                                            </>
                                        )}

                                        <input
                                            type="url"
                                            placeholder="Paste Image URL here..."
                                            className="mt-2 w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20 text-center"
                                            value={currentImageUrl || ''}
                                            onClick={(e) => e.stopPropagation()} // Prevent triggering file upload when clicking text input
                                            onChange={e => editingItem ? setEditingItem({ ...editingItem, image_url: e.target.value }) : setNewItem({ ...newItem, image_url: e.target.value })}
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    {/* Product Name - Full Width */}
                                    <div className="col-span-1 md:col-span-2">
                                        <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Product Name</label>
                                        <input required className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all" value={editingItem ? editingItem.name : newItem.name} onChange={e => editingItem ? setEditingItem({ ...editingItem, name: e.target.value }) : setNewItem({ ...newItem, name: e.target.value })} />
                                    </div>

                                    {/* Row 1: Category & Vendor */}
                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Category</label>
                                        <input
                                            className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                                            placeholder="e.g. Electronics"
                                            value={editingItem ? editingItem.category : newItem.category}
                                            onChange={e => editingItem ? setEditingItem({ ...editingItem, category: e.target.value }) : setNewItem({ ...newItem, category: e.target.value })}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Vendor</label>
                                        <div className="relative">
                                            <select
                                                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all appearance-none"
                                                value={editingItem ? editingItem.vendor_name : newItem.vendor_name}
                                                onChange={e => editingItem ? setEditingItem({ ...editingItem, vendor_name: e.target.value }) : setNewItem({ ...newItem, vendor_name: e.target.value })}
                                            >
                                                <option value="">Select Vendor</option>
                                                {vendors.map((v: Vendor) => (
                                                    <option key={v.id} value={v.name}>{v.name}</option>
                                                ))}
                                            </select>
                                            <div className="absolute inset-y-0 right-0 flex items-center pr-4 pointer-events-none text-gray-500">
                                                <Icons.ChevronDown className="w-4 h-4" />
                                            </div>
                                        </div>
                                    </div>

                                    {/* Row 2: HSN Code & Used In */}
                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 uppercase mb-1">HSN Code</label>
                                        <input className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 font-medium font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all" value={editingItem ? editingItem.hsn_code : newItem.hsn_code} onChange={e => editingItem ? setEditingItem({ ...editingItem, hsn_code: e.target.value }) : setNewItem({ ...newItem, hsn_code: e.target.value })} />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Used In (Machine/Location)</label>
                                        <input
                                            className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                                            placeholder="e.g. Machine A"
                                            value={editingItem ? (editingItem.in_use || '') : (newItem.in_use || '')}
                                            onChange={e => editingItem ? setEditingItem({ ...editingItem, in_use: e.target.value }) : setNewItem({ ...newItem, in_use: e.target.value })}
                                        />
                                    </div>

                                    {/* Description - Full Width */}
                                    <div className="col-span-1 md:col-span-2">
                                        <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Description</label>
                                        <textarea rows={3} className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all resize-none" value={editingItem ? editingItem.description : newItem.description} onChange={e => editingItem ? setEditingItem({ ...editingItem, description: e.target.value }) : setNewItem({ ...newItem, description: e.target.value })} />
                                    </div>
                                </div>
                            </div>

                            <div className="mt-8 flex justify-end gap-3">
                                <button type="button" onClick={() => setShowModal(false)} className="px-6 py-3 rounded-xl font-bold text-gray-500 hover:bg-gray-100 transition-colors">Cancel</button>
                                <button type="submit" className="px-6 py-3 rounded-xl font-bold bg-blue-600 text-white hover:bg-blue-700 shadow-lg shadow-blue-200 transition-all transform hover:scale-105">
                                    {editingItem ? 'Update Product' : 'Create Product'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Delete Confirmation Modal */}
            {itemToDelete && (
                <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-[60] p-4">
                    <div className="bg-white rounded-3xl w-full max-w-sm shadow-2xl border border-gray-100 overflow-hidden animate-in fade-in zoom-in duration-200">
                        <div className="p-8 text-center">
                            <div className="w-16 h-16 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto mb-4">
                                <Icons.Alert className="w-8 h-8" />
                            </div>
                            <h3 className="text-xl font-black text-gray-900 mb-2">Delete Product?</h3>
                            <p className="text-sm text-gray-500 mb-8">
                                Are you sure you want to delete <span className="font-bold text-gray-800">"{itemToDelete.name}"</span>?
                                <br />This action cannot be undone.
                            </p>
                            <div className="flex gap-3">
                                <button
                                    onClick={() => setItemToDelete(null)}
                                    className="flex-1 px-4 py-3 rounded-xl font-bold text-gray-700 bg-gray-100 hover:bg-gray-200 transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={confirmDelete}
                                    className="flex-1 px-4 py-3 rounded-xl font-bold text-white bg-red-600 hover:bg-red-700 shadow-lg shadow-red-200 transition-all transform hover:scale-105"
                                >
                                    Delete
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
