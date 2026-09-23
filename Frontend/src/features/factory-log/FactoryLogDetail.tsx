import React from 'react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Icons } from '../../components/Icons';
import {
    CheckSquare,
    Bell,
    Users,
    HardHat,
    Calendar,
    AlertTriangle,
    Play,
    Check,
} from 'lucide-react';
import {
    FactoryLogEntry,
    FactoryLogCategory,
    FactoryLogPriority,
    FactoryLogStatus,
} from './factoryLog.service';

const CATEGORY_ICONS: Record<FactoryLogCategory, React.ComponentType<{ className?: string }>> = {
    TASK: CheckSquare,
    REMINDER: Bell,
    VISITOR: Users,
    LABOUR: HardHat,
    EVENT: Calendar,
};

/**
 * FactoryLogDetail
 *
 * Read-only detail view for a factory log entry.
 * Shows all fields in a structured layout with edit/delete actions.
 */

interface FactoryLogDetailProps {
    isOpen: boolean;
    onClose: () => void;
    entry: FactoryLogEntry | null;
    onEdit: (entry: FactoryLogEntry) => void;
    onDelete: (id: string) => void;
    onStatusChange: (id: string, status: FactoryLogStatus) => void;
}

// --- Category styling ---
const CATEGORY_BADGE: Record<FactoryLogCategory, { variant: 'success' | 'danger' | 'warning' | 'info' | 'neutral' | 'primary'; label: string }> = {
    TASK: { variant: 'info', label: 'Task' },
    REMINDER: { variant: 'warning', label: 'Reminder' },
    VISITOR: { variant: 'primary', label: 'Visitor' },
    LABOUR: { variant: 'success', label: 'Labour' },
    EVENT: { variant: 'neutral', label: 'Event' },
};

const PRIORITY_BADGE: Record<FactoryLogPriority, { variant: 'success' | 'danger' | 'warning' | 'info' | 'neutral'; label: string }> = {
    LOW: { variant: 'neutral', label: 'Low' },
    MEDIUM: { variant: 'info', label: 'Medium' },
    HIGH: { variant: 'warning', label: 'High' },
    URGENT: { variant: 'danger', label: 'Urgent' },
};

const STATUS_BADGE: Record<FactoryLogStatus, { variant: 'success' | 'danger' | 'warning' | 'info' | 'neutral'; label: string }> = {
    PENDING: { variant: 'warning', label: 'Pending' },
    IN_PROGRESS: { variant: 'info', label: 'In Progress' },
    COMPLETED: { variant: 'success', label: 'Completed' },
    CANCELLED: { variant: 'neutral', label: 'Cancelled' },
};

// --- Helpers ---
const formatDate = (dateStr?: string) => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    });
};

const formatCurrency = (amount?: number) => {
    if (amount === undefined || amount === null) return '—';
    return `₹${amount.toLocaleString('en-IN')}`;
};

const isOverdue = (entry: FactoryLogEntry) => {
    if (!entry.dueDate) return false;
    if (entry.status === 'COMPLETED' || entry.status === 'CANCELLED') return false;
    return new Date(entry.dueDate) < new Date(new Date().toDateString());
};

// --- Info row component ---
const InfoRow: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
    <div className="flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-4 py-2.5 border-b border-slate-50 dark:border-dark-border/50 last:border-0">
        <span className="text-xs font-bold text-slate-400 dark:text-dark-muted uppercase tracking-wide sm:w-36 shrink-0">
            {label}
        </span>
        <span className="text-sm font-medium text-slate-800 dark:text-slate-200 flex-1">
            {value || '—'}
        </span>
    </div>
);

export const FactoryLogDetail: React.FC<FactoryLogDetailProps> = ({
    isOpen,
    onClose,
    entry,
    onEdit,
    onDelete,
    onStatusChange,
}) => {
    if (!entry) return null;

    const catBadge = CATEGORY_BADGE[entry.category];
    const prioBadge = PRIORITY_BADGE[entry.priority];
    const statusBadge = STATUS_BADGE[entry.status];
    const overdue = isOverdue(entry);

    // Quick status cycle: PENDING → IN_PROGRESS → COMPLETED
    const nextStatus: Record<string, FactoryLogStatus> = {
        PENDING: 'IN_PROGRESS',
        IN_PROGRESS: 'COMPLETED',
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={entry.title} size="lg">
            <Modal.Body className="space-y-4">
                {/* Badges row */}
                <div className="flex flex-wrap items-center gap-2">
                    {(() => {
                        const CatIcon = CATEGORY_ICONS[entry.category] || CheckSquare;
                        return (
                            <Badge variant={catBadge.variant}>
                                <CatIcon className="w-3 h-3 inline mr-1" />
                                {catBadge.label}
                            </Badge>
                        );
                    })()}
                    <Badge variant={prioBadge.variant}>
                        {entry.priority === 'URGENT' && <AlertTriangle className="w-3 h-3 inline mr-1 text-red-500" />}
                        {prioBadge.label} Priority
                    </Badge>
                    <Badge variant={statusBadge.variant} dot>{statusBadge.label}</Badge>
                    {overdue && (
                        <Badge variant="danger" dot>Overdue</Badge>
                    )}
                    {entry.category === 'LABOUR' && entry.paymentStatus && (
                        <Badge
                            variant={
                                entry.paymentStatus === 'PAID' ? 'success' :
                                entry.paymentStatus === 'PARTIAL' ? 'warning' : 'danger'
                            }
                        >
                            {entry.paymentStatus === 'PAID' ? 'Paid' :
                             entry.paymentStatus === 'PARTIAL' ? 'Partial' : 'Unpaid'}
                        </Badge>
                    )}
                </div>

                {/* Quick status button */}
                {nextStatus[entry.status] && (
                    <button
                        onClick={() => onStatusChange(entry._id, nextStatus[entry.status])}
                        className="w-full py-2.5 rounded-xl text-sm font-bold bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition-colors inline-flex items-center justify-center gap-2"
                    >
                        {entry.status === 'PENDING' ? (
                            <>
                                <Play className="w-4 h-4 fill-current" />
                                <span>Mark In Progress</span>
                            </>
                        ) : (
                            <>
                                <Check className="w-4 h-4 stroke-[2.5]" />
                                <span>Mark Completed</span>
                            </>
                        )}
                    </button>
                )}

                {/* Common fields */}
                <div className="rounded-2xl border border-slate-100 dark:border-dark-border px-4">
                    <InfoRow label="Date" value={formatDate(entry.date)} />
                    {entry.dueDate && (
                        <InfoRow
                            label="Due Date"
                            value={
                                <span className={overdue ? 'text-red-600 dark:text-red-400 font-bold' : ''}>
                                    {formatDate(entry.dueDate)}
                                    {overdue && ' — OVERDUE'}
                                </span>
                            }
                        />
                    )}
                    {entry.description && (
                        <InfoRow label="Description" value={
                            <span className="whitespace-pre-wrap">{entry.description}</span>
                        } />
                    )}
                </div>

                {/* Visitor details */}
                {entry.category === 'VISITOR' && (
                    <div className="rounded-2xl border border-purple-100 dark:border-purple-900/30 bg-purple-50/30 dark:bg-purple-900/10 px-4">
                        <InfoRow label="Visitor Name" value={entry.visitorName} />
                        <InfoRow
                            label="Phone"
                            value={
                                entry.visitorPhone ? (
                                    <a href={`tel:${entry.visitorPhone}`} className="text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1.5">
                                        <Icons.Phone className="w-3.5 h-3.5" />
                                        {entry.visitorPhone}
                                    </a>
                                ) : '—'
                            }
                        />
                        <InfoRow label="Company" value={entry.visitorCompany} />
                        <InfoRow label="Purpose" value={entry.visitPurpose} />
                    </div>
                )}

                {/* Labour details */}
                {entry.category === 'LABOUR' && (
                    <div className="rounded-2xl border border-emerald-100 dark:border-emerald-900/30 bg-emerald-50/30 dark:bg-emerald-900/10 px-4">
                        <InfoRow label="Worker Name" value={entry.labourName} />
                        <InfoRow
                            label="Phone"
                            value={
                                entry.labourPhone ? (
                                    <a href={`tel:${entry.labourPhone}`} className="text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1.5">
                                        <Icons.Phone className="w-3.5 h-3.5" />
                                        {entry.labourPhone}
                                    </a>
                                ) : '—'
                            }
                        />
                        <InfoRow label="Work" value={entry.workDescription} />
                        <InfoRow label="Workers" value={entry.labourCount} />
                        <InfoRow label="Amount" value={formatCurrency(entry.amount)} />
                        <InfoRow label="Payment Date" value={formatDate(entry.paymentDate)} />
                    </div>
                )}

                {/* Tags */}
                {entry.tags && entry.tags.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                        {entry.tags.map((tag, i) => (
                            <span
                                key={i}
                                className="px-3 py-1 rounded-full text-xs font-bold bg-slate-100 dark:bg-dark-hover text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-dark-border"
                            >
                                #{tag}
                            </span>
                        ))}
                    </div>
                )}

                {/* Timestamps */}
                <div className="text-[11px] text-slate-400 dark:text-dark-muted font-medium pt-2 flex items-center gap-4">
                    <span>Created: {formatDate(entry.createdAt)}</span>
                    {entry.updatedAt !== entry.createdAt && (
                        <span>Updated: {formatDate(entry.updatedAt)}</span>
                    )}
                </div>
            </Modal.Body>

            <Modal.Footer>
                <Button
                    variant="danger"
                    size="sm"
                    onClick={() => onDelete(entry._id)}
                    icon={<Icons.Trash className="w-4 h-4" />}
                >
                    Delete
                </Button>
                <div className="flex-1" />
                <Button variant="ghost" onClick={onClose}>
                    Close
                </Button>
                <Button onClick={() => onEdit(entry)} icon={<Icons.Edit className="w-4 h-4" />}>
                    Edit
                </Button>
            </Modal.Footer>
        </Modal>
    );
};
