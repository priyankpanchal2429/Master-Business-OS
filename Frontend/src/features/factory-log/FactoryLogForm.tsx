import React, { useState, useEffect } from 'react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import {
    FactoryLogEntry,
    FactoryLogCategory,
    FactoryLogPriority,
    PaymentStatus,
    CATEGORIES,
    PRIORITIES,
    PAYMENT_STATUSES,
} from './factoryLog.service';

/**
 * FactoryLogForm
 *
 * Dynamic form that adapts its fields based on the selected category.
 * Used for both creating and editing factory log entries.
 */

interface FactoryLogFormProps {
    isOpen: boolean;
    onClose: () => void;
    onSave: (data: Partial<FactoryLogEntry>) => Promise<void>;
    /** If provided, the form is in edit mode */
    editingEntry?: FactoryLogEntry | null;
}

// --- Category color map for the selector pills ---
const CATEGORY_COLORS: Record<FactoryLogCategory, { bg: string; active: string; text: string }> = {
    TASK: {
        bg: 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400',
        active: 'bg-blue-600 text-white dark:bg-blue-500',
        text: 'border-blue-200 dark:border-blue-800',
    },
    REMINDER: {
        bg: 'bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400',
        active: 'bg-amber-500 text-white dark:bg-amber-500',
        text: 'border-amber-200 dark:border-amber-800',
    },
    VISITOR: {
        bg: 'bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400',
        active: 'bg-purple-600 text-white dark:bg-purple-500',
        text: 'border-purple-200 dark:border-purple-800',
    },
    LABOUR: {
        bg: 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400',
        active: 'bg-emerald-600 text-white dark:bg-emerald-500',
        text: 'border-emerald-200 dark:border-emerald-800',
    },
    EVENT: {
        bg: 'bg-slate-100 dark:bg-dark-hover text-slate-600 dark:text-slate-400',
        active: 'bg-slate-700 text-white dark:bg-slate-500',
        text: 'border-slate-200 dark:border-dark-border',
    },
};

// --- Priority color map ---
const PRIORITY_COLORS: Record<FactoryLogPriority, string> = {
    LOW: 'bg-slate-100 dark:bg-dark-hover text-slate-600 dark:text-slate-400 border-slate-200 dark:border-dark-border',
    MEDIUM: 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800',
    HIGH: 'bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-800',
    URGENT: 'bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 border-red-200 dark:border-red-800',
};

const PRIORITY_ACTIVE_COLORS: Record<FactoryLogPriority, string> = {
    LOW: 'bg-slate-700 text-white dark:bg-slate-500',
    MEDIUM: 'bg-blue-600 text-white dark:bg-blue-500',
    HIGH: 'bg-amber-500 text-white dark:bg-amber-500',
    URGENT: 'bg-red-600 text-white dark:bg-red-500',
};

// --- Default form state ---
const getDefaultFormData = (): Partial<FactoryLogEntry> => ({
    category: 'TASK',
    title: '',
    description: '',
    date: new Date().toISOString().split('T')[0],
    dueDate: '',
    priority: 'MEDIUM',
    status: 'PENDING',
    visitorName: '',
    visitorPhone: '',
    visitorCompany: '',
    visitPurpose: '',
    labourName: '',
    labourPhone: '',
    workDescription: '',
    labourCount: undefined,
    amount: undefined,
    paymentStatus: 'UNPAID',
    paymentDate: '',
    tags: [],
});

// --- Shared input styles ---
const inputClass =
    'w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg text-slate-900 dark:text-white text-sm font-medium placeholder:text-slate-400 dark:placeholder:text-dark-muted focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-400 transition-all';

const labelClass = 'block text-xs font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wide mb-1.5';

export const FactoryLogForm: React.FC<FactoryLogFormProps> = ({
    isOpen,
    onClose,
    onSave,
    editingEntry,
}) => {
    const [formData, setFormData] = useState<Partial<FactoryLogEntry>>(getDefaultFormData());
    const [saving, setSaving] = useState(false);
    const [tagInput, setTagInput] = useState('');

    const isEditing = Boolean(editingEntry);

    // Populate form when editing
    useEffect(() => {
        if (editingEntry) {
            setFormData({
                ...editingEntry,
                date: editingEntry.date ? editingEntry.date.split('T')[0] : '',
                dueDate: editingEntry.dueDate ? editingEntry.dueDate.split('T')[0] : '',
                paymentDate: editingEntry.paymentDate ? editingEntry.paymentDate.split('T')[0] : '',
            });
            setTagInput(editingEntry.tags?.join(', ') || '');
        } else {
            setFormData(getDefaultFormData());
            setTagInput('');
        }
    }, [editingEntry, isOpen]);

    // --- Field updater ---
    const updateField = (field: string, value: any) => {
        setFormData(prev => ({ ...prev, [field]: value }));
    };

    // --- Submit handler ---
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!formData.title?.trim()) return;

        setSaving(true);
        try {
            // Parse tags from comma-separated input
            const tags = tagInput
                .split(',')
                .map(t => t.trim())
                .filter(Boolean);

            await onSave({ ...formData, tags });
            onClose();
        } catch {
            // Error is handled by the parent via toast
        } finally {
            setSaving(false);
        }
    };

    const category = formData.category as FactoryLogCategory;

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={isEditing ? 'Edit Entry' : 'New Entry'}
            subtitle="Record factory activity"
            size="lg"
        >
            <form onSubmit={handleSubmit}>
                <Modal.Body className="space-y-5">
                    {/* Category Selector — Segmented pills */}
                    <div>
                        <label className={labelClass}>Category</label>
                        <div className="flex flex-wrap gap-2">
                            {CATEGORIES.map(cat => {
                                const isActive = category === cat.value;
                                const colors = CATEGORY_COLORS[cat.value];
                                return (
                                    <button
                                        key={cat.value}
                                        type="button"
                                        onClick={() => updateField('category', cat.value)}
                                        className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all duration-200 ${
                                            isActive
                                                ? `${colors.active} border-transparent shadow-sm`
                                                : `${colors.bg} ${colors.text} hover:opacity-80`
                                        }`}
                                    >
                                        {cat.label}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Title */}
                    <div>
                        <label className={labelClass}>Title *</label>
                        <input
                            type="text"
                            value={formData.title || ''}
                            onChange={e => updateField('title', e.target.value)}
                            placeholder="e.g. Call Rajesh for quotation, Pay labour workers..."
                            className={inputClass}
                            required
                            autoFocus
                        />
                    </div>

                    {/* Description */}
                    <div>
                        <label className={labelClass}>Description</label>
                        <textarea
                            value={formData.description || ''}
                            onChange={e => updateField('description', e.target.value)}
                            placeholder="Additional details or notes..."
                            rows={3}
                            className={`${inputClass} resize-none`}
                        />
                    </div>

                    {/* Date & Priority Row */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className={labelClass}>Date</label>
                            <input
                                type="date"
                                value={formData.date || ''}
                                onChange={e => updateField('date', e.target.value)}
                                className={inputClass}
                            />
                        </div>

                        {/* Priority Pills */}
                        <div>
                            <label className={labelClass}>Priority</label>
                            <div className="flex gap-2">
                                {PRIORITIES.map(p => {
                                    const isActive = formData.priority === p.value;
                                    return (
                                        <button
                                            key={p.value}
                                            type="button"
                                            onClick={() => updateField('priority', p.value)}
                                            className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-all duration-200 ${
                                                isActive
                                                    ? `${PRIORITY_ACTIVE_COLORS[p.value]} border-transparent shadow-sm`
                                                    : PRIORITY_COLORS[p.value]
                                            }`}
                                        >
                                            {p.label}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    {/* Due Date — shown for TASK, REMINDER, LABOUR */}
                    {(category === 'TASK' || category === 'REMINDER' || category === 'LABOUR') && (
                        <div>
                            <label className={labelClass}>Due Date</label>
                            <input
                                type="date"
                                value={formData.dueDate || ''}
                                onChange={e => updateField('dueDate', e.target.value)}
                                className={inputClass}
                            />
                        </div>
                    )}

                    {/* --- VISITOR-specific fields --- */}
                    {category === 'VISITOR' && (
                        <div className="p-4 rounded-2xl bg-purple-50/50 dark:bg-purple-900/10 border border-purple-100 dark:border-purple-900/30 space-y-4">
                            <p className="text-xs font-bold text-purple-600 dark:text-purple-400 uppercase tracking-wide">
                                Visitor Details
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className={labelClass}>Visitor Name</label>
                                    <input
                                        type="text"
                                        value={formData.visitorName || ''}
                                        onChange={e => updateField('visitorName', e.target.value)}
                                        placeholder="Full name"
                                        className={inputClass}
                                    />
                                </div>
                                <div>
                                    <label className={labelClass}>Phone</label>
                                    <input
                                        type="tel"
                                        value={formData.visitorPhone || ''}
                                        onChange={e => updateField('visitorPhone', e.target.value)}
                                        placeholder="Phone number"
                                        className={inputClass}
                                    />
                                </div>
                                <div>
                                    <label className={labelClass}>Company</label>
                                    <input
                                        type="text"
                                        value={formData.visitorCompany || ''}
                                        onChange={e => updateField('visitorCompany', e.target.value)}
                                        placeholder="Company name"
                                        className={inputClass}
                                    />
                                </div>
                                <div>
                                    <label className={labelClass}>Purpose of Visit</label>
                                    <input
                                        type="text"
                                        value={formData.visitPurpose || ''}
                                        onChange={e => updateField('visitPurpose', e.target.value)}
                                        placeholder="e.g. Product demo, complaint, delivery"
                                        className={inputClass}
                                    />
                                </div>
                            </div>
                        </div>
                    )}

                    {/* --- LABOUR-specific fields --- */}
                    {category === 'LABOUR' && (
                        <div className="p-4 rounded-2xl bg-emerald-50/50 dark:bg-emerald-900/10 border border-emerald-100 dark:border-emerald-900/30 space-y-4">
                            <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wide">
                                Labour Details
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className={labelClass}>Worker Name</label>
                                    <input
                                        type="text"
                                        value={formData.labourName || ''}
                                        onChange={e => updateField('labourName', e.target.value)}
                                        placeholder="Name or group"
                                        className={inputClass}
                                    />
                                </div>
                                <div>
                                    <label className={labelClass}>Phone</label>
                                    <input
                                        type="tel"
                                        value={formData.labourPhone || ''}
                                        onChange={e => updateField('labourPhone', e.target.value)}
                                        placeholder="Phone number"
                                        className={inputClass}
                                    />
                                </div>
                                <div className="sm:col-span-2">
                                    <label className={labelClass}>Work Description</label>
                                    <input
                                        type="text"
                                        value={formData.workDescription || ''}
                                        onChange={e => updateField('workDescription', e.target.value)}
                                        placeholder="What work was done"
                                        className={inputClass}
                                    />
                                </div>
                                <div>
                                    <label className={labelClass}>Number of Workers</label>
                                    <input
                                        type="number"
                                        value={formData.labourCount ?? ''}
                                        onChange={e => updateField('labourCount', e.target.value ? Number(e.target.value) : undefined)}
                                        placeholder="0"
                                        min={0}
                                        className={inputClass}
                                    />
                                </div>
                                <div>
                                    <label className={labelClass}>Amount (₹)</label>
                                    <input
                                        type="number"
                                        value={formData.amount ?? ''}
                                        onChange={e => updateField('amount', e.target.value ? Number(e.target.value) : undefined)}
                                        placeholder="0"
                                        min={0}
                                        className={inputClass}
                                    />
                                </div>
                                <div>
                                    <label className={labelClass}>Payment Status</label>
                                    <div className="flex gap-2">
                                        {PAYMENT_STATUSES.map(ps => (
                                            <button
                                                key={ps.value}
                                                type="button"
                                                onClick={() => updateField('paymentStatus', ps.value)}
                                                className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-all duration-200 ${
                                                    formData.paymentStatus === ps.value
                                                        ? ps.value === 'PAID'
                                                            ? 'bg-emerald-600 text-white border-transparent'
                                                            : ps.value === 'PARTIAL'
                                                            ? 'bg-amber-500 text-white border-transparent'
                                                            : 'bg-red-600 text-white border-transparent'
                                                        : 'bg-slate-50 dark:bg-dark-hover text-slate-600 dark:text-slate-400 border-slate-200 dark:border-dark-border'
                                                }`}
                                            >
                                                {ps.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                                <div>
                                    <label className={labelClass}>Payment Date</label>
                                    <input
                                        type="date"
                                        value={formData.paymentDate || ''}
                                        onChange={e => updateField('paymentDate', e.target.value)}
                                        className={inputClass}
                                    />
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Tags */}
                    <div>
                        <label className={labelClass}>Tags</label>
                        <input
                            type="text"
                            value={tagInput}
                            onChange={e => setTagInput(e.target.value)}
                            placeholder="Comma separated, e.g. urgent, machine-repair, customer"
                            className={inputClass}
                        />
                        <p className="text-[11px] text-slate-400 dark:text-dark-muted mt-1">
                            Separate tags with commas for easy filtering
                        </p>
                    </div>
                </Modal.Body>

                <Modal.Footer>
                    <Button type="button" variant="ghost" onClick={onClose}>
                        Cancel
                    </Button>
                    <Button
                        type="submit"
                        loading={saving}
                        disabled={!formData.title?.trim()}
                    >
                        {isEditing ? 'Update' : 'Save Entry'}
                    </Button>
                </Modal.Footer>
            </form>
        </Modal>
    );
};
