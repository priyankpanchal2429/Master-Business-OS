import React from 'react';
import { Avatar } from '@/components/base/avatar/avatar';
import { Chip } from '@/components/base/badges/chip';
import { StatusDot } from '@/components/base/badges/status-dot';
import { Divider } from '@/components/base/divider/divider';
import { formatShiftRange, getEmployeeInitials } from './employee.mapper';

interface EmployeeBadgePreviewProps {
    isEditing: boolean;
    photoPreview: string;
    firstName: string;
    lastName: string;
    mobile: string;
    perDayAmount: string;
    shiftStart: string;
    shiftEnd: string;
    emergencyPhone: string;
}

/** Live BoardUI directory card preview + required-field readiness checklist. */
export const EmployeeBadgePreview: React.FC<EmployeeBadgePreviewProps> = ({
    isEditing,
    photoPreview,
    firstName,
    lastName,
    mobile,
    perDayAmount,
    shiftStart,
    shiftEnd,
    emergencyPhone,
}) => {
    const fullName = `${firstName} ${lastName}`.trim() || 'Employee name';
    const initials = getEmployeeInitials(`${firstName} ${lastName}`);
    const formattedMobile = mobile
        ? `+91 ${mobile.slice(0, 5)} ${mobile.slice(5)}`.trim()
        : '+91 00000 00000';
    const perDayNumber = Number(perDayAmount || 0);

    const hasFullName = Boolean(firstName.trim() && lastName.trim());
    const hasValidPhone = mobile.trim().length >= 10;
    const hasValidSalary = !Number.isNaN(perDayNumber) && perDayNumber > 0;

    const checks = [
        { label: 'Full name', ready: hasFullName },
        { label: '10-digit mobile number', ready: hasValidPhone },
        { label: 'Daily pay rate', ready: hasValidSalary },
    ];

    return (
        <aside className="flex flex-col gap-5 rounded-3xl border border-border-button-default bg-background-secondary-default p-5">
            <div className="flex items-center justify-between gap-2">
                <Chip variant="caption" color="gray">
                    Directory preview
                </Chip>
                <Chip variant="caption" color={isEditing ? 'blue' : 'lime'}>
                    {isEditing ? 'Editing' : 'New hire'}
                </Chip>
            </div>

            {/* Identity Header */}
            <div className="flex flex-col items-center gap-3 pt-1 text-center">
                {photoPreview ? (
                    <img
                        src={photoPreview}
                        alt={fullName}
                        className="size-24 rounded-full border border-border-button-default object-cover shadow-xs"
                    />
                ) : (
                    <Avatar
                        size="lg"
                        color="blue"
                        initials={initials}
                        className="size-24 text-title-1-medium"
                    />
                )}

                <div className="flex flex-col gap-0.5">
                    <h3 className="text-title-3-semibold text-text-primary">{fullName}</h3>
                    <p className="text-body-2-regular text-text-secondary tabular-nums">
                        {formattedMobile}
                    </p>
                </div>
            </div>

            {/* Summary Tiles */}
            <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1 rounded-2xl border border-separator-border bg-background-primary-default p-3.5">
                    <span className="text-caption-1-medium text-text-tertiary">Pay / day</span>
                    <span className="text-title-3-semibold text-text-primary tabular-nums">
                        ₹{perDayNumber.toLocaleString('en-IN')}
                    </span>
                </div>
                <div className="flex flex-col gap-1 rounded-2xl border border-separator-border bg-background-primary-default p-3.5">
                    <span className="text-caption-1-medium text-text-tertiary">Est. monthly</span>
                    <span className="text-title-3-semibold text-text-primary tabular-nums">
                        ₹{(perDayNumber * 26).toLocaleString('en-IN')}
                    </span>
                </div>
            </div>

            <div className="flex flex-col gap-2.5 rounded-2xl border border-separator-border bg-background-primary-default p-3.5">
                <div className="flex items-center justify-between gap-2">
                    <span className="text-caption-1-medium text-text-tertiary">Shift timing</span>
                    <span className="text-body-medium text-text-primary tabular-nums">
                        {formatShiftRange(shiftStart, shiftEnd, '09:00 AM – 06:00 PM')}
                    </span>
                </div>
                <Divider />
                <div className="flex items-center justify-between gap-2">
                    <span className="text-caption-1-medium text-text-tertiary">Emergency phone</span>
                    <span className="truncate text-body-medium text-text-primary tabular-nums">
                        {emergencyPhone || 'Not set'}
                    </span>
                </div>
            </div>

            {/* Required Fields Checklist */}
            <div className="flex flex-col gap-2 px-1">
                <span className="text-caption-1-semibold text-text-tertiary">
                    Required details
                </span>
                <div className="flex flex-col gap-1.5">
                    {checks.map((item) => (
                        <div key={item.label} className="flex items-center gap-2">
                            <StatusDot color={item.ready ? 'green' : 'yellow'} halo={false} />
                            <span className="text-caption-1-regular text-text-secondary">
                                {item.label}
                            </span>
                        </div>
                    ))}
                </div>
            </div>
        </aside>
    );
};
