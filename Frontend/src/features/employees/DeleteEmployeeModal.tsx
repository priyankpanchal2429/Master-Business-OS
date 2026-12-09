import React from 'react';
import { AlertDialog } from '@/components/base/modal/modal';
import type { UIEmployee } from './employee.mapper';

interface DeleteEmployeeModalProps {
    employee: UIEmployee | null;
    onClose: () => void;
    onConfirm: (employee: UIEmployee) => Promise<void>;
}

/** BoardUI AlertDialog handling async deletion state and focus safety. */
export const DeleteEmployeeModal: React.FC<DeleteEmployeeModalProps> = ({
    employee,
    onClose,
    onConfirm,
}) => {
    return (
        <AlertDialog
            isOpen={employee !== null}
            onOpenChange={(open) => {
                if (!open) onClose();
            }}
            variant="danger"
            title="Delete employee?"
            description={
                employee
                    ? `Are you sure you want to permanently delete ${employee.name}? This action cannot be undone.`
                    : undefined
            }
            confirmLabel="Delete"
            pendingLabel="Deleting..."
            onCancel={onClose}
            onConfirm={async () => {
                if (!employee) return;
                await onConfirm(employee);
            }}
        />
    );
};
