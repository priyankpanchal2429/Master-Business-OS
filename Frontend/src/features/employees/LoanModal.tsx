import React, { useCallback, useEffect, useState } from 'react';
import {
    RiAddLine,
    RiBankCardLine,
    RiCheckDoubleLine,
    RiCheckLine,
    RiDeleteBin6Line,
    RiEditLine,
    RiWallet3Line,
} from '@remixicon/react';
import { Chip } from '@/components/base/badges/chip';
import { StatusDot } from '@/components/base/badges/status-dot';
import { Button } from '@/components/base/buttons/button';
import { InputBase } from '@/components/base/input/input';
import { Label } from '@/components/base/input/label';
import {
    AlertDialog,
    Modal,
    ModalBody,
    ModalFooter,
    ModalHeader,
} from '@/components/base/modal/modal';
import { Skeleton } from '@/components/base/skeleton/skeleton';
import { IndianDateInput } from '@/components/ui/IndianDateInput';
import { useToast } from '@/components/ui/Toast';
import api from '@/services/api';
import { formatIndianDate, getTodayIstDateIso } from '@/utils/dateUtils';

interface Loan {
    _id: string;
    amount: number;
    date: string;
    reason?: string;
    status: 'ACTIVE' | 'CLOSED';
    createdAt: string;
}

interface LoanModalProps {
    employeeId: string;
    employeeName: string;
    onClose: () => void;
    onLoanUpdated?: () => void;
}

const getTodayISO = () => getTodayIstDateIso();

/** BoardUI Modal + AlertDialog for viewing, disbursing, editing, closing, and deleting employee loans. */
export const LoanModal: React.FC<LoanModalProps> = ({
    employeeId,
    employeeName,
    onClose,
    onLoanUpdated,
}) => {
    const { showToast } = useToast();
    const [loans, setLoans] = useState<Loan[]>([]);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);

    // Unified Add/Edit form state
    const [showAddForm, setShowAddForm] = useState(false);
    const [amount, setAmount] = useState<number>(0);
    const [date, setDate] = useState(getTodayISO);
    const [editingLoan, setEditingLoan] = useState<Loan | null>(null);
    const [deletingLoanId, setDeletingLoanId] = useState<string | null>(null);

    const fetchLoans = useCallback(async () => {
        try {
            setLoading(true);
            const response = await api.get(`/employees/${employeeId}/loans`);
            setLoans(response.data);
        } catch (error) {
            console.error('Failed to fetch loans:', error);
            showToast('Failed to load loan history.', 'error');
        } finally {
            setLoading(false);
        }
    }, [employeeId, showToast]);

    useEffect(() => {
        fetchLoans();
    }, [fetchLoans]);

    const handleAddLoan = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!amount || amount <= 0 || !date) return;

        try {
            setSubmitting(true);
            await api.post(`/employees/${employeeId}/loans`, {
                amount: Number(amount),
                date,
            });
            await fetchLoans();
            onLoanUpdated?.();
            setAmount(0);
            setDate(getTodayISO());
            setShowAddForm(false);
            showToast('Loan disbursement recorded.', 'success');
        } catch (error) {
            const err = error as { response?: { data?: { message?: string } }; message?: string };
            showToast(
                `Failed to add loan: ${err.response?.data?.message || err.message || 'Unknown error'}`,
                'error',
            );
        } finally {
            setSubmitting(false);
        }
    };

    const handleUpdateLoan = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingLoan || !editingLoan.amount || editingLoan.amount <= 0) return;

        try {
            setSubmitting(true);
            await api.put(`/employees/${employeeId}/loans/${editingLoan._id}`, {
                amount: editingLoan.amount,
                date: editingLoan.date,
            });
            await fetchLoans();
            onLoanUpdated?.();
            setEditingLoan(null);
            showToast('Loan updated.', 'success');
        } catch (error) {
            const err = error as { response?: { data?: { message?: string } }; message?: string };
            showToast(
                `Failed to update loan: ${err.response?.data?.message || err.message || 'Unknown error'}`,
                'error',
            );
        } finally {
            setSubmitting(false);
        }
    };

    const handleCloseLoan = async (loan: Loan) => {
        try {
            setSubmitting(true);
            await api.put(`/employees/${employeeId}/loans/${loan._id}`, {
                status: 'CLOSED',
            });
            await fetchLoans();
            onLoanUpdated?.();
            showToast('Loan marked as closed.', 'success');
        } catch (error) {
            const err = error as { response?: { data?: { message?: string } }; message?: string };
            showToast(
                `Failed to close loan: ${err.response?.data?.message || err.message || 'Unknown error'}`,
                'error',
            );
        } finally {
            setSubmitting(false);
        }
    };

    const handleDeleteLoan = async () => {
        if (!deletingLoanId) return;
        try {
            await api.delete(`/employees/${employeeId}/loans/${deletingLoanId}`);
            await fetchLoans();
            onLoanUpdated?.();
            setDeletingLoanId(null);
            showToast('Loan deleted.', 'success');
        } catch (error) {
            const err = error as { response?: { data?: { message?: string } }; message?: string };
            showToast(
                `Failed to delete loan: ${err.response?.data?.message || err.message || 'Unknown error'}`,
                'error',
            );
            throw error;
        }
    };

    const isFormOpen = showAddForm || editingLoan !== null;

    return (
        <>
            <Modal
                isOpen={true}
                onOpenChange={(open) => {
                    if (!open && !submitting && !deletingLoanId) onClose();
                }}
                size="lg"
            >
                {({ close }) => (
                    <>
                        <ModalHeader
                            icon={RiBankCardLine}
                            title="Employee loans"
                            description={employeeName}
                        />

                        <ModalBody>
                            <div className="flex flex-col gap-5">
                                {!isFormOpen ? (
                                    <Button
                                        type="button"
                                        variant="secondary"
                                        className="w-full border-dashed"
                                        leadingIcon={RiAddLine}
                                        onClick={() => setShowAddForm(true)}
                                    >
                                        Record new loan disbursement
                                    </Button>
                                ) : (
                                    <form
                                        onSubmit={editingLoan ? handleUpdateLoan : handleAddLoan}
                                        className="flex flex-col gap-4 rounded-2xl border border-border-button-default bg-background-secondary-default p-4"
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-body-medium text-text-primary">
                                                {editingLoan ? 'Edit loan details' : 'New loan details'}
                                            </span>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="xs"
                                                onClick={() => {
                                                    setShowAddForm(false);
                                                    setEditingLoan(null);
                                                }}
                                            >
                                                Cancel
                                            </Button>
                                        </div>

                                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                            <div className="flex flex-col gap-1">
                                                <Label isRequired>Amount (₹)</Label>
                                                <InputBase
                                                    type="number"
                                                    required
                                                    min={1}
                                                    aria-label="Loan amount"
                                                    placeholder="0"
                                                    value={
                                                        editingLoan
                                                            ? editingLoan.amount
                                                            : amount || ''
                                                    }
                                                    onChange={(e) => {
                                                        const val = Number(e.target.value);
                                                        if (editingLoan) {
                                                            setEditingLoan({
                                                                ...editingLoan,
                                                                amount: val,
                                                            });
                                                        } else {
                                                            setAmount(val);
                                                        }
                                                    }}
                                                    className="tabular-nums"
                                                />
                                            </div>

                                            <div className="flex flex-col gap-1">
                                                <Label isRequired>Loan date</Label>
                                                <IndianDateInput
                                                    required
                                                    value={
                                                        editingLoan
                                                            ? editingLoan.date.split('T')[0]
                                                            : date
                                                    }
                                                    onChange={(e) => {
                                                        const val = e.target.value;
                                                        if (editingLoan) {
                                                            setEditingLoan({
                                                                ...editingLoan,
                                                                date: val,
                                                            });
                                                        } else {
                                                            setDate(val);
                                                        }
                                                    }}
                                                    containerClassName="w-full"
                                                    className="h-9 w-full rounded-2lg bg-background-tertiary-default ps-3 pe-9 text-body-regular text-text-primary outline-none ring-2 ring-inset ring-transparent focus:ring-border-button-active"
                                                />
                                            </div>
                                        </div>

                                        <div className="flex justify-end">
                                            <Button
                                                type="submit"
                                                size="small"
                                                disabled={submitting}
                                                leadingIcon={RiCheckLine}
                                            >
                                                {submitting
                                                    ? 'Saving...'
                                                    : editingLoan
                                                      ? 'Update loan'
                                                      : 'Confirm disbursement'}
                                            </Button>
                                        </div>
                                    </form>
                                )}

                                <div className="flex flex-col gap-3">
                                    <span className="text-caption-1-semibold text-text-tertiary">
                                        Disbursement history
                                    </span>

                                    {loading ? (
                                        <div className="flex flex-col gap-2.5" aria-busy="true">
                                            {Array.from({ length: 3 }).map((_, idx) => (
                                                <div
                                                    key={idx}
                                                    className="flex items-center justify-between rounded-2xl border border-border-button-default bg-background-primary-default p-3.5"
                                                >
                                                    <div className="flex items-center gap-3">
                                                        <Skeleton className="size-10 rounded-xl" />
                                                        <div className="flex flex-col gap-1.5">
                                                            <Skeleton shape="text" className="h-4 w-20" />
                                                            <Skeleton shape="text" className="h-3 w-24" />
                                                        </div>
                                                    </div>
                                                    <Skeleton className="h-6 w-16 rounded-md" />
                                                </div>
                                            ))}
                                        </div>
                                    ) : loans.length === 0 ? (
                                        <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border-button-default bg-background-secondary-default px-6 py-10 text-center">
                                            <RiBankCardLine
                                                className="size-6 text-foreground-icon-tertiary"
                                                aria-hidden
                                            />
                                            <p className="text-body-medium text-text-primary">
                                                No loans recorded yet
                                            </p>
                                            <p className="text-caption-1-regular text-text-secondary">
                                                Use the button above to record a disbursement.
                                            </p>
                                        </div>
                                    ) : (
                                        <div className="flex flex-col gap-2.5">
                                            {loans.map((loan) => (
                                                <div
                                                    key={loan._id}
                                                    className="group flex items-center justify-between gap-3 rounded-2xl border border-border-button-default bg-background-primary-default p-3.5 transition-colors hover:border-border-button-hover"
                                                >
                                                    <div className="flex min-w-0 items-center gap-3">
                                                        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-background-secondary-default text-foreground-icon-secondary">
                                                            <RiWallet3Line className="size-5" aria-hidden />
                                                        </div>
                                                        <div className="flex min-w-0 flex-col">
                                                            <span className="text-headline-medium text-text-primary tabular-nums">
                                                                ₹{loan.amount.toLocaleString('en-IN')}
                                                            </span>
                                                            <span className="text-caption-1-regular text-text-secondary tabular-nums">
                                                                {formatIndianDate(loan.date)}
                                                            </span>
                                                        </div>
                                                    </div>

                                                    <div className="flex shrink-0 items-center gap-2">
                                                        <Chip
                                                            variant="caption"
                                                            color={
                                                                loan.status === 'ACTIVE'
                                                                    ? 'lime'
                                                                    : 'neutral'
                                                            }
                                                            className="gap-1.5"
                                                        >
                                                            {loan.status === 'ACTIVE' && (
                                                                <StatusDot color="green" halo={false} />
                                                            )}
                                                            {loan.status}
                                                        </Chip>

                                                        {loan.status === 'ACTIVE' && (
                                                            <Button
                                                                type="button"
                                                                variant="ghost"
                                                                size="xs"
                                                                iconOnly
                                                                leadingIcon={RiCheckDoubleLine}
                                                                aria-label="Mark loan closed"
                                                                title="Mark loan recovered / closed"
                                                                disabled={submitting}
                                                                onClick={() => handleCloseLoan(loan)}
                                                            />
                                                        )}
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="xs"
                                                            iconOnly
                                                            leadingIcon={RiEditLine}
                                                            aria-label="Edit loan"
                                                            onClick={() => {
                                                                setEditingLoan(loan);
                                                                setShowAddForm(false);
                                                            }}
                                                        />
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="xs"
                                                            iconOnly
                                                            leadingIcon={RiDeleteBin6Line}
                                                            aria-label="Delete loan"
                                                            onClick={() => setDeletingLoanId(loan._id)}
                                                            className="text-text-error-primary hover:bg-background-tertiary-error"
                                                        />
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </ModalBody>

                        <ModalFooter>
                            <Button type="button" variant="secondary" onClick={close}>
                                Close
                            </Button>
                        </ModalFooter>
                    </>
                )}
            </Modal>

            <AlertDialog
                isOpen={deletingLoanId !== null}
                onOpenChange={(open) => {
                    if (!open) setDeletingLoanId(null);
                }}
                variant="danger"
                title="Delete loan?"
                description="Are you sure you want to delete this loan record? This action cannot be undone and affects payroll deductions."
                confirmLabel="Yes, delete"
                pendingLabel="Deleting..."
                onCancel={() => setDeletingLoanId(null)}
                onConfirm={handleDeleteLoan}
            />
        </>
    );
};
