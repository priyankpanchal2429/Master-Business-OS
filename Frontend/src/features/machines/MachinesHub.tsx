import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { Icons } from '../../components/Icons';
import { MachineList } from './MachineList';
import { ModelList } from './ModelList';
import { ModelBOM } from './ModelBOM';
import { PageHeader } from '../../components/ui/PageHeader';
import { RenameModal } from '../../components/ui/RenameModal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../components/ui/Toast';
import { IMachine, IMachineModel, UpdatedModelInfo } from './types';

export const MachinesHub: React.FC = () => {
    const { showToast } = useToast();
    const [machines, setMachines] = useState<IMachine[]>([]);
    const [selectedMachine, setSelectedMachine] = useState<IMachine | null>(null);
    const [selectedModel, setSelectedModel] = useState<IMachineModel | null>(null);
    const [loading, setLoading] = useState(true);
    const [updatedModelInfo, setUpdatedModelInfo] = useState<UpdatedModelInfo | null>(null);
    
    // Modal State
    const [isRenameFleetModalOpen, setIsRenameFleetModalOpen] = useState(false);
    const [isDeleteFleetModalOpen, setIsDeleteFleetModalOpen] = useState(false);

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

    const handleRenameMachine = async (newName: string) => {
        if (!selectedMachine) return;
        try {
            await api.put(`/machines/${selectedMachine._id}`, { name: newName });
            setSelectedMachine({ ...selectedMachine, name: newName });
            fetchMachines(true);
            setIsRenameFleetModalOpen(false);
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Failed to rename machine';
            showToast(message, 'error');
        }
    };

    const handleDeleteMachine = async () => {
        if (!selectedMachine) return;
        try {
            await api.delete(`/machines/${selectedMachine._id}`);
            setSelectedMachine(null);
            setSelectedModel(null);
            fetchMachines();
            setIsDeleteFleetModalOpen(false);
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Failed to delete machine';
            showToast(message, 'error');
        }
    };

    return (
        <div className="font-['DM_Sans',sans-serif]">
            {/* Header Area */}
            <PageHeader
                title="Machine Fleet"
                actions={
                    selectedMachine ? (
                        <div className="flex items-center gap-1.5 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border shadow-sm rounded-full px-4 py-1.5 ml-0 sm:ml-4 animate-scale-in">
                            <span className="text-sm font-bold text-slate-800 dark:text-white mr-2 border-r border-slate-200 dark:border-dark-border pr-3">{selectedMachine.name}</span>
                            <button onClick={() => setIsRenameFleetModalOpen(true)} className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-dark-muted hover:text-blue-600 transition-colors px-2 py-1 rounded-full hover:bg-blue-50" title="Rename Fleet">
                                <Icons.Edit className="w-3.5 h-3.5" /> Rename
                            </button>
                            <button onClick={() => setIsDeleteFleetModalOpen(true)} className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-dark-muted hover:text-red-600 transition-colors px-2 py-1 rounded-full hover:bg-red-50" title="Delete Fleet">
                                <Icons.Trash className="w-3.5 h-3.5" /> Delete
                            </button>
                        </div>
                    ) : null
                }
            />

            {/* Main Content Area */}
            <div className="w-full flex flex-col gap-8">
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
                    <div className="w-full shrink-0 animate-slide-up">
                        <ModelList 
                            machine={selectedMachine} 
                            selectedModel={selectedModel}
                            onSelectModel={setSelectedModel}
                            updatedModelInfo={updatedModelInfo}
                        />
                    </div>
                )}

                {/* Bottom: BOM Workspace */}
                <div className="w-full flex flex-col relative z-10">
                    <ModelBOM 
                        model={selectedModel} 
                        onBOMUpdated={(count) => {
                            if (selectedModel) {
                                setUpdatedModelInfo({ id: selectedModel._id, count });
                            }
                        }}
                    />
                </div>
            </div>

            {/* Modals */}
            {selectedMachine && (
                <RenameModal
                    isOpen={isRenameFleetModalOpen}
                    title="Rename Machine Fleet"
                    initialValue={selectedMachine.name}
                    onClose={() => setIsRenameFleetModalOpen(false)}
                    onSave={handleRenameMachine}
                />
            )}
            {selectedMachine && (
                <ConfirmDialog
                    isOpen={isDeleteFleetModalOpen}
                    title="Delete Machine Fleet"
                    message={`Are you sure you want to delete the fleet "${selectedMachine.name}"? This will remove all associated models and BOMs.`}
                    confirmLabel="Delete"
                    variant="danger"
                    onConfirm={handleDeleteMachine}
                    onCancel={() => setIsDeleteFleetModalOpen(false)}
                />
            )}
        </div>
    );
};
