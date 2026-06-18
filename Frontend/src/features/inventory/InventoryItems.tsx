import React, { useEffect, useState } from 'react';
import { getInventoryItems } from './inventory.service';
import type { InventoryItem } from './inventory.service';
import { Table } from '../../components/Table';

export const InventoryItems: React.FC = () => {
    const [items, setItems] = useState<InventoryItem[]>([]);

    useEffect(() => {
        getInventoryItems().then(data => {
            setItems(Array.isArray(data) ? data : data.data || []);
        }).catch(console.error);
    }, []);

    return (
        <div className="space-y-4">
            <div className="flex justify-between items-center">
                <h1 className="text-2xl font-bold">Inventory</h1>
                <div className="space-x-2">
                    <button className="bg-white dark:bg-dark-card border text-black px-4 py-2 rounded text-sm hover:bg-gray-50">Adjust Stock</button>
                    <button className="bg-black text-white px-4 py-2 rounded text-sm hover:bg-gray-800">+ New Item</button>
                </div>
            </div>

            <Table
                data={items}
                columns={[
                    { header: 'SKU', accessor: 'sku', className: 'font-mono text-gray-500' },
                    { header: 'Name', accessor: 'name', className: 'font-medium' },
                    { header: 'Vendor', accessor: 'vendor_name', className: 'text-gray-600' },
                    {
                        header: 'Stock', accessor: (i) => (
                            <span className={(i.current_stock || 0) <= (i.reorder_level || 0) ? 'text-red-600 font-bold' : ''}>
                                {i.current_stock}
                            </span>
                        )
                    },
                    { header: 'Price', accessor: (i) => `$${i.unit_price}` },
                ]}
            />
        </div>
    );
};
