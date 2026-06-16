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

            <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-[600px]">
                {/* Machines List */}
                <div className="lg:col-span-3 bg-[#1e293b] rounded-2xl border border-white/5 overflow-hidden flex flex-col shadow-xl">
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

                {/* Models List */}
                <div className="lg:col-span-2 bg-[#1e293b] rounded-2xl border border-white/5 overflow-hidden flex flex-col shadow-xl">
                    <ModelList 
                        machine={selectedMachine} 
                        selectedModel={selectedModel}
                        onSelectModel={setSelectedModel}
                        updatedModelInfo={updatedModelInfo}
                    />
                </div>

                {/* BOM Details */}
                <div className="lg:col-span-7 bg-[#1e293b] rounded-2xl border border-white/5 overflow-hidden flex flex-col shadow-xl">
                    <ModelBOM 
                        model={selectedModel} 
                        onBOMUpdated={(count) => setUpdatedModelInfo({ id: selectedModel?._id, count })}
                    />
                </div>
            </div>
        </div>
    );
};
