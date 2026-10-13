import React, { useState } from 'react';
import {
    Calendar,
    Plus,
    Edit2,
    CheckCircle2,
    Palmtree,
    AlertCircle,
    Clock,
    Check,
} from 'lucide-react';
import { useBusinessYear } from '../../contexts/BusinessYearContext';
import { formatIndianDate } from '../../utils/dateUtils';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';
import { BusinessYearItem } from '../../services/businessYear.service';

export const BusinessYearSettingsTab: React.FC = () => {
    const {
        years,
        activeYear,
        activateLiveYear,
        updateYearDetails,
        refreshYears,
    } = useBusinessYear();
    const { showToast } = useToast();

    // Modal state for editing year
    const [editingYear, setEditingYear] = useState<BusinessYearItem | null>(null);
    const [editEndDate, setEditEndDate] = useState('');
    const [editFreezeStart, setEditFreezeStart] = useState('');
    const [editFreezeEnd, setEditFreezeEnd] = useState('');
    const [editNotes, setEditNotes] = useState('');
    const [isSaving, setIsSaving] = useState(false);

    // Modal state for creating year
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [newName, setNewName] = useState('');
    const [newStartDate, setNewStartDate] = useState('');
    const [newEndDate, setNewEndDate] = useState('');
    const [newFreezeStart, setNewFreezeStart] = useState('');
    const [newFreezeEnd, setNewFreezeEnd] = useState('');
    const [newNotes, setNewNotes] = useState('');

    const openEditModal = (year: BusinessYearItem) => {
        setEditingYear(year);
        setEditEndDate(year.endDate ? year.endDate.split('T')[0] : '');
        setEditFreezeStart(year.freezeStartDate ? year.freezeStartDate.split('T')[0] : '');
        setEditFreezeEnd(year.freezeEndDate ? year.freezeEndDate.split('T')[0] : '');
        setEditNotes(year.notes || '');
    };

    const handleSaveEdit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingYear) return;

        try {
            setIsSaving(true);
            await updateYearDetails(editingYear._id, {
                endDate: editEndDate || null,
                freezeStartDate: editFreezeStart || null,
                freezeEndDate: editFreezeEnd || null,
                notes: editNotes,
            });
            showToast('Operating year dates updated successfully!', 'success');
            setEditingYear(null);
        } catch (err: any) {
            showToast(err.message || 'Failed to update year dates', 'error');
        } finally {
            setIsSaving(false);
        }
    };

    const handleCreateYear = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newName.trim() || !newStartDate) {
            showToast('Year Name and Start Date are required.', 'error');
            return;
        }

        try {
            setIsSaving(true);
            const { businessYearService } = await import('../../services/businessYear.service');
            await businessYearService.createYear({
                name: newName.trim(),
                startDate: newStartDate,
                endDate: newEndDate || null,
                freezeStartDate: newFreezeStart || null,
                freezeEndDate: newFreezeEnd || null,
                notes: newNotes,
            });
            await refreshYears();
            showToast(`Financial Year "${newName}" created successfully!`, 'success');
            setIsCreateOpen(false);
            setNewName('');
            setNewStartDate('');
            setNewEndDate('');
            setNewFreezeStart('');
            setNewFreezeEnd('');
            setNewNotes('');
        } catch (err: any) {
            showToast(err.message || 'Failed to create financial year', 'error');
        } finally {
            setIsSaving(false);
        }
    };

    const handleActivateYear = async (year: BusinessYearItem) => {
        if (year._id === activeYear?._id) return;
        const confirmSwitch = window.confirm(
            `Are you sure you want to activate "${year.name}" as the live operating financial year?`
        );
        if (!confirmSwitch) return;

        try {
            await activateLiveYear(year._id);
            showToast(`Switched active operational year to ${year.name}`, 'success');
        } catch (err: any) {
            showToast(err.message || 'Failed to activate year', 'error');
        }
    };

    return (
        <div className="space-y-6">
            {/* Header info */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-dark-border">
                <div>
                    <h4 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        <Calendar className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                        Custom Operational Years & Vacation Freeze
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-dark-muted mt-1">
                        Configure non-standard business years, variable lunar/festival cycle dates, and annual shutdown periods. All display dates follow standard Indian format (<strong className="font-semibold text-slate-700 dark:text-slate-300">DD-MM-YYYY</strong>).
                    </p>
                </div>

                <button
                    type="button"
                    onClick={() => setIsCreateOpen(true)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-sm transition-all active:scale-95 shrink-0"
                >
                    <Plus className="w-4 h-4" /> Add Next Financial Year
                </button>
            </div>

            {/* List of Years */}
            <div className="space-y-4">
                {years.map((year) => {
                    const isLive = year._id === activeYear?._id;

                    return (
                        <div
                            key={year._id}
                            className={`p-5 rounded-2xl border transition-all ${
                                isLive
                                    ? 'bg-blue-50/40 dark:bg-blue-500/5 border-blue-200 dark:border-blue-500/30 shadow-sm ring-1 ring-blue-500/20'
                                    : 'bg-slate-50/50 dark:bg-dark-card border-slate-200 dark:border-dark-border'
                            }`}
                        >
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                                <div className="space-y-2">
                                    <div className="flex items-center gap-3">
                                        <span className="text-base font-extrabold text-slate-900 dark:text-white">
                                            {year.name}
                                        </span>
                                        {isLive ? (
                                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25">
                                                <CheckCircle2 className="w-3.5 h-3.5" /> Current Live Year
                                            </span>
                                        ) : year.status === 'UPCOMING' ? (
                                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-purple-500/15 text-purple-700 dark:text-purple-400 border border-purple-500/25">
                                                <Clock className="w-3.5 h-3.5" /> Upcoming
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-200 dark:bg-dark-border text-slate-700 dark:text-slate-300">
                                                Closed / Archived
                                            </span>
                                        )}
                                    </div>

                                    {/* Dates Grid in Indian format */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 pt-1">
                                        <div className="bg-white dark:bg-dark-bg p-3 rounded-xl border border-slate-100 dark:border-dark-border">
                                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                                                Operating Start Date
                                            </span>
                                            <span className="text-sm font-bold text-slate-800 dark:text-slate-200">
                                                {formatIndianDate(year.startDate)}
                                            </span>
                                        </div>

                                        <div className="bg-white dark:bg-dark-bg p-3 rounded-xl border border-slate-100 dark:border-dark-border">
                                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                                                Operating End Date
                                            </span>
                                            <span className="text-sm font-bold text-slate-800 dark:text-slate-200">
                                                {year.endDate ? (
                                                    formatIndianDate(year.endDate)
                                                ) : (
                                                    <span className="text-amber-600 dark:text-amber-400 italic font-semibold">
                                                        Ongoing (TBD)
                                                    </span>
                                                )}
                                            </span>
                                        </div>

                                        <div className="bg-white dark:bg-dark-bg p-3 rounded-xl border border-slate-100 dark:border-dark-border">
                                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                                                <Palmtree className="w-3 h-3 text-amber-500" />
                                                Annual Vacation / Freeze
                                            </span>
                                            <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                                                {year.freezeStartDate && year.freezeEndDate ? (
                                                    `${formatIndianDate(year.freezeStartDate)} to ${formatIndianDate(year.freezeEndDate)}`
                                                ) : (
                                                    <span className="text-slate-400 italic">None configured</span>
                                                )}
                                            </span>
                                        </div>
                                    </div>

                                    {year.notes && (
                                        <p className="text-xs text-slate-500 dark:text-slate-400 italic pt-1">
                                            Note: {year.notes}
                                        </p>
                                    )}
                                </div>

                                {/* Actions */}
                                <div className="flex md:flex-col items-center sm:items-end gap-2 shrink-0">
                                    <button
                                        type="button"
                                        onClick={() => openEditModal(year)}
                                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-dark-bg hover:bg-slate-100 dark:hover:bg-dark-hover border border-slate-200 dark:border-dark-border text-slate-700 dark:text-slate-200 text-xs font-bold shadow-sm transition-all"
                                    >
                                        <Edit2 className="w-3.5 h-3.5" />
                                        {year.endDate ? 'Edit Dates' : 'Set End Date'}
                                    </button>

                                    {!isLive && (
                                        <button
                                            type="button"
                                            onClick={() => handleActivateYear(year)}
                                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-all active:scale-95"
                                        >
                                            <Check className="w-3.5 h-3.5" />
                                            Set as Live Year
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Modal: Edit Year Dates */}
            <Modal
                isOpen={!!editingYear}
                onClose={() => setEditingYear(null)}
                title={`Configure Dates — ${editingYear?.name}`}
                size="md"
            >
                <form onSubmit={handleSaveEdit}>
                    <Modal.Body className="space-y-4">
                        <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/20 text-xs text-blue-800 dark:text-blue-300">
                            Operating Start Date is locked at{' '}
                            <strong>{formatIndianDate(editingYear?.startDate)}</strong>. You can finalize or adjust the End Date and Vacation Window below.
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                Operating End Date (Leave blank if ongoing)
                            </label>
                            <input
                                type="date"
                                value={editEndDate}
                                onChange={(e) => setEditEndDate(e.target.value)}
                                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-dark-border bg-slate-50 dark:bg-dark-bg text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                            {editEndDate && (
                                <span className="text-[11px] font-medium text-slate-500 mt-1 block">
                                    Indian format: <strong>{formatIndianDate(editEndDate)}</strong>
                                </span>
                            )}
                        </div>

                        <div className="grid grid-cols-2 gap-3 pt-2">
                            <div>
                                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                    Vacation Freeze Start
                                </label>
                                <input
                                    type="date"
                                    value={editFreezeStart}
                                    onChange={(e) => setEditFreezeStart(e.target.value)}
                                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-dark-border bg-slate-50 dark:bg-dark-bg text-slate-900 dark:text-white text-xs"
                                />
                                {editFreezeStart && (
                                    <span className="text-[10px] text-slate-500 block mt-0.5">
                                        {formatIndianDate(editFreezeStart)}
                                    </span>
                                )}
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                    Vacation Freeze End
                                </label>
                                <input
                                    type="date"
                                    value={editFreezeEnd}
                                    onChange={(e) => setEditFreezeEnd(e.target.value)}
                                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-dark-border bg-slate-50 dark:bg-dark-bg text-slate-900 dark:text-white text-xs"
                                />
                                {editFreezeEnd && (
                                    <span className="text-[10px] text-slate-500 block mt-0.5">
                                        {formatIndianDate(editFreezeEnd)}
                                    </span>
                                )}
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                Internal Notes
                            </label>
                            <input
                                type="text"
                                value={editNotes}
                                onChange={(e) => setEditNotes(e.target.value)}
                                placeholder="e.g. Samvat 2082 operating cycle"
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-dark-border bg-slate-50 dark:bg-dark-bg text-slate-900 dark:text-white text-xs"
                            />
                        </div>
                    </Modal.Body>

                    <Modal.Footer>
                        <button
                            type="button"
                            onClick={() => setEditingYear(null)}
                            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 dark:hover:bg-dark-hover"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isSaving}
                            className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm transition-all"
                        >
                            {isSaving ? 'Saving...' : 'Save Dates'}
                        </button>
                    </Modal.Footer>
                </form>
            </Modal>

            {/* Modal: Create New Financial Year */}
            <Modal
                isOpen={isCreateOpen}
                onClose={() => setIsCreateOpen(false)}
                title="Add New Financial / Operating Year"
                size="md"
            >
                <form onSubmit={handleCreateYear}>
                    <Modal.Body className="space-y-4">
                        <div>
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                Year Label / Name *
                            </label>
                            <input
                                type="text"
                                required
                                value={newName}
                                onChange={(e) => setNewName(e.target.value)}
                                placeholder="e.g. 2027–2028 or Samvat 2083"
                                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-dark-border bg-slate-50 dark:bg-dark-bg text-slate-900 dark:text-white text-sm"
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                    Start Date *
                                </label>
                                <input
                                    type="date"
                                    required
                                    value={newStartDate}
                                    onChange={(e) => setNewStartDate(e.target.value)}
                                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-dark-border bg-slate-50 dark:bg-dark-bg text-slate-900 dark:text-white text-xs"
                                />
                                {newStartDate && (
                                    <span className="text-[10px] text-slate-500 block mt-0.5">
                                        Indian: {formatIndianDate(newStartDate)}
                                    </span>
                                )}
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                    End Date (Optional)
                                </label>
                                <input
                                    type="date"
                                    value={newEndDate}
                                    onChange={(e) => setNewEndDate(e.target.value)}
                                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-dark-border bg-slate-50 dark:bg-dark-bg text-slate-900 dark:text-white text-xs"
                                />
                                {newEndDate && (
                                    <span className="text-[10px] text-slate-500 block mt-0.5">
                                        Indian: {formatIndianDate(newEndDate)}
                                    </span>
                                )}
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3 pt-2">
                            <div>
                                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                    Vacation Freeze Start
                                </label>
                                <input
                                    type="date"
                                    value={newFreezeStart}
                                    onChange={(e) => setNewFreezeStart(e.target.value)}
                                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-dark-border bg-slate-50 dark:bg-dark-bg text-slate-900 dark:text-white text-xs"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                    Vacation Freeze End
                                </label>
                                <input
                                    type="date"
                                    value={newFreezeEnd}
                                    onChange={(e) => setNewFreezeEnd(e.target.value)}
                                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-dark-border bg-slate-50 dark:bg-dark-bg text-slate-900 dark:text-white text-xs"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                                Notes
                            </label>
                            <input
                                type="text"
                                value={newNotes}
                                onChange={(e) => setNewNotes(e.target.value)}
                                placeholder="Optional description"
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-dark-border bg-slate-50 dark:bg-dark-bg text-slate-900 dark:text-white text-xs"
                            />
                        </div>
                    </Modal.Body>

                    <Modal.Footer>
                        <button
                            type="button"
                            onClick={() => setIsCreateOpen(false)}
                            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 dark:hover:bg-dark-hover"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isSaving}
                            className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm transition-all"
                        >
                            {isSaving ? 'Creating...' : 'Create Operating Year'}
                        </button>
                    </Modal.Footer>
                </form>
            </Modal>
        </div>
    );
};
