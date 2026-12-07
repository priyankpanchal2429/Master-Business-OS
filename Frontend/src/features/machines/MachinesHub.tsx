import React, { useState, useEffect, useCallback } from 'react';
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
import { MachinesService, extractMachinesError } from './machines.service';

export const MachinesHub: React.FC = () => {
    const { showToast } = useToast();
    const [machines, setMachines] = useState<IMachine[]>([]);
    const [selectedMachine, setSelectedMachine] = useState<IMachine | null>(null);
    const [selectedModel, setSelectedModel] = useState<IMachineModel | null>(null);
    const [loading, setLoading] = useState(true);
    const [updatedModelInfo, setUpdatedModelInfo] = useState<UpdatedModelInfo | null>(null);

    // Inline Add Fleet state
    const [isAddingFleet, setIsAddingFleet] = useState(false);
    const [newFleetName, setNewFleetName] = useState('');
    const [savingFleet, setSavingFleet] = useState(false);

    // Modals for selected fleet
    const [isRenameFleetModalOpen, setIsRenameFleetModalOpen] = useState(false);
    const [isDeleteFleetModalOpen, setIsDeleteFleetModalOpen] = useState(false);

    const fetchMachines = useCallback(async (silent = false) => {
        try {
            if (!silent) setLoading(true);
            const list = await MachinesService.getMachines();
            setMachines(list);
            setSelectedMachine((prev) => {
                if (list.length === 0) return null;
                if (prev) {
                    const match = list.find((m) => m._id === prev._id);
                    if (match) return match;
                }
                return list[0];
            });
        } catch (error) {
            showToast(extractMachinesError(error, 'Failed to load machine fleets'), 'error');
        } finally {
            if (!silent) setLoading(false);
        }
    }, [showToast]);

    useEffect(() => {
        fetchMachines();
    }, [fetchMachines]);

    const handleAddFleet = async () => {
        const trimmed = newFleetName.trim();
        if (!trimmed) return;
        try {
            setSavingFleet(true);
            const created = await MachinesService.createMachine(trimmed);
            setNewFleetName('');
            setIsAddingFleet(false);
            await fetchMachines(true);
            if (created) {
                setSelectedMachine(created);
                setSelectedModel(null);
            }
            showToast(`Added fleet "${trimmed}"`, 'success');
        } catch (error) {
            showToast(extractMachinesError(error, 'Failed to add machine fleet'), 'error');
        } finally {
            setSavingFleet(false);
        }
    };

    const handleRenameMachine = async (newName: string) => {
        if (!selectedMachine) return;
        try {
            const updated = await MachinesService.updateMachine(selectedMachine._id, newName);
            setSelectedMachine(updated || { ...selectedMachine, name: newName });
            await fetchMachines(true);
            setIsRenameFleetModalOpen(false);
            showToast('Fleet renamed', 'success');
        } catch (error) {
            showToast(extractMachinesError(error, 'Failed to rename fleet'), 'error');
        }
    };

    const handleDeleteMachine = async () => {
        if (!selectedMachine) return;
        try {
            const deletedName = selectedMachine.name;
            await MachinesService.deleteMachine(selectedMachine._id);
            setSelectedMachine(null);
            setSelectedModel(null);
            setIsDeleteFleetModalOpen(false);
            await fetchMachines();
            showToast(`Deleted fleet "${deletedName}"`, 'success');
        } catch (error) {
            showToast(extractMachinesError(error, 'Failed to delete fleet'), 'error');
        }
    };

    return (
        <div className="font-['DM_Sans',sans-serif] max-w-7xl mx-auto">
            <PageHeader
                title="Machine Fleet"
                subtitle="Configure machinery families, model lines, and manufacturing Bills of Materials."
                className="mb-5 px-1"
                actions={
                    isAddingFleet ? (
                        <div className="flex items-center gap-1.5 bg-white dark:bg-dark-card border border-[#1C47C5] dark:border-[#4f77f5] rounded-xl px-2.5 py-1.5 shadow-sm">
                            <input
                                autoFocus
                                type="text"
                                placeholder="Fleet name..."
                                value={newFleetName}
                                onChange={(e) => setNewFleetName(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') handleAddFleet();
                                    if (e.key === 'Escape') {
                                        setIsAddingFleet(false);
                                        setNewFleetName('');
                                    }
                                }}
                                className="w-40 bg-transparent text-xs sm:text-sm font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
                            />
                            <Button
                                size="sm"
                                onClick={handleAddFleet}
                                disabled={savingFleet || !newFleetName.trim()}
                                loading={savingFleet}
                            >
                                Add
                            </Button>
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                    setIsAddingFleet(false);
                                    setNewFleetName('');
                                }}
                                aria-label="Cancel add fleet"
                            >
                                <Icons.X className="w-3.5 h-3.5" />
                            </Button>
                        </div>
                    ) : (
                        <Button
                            onClick={() => setIsAddingFleet(true)}
                            icon={<Icons.Plus className="w-4 h-4" />}
                        >
                            Add Fleet
                        </Button>
                    )
                }
            />

            <div className="w-full flex flex-col gap-5">
                {/* Tier 1: Fleet Tabs Strip */}
                <MachineList
                    machines={machines}
                    selectedMachine={selectedMachine}
                    onSelectMachine={(m) => {
                        if (selectedMachine?._id !== m._id) {
                            setSelectedMachine(m);
                            setSelectedModel(null);
                        }
                    }}
                    onMachinesReordered={(next) => setMachines(next)}
                    onRequestAddFleet={() => setIsAddingFleet(true)}
                    loading={loading}
                />

                {/* Tier 2: Master-Detail Workspace */}
                <div className="grid grid-cols-1 lg:grid-cols-[296px_1fr] gap-5 items-start">
                    <div className="min-w-0 lg:sticky lg:top-4">
                        <ModelList
                            machine={selectedMachine}
                            selectedModel={selectedModel}
                            onSelectModel={setSelectedModel}
                            updatedModelInfo={updatedModelInfo}
                            onRequestRenameFleet={() => setIsRenameFleetModalOpen(true)}
                            onRequestDeleteFleet={() => setIsDeleteFleetModalOpen(true)}
                        />
                    </div>

                    <div className="min-w-0">
                        <ModelBOM
                            machine={selectedMachine}
                            model={selectedModel}
                            onBOMUpdated={(count) => {
                                if (selectedModel) {
                                    setUpdatedModelInfo({ id: selectedModel._id, count });
                                }
                            }}
                        />
                    </div>
                </div>
            </div>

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
                    confirmLabel="Delete Fleet"
                    variant="danger"
                    onConfirm={handleDeleteMachine}
                    onCancel={() => setIsDeleteFleetModalOpen(false)}
                />
            )}
        </div>
    );
};
