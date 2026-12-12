import React, { useEffect, useState } from 'react';
import { RiLogoutBoxRLine } from '@remixicon/react';
import { Button } from '@/components/base/buttons/button';
import { Label } from '@/components/base/input/label';
import { Modal, ModalBody, ModalFooter, ModalHeader } from '@/components/base/modal/modal';
import { Textarea } from '@/components/base/textarea/textarea';
import { IndianDateInput } from '@/components/ui/IndianDateInput';
import { getTodayIstDateIso } from '@/utils/dateUtils';
import type { UIEmployee } from './employee.mapper';

interface ResignEmployeeModalProps {
    employee: UIEmployee | null;
    onClose: () => void;
    onConfirm: (payload: {
        employeeId: string;
        resign_date: string;
        last_working_day: string;
        resignation_reason: string;
    }) => Promise<void>;
}

const getTodayISO = () => getTodayIstDateIso();

/** BoardUI Modal for recording an employee resignation while preserving DD/MM/YYYY date input. */
export const ResignEmployeeModal: React.FC<ResignEmployeeModalProps> = ({
    employee,
    onClose,
    onConfirm,
}) => {
    const [resignationDate, setResignationDate] = useState(getTodayISO);
    const [lastWorkingDay, setLastWorkingDay] = useState(getTodayISO);
    const [resignationReason, setResignationReason] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    useEffect(() => {
        if (employee) {
            const today = getTodayISO();
            setResignationDate(today);
            setLastWorkingDay(today);
            setResignationReason('');
        }
    }, [employee]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!employee || isSubmitting) return;

        setIsSubmitting(true);
        try {
            await onConfirm({
                employeeId: employee.id,
                resign_date: resignationDate,
                last_working_day: lastWorkingDay,
                resignation_reason: resignationReason.trim(),
            });
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <Modal
            isOpen={employee !== null}
            onOpenChange={(open) => {
                if (!open && !isSubmitting) onClose();
            }}
            size="md"
        >
            {({ close }) => (
                <>
                    <ModalHeader
                        icon={RiLogoutBoxRLine}
                        title="Mark as resigned"
                        description={
                            employee
                                ? `Record resignation dates for ${employee.name}.`
                                : undefined
                        }
                    />
                    <ModalBody>
                        <form id="resign-employee-form" onSubmit={handleSubmit} className="flex flex-col gap-4">
                            <div className="flex flex-col gap-1">
                                <Label isRequired>Resignation date</Label>
                                <IndianDateInput
                                    value={resignationDate}
                                    onChange={(e) => setResignationDate(e.target.value)}
                                    required
                                    containerClassName="w-full"
                                    className="h-9 w-full rounded-2lg bg-background-tertiary-default ps-3 pe-9 text-body-regular text-text-primary outline-none ring-2 ring-inset ring-transparent transition-shadow focus:ring-border-button-active"
                                />
                            </div>

                            <div className="flex flex-col gap-1">
                                <Label isRequired>Last working day</Label>
                                <IndianDateInput
                                    value={lastWorkingDay}
                                    onChange={(e) => setLastWorkingDay(e.target.value)}
                                    required
                                    containerClassName="w-full"
                                    className="h-9 w-full rounded-2lg bg-background-tertiary-default ps-3 pe-9 text-body-regular text-text-primary outline-none ring-2 ring-inset ring-transparent transition-shadow focus:ring-border-button-active"
                                />
                            </div>

                            <Textarea
                                label="Resignation reason (optional)"
                                placeholder="Reason for resignation"
                                rows={3}
                                value={resignationReason}
                                onChange={setResignationReason}
                            />
                        </form>
                    </ModalBody>
                    <ModalFooter>
                        <Button variant="secondary" disabled={isSubmitting} onClick={close}>
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            form="resign-employee-form"
                            variant="danger"
                            disabled={isSubmitting}
                        >
                            {isSubmitting ? 'Saving...' : 'Confirm resignation'}
                        </Button>
                    </ModalFooter>
                </>
            )}
        </Modal>
    );
};
