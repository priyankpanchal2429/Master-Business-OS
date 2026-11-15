import React, { useState, useEffect, useMemo } from 'react';
import { Button } from '../../components/ui/Button';
import * as Icons from 'lucide-react';
import { parseImportCatalog, executeImportCatalog } from './inventory.service';
import { getVendors, createVendor, Vendor } from '../vendors/vendor.service';

interface CatalogImportModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: () => void;
}

interface PreviewItem {
    name: string;
    catalog_price: number;
    existing_price: number | null;
    final_price: number;
    action: 'CREATE' | 'UPDATE_MAX_PRICE' | 'UNCHANGED';
    existing_item_id?: string;
    vendor_name?: string;
    category?: string;
}

interface VendorStatus {
    matched: boolean;
    vendor_id?: string;
    vendor_name?: string;
}

const DEFAULT_CATEGORIES = [
    'General',
    'Bearings',
    'Electrical',
    'Hardware',
    'Fasteners',
    'Pneumatics',
    'Raw Material',
    'Motors',
];

// Stage labels mapped to progress thresholds (label shown while progress is within range)
const SCAN_STAGE_LABELS = [
    { threshold: 0, label: 'Uploading catalog file...' },
    { threshold: 12, label: 'Reading catalog structure...' },
    { threshold: 30, label: 'Filtering noise & extracting products...' },
    { threshold: 55, label: 'Matching vendor...' },
    { threshold: 70, label: 'Cross-referencing database prices...' },
    { threshold: 88, label: 'Preparing staging preview...' },
];

const SCANNER_CSS = `
@keyframes scan-line {
    0% { top: 0%; opacity: 0; }
    10% { opacity: 1; }
    90% { opacity: 1; }
    100% { top: 100%; opacity: 0; }
}
.animate-scan-line {
    animation: scan-line 2.5s cubic-bezier(0.4, 0, 0.2, 1) infinite;
}
`;

const AnimatedScanner = ({ isSuccess }: { isSuccess?: boolean }) => {
    const [progress, setProgress] = useState(0);
    const startTimeRef = React.useRef(Date.now());

    useEffect(() => {
        if (isSuccess) {
            setProgress(100);
            return;
        }

        startTimeRef.current = Date.now();
        setProgress(0);

        const TAU = 8000;
        const MAX = 99.5;
        const TICK_MS = 60;

        const interval = setInterval(() => {
            const elapsed = Date.now() - startTimeRef.current;
            const value = MAX * (1 - Math.exp(-elapsed / TAU));
            setProgress(value);
        }, TICK_MS);

        return () => clearInterval(interval);
    }, [isSuccess]);

    const currentLabel = isSuccess
        ? 'Import Ready!'
        : ([...SCAN_STAGE_LABELS].reverse().find(s => progress >= s.threshold)?.label || SCAN_STAGE_LABELS[0].label);

    const displayPct = Math.round(progress);
    const progressBarStyle: React.CSSProperties = { width: `${displayPct}%` };

    const docClass = 'relative w-24 h-32 border-2 rounded-xl overflow-hidden shadow-sm flex items-center justify-center mb-8 transition-colors duration-500 '
        + (isSuccess ? 'bg-emerald-50 border-emerald-400 dark:bg-emerald-900/20 dark:border-emerald-500/50' : 'bg-white border-slate-200 dark:bg-dark-card dark:border-dark-border');

    const barClass = 'h-full rounded-full transition-[width] duration-200 ease-linear '
        + (isSuccess ? 'bg-emerald-500' : 'bg-gradient-to-r from-blue-500 to-indigo-500');

    const pClass = 'mt-6 text-xs font-medium text-center leading-relaxed '
        + (isSuccess ? 'text-emerald-600/80 dark:text-emerald-400/80' : 'text-slate-400 dark:text-dark-muted');

    const pctClass = isSuccess ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-slate-500 dark:text-dark-muted';

    return (
        <div className="py-12 flex flex-col items-center justify-center max-w-sm mx-auto">
            <style>{SCANNER_CSS}</style>

            <div className={docClass}>
                {isSuccess ? (
                    <Icons.CheckCircle2 className="w-12 h-12 text-emerald-500" />
                ) : (
                    <>
                        <Icons.FileText className="w-10 h-10 text-slate-200 dark:text-dark-muted" />
                        <div className="absolute left-0 w-full h-[2px] bg-blue-500 shadow-[0_0_12px_3px_rgba(59,130,246,0.5)] animate-scan-line z-10" />
                        <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-b from-blue-500/0 via-blue-500/10 to-blue-500/0 animate-scan-line -translate-y-1/2 z-0" />
                    </>
                )}
            </div>

            <div className="w-full space-y-3">
                <div className="flex justify-between text-xs font-bold px-1">
                    {isSuccess ? (
                        <span className="text-emerald-600 dark:text-emerald-400 font-extrabold text-sm">{currentLabel}</span>
                    ) : (
                        <span className="text-blue-600 dark:text-blue-400">{currentLabel}</span>
                    )}
                    <span className={pctClass}>{displayPct}%</span>
                </div>
                <div className="w-full h-2.5 bg-slate-100 dark:bg-dark-bg rounded-full overflow-hidden border border-slate-200 dark:border-dark-border">
                    <div className={barClass} style={progressBarStyle} />
                </div>
            </div>

            <p className={pClass}>
                {isSuccess
                    ? 'Loading preview...'
                    : 'Intelligent noise filter is cleaning document headers, footers, and taxes. This takes 5-15 seconds.'}
            </p>
        </div>
    );
};

export const CatalogImportModal: React.FC<CatalogImportModalProps> = ({ isOpen, onClose, onSuccess }) => {
    const [file, setFile] = useState<File | null>(null);
    const [loading, setLoading] = useState(false);
    const [showSuccessAnim, setShowSuccessAnim] = useState(false);
    const [importing, setImporting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [successMsg, setSuccessMsg] = useState<string | null>(null);

    const [previewData, setPreviewData] = useState<{
        items: PreviewItem[];
        vendors: { [vendorName: string]: VendorStatus };
        total_items: number;
        new_count: number;
        update_count: number;
        detected_category?: string;
    } | null>(null);

    const [activeVendors, setActiveVendors] = useState<Vendor[]>([]);
    const [vendorMappings, setVendorMappings] = useState<{ [vName: string]: { vendor_id: string; vendor_name: string } }>({});
    const [creatingVendorName, setCreatingVendorName] = useState<string | null>(null);
    const [selectedGlobalVendorId, setSelectedGlobalVendorId] = useState<string>('');
    const [selectedGlobalVendorName, setSelectedGlobalVendorName] = useState<string>('');
    const [customVendorInput, setCustomVendorInput] = useState<string>('');

    // Interactive Staging State
    const [selectedCategory, setSelectedCategory] = useState<string>('General');
    const [selectedIndices, setSelectedIndices] = useState<Set<number>>(new Set());
    const [stagingSearch, setStagingSearch] = useState<string>('');
    const [editingIdx, setEditingIdx] = useState<number | null>(null);
    const [editName, setEditName] = useState<string>('');
    const [editPrice, setEditPrice] = useState<number>(0);

    useEffect(() => {
        if (isOpen) {
            fetchActiveVendors();
            // Reset state
            setFile(null);
            setPreviewData(null);
            setError(null);
            setSuccessMsg(null);
            setVendorMappings({});
            setSelectedGlobalVendorId('');
            setSelectedGlobalVendorName('');
            setCustomVendorInput('');
            setSelectedCategory('General');
            setSelectedIndices(new Set());
            setStagingSearch('');
            setEditingIdx(null);
        }
    }, [isOpen]);

    const fetchActiveVendors = async () => {
        try {
            const list = await getVendors();
            setActiveVendors(list || []);
            return list || [];
        } catch (err) {
            console.error('Failed to load active vendors:', err);
            return [];
        }
    };

    const handleFileChange = async (selectedFile: File) => {
        setFile(selectedFile);
        setError(null);
        setPreviewData(null);
        setLoading(true);

        try {
            const data = await parseImportCatalog(selectedFile, selectedCategory);

            setLoading(false);
            setShowSuccessAnim(true);

            setTimeout(() => {
                setShowSuccessAnim(false);
                setPreviewData(data);
                // Default all parsed items to selected
                setSelectedIndices(new Set(data.items.map((_: any, i: number) => i)));

                if (data.detected_category && data.detected_category !== 'General') {
                    setSelectedCategory(data.detected_category);
                }

                // Pre-populate vendorMappings and global selection for matched vendor
                const initialMap: { [vName: string]: { vendor_id: string; vendor_name: string } } = {};
                let matchedGlobalId = '';
                let matchedGlobalName = '';

                if (data.vendors) {
                    let firstUnmatched = '';
                    Object.entries(data.vendors).forEach(([vName, status]: [string, any]) => {
                        if (status.matched && status.vendor_id && status.vendor_name) {
                            initialMap[vName] = { vendor_id: status.vendor_id, vendor_name: status.vendor_name };
                            if (!matchedGlobalId) {
                                matchedGlobalId = status.vendor_id;
                                matchedGlobalName = status.vendor_name;
                            }
                        } else if (!firstUnmatched) {
                            firstUnmatched = vName;
                        }
                    });

                    if (!matchedGlobalId && firstUnmatched) {
                        setCustomVendorInput(firstUnmatched);
                    }
                }
                setVendorMappings(initialMap);
                setSelectedGlobalVendorId(matchedGlobalId);
                setSelectedGlobalVendorName(matchedGlobalName);
            }, 1200);

        } catch (err: any) {
            setLoading(false);
            setError(err.response?.data?.error || err.message || 'Failed to parse file.');
        }
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            handleFileChange(e.dataTransfer.files[0]);
        }
    };

    const handleCreateVendorOnFly = async (vName: string) => {
        try {
            if (!vName || !vName.trim()) return;
            setCreatingVendorName(vName);
            const newV = await createVendor({ name: vName.trim() });
            await fetchActiveVendors();

            setVendorMappings(prev => ({
                ...prev,
                [vName]: { vendor_id: newV._id, vendor_name: newV.name }
            }));
            setSelectedGlobalVendorId(newV._id);
            setSelectedGlobalVendorName(newV.name);
            setCustomVendorInput('');

            if (previewData && previewData.vendors) {
                setPreviewData({
                    ...previewData,
                    vendors: {
                        ...previewData.vendors,
                        [vName]: { matched: true, vendor_id: newV._id, vendor_name: newV.name }
                    }
                });
            }
        } catch (err: any) {
            setError(err.response?.data?.error || `Failed to create vendor "${vName}".`);
        } finally {
            setCreatingVendorName(null);
        }
    };

    // Row selection handlers
    const toggleSelectItem = (index: number) => {
        setSelectedIndices(prev => {
            const next = new Set(prev);
            if (next.has(index)) {
                next.delete(index);
            } else {
                next.add(index);
            }
            return next;
        });
    };

    const toggleSelectAll = () => {
        if (!previewData) return;
        if (selectedIndices.size === previewData.items.length) {
            setSelectedIndices(new Set());
        } else {
            setSelectedIndices(new Set(previewData.items.map((_, i) => i)));
        }
    };

    // Remove unwanted/garbage item from preview
    const handleRemoveItem = (indexToRemove: number) => {
        if (!previewData) return;
        const removedItem = previewData.items[indexToRemove];
        const updatedItems = previewData.items.filter((_, i) => i !== indexToRemove);

        setPreviewData({
            ...previewData,
            items: updatedItems,
            total_items: updatedItems.length,
            new_count: removedItem.action === 'CREATE' ? Math.max(0, previewData.new_count - 1) : previewData.new_count,
            update_count: removedItem.action === 'UPDATE_MAX_PRICE' ? Math.max(0, previewData.update_count - 1) : previewData.update_count,
        });

        // Re-index selected indices
        setSelectedIndices(prev => {
            const next = new Set<number>();
            let newIdx = 0;
            previewData.items.forEach((_, oldIdx) => {
                if (oldIdx !== indexToRemove) {
                    if (prev.has(oldIdx)) next.add(newIdx);
                    newIdx++;
                }
            });
            return next;
        });

        if (editingIdx === indexToRemove) {
            setEditingIdx(null);
        }
    };

    // Inline edit handlers
    const handleStartEdit = (idx: number, item: PreviewItem) => {
        setEditingIdx(idx);
        setEditName(item.name);
        setEditPrice(item.catalog_price);
    };

    const handleSaveEdit = (idx: number) => {
        if (!previewData || !editName.trim()) return;
        const updatedItems = [...previewData.items];
        const currentItem = updatedItems[idx];
        const updatedPrice = Math.max(0, editPrice);

        updatedItems[idx] = {
            ...currentItem,
            name: editName.trim().toUpperCase(),
            catalog_price: updatedPrice,
            final_price: currentItem.existing_price !== null
                ? Math.max(currentItem.existing_price, updatedPrice)
                : updatedPrice
        };

        setPreviewData({
            ...previewData,
            items: updatedItems
        });
        setEditingIdx(null);
    };

    const handleCancelEdit = () => {
        setEditingIdx(null);
    };

    // Filter preview rows by search
    const displayedItems = useMemo(() => {
        if (!previewData) return [];
        if (!stagingSearch.trim()) {
            return previewData.items.map((item, originalIndex) => ({ item, originalIndex }));
        }
        const q = stagingSearch.toLowerCase();
        return previewData.items
            .map((item, originalIndex) => ({ item, originalIndex }))
            .filter(({ item }) =>
                item.name.toLowerCase().includes(q) ||
                (item.vendor_name && item.vendor_name.toLowerCase().includes(q))
            );
    }, [previewData, stagingSearch]);

    const handleConfirmImport = async () => {
        if (!previewData || previewData.items.length === 0) return;

        const approvedItems = previewData.items.filter((_, idx) => selectedIndices.has(idx));
        if (approvedItems.length === 0) {
            setError('Please select at least one item to import.');
            return;
        }

        // Ensure global vendor or per-item vendor is assigned
        if (!selectedGlobalVendorId) {
            const unmatchedKeys = Object.keys(previewData.vendors || {}).filter(k => !vendorMappings[k] && !previewData.vendors[k]?.matched);
            if (unmatchedKeys.length > 0 || approvedItems.some(i => !vendorMappings[i.vendor_name || ''])) {
                setError('Please select or create a Catalog Vendor before proceeding with import.');
                return;
            }
        }

        setImporting(true);
        setError(null);

        try {
            const payloadItems = approvedItems.map(item => {
                const vName = item.vendor_name || '';
                const mapping = vendorMappings[vName] || (previewData.vendors && previewData.vendors[vName]);
                return {
                    name: item.name,
                    price: item.catalog_price,
                    vendor_id: selectedGlobalVendorId || (mapping ? mapping.vendor_id : undefined),
                    vendor_name: selectedGlobalVendorName || (mapping ? mapping.vendor_name : item.vendor_name),
                    category: item.category || selectedCategory || 'General'
                };
            });

            await executeImportCatalog(payloadItems, selectedCategory);
            setSuccessMsg(`✅ Successfully imported ${payloadItems.length} items! Items created/updated with category "${selectedCategory}" and DuckDuckGo images are being cached.`);
            setTimeout(() => {
                onSuccess();
                onClose();
            }, 2000);
        } catch (err: any) {
            setError(err.response?.data?.error || err.message || 'Import execution failed.');
        } finally {
            setImporting(false);
        }
    };

    if (!isOpen) return null;

    const unmatchedVendors = previewData?.vendors
        ? Object.entries(previewData.vendors).filter(([_, st]) => !st.matched && !vendorMappings[_])
        : [];

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in">
            <div className="bg-white dark:bg-dark-card rounded-2xl border border-slate-200/80 dark:border-dark-border shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
                {/* Header */}
                <div className="px-6 py-4 border-b border-slate-100 dark:border-dark-border flex items-center justify-between bg-slate-50/50 dark:bg-dark-bg/50">
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 bg-blue-500/10 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 rounded-xl">
                            <Icons.UploadCloud className="w-6 h-6" />
                        </div>
                        <div>
                            <h2 className="text-lg font-extrabold text-slate-900 dark:text-dark-text leading-tight">Import Price Catalog (Excel / PDF)</h2>
                            <p className="text-xs font-semibold text-slate-500 dark:text-dark-muted">Noise-filtered catalog ingestion with MAX price comparison & interactive item review</p>
                        </div>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-dark-text rounded-lg transition-colors cursor-pointer"
                    >
                        <Icons.X className="w-5 h-5" />
                    </button>
                </div>

                {/* Content Area */}
                <div className="p-6 overflow-y-auto flex-1 space-y-6">
                    {error && (
                        <div className="p-4 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60 rounded-xl flex items-start gap-3 text-rose-700 dark:text-rose-300 text-xs font-bold">
                            <Icons.AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                            <span>{error}</span>
                        </div>
                    )}

                    {successMsg && (
                        <div className="p-4 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 rounded-xl flex items-start gap-3 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                            <Icons.CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                            <span>{successMsg}</span>
                        </div>
                    )}

                    {/* Pre-Upload Target Category Selection */}
                    {!previewData && !loading && !showSuccessAnim && (
                        <div className="flex items-center justify-between p-3.5 bg-slate-50 dark:bg-dark-bg rounded-xl border border-slate-200/80 dark:border-dark-border">
                            <div className="flex items-center gap-2">
                                <Icons.Tag className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                                <span className="text-xs font-extrabold text-slate-700 dark:text-slate-200">Default Catalog Category:</span>
                            </div>
                            <select
                                value={selectedCategory}
                                onChange={(e) => setSelectedCategory(e.target.value)}
                                className="text-xs bg-white dark:bg-dark-card border border-slate-300 dark:border-dark-border rounded-lg px-3 py-1.5 font-bold text-slate-800 dark:text-dark-text shadow-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                            >
                                {DEFAULT_CATEGORIES.map(cat => (
                                    <option key={cat} value={cat}>{cat}</option>
                                ))}
                            </select>
                        </div>
                    )}

                    {/* Upload Box */}
                    {!previewData && !loading && !showSuccessAnim && (
                        <div
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={handleDrop}
                            className="border-2 border-dashed border-slate-300 dark:border-dark-border rounded-2xl p-10 text-center hover:border-blue-500 dark:hover:border-blue-400 transition-colors bg-slate-50/40 dark:bg-dark-bg/40 flex flex-col items-center justify-center cursor-pointer group"
                            onClick={() => document.getElementById('catalog-upload-input')?.click()}
                        >
                            <input
                                id="catalog-upload-input"
                                type="file"
                                accept=".xlsx,.xls,.csv,.pdf"
                                className="hidden"
                                onChange={(e) => e.target.files && e.target.files[0] && handleFileChange(e.target.files[0])}
                            />
                            <div className="w-14 h-14 bg-blue-500/10 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 rounded-2xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                                <Icons.FileSpreadsheet className="w-7 h-7" />
                            </div>
                            <h3 className="text-base font-extrabold text-slate-800 dark:text-dark-text">Click to Upload or Drag & Drop Catalog</h3>
                            <p className="text-xs text-slate-500 dark:text-dark-muted mt-1 max-w-sm">
                                Supported formats: **Excel (.xlsx, .csv)** or **Price Lists / Bills (.pdf)**
                            </p>
                        </div>
                    )}

                    {(loading || showSuccessAnim) && (
                        <AnimatedScanner isSuccess={showSuccessAnim} />
                    )}

                    {/* Preview Table & Controls */}
                    {previewData && (
                        <div className="space-y-6">
                            {/* Stats Bar */}
                            <div className="grid grid-cols-3 gap-4">
                                <div className="p-3.5 bg-slate-50 dark:bg-dark-bg/50 rounded-xl border border-slate-200/60 dark:border-dark-border/60">
                                    <span className="block text-[10px] font-bold text-slate-400 uppercase">Parsed Products</span>
                                    <span className="text-lg font-black text-slate-800 dark:text-dark-text">{previewData.total_items}</span>
                                </div>
                                <div className="p-3.5 bg-emerald-50/80 dark:bg-emerald-950/20 rounded-xl border border-emerald-200/80 dark:border-emerald-800/60">
                                    <span className="block text-[10px] font-bold text-emerald-700 dark:text-emerald-300 uppercase">New Items (To Create)</span>
                                    <span className="text-lg font-black text-emerald-600 dark:text-emerald-400">{previewData.new_count}</span>
                                </div>
                                <div className="p-3.5 bg-amber-50/80 dark:bg-amber-950/20 rounded-xl border border-amber-200/80 dark:border-amber-800/60">
                                    <span className="block text-[10px] font-bold text-amber-700 dark:text-amber-300 uppercase">Existing Items (Max Price)</span>
                                    <span className="text-lg font-black text-amber-600 dark:text-amber-400">{previewData.update_count}</span>
                                </div>
                            </div>

                            {/* Vendor & Category Configuration Box */}
                            <div className="p-4 bg-blue-50/80 dark:bg-blue-950/30 border-2 border-blue-200 dark:border-blue-800/80 rounded-xl space-y-3">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div className="space-y-0.5">
                                        <div className="flex items-center gap-2 text-blue-900 dark:text-blue-200 text-xs font-black">
                                            <Icons.Building2 className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                                            <span>Catalog Assignment</span>
                                        </div>
                                        <p className="text-[11px] text-slate-600 dark:text-dark-muted">
                                            Select supplier and category destination for this catalog import.
                                        </p>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2">
                                        {/* Vendor Dropdown */}
                                        <select
                                            value={selectedGlobalVendorId}
                                            onChange={(e) => {
                                                const val = e.target.value;
                                                setSelectedGlobalVendorId(val);
                                                const found = activeVendors.find(v => v._id === val);
                                                if (found) {
                                                    setSelectedGlobalVendorName(found.name);
                                                } else {
                                                    setSelectedGlobalVendorName('');
                                                }
                                            }}
                                            className="text-xs bg-white dark:bg-dark-card border border-blue-300 dark:border-blue-700 rounded-lg px-3 py-1.5 font-extrabold text-slate-800 dark:text-dark-text shadow-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                                        >
                                            <option value="">-- Select Catalog Vendor --</option>
                                            {activeVendors.map(v => (
                                                <option key={v._id} value={v._id}>{v.name}</option>
                                            ))}
                                        </select>

                                        {/* Category Dropdown */}
                                        <select
                                            value={selectedCategory}
                                            onChange={(e) => setSelectedCategory(e.target.value)}
                                            className="text-xs bg-white dark:bg-dark-card border border-blue-300 dark:border-blue-700 rounded-lg px-3 py-1.5 font-extrabold text-slate-800 dark:text-dark-text shadow-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                                            title="Assign Target Category"
                                        >
                                            {DEFAULT_CATEGORIES.map(cat => (
                                                <option key={cat} value={cat}>{cat}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>

                                {/* On-the-fly Vendor Creation input inside assignment card */}
                                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-blue-200/60 dark:border-blue-800/60">
                                    <span className="text-[11px] font-bold text-slate-500 dark:text-dark-muted">Don't see the vendor above?</span>
                                    <div className="flex items-center gap-2">
                                        <input
                                            type="text"
                                            placeholder="Enter new vendor name..."
                                            value={customVendorInput}
                                            onChange={(e) => setCustomVendorInput(e.target.value)}
                                            className="text-xs bg-white dark:bg-dark-card border border-slate-300 dark:border-dark-border rounded-lg px-2.5 py-1 font-medium text-slate-800 dark:text-dark-text focus:outline-none focus:ring-2 focus:ring-blue-500 w-44"
                                        />
                                        <Button
                                            variant="secondary"
                                            size="sm"
                                            className="text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600 border-0 shrink-0"
                                            onClick={() => handleCreateVendorOnFly(customVendorInput)}
                                            disabled={!customVendorInput.trim() || creatingVendorName === customVendorInput}
                                        >
                                            {creatingVendorName === customVendorInput ? 'Creating...' : '+ Create & Select'}
                                        </Button>
                                    </div>
                                </div>
                            </div>

                            {/* Unmatched Vendor Alert */}
                            {!selectedGlobalVendorId && unmatchedVendors.length > 0 && (
                                <div className="p-4 bg-amber-50/90 dark:bg-amber-950/40 border-2 border-amber-300 dark:border-amber-700/80 rounded-xl space-y-3">
                                    <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200 text-xs font-extrabold">
                                        <Icons.AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                                        <span>Action Required: The following catalog vendor(s) are not currently linked in your database.</span>
                                    </div>
                                    <div className="space-y-2.5">
                                        {unmatchedVendors.map(([vName]) => (
                                            <div key={vName} className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-dark-card p-3 rounded-lg border border-amber-200 dark:border-amber-800">
                                                <span className="text-sm font-extrabold text-slate-800 dark:text-dark-text font-mono">"{vName}"</span>
                                                <div className="flex items-center gap-2">
                                                    <select
                                                        className="text-xs bg-slate-50 dark:bg-dark-bg border border-slate-300 dark:border-dark-border rounded-lg px-2.5 py-1.5 font-bold text-slate-700 dark:text-dark-text"
                                                        onChange={(e) => {
                                                            const val = e.target.value;
                                                            if (!val) return;
                                                            const found = activeVendors.find(v => v._id === val);
                                                            if (found) {
                                                                setVendorMappings(prev => ({
                                                                    ...prev,
                                                                    [vName]: { vendor_id: found._id, vendor_name: found.name }
                                                                }));
                                                            }
                                                        }}
                                                        defaultValue=""
                                                    >
                                                        <option value="" disabled>Link to Existing Vendor...</option>
                                                        {activeVendors.map(v => (
                                                            <option key={v._id} value={v._id}>{v.name}</option>
                                                        ))}
                                                    </select>
                                                    <span className="text-xs font-bold text-slate-400">or</span>
                                                    <Button
                                                        variant="secondary"
                                                        size="sm"
                                                        className="text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600 border-0"
                                                        onClick={() => handleCreateVendorOnFly(vName)}
                                                        disabled={creatingVendorName === vName}
                                                    >
                                                        {creatingVendorName === vName ? 'Creating...' : `+ Create "${vName}"`}
                                                    </Button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Staging Filter & Selection Toolbar */}
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2">
                                <div className="relative flex-1 max-w-sm">
                                    <Icons.Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                                    <input
                                        type="text"
                                        placeholder="Filter parsed items in preview..."
                                        value={stagingSearch}
                                        onChange={(e) => setStagingSearch(e.target.value)}
                                        className="w-full text-xs pl-8 pr-3 py-1.5 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-lg text-slate-800 dark:text-dark-text focus:outline-none focus:ring-1 focus:ring-blue-500 font-medium"
                                    />
                                </div>
                                <div className="flex items-center gap-3 text-xs font-bold text-slate-600 dark:text-dark-muted">
                                    <span>
                                        <strong className="text-slate-900 dark:text-dark-text">{selectedIndices.size}</strong> of {previewData.items.length} items selected
                                    </span>
                                    <button
                                        type="button"
                                        onClick={toggleSelectAll}
                                        className="text-blue-600 dark:text-blue-400 hover:underline cursor-pointer font-extrabold"
                                    >
                                        {selectedIndices.size === previewData.items.length ? 'Deselect All' : 'Select All'}
                                    </button>
                                </div>
                            </div>

                            {/* Interactive Staging Table */}
                            <div className="border border-slate-200/80 dark:border-dark-border rounded-xl overflow-hidden max-h-[380px] overflow-y-auto shadow-2xs">
                                <table className="w-full text-left border-collapse">
                                    <thead className="bg-slate-50 dark:bg-dark-bg/80 sticky top-0 border-b border-slate-200 dark:border-dark-border z-10 text-[11px] font-extrabold text-slate-500 dark:text-dark-muted uppercase">
                                        <tr>
                                            <th className="py-3 px-3 w-10 text-center">
                                                <input
                                                    type="checkbox"
                                                    checked={previewData.items.length > 0 && selectedIndices.size === previewData.items.length}
                                                    onChange={toggleSelectAll}
                                                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                                                    title="Select or deselect all items"
                                                />
                                            </th>
                                            <th className="py-3 px-3">Item Description</th>
                                            <th className="py-3 px-3">Vendor</th>
                                            <th className="py-3 px-3 text-right">Catalog Price</th>
                                            <th className="py-3 px-3 text-right">Existing Price</th>
                                            <th className="py-3 px-3 text-center">Action</th>
                                            <th className="py-3 px-3 text-center w-20">Manage</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-dark-border text-xs font-medium">
                                        {displayedItems.length === 0 ? (
                                            <tr>
                                                <td colSpan={7} className="py-8 text-center text-slate-400 italic">
                                                    No items match your filter.
                                                </td>
                                            </tr>
                                        ) : (
                                            displayedItems.map(({ item, originalIndex }) => {
                                                const isSelected = selectedIndices.has(originalIndex);
                                                const isEditing = editingIdx === originalIndex;
                                                const vName = item.vendor_name || '';
                                                const resolved = vendorMappings[vName] || (previewData.vendors && previewData.vendors[vName]);
                                                const displayVendorName = selectedGlobalVendorName || (resolved ? resolved.vendor_name : undefined);

                                                return (
                                                    <tr
                                                        key={originalIndex}
                                                        className={`transition-colors ${
                                                            !isSelected
                                                                ? 'opacity-40 bg-slate-50/50 dark:bg-dark-bg/30'
                                                                : 'hover:bg-slate-50/60 dark:hover:bg-dark-hover/30'
                                                        }`}
                                                    >
                                                        {/* Selection Checkbox */}
                                                        <td className="py-2.5 px-3 text-center align-middle">
                                                            <input
                                                                type="checkbox"
                                                                checked={isSelected}
                                                                onChange={() => toggleSelectItem(originalIndex)}
                                                                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                                                            />
                                                        </td>

                                                        {/* Item Description (Inline editable) */}
                                                        <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-dark-text align-middle">
                                                            {isEditing ? (
                                                                <input
                                                                    type="text"
                                                                    value={editName}
                                                                    onChange={(e) => setEditName(e.target.value)}
                                                                    className="w-full bg-white dark:bg-dark-card border border-blue-400 rounded px-2 py-1 text-xs font-bold text-slate-900 dark:text-dark-text focus:outline-none"
                                                                    autoFocus
                                                                />
                                                            ) : (
                                                                <span>{item.name}</span>
                                                            )}
                                                        </td>

                                                        {/* Vendor */}
                                                        <td className="py-2.5 px-3 text-slate-600 dark:text-dark-muted align-middle">
                                                            {displayVendorName ? (
                                                                <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                                                                    <Icons.Check className="w-3 h-3" />
                                                                    {displayVendorName}
                                                                </span>
                                                            ) : (
                                                                <span className="text-amber-600 dark:text-amber-400 font-bold">{vName || 'Not Assigned'}</span>
                                                            )}
                                                        </td>

                                                        {/* Catalog Price (Inline editable) */}
                                                        <td className="py-2.5 px-3 text-right font-extrabold text-slate-800 dark:text-dark-text align-middle">
                                                            {isEditing ? (
                                                                <input
                                                                    type="number"
                                                                    step="any"
                                                                    value={editPrice}
                                                                    onChange={(e) => setEditPrice(parseFloat(e.target.value) || 0)}
                                                                    className="w-24 bg-white dark:bg-dark-card border border-blue-400 rounded px-2 py-1 text-xs font-bold text-right text-slate-900 dark:text-dark-text focus:outline-none"
                                                                />
                                                            ) : (
                                                                <span>₹{item.catalog_price.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                                            )}
                                                        </td>

                                                        {/* Existing Price */}
                                                        <td className="py-2.5 px-3 text-right text-slate-500 dark:text-dark-muted align-middle">
                                                            {item.existing_price !== null ? `₹${item.existing_price.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '-'}
                                                        </td>

                                                        {/* Action Badge */}
                                                        <td className="py-2.5 px-3 text-center align-middle whitespace-nowrap">
                                                            {item.action === 'CREATE' && (
                                                                <span className="px-2 py-0.5 bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[10px] font-extrabold rounded-md uppercase">
                                                                    New Item
                                                                </span>
                                                            )}
                                                            {item.action === 'UPDATE_MAX_PRICE' && (
                                                                <span className="px-2 py-0.5 bg-blue-100 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-[10px] font-extrabold rounded-md uppercase">
                                                                    Update (₹{item.final_price})
                                                                </span>
                                                            )}
                                                            {item.action === 'UNCHANGED' && (
                                                                <span className="px-2 py-0.5 bg-slate-100 dark:bg-dark-bg text-slate-500 dark:text-dark-muted text-[10px] font-bold rounded-md uppercase">
                                                                    Unchanged
                                                                </span>
                                                            )}
                                                        </td>

                                                        {/* Manage Controls: Edit & Discard Trash */}
                                                        <td className="py-2.5 px-3 text-center align-middle whitespace-nowrap">
                                                            <div className="flex items-center justify-center gap-1.5">
                                                                {isEditing ? (
                                                                    <>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => handleSaveEdit(originalIndex)}
                                                                            className="p-1 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded text-emerald-600 transition-colors"
                                                                            title="Save changes"
                                                                        >
                                                                            <Icons.Check className="w-3.5 h-3.5" />
                                                                        </button>
                                                                        <button
                                                                            type="button"
                                                                            onClick={handleCancelEdit}
                                                                            className="p-1 hover:bg-slate-100 dark:hover:bg-dark-hover rounded text-slate-400 transition-colors"
                                                                            title="Cancel"
                                                                        >
                                                                            <Icons.X className="w-3.5 h-3.5" />
                                                                        </button>
                                                                    </>
                                                                ) : (
                                                                    <>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => handleStartEdit(originalIndex, item)}
                                                                            className="p-1 hover:bg-slate-100 dark:hover:bg-dark-hover rounded text-slate-400 hover:text-blue-600 transition-colors cursor-pointer"
                                                                            title="Edit name or price"
                                                                        >
                                                                            <Icons.Pencil className="w-3.5 h-3.5" />
                                                                        </button>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => handleRemoveItem(originalIndex)}
                                                                            className="p-1 hover:bg-red-50 dark:hover:bg-red-950/40 rounded text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
                                                                            title="Discard item from import"
                                                                        >
                                                                            <Icons.Trash2 className="w-3.5 h-3.5" />
                                                                        </button>
                                                                    </>
                                                                )}
                                                            </div>
                                                        </td>
                                                    </tr>
                                                );
                                            })
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="px-6 py-4 border-t border-slate-100 dark:border-dark-border bg-slate-50/50 dark:bg-dark-bg/50 flex items-center justify-between">
                    <Button variant="ghost" onClick={() => { setFile(null); setPreviewData(null); }} disabled={!previewData || importing}>
                        Re-upload File
                    </Button>
                    <div className="flex items-center gap-3">
                        <Button variant="secondary" onClick={onClose} disabled={importing}>
                            Cancel
                        </Button>
                        {previewData && (
                            <Button
                                className="bg-blue-600 hover:bg-blue-700 text-white font-extrabold px-6 shadow-md shadow-blue-500/20"
                                onClick={handleConfirmImport}
                                disabled={importing || unmatchedVendors.length > 0 || selectedIndices.size === 0}
                            >
                                {importing ? (
                                    <>
                                        <Icons.Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                        Importing Catalog...
                                    </>
                                ) : (
                                    <>
                                        <Icons.Check className="w-4 h-4 mr-1.5" />
                                        Confirm & Import ({selectedIndices.size} items)
                                    </>
                                )}
                            </Button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};
