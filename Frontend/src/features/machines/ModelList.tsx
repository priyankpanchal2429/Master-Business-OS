import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { Icons } from '../../components/Icons';

interface ModelListProps {
    machine: any | null;
    selectedModel: any | null;
    onSelectModel: (model: any) => void;
}

export const ModelList: React.FC<ModelListProps> = ({ machine, selectedModel, onSelectModel }) => {
    const [models, setModels] = useState<any[]>([]);
    const [isAdding, setIsAdding] = useState(false);
    const [newModelNumber, setNewModelNumber] = useState('');
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);

    const fetchModels = async () => {
        if (!machine) {
            setModels([]);
            return;
        }
        try {
            setLoading(true);
            const res = await api.get(`/machines/${machine._id}/models`);
            setModels(res.data.data);
            if (res.data.data.length > 0 && !selectedModel) {
                // Optional: Auto-select first model
            }
        } catch (error) {
            console.error('Error fetching models:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchModels();
        setIsAdding(false);
        setNewModelNumber('');
    }, [machine]);

    const handleAdd = async () => {
        if (!newModelNumber.trim() || !machine) return;
        try {
            setSaving(true);
            await api.post(`/machines/${machine._id}/models`, { model_number: newModelNumber });
            setNewModelNumber('');
            setIsAdding(false);
            fetchModels();
        } catch (error: any) {
            alert(error.message);
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (id: string, e: React.MouseEvent) => {
        e.stopPropagation();
        if (!confirm('Are you sure you want to delete this model?')) return;
        try {
            await api.delete(`/machines/models/${id}`);
            if (selectedModel?._id === id) onSelectModel(null);
            fetchModels();
        } catch (error: any) {
            alert(error.message);
        }
    };

    if (!machine) {
        return (
            <div className="flex flex-col items-center justify-center h-full text-slate-500 p-6 text-center">
                <Icons.Grid className="w-8 h-8 mb-3 opacity-20" />
                <p className="text-sm">Select a machine to view its models</p>
            </div>
        );
    }

    return (
        <div className="flex flex-col h-full">
            <div className="p-4 border-b border-white/5 flex items-center justify-between">
                <div className="flex flex-col">
                    <h2 className="font-semibold text-white flex items-center gap-2">
                        <Icons.Grid className="w-4 h-4 text-emerald-400" />
                        Models
                    </h2>
                    <span className="text-xs text-slate-500 mt-0.5 truncate max-w-[150px]">{machine.name}</span>
                </div>
                <button 
                    onClick={() => setIsAdding(!isAdding)}
                    className="p-1.5 hover:bg-white/5 rounded-lg text-slate-400 hover:text-white transition-colors"
                >
                    <Icons.Plus className="w-4 h-4" />
                </button>
            </div>

            {isAdding && (
                <div className="p-3 border-b border-white/5 bg-white/5">
                    <div className="flex gap-2">
                        <input
                            autoFocus
                            type="text"
                            placeholder="Model number..."
                            value={newModelNumber}
                            onChange={(e) => setNewModelNumber(e.target.value)}
                            className="flex-1 bg-black/20 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                        />
                        <button
                            onClick={handleAdd}
                            disabled={saving || !newModelNumber.trim()}
                            className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white px-3 py-1.5 rounded-lg text-sm font-medium transition-colors"
                        >
                            Save
                        </button>
                    </div>
                </div>
            )}

            <div className="flex-1 overflow-y-auto p-2">
                {loading ? (
                    <div className="p-4 text-center text-slate-400 text-sm">Loading models...</div>
                ) : models.length === 0 ? (
                    <div className="p-4 text-center text-slate-400 text-sm">No models found</div>
                ) : (
                    <div className="flex flex-col gap-1">
                        {models.map((m) => (
                            <div
                                key={m._id}
                                onClick={() => onSelectModel(m)}
                                className={`
                                    flex items-center justify-between px-3 py-2.5 rounded-lg cursor-pointer group transition-all
                                    ${selectedModel?._id === m._id 
                                        ? 'bg-emerald-600/20 text-emerald-400 border border-emerald-500/20' 
                                        : 'text-slate-300 hover:bg-white/5 hover:text-white border border-transparent'}
                                `}
                            >
                                <div className="flex flex-col">
                                    <span className="font-bold text-sm truncate">{m.model_number}</span>
                                    <span className="text-[10px] opacity-70">{m.parts?.length || 0} parts</span>
                                </div>
                                <button
                                    onClick={(e) => handleDelete(m._id, e)}
                                    className="opacity-0 group-hover:opacity-100 p-1 text-slate-500 hover:text-red-400 transition-all rounded"
                                >
                                    <Icons.Trash className="w-3.5 h-3.5" />
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};
