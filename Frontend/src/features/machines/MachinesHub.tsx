import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { Icons } from '../../components/Icons';
import { MachineList } from './MachineList';
import { ModelList } from './ModelList';
import { ModelBOM } from './ModelBOM';
import { PageHeader } from '../../components/ui/PageHeader';

export const MachinesHub: React.FC = () => {
    const [machines, setMachines] = useState<any[]>([]);
    const [selectedMachine, setSelectedMachine] = useState<any | null>(null);
    const [selectedModel, setSelectedModel] = useState<any | null>(null);
    const [loading, setLoading] = useState(true);
    const [updatedModelInfo, setUpdatedModelInfo] = useState<{ id: string; count: number } | null>(null);

    const fetchMachines = async (silent = false) => {
        try {
            if (!silent) setLoading(true);
            const res = await api.get('/machines');
            setMachines(res.data.data);
        } catch (error) {
            console.error('Error fetching machines:', error);
        } finally {
            if (!silent) setLoading(false);
        }
    };

    useEffect(() => {
        fetchMachines();
    }, []);

    return (
        <div className="flex flex-col h-full bg-[#0f172a] text-white">
            <PageHeader
                title="Machine Fleet"
                subtitle="Manage hardware configurations and Bill of Materials"
                className="mb-6"
            />

            <div className="flex flex-col gap-6 w-full h-[calc(100vh-10rem)] min-h-[700px]">
                {/* Top: Machines Row */}
                <div className="w-full shrink-0">
                    <MachineList 
                        machines={machines} 
                        selectedMachine={selectedMachine} 
                        onSelectMachine={(m) => {
                            setSelectedMachine(m);
                            setSelectedModel(null);
                        }} 
                        refreshMachines={fetchMachines} 
                        loading={loading}
                    />
                </div>

                {/* Middle: Models Row */}
                {selectedMachine && (
                    <div className="w-full shrink-0 animate-in fade-in slide-in-from-top-4 duration-300">
                        <ModelList 
                            machine={selectedMachine} 
                            selectedModel={selectedModel}
                            onSelectModel={setSelectedModel}
                            updatedModelInfo={updatedModelInfo}
                        />
                    </div>
                )}

                {/* Bottom: BOM Workspace */}
                <div className="w-full flex-1 min-h-0 bg-slate-900/40 backdrop-blur-2xl border border-white/10 rounded-3xl shadow-2xl overflow-hidden flex flex-col relative z-10">
                    <ModelBOM 
                        model={selectedModel} 
                        onBOMUpdated={(count) => setUpdatedModelInfo({ id: selectedModel?._id, count })}
                    />
                </div>
            </div>
        </div>
    );
};
