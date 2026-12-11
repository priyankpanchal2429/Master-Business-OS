import React, { useEffect, useRef, useState, type ComponentType } from 'react';
import { Time } from '@internationalized/date';
import {
    RiCheckLine,
    RiDeleteBin6Line,
    RiHeartPulseLine,
    RiHistoryLine,
    RiPhoneLine,
    RiUpload2Line,
    RiUserLine,
    RiUserSmileLine,
} from '@remixicon/react';
import { Avatar } from '@/components/base/avatar/avatar';
import { Chip } from '@/components/base/badges/chip';
import { StatusDot } from '@/components/base/badges/status-dot';
import { Button } from '@/components/base/buttons/button';
import { CloseButton } from '@/components/base/buttons/close-button';
import { Checkbox } from '@/components/base/checkbox/checkbox';
import { Input } from '@/components/base/input/input';
import { Modal } from '@/components/base/modal/modal';
import { NumberField } from '@/components/base/number-field/number-field';
import { Textarea } from '@/components/base/textarea/textarea';
import { TimeField } from '@/components/base/time-field/time-field';
import { ScrollFade, useScrollFade } from '@/components/foundations/scroll-fade/scroll-fade';
import { ImageCropperModal } from '@/components/ui/ImageCropperModal';
import { IndianDateInput } from '@/components/ui/IndianDateInput';
import { useToast } from '@/components/ui/Toast';
import { cx } from '@/utils/cx';
import { getEmployeeInitials } from './employee.mapper';
import { createEmployee, updateEmployee, type Employee } from './employee.service';
import { FormCard, FormRow, FormSectionLabel } from './EmployeeFormRows';
import { SalaryHistory, type SalaryRecord } from './SalaryHistory';

interface HireEmployeeModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: (employee: Employee | Partial<Employee>) => void;
    initialData?: Partial<Employee>;
}

type HirePage = 'core' | 'personal' | 'emergency' | 'history';

type IconComponent = ComponentType<{
    className?: string;
    'aria-hidden'?: boolean | 'true' | 'false';
}>;

const PAGE_TITLES: Record<HirePage, string> = {
    core: 'Core details',
    personal: 'Personal & photo',
    emergency: 'Emergency contact',
    history: 'Salary history',
};

const formatDuration = (minutes: number): string => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours}h ${mins}m`;
};

const formatLocalISO = (d: Date): string => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

const getTodayISO = () => formatLocalISO(new Date());

const getCurrentWeekMondayISO = () => {
    const now = new Date();
    const day = now.getDay(); // 0=Sun, 1=Mon, ...
    const diffToMonday = (day + 6) % 7;
    const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToMonday);
    return formatLocalISO(monday);
};

const parseTimeValue = (hhmm: string): Time => {
    const [h, m] = hhmm.split(':').map(Number);
    return new Time(Number.isFinite(h) ? h : 9, Number.isFinite(m) ? m : 0);
};

const formatTimeValue = (time: Time): string =>
    `${String(time.hour).padStart(2, '0')}:${String(time.minute).padStart(2, '0')}`;

const SMALL_DATE_INPUT_CLASS =
    'h-8 w-full rounded-2lg bg-background-tertiary-default ps-2.5 pe-8 text-body-regular text-text-primary outline-none ring-2 ring-inset ring-transparent transition-shadow focus:ring-border-button-active';

/** BoardUI SettingsModal-style split dialog for onboarding and editing employees. */
export const HireEmployeeModal: React.FC<HireEmployeeModalProps> = ({
    isOpen,
    onClose,
    onSuccess,
    initialData,
}) => {
    const { showToast } = useToast();
    const fileInputRef = useRef<HTMLInputElement>(null);
    const fade = useScrollFade();
    const resetFade = fade.reset;

    const [activePage, setActivePage] = useState<HirePage>('core');
    const [hasSubmitted, setHasSubmitted] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Cropper State
    const [showCropper, setShowCropper] = useState(false);
    const [tempImage, setTempImage] = useState<string | null>(null);

    // Core Fields
    const [firstName, setFirstName] = useState('');
    const [lastName, setLastName] = useState('');
    const [mobile, setMobile] = useState('');
    const [perDayAmount, setPerDayAmount] = useState<number>(Number.NaN);
    const [shiftStart, setShiftStart] = useState('09:00');
    const [shiftEnd, setShiftEnd] = useState('18:00');
    const [breakTime, setBreakTime] = useState(60);

    // Derived Shift & Pay
    const [totalDuration, setTotalDuration] = useState(0);
    const [billableHours, setBillableHours] = useState(0);
    const [perHourRate, setPerHourRate] = useState(0);

    // Personal & Photo
    const [biometricId, setBiometricId] = useState('');
    const [profilePicture, setProfilePicture] = useState('');
    const [photoPreview, setPhotoPreview] = useState('');
    const [birthday, setBirthday] = useState('');
    const [age, setAge] = useState(0);
    const [address, setAddress] = useState('');

    // Emergency
    const [emergencyName, setEmergencyName] = useState('');
    const [emergencyPhone, setEmergencyPhone] = useState('');

    // Edit-only Salary Revision
    const [effectiveDate, setEffectiveDate] = useState('');
    const [salaryHistory, setSalaryHistory] = useState<SalaryRecord[]>([]);
    const [hasEditedHistory, setHasEditedHistory] = useState(false);
    const [payByHours, setPayByHours] = useState(false);

    useEffect(() => {
        if (!birthday) {
            setAge(0);
            return;
        }
        const birthDate = new Date(birthday);
        const today = new Date();
        let calculatedAge = today.getFullYear() - birthDate.getFullYear();
        const monthDiff = today.getMonth() - birthDate.getMonth();
        if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
            calculatedAge--;
        }
        setAge(calculatedAge >= 0 ? calculatedAge : 0);
    }, [birthday]);

    useEffect(() => {
        if (shiftStart && shiftEnd) {
            const [startH, startM] = shiftStart.split(':').map(Number);
            const [endH, endM] = shiftEnd.split(':').map(Number);
            const duration = endH * 60 + endM - (startH * 60 + startM) - breakTime;
            setTotalDuration(duration > 0 ? duration : 0);
            setBillableHours(duration > 0 ? Number((duration / 60).toFixed(2)) : 0);
        }
    }, [shiftStart, shiftEnd, breakTime]);

    useEffect(() => {
        if (Number.isFinite(perDayAmount) && perDayAmount > 0 && billableHours > 0) {
            setPerHourRate(Math.round(perDayAmount / billableHours));
        } else {
            setPerHourRate(0);
        }
    }, [perDayAmount, billableHours]);

    useEffect(() => {
        if (!isOpen) return;
        setActivePage('core');
        setHasSubmitted(false);
        resetFade();

        if (initialData) {
            setFirstName(initialData.first_name || '');
            setLastName(initialData.last_name || '');
            setMobile(initialData.mobile_number || '');
            setBiometricId(initialData.biometric_id || '');
            setPerDayAmount(
                initialData.per_day_salary ? Number(initialData.per_day_salary) : Number.NaN,
            );
            setShiftStart(initialData.shift_start_time || '09:00');
            setShiftEnd(initialData.shift_end_time || '18:00');
            setBreakTime(initialData.break_time ?? 60);
            const imageUrl = initialData.profile_picture || '';
            setProfilePicture(imageUrl);
            setPhotoPreview(imageUrl);
            setBirthday(initialData.date_of_birth ? initialData.date_of_birth.split('T')[0] : '');
            setAddress(initialData.address || '');
            setEmergencyName(initialData.emergency_contact?.name || '');
            setEmergencyPhone(initialData.emergency_contact?.phone || '');
            setSalaryHistory((initialData.salary_history as SalaryRecord[]) || []);
            setHasEditedHistory(false);
            setEffectiveDate(getCurrentWeekMondayISO());
        } else {
            setFirstName('');
            setLastName('');
            setMobile('');
            setBiometricId('');
            setPerDayAmount(Number.NaN);
            setShiftStart('09:00');
            setShiftEnd('18:00');
            setBreakTime(60);
            setProfilePicture('');
            setPhotoPreview('');
            setBirthday('');
            setAddress('');
            setEmergencyName('');
            setEmergencyPhone('');
            setEffectiveDate('');
            setSalaryHistory([]);
            setHasEditedHistory(false);
        }
    }, [isOpen, initialData, resetFade]);

    const selectPage = (next: HirePage) => {
        setActivePage(next);
        resetFade();
    };

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onloadend = () => {
            setTempImage(reader.result as string);
            setShowCropper(true);
            e.target.value = '';
        };
        reader.readAsDataURL(file);
    };

    const handleCropComplete = (croppedImage: string) => {
        setProfilePicture(croppedImage);
        setPhotoPreview(croppedImage);
        setShowCropper(false);
        setTempImage(null);
    };

    const isCoreReady =
        Boolean(firstName.trim()) &&
        Boolean(lastName.trim()) &&
        mobile.trim().length >= 10 &&
        Number.isFinite(perDayAmount) &&
        perDayAmount > 0;

    const isFirstNameInvalid = hasSubmitted && !firstName.trim();
    const isLastNameInvalid = hasSubmitted && !lastName.trim();
    const isMobileInvalid = hasSubmitted && mobile.trim().length < 10;
    const isPayInvalid =
        hasSubmitted && (!Number.isFinite(perDayAmount) || perDayAmount <= 0);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setHasSubmitted(true);

        if (!isCoreReady) {
            selectPage('core');
            showToast('Please complete the required fields in Core details.', 'error');
            return;
        }

        setIsSubmitting(true);

        const payload = {
            first_name: firstName.trim(),
            last_name: lastName.trim(),
            biometric_id: biometricId.trim() || undefined,
            mobile_number: mobile.trim(),
            profile_picture: profilePicture || undefined,
            date_of_birth: birthday || undefined,
            address: address.trim() || undefined,
            shift_start_time: shiftStart,
            shift_end_time: shiftEnd,
            break_time: breakTime,
            per_day_salary: perDayAmount,
            base_salary: perDayAmount * 26,
            effective_date: initialData?.id && effectiveDate ? effectiveDate : undefined,
            ...(hasEditedHistory ? { salary_history: salaryHistory } : {}),
            emergency_contact:
                emergencyName.trim() && emergencyPhone.trim()
                    ? { name: emergencyName.trim(), phone: emergencyPhone.trim() }
                    : undefined,
            status: 'ACTIVE' as const,
            password: !initialData ? `Pass@${Date.now().toString().slice(-4)}` : undefined,
        };

        try {
            if (initialData?.id) {
                const result = await updateEmployee(initialData.id, payload);
                showToast('Employee updated successfully!', 'success');
                localStorage.setItem('payroll_emp_cache_version', Date.now().toString());
                onSuccess(result as Employee);
                window.dispatchEvent(
                    new CustomEvent('EMP_AVATAR_UPDATE', { detail: { employeeId: initialData.id } }),
                );
                onClose();
            } else {
                const result = await createEmployee(payload);
                showToast('New employee hired successfully!', 'success');
                onSuccess(result as Employee);
                onClose();
            }
        } catch (err) {
            console.error('Save employee error:', err);
            const msg =
                (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
                (err as Error).message ||
                'Failed to save employee';
            showToast(msg, 'error');
        } finally {
            setIsSubmitting(false);
        }
    };

    const todayISO = getTodayISO();
    const hasValidPay = Number.isFinite(perDayAmount) && perDayAmount > 0;
    const monthlyPay = hasValidPay ? perDayAmount * 26 : 0;
    const displayName = `${firstName} ${lastName}`.trim() || (initialData ? 'Employee' : 'New hire');
    const initials = getEmployeeInitials(`${firstName} ${lastName}`);

    const coreItems: { id: HirePage; label: string; icon: IconComponent; showStatus?: boolean }[] = [
        { id: 'core', label: 'Core details', icon: RiUserLine, showStatus: true },
    ];

    const optionalItems: { id: HirePage; label: string; icon: IconComponent }[] = [
        { id: 'personal', label: 'Personal & photo', icon: RiUserSmileLine },
        { id: 'emergency', label: 'Emergency', icon: RiHeartPulseLine },
        ...(initialData ? [{ id: 'history' as const, label: 'Salary history', icon: RiHistoryLine }] : []),
    ];

    return (
        <>
            <Modal
                isOpen={isOpen}
                onOpenChange={(open) => {
                    if (!open && !isSubmitting && !showCropper) {
                        onClose();
                    }
                }}
                modalClassName="w-[820px] max-w-[calc(100vw-32px)]"
                className="flex h-[580px] max-h-[calc(100dvh-32px)] flex-row gap-0 overflow-clip p-0"
            >
                {({ close }) => (
                    <>
                        {/* Left Nav Rail (BoardUI SettingsModal architecture) */}
                        <nav
                            aria-label="Employee sections"
                            className="flex w-14 shrink-0 flex-col justify-between gap-4 overflow-y-auto border-e border-separator-border bg-background-secondary-default p-2.5 sm:w-56"
                        >
                            <div className="flex flex-col gap-5">
                                {/* Mini Live Identity Pill */}
                                <div className="hidden items-center gap-2.5 rounded-2xl border border-separator-border bg-background-primary-default p-2.5 sm:flex">
                                    {photoPreview ? (
                                        <img
                                            src={photoPreview}
                                            alt={displayName}
                                            className="size-9 shrink-0 rounded-full border border-border-button-default object-cover"
                                            onError={() => setPhotoPreview('')}
                                        />
                                    ) : (
                                        <Avatar size="md" color="blue" initials={initials} />
                                    )}
                                    <div className="flex min-w-0 flex-col">
                                        <span className="truncate text-body-medium text-text-primary">
                                            {displayName}
                                        </span>
                                        <span className="truncate text-caption-1-regular text-text-secondary tabular-nums">
                                            {hasValidPay
                                                ? `₹${monthlyPay.toLocaleString('en-IN')}/mo`
                                                : initialData
                                                  ? 'Editing'
                                                  : 'Draft hire'}
                                        </span>
                                    </div>
                                </div>

                                {/* Required Nav Group */}
                                <div className="flex w-full flex-col gap-1.5">
                                    <span className="hidden ps-2 text-body-2-medium text-text-secondary sm:block">
                                        Required
                                    </span>
                                    <div className="flex w-full flex-col gap-1">
                                        {coreItems.map((item) => {
                                            const selected = activePage === item.id;
                                            return (
                                                <button
                                                    key={item.id}
                                                    type="button"
                                                    aria-label={item.label}
                                                    title={item.label}
                                                    aria-current={selected ? 'page' : undefined}
                                                    onClick={() => selectPage(item.id)}
                                                    className={cx(
                                                        'flex w-full cursor-pointer items-center justify-between gap-2 rounded-2lg p-2 text-start',
                                                        'outline-none transition-colors duration-150 ease focus-visible:ring-2 focus-visible:ring-border-focus-ring',
                                                        selected
                                                            ? 'bg-background-secondary-hover'
                                                            : 'hover:bg-background-secondary-hover/60',
                                                    )}
                                                >
                                                    <span className="flex min-w-0 items-center gap-2">
                                                        <item.icon
                                                            className="size-5 shrink-0 text-foreground-icon-secondary"
                                                            aria-hidden
                                                        />
                                                        <span
                                                            className={cx(
                                                                'hidden truncate text-body-medium sm:block',
                                                                selected
                                                                    ? 'text-text-primary'
                                                                    : 'text-text-secondary',
                                                            )}
                                                        >
                                                            {item.label}
                                                        </span>
                                                    </span>
                                                    {item.showStatus && (
                                                        <StatusDot
                                                            color={isCoreReady ? 'green' : 'yellow'}
                                                            halo={false}
                                                            className="hidden sm:inline-block"
                                                        />
                                                    )}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                {/* Optional Nav Group */}
                                <div className="flex w-full flex-col gap-1.5">
                                    <span className="hidden ps-2 text-body-2-medium text-text-secondary sm:block">
                                        Optional
                                    </span>
                                    <div className="flex w-full flex-col gap-1">
                                        {optionalItems.map((item) => {
                                            const selected = activePage === item.id;
                                            return (
                                                <button
                                                    key={item.id}
                                                    type="button"
                                                    aria-label={item.label}
                                                    title={item.label}
                                                    aria-current={selected ? 'page' : undefined}
                                                    onClick={() => selectPage(item.id)}
                                                    className={cx(
                                                        'flex w-full cursor-pointer items-center gap-2 rounded-2lg p-2 text-start',
                                                        'outline-none transition-colors duration-150 ease focus-visible:ring-2 focus-visible:ring-border-focus-ring',
                                                        selected
                                                            ? 'bg-background-secondary-hover'
                                                            : 'hover:bg-background-secondary-hover/60',
                                                    )}
                                                >
                                                    <item.icon
                                                        className="size-5 shrink-0 text-foreground-icon-secondary"
                                                        aria-hidden
                                                    />
                                                    <span
                                                        className={cx(
                                                            'hidden truncate text-body-medium sm:block',
                                                            selected
                                                                ? 'text-text-primary'
                                                                : 'text-text-secondary',
                                                        )}
                                                    >
                                                        {item.label}
                                                    </span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>

                            {/* Shift Footer Summary in Rail */}
                            <div className="hidden flex-col gap-0.5 border-t border-separator-border px-2 pt-3 sm:flex">
                                <span className="text-caption-1-regular text-text-tertiary">
                                    Net shift duration
                                </span>
                                <span className="text-body-2-medium text-text-secondary tabular-nums">
                                    {formatDuration(totalDuration)}
                                    {hasValidPay
                                        ? ` · ₹${perHourRate.toLocaleString('en-IN')}/hr`
                                        : ''}
                                </span>
                            </div>
                        </nav>

                        {/* Right Content Pane */}
                        <div className="flex min-w-0 flex-1 flex-col bg-background-full">
                            {/* Fixed Title Row */}
                            <div className="flex shrink-0 items-center justify-between px-4 pt-6 pb-3 sm:px-7">
                                <h2 className="text-title-3-medium text-text-primary">
                                    {PAGE_TITLES[activePage]}
                                </h2>
                                <CloseButton
                                    size="sm"
                                    aria-label="Close modal"
                                    onClick={close}
                                />
                            </div>

                            {/* Scrollable Page Body with BoardUI ScrollFade */}
                            <div className="relative min-h-0 flex-1">
                                <form
                                    id="hire-employee-form"
                                    onSubmit={handleSubmit}
                                    noValidate
                                    onScroll={fade.onScroll}
                                    className="h-full overflow-y-auto px-4 pb-6 sm:px-7"
                                >
                                    {activePage === 'core' && (
                                        <div className="flex flex-col gap-5">
                                            <div className="flex flex-col gap-2">
                                                <FormSectionLabel>Identity</FormSectionLabel>
                                                <FormCard>
                                                    <FormRow
                                                        label="First name"
                                                        isRequired
                                                        errorMessage={
                                                            isFirstNameInvalid
                                                                ? 'First name is required.'
                                                                : undefined
                                                        }
                                                    >
                                                        <Input
                                                            size="small"
                                                            aria-label="First name"
                                                            placeholder="Priyank"
                                                            leadingIcon={RiUserLine}
                                                            autoFocus
                                                            isInvalid={isFirstNameInvalid}
                                                            value={firstName}
                                                            onChange={setFirstName}
                                                        />
                                                    </FormRow>

                                                    <FormRow
                                                        label="Last name"
                                                        isRequired
                                                        errorMessage={
                                                            isLastNameInvalid
                                                                ? 'Last name is required.'
                                                                : undefined
                                                        }
                                                    >
                                                        <Input
                                                            size="small"
                                                            aria-label="Last name"
                                                            placeholder="Panchal"
                                                            isInvalid={isLastNameInvalid}
                                                            value={lastName}
                                                            onChange={setLastName}
                                                        />
                                                    </FormRow>

                                                    <FormRow
                                                        label="Mobile number"
                                                        isRequired
                                                        errorMessage={
                                                            isMobileInvalid
                                                                ? 'Enter a 10-digit mobile number.'
                                                                : undefined
                                                        }
                                                    >
                                                        <Input
                                                            size="small"
                                                            type="tel"
                                                            aria-label="Mobile number"
                                                            placeholder="98765 43210"
                                                            maxLength={10}
                                                            leadingAddon={
                                                                <span className="inline-flex items-center gap-1 ps-2 pe-1 text-body-medium text-text-secondary select-none">
                                                                    <RiPhoneLine
                                                                        className="size-4 text-foreground-icon-tertiary"
                                                                        aria-hidden
                                                                    />
                                                                    +91
                                                                </span>
                                                            }
                                                            isInvalid={isMobileInvalid}
                                                            value={mobile}
                                                            onChange={(val) =>
                                                                setMobile(val.replace(/\D/g, ''))
                                                            }
                                                        />
                                                    </FormRow>
                                                </FormCard>
                                            </div>

                                            <div className="flex flex-col gap-2">
                                                <FormSectionLabel>Shift & compensation</FormSectionLabel>
                                                <FormCard>
                                                    <FormRow
                                                        label="Daily pay"
                                                        isRequired
                                                        errorMessage={
                                                            isPayInvalid
                                                                ? 'Enter a daily pay greater than ₹0.'
                                                                : undefined
                                                        }
                                                    >
                                                        <NumberField
                                                            size="small"
                                                            aria-label="Daily pay"
                                                            hideSteppers
                                                            minValue={0}
                                                            placeholder="₹1,200"
                                                            formatOptions={{
                                                                style: 'currency',
                                                                currency: 'INR',
                                                                maximumFractionDigits: 0,
                                                            }}
                                                            isInvalid={isPayInvalid}
                                                            value={perDayAmount}
                                                            onChange={setPerDayAmount}
                                                        />
                                                    </FormRow>

                                                    {initialData && (
                                                        <FormRow
                                                            label="Effective date"
                                                            description={
                                                                perDayAmount !==
                                                                (initialData.per_day_salary
                                                                    ? Number(initialData.per_day_salary)
                                                                    : Number.NaN)
                                                                    ? 'Applies to payroll weeks starting on or after this date (past weeks keep previous pay)'
                                                                    : 'Applies if daily pay is changed'
                                                            }
                                                        >
                                                            <IndianDateInput
                                                                value={effectiveDate}
                                                                onChange={(e) =>
                                                                    setEffectiveDate(e.target.value)
                                                                }
                                                                containerClassName="w-full"
                                                                className={SMALL_DATE_INPUT_CLASS}
                                                            />
                                                        </FormRow>
                                                    )}

                                                    <FormRow label="Shift start">
                                                        <TimeField
                                                            size="small"
                                                            aria-label="Shift start"
                                                            hourCycle={12}
                                                            value={parseTimeValue(shiftStart)}
                                                            onChange={(t) => {
                                                                if (t) setShiftStart(formatTimeValue(t));
                                                            }}
                                                        />
                                                    </FormRow>

                                                    <FormRow
                                                        label="Shift end"
                                                        errorMessage={
                                                            totalDuration <= 0
                                                                ? 'Must be after shift start.'
                                                                : undefined
                                                        }
                                                    >
                                                        <TimeField
                                                            size="small"
                                                            aria-label="Shift end"
                                                            hourCycle={12}
                                                            value={parseTimeValue(shiftEnd)}
                                                            onChange={(t) => {
                                                                if (t) setShiftEnd(formatTimeValue(t));
                                                            }}
                                                            isInvalid={totalDuration <= 0}
                                                        />
                                                    </FormRow>

                                                    <FormRow
                                                        label="Break duration"
                                                        description="Minutes per shift"
                                                    >
                                                        <NumberField
                                                            size="small"
                                                            aria-label="Break duration in minutes"
                                                            minValue={0}
                                                            maxValue={240}
                                                            step={15}
                                                            value={breakTime}
                                                            onChange={(val) =>
                                                                setBreakTime(
                                                                    Number.isFinite(val) ? val : 0,
                                                                )
                                                            }
                                                        />
                                                    </FormRow>

                                                    <FormRow
                                                        label="Estimated monthly (26d)"
                                                        description={`Net shift ${formatDuration(totalDuration)}${hasValidPay ? ` · ₹${perHourRate.toLocaleString('en-IN')}/hr` : ''}`}
                                                        controlClassName="flex justify-start sm:justify-end"
                                                    >
                                                        {hasValidPay ? (
                                                            <Chip variant="bold" color="lime">
                                                                ₹{monthlyPay.toLocaleString('en-IN')}/mo
                                                            </Chip>
                                                        ) : (
                                                            <span className="text-body-2-regular text-text-tertiary">
                                                                Enter daily pay
                                                            </span>
                                                        )}
                                                    </FormRow>
                                                </FormCard>
                                            </div>
                                        </div>
                                    )}

                                    {activePage === 'personal' && (
                                        <div className="flex flex-col gap-5">
                                            <div className="flex flex-col gap-2">
                                                <FormSectionLabel>Directory photo</FormSectionLabel>
                                                <FormCard>
                                                    <div className="flex min-h-[64px] items-center justify-between gap-4 py-2.5 pe-3">
                                                        <div className="flex min-w-0 items-center gap-3">
                                                            {photoPreview ? (
                                                                <img
                                                                    src={photoPreview}
                                                                    alt="Employee preview"
                                                                    className="size-11 shrink-0 rounded-full border border-border-button-default object-cover"
                                                                    onError={() => setPhotoPreview('')}
                                                                />
                                                            ) : (
                                                                <Avatar
                                                                    size="lg"
                                                                    color="blue"
                                                                    initials={initials}
                                                                />
                                                            )}
                                                            <div className="flex min-w-0 flex-col">
                                                                <span className="truncate text-body-medium text-text-primary">
                                                                    Profile photo
                                                                </span>
                                                                <span className="truncate text-body-2-regular text-text-secondary">
                                                                    Shown on directory & payslips
                                                                </span>
                                                            </div>
                                                        </div>

                                                        <div className="flex shrink-0 items-center gap-1.5">
                                                            <input
                                                                ref={fileInputRef}
                                                                type="file"
                                                                accept="image/*"
                                                                onChange={handleFileUpload}
                                                                className="sr-only"
                                                            />
                                                            <Button
                                                                type="button"
                                                                variant="secondary"
                                                                size="small"
                                                                leadingIcon={RiUpload2Line}
                                                                onClick={() =>
                                                                    fileInputRef.current?.click()
                                                                }
                                                            >
                                                                {photoPreview ? 'Change' : 'Upload'}
                                                            </Button>
                                                            {photoPreview && (
                                                                <Button
                                                                    type="button"
                                                                    variant="ghost"
                                                                    size="small"
                                                                    iconOnly
                                                                    leadingIcon={RiDeleteBin6Line}
                                                                    aria-label="Remove photo"
                                                                    onClick={() => {
                                                                        setProfilePicture('');
                                                                        setPhotoPreview('');
                                                                    }}
                                                                />
                                                            )}
                                                        </div>
                                                    </div>
                                                </FormCard>
                                            </div>

                                            <div className="flex flex-col gap-2">
                                                <FormSectionLabel>Additional details</FormSectionLabel>
                                                <FormCard>
                                                    <FormRow
                                                        label="Biometric / Device ID"
                                                        description="Attendance machine ID"
                                                    >
                                                        <Input
                                                            size="small"
                                                            aria-label="Biometric or Device ID"
                                                            placeholder="e.g. 101"
                                                            value={biometricId}
                                                            onChange={setBiometricId}
                                                        />
                                                    </FormRow>

                                                    <FormRow
                                                        label="Birthday"
                                                        description={
                                                            age > 0 ? `${age} years old` : undefined
                                                        }
                                                    >
                                                        <IndianDateInput
                                                            value={birthday}
                                                            onChange={(e) =>
                                                                setBirthday(e.target.value)
                                                            }
                                                            max={todayISO}
                                                            containerClassName="w-full"
                                                            className={SMALL_DATE_INPUT_CLASS}
                                                        />
                                                    </FormRow>

                                                    <div className="flex flex-col gap-1.5 py-2.5 pe-3">
                                                        <Textarea
                                                            size="small"
                                                            label="Address"
                                                            placeholder="Full residential address"
                                                            rows={3}
                                                            value={address}
                                                            onChange={setAddress}
                                                        />
                                                    </div>
                                                </FormCard>
                                            </div>
                                        </div>
                                    )}

                                    {activePage === 'emergency' && (
                                        <div className="flex flex-col gap-2">
                                            <FormSectionLabel>Emergency contact (Optional)</FormSectionLabel>
                                            <FormCard>
                                                <FormRow
                                                    label="Contact name"
                                                    description="Person to reach in an emergency"
                                                >
                                                    <Input
                                                        size="small"
                                                        aria-label="Emergency contact name"
                                                        placeholder="Contact name"
                                                        value={emergencyName}
                                                        onChange={setEmergencyName}
                                                    />
                                                </FormRow>

                                                <FormRow label="Contact phone">
                                                    <Input
                                                        size="small"
                                                        type="tel"
                                                        aria-label="Emergency contact phone"
                                                        placeholder="98765 43210"
                                                        maxLength={10}
                                                        leadingAddon={
                                                            <span className="ps-2 pe-1 text-body-medium text-text-secondary select-none">
                                                                +91
                                                            </span>
                                                        }
                                                        value={emergencyPhone}
                                                        onChange={(val) =>
                                                            setEmergencyPhone(
                                                                val.replace(/\D/g, ''),
                                                            )
                                                        }
                                                    />
                                                </FormRow>
                                            </FormCard>
                                        </div>
                                    )}

                                    {activePage === 'history' && initialData && (
                                        <div className="flex flex-col gap-4">
                                            <SalaryHistory
                                                history={salaryHistory}
                                                currentSalary={
                                                    Number.isFinite(perDayAmount) ? perDayAmount : 0
                                                }
                                                onUpdateHistory={(updated) => {
                                                    setSalaryHistory(updated);
                                                    setHasEditedHistory(true);
                                                }}
                                            />

                                            <Checkbox
                                                isSelected={payByHours}
                                                onChange={setPayByHours}
                                                size="sm"
                                            >
                                                Pay by hours (hourly calculation)
                                            </Checkbox>
                                        </div>
                                    )}
                                </form>
                                <ScrollFade
                                    progress={fade.progress}
                                    surfaceClassName="from-background-full"
                                />
                            </div>

                            {/* Anchored Footer */}
                            <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-separator-border px-4 py-3 sm:flex-row sm:items-center sm:justify-end sm:px-7">
                                <Button
                                    type="button"
                                    variant="secondary"
                                    disabled={isSubmitting}
                                    onClick={close}
                                >
                                    Cancel
                                </Button>
                                <Button
                                    type="submit"
                                    form="hire-employee-form"
                                    disabled={isSubmitting}
                                    leadingIcon={RiCheckLine}
                                >
                                    {isSubmitting
                                        ? 'Saving...'
                                        : initialData
                                          ? 'Save changes'
                                          : 'Hire employee'}
                                </Button>
                            </div>
                        </div>
                    </>
                )}
            </Modal>

            {showCropper && tempImage && (
                <ImageCropperModal
                    imageSrc={tempImage}
                    onCancel={() => {
                        setShowCropper(false);
                        setTempImage(null);
                    }}
                    onCropComplete={handleCropComplete}
                />
            )}
        </>
    );
};
