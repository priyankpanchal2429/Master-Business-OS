import React, { useState, useEffect } from 'react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { IndianDateInput } from '../../components/ui/IndianDateInput';
import { toDateKey } from '../../utils/dateUtils';
import {
    AlertTriangle,
    CheckSquare,
    Bell,
    Users,
    HardHat,
    Calendar,
} from 'lucide-react';
import {
    FactoryLogEntry,
    FactoryLogCategory,
    FactoryLogPriority,
    PaymentStatus,
    CATEGORIES,
} from './factoryLog.service';

/**
 * FactoryLogForm
 *
 * Streamlined, lightning-fast form for recording and editing factory logs.
 * Minimal fields: Category, Title/Note, Due Date, and quick category-specific info.
 */

interface FactoryLogFormProps {
    isOpen: boolean;
    onClose: () => void;
    onSave: (data: Partial<FactoryLogEntry>) => Promise<void>;
    editingEntry?: FactoryLogEntry | null;
}

const CATEGORY_ICONS: Record<FactoryLogCategory, React.ComponentType<{ className?: string }>> = {
    TASK: CheckSquare,
    REMINDER: Bell,
    VISITOR: Users,
    LABOUR: HardHat,
    EVENT: Calendar,
};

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

const getDefaultFormData = (): Partial<FactoryLogEntry> => ({
    category: 'TASK',
    title: '',
    description: '',
    date: new Date().toISOString(),
    dueDate: '',
    priority: 'MEDIUM',
    status: 'PENDING',
    visitorName: '',
    visitorPhone: '',
    visitorCompany: '',
    amount: undefined,
    paymentStatus: 'UNPAID',
});

const inputClass =
    'w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg text-slate-900 dark:text-white text-sm font-medium placeholder:text-slate-400 dark:placeholder:text-dark-muted focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 transition-all';

const labelClass = 'block text-xs font-bold text-slate-500 dark:text-dark-muted uppercase tracking-wide mb-1.5';

export const FactoryLogForm: React.FC<FactoryLogFormProps> = ({
    isOpen,
    onClose,
    onSave,
    editingEntry,
}) => {
    const [formData, setFormData] = useState<Partial<FactoryLogEntry>>(getDefaultFormData());
    const [saving, setSaving] = useState(false);

    const isEditing = Boolean(editingEntry);

    // Populate form when opening / editing
    useEffect(() => {
        if (editingEntry) {
            setFormData({
                ...editingEntry,
                dueDate: editingEntry.dueDate ? editingEntry.dueDate.split('T')[0] : '',
            });
        } else {
            setFormData(getDefaultFormData());
        }
    }, [editingEntry, isOpen]);

    const updateField = (field: string, value: any) => {
        setFormData(prev => ({ ...prev, [field]: value }));
    };

    const setQuickDueDate = (type: 'today' | 'tomorrow' | 'clear') => {
        if (type === 'clear') {
            updateField('dueDate', '');
            return;
        }
        const d = new Date();
        if (type === 'tomorrow') d.setDate(d.getDate() + 1);
        updateField('dueDate', toDateKey(d));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!formData.title?.trim()) return;

        setSaving(true);
        try {
            await onSave(formData);
            onClose();
        } catch {
            // Handled by parent
        } finally {
            setSaving(false);
        }
    };

    const category = (formData.category || 'TASK') as FactoryLogCategory;

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={isEditing ? 'Edit Entry' : 'Quick New Entry'}
            subtitle="Fast factory note or task"
            size="md"
        >
            <form onSubmit={handleSubmit}>
                <Modal.Body className="space-y-4">
                    {/* Category Selector */}
                    <div>
                        <label className={labelClass}>Category</label>
                        <div className="flex flex-wrap gap-1.5">
                            {CATEGORIES.map(cat => {
                                const isActive = category === cat.value;
                                const colors = CATEGORY_COLORS[cat.value];
                                const CatIcon = CATEGORY_ICONS[cat.value];
                                return (
                                    <button
                                        key={cat.value}
                                        type="button"
                                        onClick={() => updateField('category', cat.value)}
                                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition-all ${
                                            isActive
                                                ? `${colors.active} border-transparent shadow-xs`
                                                : `${colors.bg} ${colors.text} hover:opacity-80`
                                        }`}
                                    >
                                        <CatIcon className="w-3.5 h-3.5" />
                                        <span>{cat.label}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Title / Description Note */}
                    <div>
                        <label className={labelClass}>Note / Task *</label>
                        <textarea
                            value={formData.title || ''}
                            onChange={e => updateField('title', e.target.value)}
                            placeholder={
                                category === 'LABOUR'
                                    ? 'e.g. 4 labourers unloaded steel raw material'
                                    : category === 'VISITOR'
                                    ? 'e.g. Meeting regarding die cast mold inquiry'
                                    : category === 'REMINDER'
                                    ? 'e.g. Call Rajesh for quotation status'
                                    : 'e.g. Clean machine #3 before tomorrow morning shift'
                            }
                            rows={2}
                            className={`${inputClass} resize-none font-semibold`}
                            required
                            autoFocus
                        />
                    </div>

                    {/* Category-Specific Quick Fields */}
                    {category === 'LABOUR' && (
                        <div className="grid grid-cols-2 gap-3 p-3 bg-emerald-50/50 dark:bg-emerald-950/20 rounded-2xl border border-emerald-200/50 dark:border-emerald-800/30">
                            <div>
                                <label className="block text-[11px] font-bold text-emerald-800 dark:text-emerald-300 uppercase mb-1">
                                    Amount (₹)
                                </label>
                                <input
                                    type="number"
                                    value={formData.amount ?? ''}
                                    onChange={e => updateField('amount', e.target.value ? Number(e.target.value) : undefined)}
                                    placeholder="e.g. 2500"
                                    className={inputClass}
                                />
                            </div>
                            <div>
                                <label className="block text-[11px] font-bold text-emerald-800 dark:text-emerald-300 uppercase mb-1">
                                    Payment
                                </label>
                                <select
                                    value={formData.paymentStatus || 'UNPAID'}
                                    onChange={e => updateField('paymentStatus', e.target.value as PaymentStatus)}
                                    className={inputClass}
                                >
                                    <option value="UNPAID">Pending (Unpaid)</option>
                                    <option value="PAID">Paid in Full</option>
                                    <option value="PARTIAL">Partial Payment</option>
                                </select>
                            </div>
                        </div>
                    )}

                    {category === 'VISITOR' && (
                        <div className="grid grid-cols-2 gap-3 p-3 bg-purple-50/50 dark:bg-purple-950/20 rounded-2xl border border-purple-200/50 dark:border-purple-800/30">
                            <div>
                                <label className="block text-[11px] font-bold text-purple-800 dark:text-purple-300 uppercase mb-1">
                                    Visitor Name / Co.
                                </label>
                                <input
                                    type="text"
                                    value={formData.visitorName || ''}
                                    onChange={e => updateField('visitorName', e.target.value)}
                                    placeholder="e.g. Amit (Sun Tech)"
                                    className={inputClass}
                                />
                            </div>
                            <div>
                                <label className="block text-[11px] font-bold text-purple-800 dark:text-purple-300 uppercase mb-1">
                                    Phone Number
                                </label>
                                <input
                                    type="tel"
                                    value={formData.visitorPhone || ''}
                                    onChange={e => updateField('visitorPhone', e.target.value)}
                                    placeholder="e.g. 9876543210"
                                    className={inputClass}
                                />
                            </div>
                        </div>
                    )}

                    {/* Due Date & Reminder */}
                    <div>
                        <div className="flex justify-between items-center mb-1.5">
                            <label className={labelClass}>Due Date / Reminder</label>
                            <div className="flex items-center gap-1.5">
                                <button
                                    type="button"
                                    onClick={() => setQuickDueDate('today')}
                                    className="text-[11px] font-bold text-amber-600 dark:text-amber-400 hover:underline"
                                >
                                    Today
                                </button>
                                <span className="text-slate-300">·</span>
                                <button
                                    type="button"
                                    onClick={() => setQuickDueDate('tomorrow')}
                                    className="text-[11px] font-bold text-amber-600 dark:text-amber-400 hover:underline"
                                >
                                    Tomorrow
                                </button>
                                {formData.dueDate && (
                                    <>
                                        <span className="text-slate-300">·</span>
                                        <button
                                            type="button"
                                            onClick={() => setQuickDueDate('clear')}
                                            className="text-[11px] font-bold text-red-500 hover:underline"
                                        >
                                            Clear
                                        </button>
                                    </>
                                )}
                            </div>
                        </div>
                        <IndianDateInput
                            value={formData.dueDate || ''}
                            onChange={e => updateField('dueDate', e.target.value)}
                            containerClassName="w-full"
                            className={inputClass}
                        />
                    </div>

                    {/* Priority Toggle: Simple Normal vs Urgent */}
                    <div className="flex items-center justify-between pt-1">
                        <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                            Is this Urgent?
                        </span>
                        <div className="flex gap-2">
                            <button
                                type="button"
                                onClick={() => updateField('priority', 'MEDIUM')}
                                className={`px-3 py-1 rounded-full text-xs font-bold transition-all ${
                                    formData.priority !== 'URGENT'
                                        ? 'bg-slate-200 dark:bg-dark-hover text-slate-800 dark:text-white'
                                        : 'text-slate-400 hover:text-slate-600'
                                }`}
                            >
                                Normal
                            </button>
                            <button
                                type="button"
                                onClick={() => updateField('priority', 'URGENT')}
                                className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition-all ${
                                    formData.priority === 'URGENT'
                                        ? 'bg-red-500 text-white shadow-xs'
                                        : 'text-slate-400 hover:text-red-500'
                                }`}
                            >
                                <AlertTriangle className="w-3.5 h-3.5" />
                                Urgent
                            </button>
                        </div>
                    </div>
                </Modal.Body>

                <Modal.Footer>
                    <div className="flex justify-end gap-2">
                        <Button variant="secondary" size="sm" onClick={onClose} disabled={saving}>
                            Cancel
                        </Button>
                        <Button type="submit" size="sm" loading={saving}>
                            {isEditing ? 'Save Changes' : 'Add to Log'}
                        </Button>
                    </div>
                </Modal.Footer>
            </form>
        </Modal>
    );
};
