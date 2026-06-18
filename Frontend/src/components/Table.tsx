import React from 'react';

interface Column<T> {
    header: string;
    accessor: keyof T | ((item: T) => React.ReactNode);
    className?: string;
}

interface TableProps<T> {
    data: T[];
    columns: Column<T>[];
    onRowClick?: (item: T) => void;
    isLoading?: boolean;
}

export function Table<T extends { id: string | number }>({ data, columns, onRowClick, isLoading }: TableProps<T>) {
    if (isLoading) {
        return <div className="p-8 text-center text-slate-500 dark:text-dark-muted animate-pulse">Loading data...</div>;
    }

    if (!data || data.length === 0) {
        return <div className="p-8 text-center text-slate-500 dark:text-dark-muted">No records found.</div>;
    }

    return (
        <div className="overflow-x-auto border border-white/10 rounded-2xl bg-slate-900/20 backdrop-blur-sm">
            <table className="w-full text-left text-sm">
                <thead className="bg-slate-800/50 border-b border-white/10">
                    <tr>
                        {columns.map((col, idx) => (
                            <th key={idx} className={`px-4 py-4 font-bold text-slate-300 uppercase tracking-wider text-xs ${col.className || ''}`}>
                                {col.header}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                    {data.map((item) => (
                        <tr
                            key={item.id}
                            onClick={() => onRowClick && onRowClick(item)}
                            className={onRowClick ? 'cursor-pointer hover:bg-white/5 transition-colors duration-200' : ''}
                        >
                            {columns.map((col, idx) => (
                                <td key={idx} className="px-4 py-4 text-slate-200 font-medium">
                                    {typeof col.accessor === 'function' ? col.accessor(item) : (item[col.accessor] as React.ReactNode)}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
