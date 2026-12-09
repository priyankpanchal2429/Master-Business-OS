import type { ReactNode } from 'react';
import { cx } from '@/utils/cx';

/** Muted section heading above a grouped FormCard (matches BoardUI SettingsSectionLabel). */
export function FormSectionLabel({
    className,
    children,
}: {
    className?: string;
    children: ReactNode;
}) {
    return (
        <p className={cx('px-3 text-body-2-medium text-text-secondary', className)}>
            {children}
        </p>
    );
}

/** Grouped card container with inset left padding so row dividers stop short of the edge. */
export function FormCard({
    className,
    children,
}: {
    className?: string;
    children: ReactNode;
}) {
    return (
        <div
            className={cx(
                'flex w-full flex-col rounded-2xl bg-background-secondary-default ps-3',
                className,
            )}
        >
            {children}
        </div>
    );
}

/** Label-left, control-right row matching BoardUI's SettingsRow specification. */
export function FormRow({
    label,
    description,
    errorMessage,
    isRequired = false,
    controlClassName,
    children,
}: {
    label: string;
    description?: string;
    errorMessage?: string;
    isRequired?: boolean;
    controlClassName?: string;
    children?: ReactNode;
}) {
    return (
        <div className="flex min-h-[52px] w-full flex-col gap-2 border-b border-separator-border py-2.5 pe-3 last:border-b-0 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <p className="text-body-regular text-text-primary">
                    {label}
                    {isRequired && (
                        <span aria-hidden="true" className="ms-0.5 text-text-error-primary">
                            *
                        </span>
                    )}
                </p>
                {errorMessage ? (
                    <p className="text-caption-1-regular text-text-error-primary">{errorMessage}</p>
                ) : description ? (
                    <p className="text-body-2-regular text-text-secondary">{description}</p>
                ) : null}
            </div>
            <div className={cx('w-full shrink-0 sm:w-[236px]', controlClassName)}>{children}</div>
        </div>
    );
}
