import React, { useState, useEffect } from 'react';
import { X, Plus, Trash2, Save, MapPin } from 'lucide-react';
import {
    getCourierSettings,
    updateCourierSettings,
    saveCourierPincode,
    CourierSettings,
    CourierSlab,
} from './courier.service';
import { useToast } from '../../components/ui/Toast';

interface CourierSettingsModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSaved?: () => void;
}

export const CourierSettingsModal: React.FC<CourierSettingsModalProps> = ({
    isOpen,
    onClose,
    onSaved,
}) => {
    const { showToast } = useToast();
    const [activeTab, setActiveTab] = useState<'slabs' | 'pincode'>('slabs');
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);

    // Settings state
    const [courierName, setCourierName] = useState('Shree Tirupati Courier');
    const [defaultOffice, setDefaultOffice] = useState('Bardoli');
    const [extraPerKg, setExtraPerKg] = useState<number>(50);
    const [slabs, setSlabs] = useState<CourierSlab[]>([]);

    // Quick add pincode state
    const [newPincode, setNewPincode] = useState('');
    const [newOffice, setNewOffice] = useState('');
    const [newCity, setNewCity] = useState('');

    useEffect(() => {
        if (!isOpen) return;
        setLoading(true);
        getCourierSettings()
            .then(data => {
                setCourierName(data.courierName || 'Shree Tirupati Courier');
                setDefaultOffice(data.defaultOriginOffice || 'Bardoli');
                setExtraPerKg(data.extraPerKgRate || 50);
                setSlabs(data.slabs || []);
            })
            .catch(() => showToast('Failed to load settings', 'error'))
            .finally(() => setLoading(false));
    }, [isOpen]);

    if (!isOpen) return null;

    const handleAddSlab = () => {
        const lastMax = slabs.length > 0 ? slabs[slabs.length - 1].maxKg : 0;
        setSlabs([...slabs, { minKg: lastMax, maxKg: lastMax + 1, rate: 100 }]);
    };

    const handleRemoveSlab = (idx: number) => {
        setSlabs(slabs.filter((_, i) => i !== idx));
    };

    const handleSlabChange = (idx: number, field: keyof CourierSlab, val: number) => {
        const updated = [...slabs];
        updated[idx] = { ...updated[idx], [field]: val };
        setSlabs(updated);
    };

    const handleSaveSettings = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            await updateCourierSettings({
                courierName,
                defaultOriginOffice: defaultOffice,
                extraPerKgRate: Number(extraPerKg),
                slabs,
            });
            showToast('Courier rate settings saved', 'success');
            onSaved?.();
            onClose();
        } catch {
            showToast('Failed to save settings', 'error');
        } finally {
            setSaving(false);
        }
    };

    const handleAddPincode = async (e: React.FormEvent) => {
        e.preventDefault();
        const pin = newPincode.trim();
        if (pin.length !== 6) {
            showToast('Enter valid 6-digit pincode', 'error');
            return;
        }

        setSaving(true);
        try {
            await saveCourierPincode({
                pincode: pin,
                nearestOffice: newOffice.trim() || defaultOffice,
                city: newCity.trim(),
                serviceable: true,
            });
            showToast(`Pincode ${pin} added successfully`, 'success');
            setNewPincode('');
            setNewOffice('');
            setNewCity('');
        } catch {
            showToast('Failed to save pincode', 'error');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
            <div className="bg-zinc-950 border border-zinc-800 text-white rounded-3xl w-full max-w-lg p-6 shadow-2xl relative max-h-[90vh] flex flex-col">
                {/* Header */}
                <div className="flex items-center justify-between pb-4 border-b border-zinc-800">
                    <div>
                        <h2 className="text-lg font-bold">Courier Rate Settings</h2>
                        <p className="text-xs text-zinc-400 mt-0.5">Manage weight slabs & serviceable pincodes</p>
                    </div>
                    <button
                        onClick={onClose}
                        className="w-8 h-8 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white flex items-center justify-center transition-colors"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                {/* Tabs */}
                <div className="flex gap-2 pt-4 pb-2">
                    <button
                        type="button"
                        onClick={() => setActiveTab('slabs')}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                            activeTab === 'slabs'
                                ? 'bg-amber-400 text-zinc-950'
                                : 'bg-zinc-900 text-zinc-400 hover:text-white'
                        }`}
                    >
                        Weight Slabs & Base Rates
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab('pincode')}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                            activeTab === 'pincode'
                                ? 'bg-amber-400 text-zinc-950'
                                : 'bg-zinc-900 text-zinc-400 hover:text-white'
                        }`}
                    >
                        Add Serviceable Pincode
                    </button>
                </div>

                {loading ? (
                    <div className="py-12 flex justify-center">
                        <div className="w-6 h-6 border-2 border-amber-400/30 border-t-amber-400 rounded-full animate-spin" />
                    </div>
                ) : activeTab === 'slabs' ? (
                    <form onSubmit={handleSaveSettings} className="space-y-4 pt-3 overflow-y-auto flex-1 pr-1">
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="text-[11px] font-semibold text-zinc-400">Courier Name</label>
                                <input
                                    type="text"
                                    value={courierName}
                                    onChange={e => setCourierName(e.target.value)}
                                    className="w-full mt-1 bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
                                    required
                                />
                            </div>
                            <div>
                                <label className="text-[11px] font-semibold text-zinc-400">Default Office</label>
                                <input
                                    type="text"
                                    value={defaultOffice}
                                    onChange={e => setDefaultOffice(e.target.value)}
                                    className="w-full mt-1 bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
                                    required
                                />
                            </div>
                        </div>

                        {/* Slabs List */}
                        <div>
                            <div className="flex items-center justify-between mb-2">
                                <label className="text-[11px] font-semibold text-zinc-400">Weight Slabs (kg)</label>
                                <button
                                    type="button"
                                    onClick={handleAddSlab}
                                    className="text-xs font-bold text-amber-400 hover:text-amber-300 flex items-center gap-1"
                                >
                                    <Plus className="w-3.5 h-3.5" /> Add Slab
                                </button>
                            </div>
                            <div className="space-y-2">
                                {slabs.map((slab, i) => (
                                    <div key={i} className="flex items-center gap-2 bg-zinc-900/80 p-2.5 rounded-xl border border-zinc-800">
                                        <div className="flex-1 flex items-center gap-1 text-xs text-zinc-400">
                                            <input
                                                type="number"
                                                step="0.1"
                                                value={slab.minKg}
                                                onChange={e => handleSlabChange(i, 'minKg', parseFloat(e.target.value) || 0)}
                                                className="w-14 bg-zinc-800 border border-zinc-700 rounded-lg px-2 py-1 text-white text-center outline-none"
                                            />
                                            <span>to</span>
                                            <input
                                                type="number"
                                                step="0.1"
                                                value={slab.maxKg}
                                                onChange={e => handleSlabChange(i, 'maxKg', parseFloat(e.target.value) || 0)}
                                                className="w-14 bg-zinc-800 border border-zinc-700 rounded-lg px-2 py-1 text-white text-center outline-none"
                                            />
                                            <span>kg</span>
                                        </div>
                                        <div className="flex items-center gap-1 text-xs">
                                            <span className="text-zinc-500">₹</span>
                                            <input
                                                type="number"
                                                value={slab.rate}
                                                onChange={e => handleSlabChange(i, 'rate', parseInt(e.target.value) || 0)}
                                                className="w-16 bg-zinc-800 border border-zinc-700 rounded-lg px-2 py-1 text-white font-bold text-center outline-none"
                                            />
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => handleRemoveSlab(i)}
                                            className="text-zinc-500 hover:text-red-400 p-1 transition-colors"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div>
                            <label className="text-[11px] font-semibold text-zinc-400">Extra Rate Per Additional kg (₹)</label>
                            <input
                                type="number"
                                value={extraPerKg}
                                onChange={e => setExtraPerKg(parseFloat(e.target.value) || 0)}
                                className="w-full mt-1 bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
                                required
                            />
                        </div>

                        <div className="pt-2 flex justify-end gap-2 border-t border-zinc-800">
                            <button
                                type="button"
                                onClick={onClose}
                                className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 rounded-xl text-xs font-bold transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={saving}
                                className="px-5 py-2 bg-amber-400 hover:bg-amber-500 text-zinc-950 rounded-xl text-xs font-black flex items-center gap-1.5 transition-colors disabled:opacity-50"
                            >
                                <Save className="w-3.5 h-3.5" />
                                {saving ? 'Saving...' : 'Save Settings'}
                            </button>
                        </div>
                    </form>
                ) : (
                    <form onSubmit={handleAddPincode} className="space-y-4 pt-3 flex-1 flex flex-col justify-between">
                        <div className="space-y-3">
                            <div>
                                <label className="text-[11px] font-semibold text-zinc-400">Pincode (6 digits)</label>
                                <input
                                    type="text"
                                    maxLength={6}
                                    placeholder="e.g. 394601"
                                    value={newPincode}
                                    onChange={e => setNewPincode(e.target.value.replace(/\D/g, ''))}
                                    className="w-full mt-1 bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
                                    required
                                />
                            </div>
                            <div>
                                <label className="text-[11px] font-semibold text-zinc-400">Nearest Shree Tirupati Office</label>
                                <input
                                    type="text"
                                    placeholder="e.g. Bardoli"
                                    value={newOffice}
                                    onChange={e => setNewOffice(e.target.value)}
                                    className="w-full mt-1 bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
                                />
                            </div>
                            <div>
                                <label className="text-[11px] font-semibold text-zinc-400">City / Area</label>
                                <input
                                    type="text"
                                    placeholder="e.g. Surat"
                                    value={newCity}
                                    onChange={e => setNewCity(e.target.value)}
                                    className="w-full mt-1 bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
                                />
                            </div>
                        </div>

                        <div className="pt-2 flex justify-end gap-2 border-t border-zinc-800">
                            <button
                                type="button"
                                onClick={onClose}
                                className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 rounded-xl text-xs font-bold transition-colors"
                            >
                                Close
                            </button>
                            <button
                                type="submit"
                                disabled={saving || newPincode.length !== 6}
                                className="px-5 py-2 bg-amber-400 hover:bg-amber-500 text-zinc-950 rounded-xl text-xs font-black flex items-center gap-1.5 transition-colors disabled:opacity-50"
                            >
                                <MapPin className="w-3.5 h-3.5" />
                                {saving ? 'Adding...' : 'Add Pincode'}
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
};
