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
            if (!selectedMachine && res.data.data.length > 0) {
                // setSelectedMachine(res.data.data[0]);
            }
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
                title="Machine BOM System"
                subtitle="Manage machines, models, and their linked inventory parts"
            />

            <div className="flex-1 flex flex-col lg:flex-row gap-6 min-h-[650px] lg:h-[calc(100vh-13rem)]">
                {/* Unified Sidebar: Machines + Models */}
                <div className="w-full lg:w-80 shrink-0 flex flex-col bg-[#1e293b] rounded-2xl border border-white/5 shadow-xl overflow-hidden divide-y divide-white/5">
                    {/* Machines List (Top half) */}
                    <div className="flex-1 min-h-0 flex flex-col">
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

                    {/* Models List (Bottom half) */}
                    <div className="flex-1 min-h-0 flex flex-col">
                        <ModelList 
                            machine={selectedMachine} 
                            selectedModel={selectedModel}
                            onSelectModel={setSelectedModel}
                            updatedModelInfo={updatedModelInfo}
                        />
                    </div>
                </div>

                {/* Main Panel: BOM Details */}
                <div className="flex-1 min-h-0 bg-[#1e293b] rounded-2xl border border-white/5 overflow-hidden flex flex-col shadow-xl">
                    <ModelBOM 
                        model={selectedModel} 
                        onBOMUpdated={(count) => setUpdatedModelInfo({ id: selectedModel?._id, count })}
                    />
                </div>
            </div>
        </div>
    );
};
