import React, { useEffect, useState } from 'react';
import { Heading as AriaHeading } from 'react-aria-components';
import {
    RiAddLine,
    RiCheckLine,
    RiErrorWarningLine,
    RiFileList3Line,
    RiShieldCheckLine,
} from '@remixicon/react';
import { Chip } from '@/components/base/badges/chip';
import { StatusDot } from '@/components/base/badges/status-dot';
import { Button } from '@/components/base/buttons/button';
import { CloseButton } from '@/components/base/buttons/close-button';
import { FormCard, FormRow, FormSectionLabel } from '@/components/base/form/form-rows';
import { Input, InputBase } from '@/components/base/input/input';
import { Modal } from '@/components/base/modal/modal';
import { NumberField } from '@/components/base/number-field/number-field';
import { Select, SelectItem } from '@/components/base/select/select';
import { ScrollFade, useScrollFade } from '@/components/foundations/scroll-fade/scroll-fade';
import { IndianDateInput } from '@/components/ui/IndianDateInput';
import { useToast } from '@/components/ui/Toast';
import { cx } from '@/utils/cx';
import { getTodayIstDateIso } from '@/utils/dateUtils';
import {
    COMMON_INSURERS,
    computeYearsLaterDate,
    POLICY_CATEGORY_META,
} from './insuranceFormatters';
import {
    BusinessPolicyCategory,
    createInsurancePolicy,
    extractApiErrorMessage,
    IInsurancePolicy,
    InsurancePolicyFormData,
    updateInsurancePolicy,
} from './insurancePolicy.service';
import { InsurerLogoBadge } from './insuranceShared';
import { calculateInsuranceStatus } from './vehicleInsurance.service';

interface InsurancePolicyModalProps {
    isOpen: boolean;
    policy?: IInsurancePolicy | null;
    onClose: () => void;
    onSuccess: () => void;
}

type ModalTab = 'details' | 'optional';

const CATEGORY_LIST = Object.values(POLICY_CATEGORY_META);
const TERM_PRESET_YEARS = [1, 2] as const;

const SMALL_DATE_INPUT_CLASS =
    'h-8 w-full rounded-2lg bg-background-tertiary-default ps-2.5 pe-8 text-body-regular text-text-primary outline-none ring-2 ring-inset ring-transparent transition-shadow focus:ring-border-button-active';

const INR_CURRENCY_OPTIONS: Intl.NumberFormatOptions = {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
};

/**
 * Compact BoardUI SettingsModal-aligned dialog for adding or editing a
 * business insurance policy, prioritizing annual premium and sum insured.
 */
export const InsurancePolicyModal: React.FC<InsurancePolicyModalProps> = ({
    isOpen,
    policy,
    onClose,
    onSuccess,
}) => {
    const { showToast } = useToast();
    const fade = useScrollFade();
    const isEdit = !!policy;

    const [activeTab, setActiveTab] = useState<ModalTab>('details');
    const [policyName, setPolicyName] = useState('');
    const [category, setCategory] = useState<BusinessPolicyCategory>('FIRE');
    const [coveredAsset, setCoveredAsset] = useState('');
    const [insurer, setInsurer] = useState('');
    const [policyNumber, setPolicyNumber] = useState('');
    const [startDate, setStartDate] = useState(getTodayIstDateIso());
    const [expiryDate, setExpiryDate] = useState('');
    const [premiumPaid, setPremiumPaid] = useState<number>(Number.NaN);
    const [coverageAmount, setCoverageAmount] = useState<number>(Number.NaN);
    const [priorYearPremium, setPriorYearPremium] = useState<number>(Number.NaN);
    const [notes, setNotes] = useState('');

    const [isSaving, setIsSaving] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');

    useEffect(() => {
        if (!isOpen) return;
        const today = getTodayIstDateIso();
        setActiveTab('details');
        setPolicyName(policy?.policy_name || '');
        setCategory(policy?.category || 'FIRE');
        setCoveredAsset(policy?.covered_asset || '');
        setInsurer(policy?.current_policy?.insurance_company || '');
        setPolicyNumber(policy?.current_policy?.policy_number || '');
        setStartDate(policy?.current_policy?.start_date || today);
        setExpiryDate(policy?.current_policy?.expiry_date || '');
        setPremiumPaid(
            policy?.current_policy?.premium_paid !== undefined
                ? Number(policy.current_policy.premium_paid)
                : Number.NaN,
        );
        setCoverageAmount(
            policy?.current_policy?.coverage_amount
                ? Number(policy.current_policy.coverage_amount)
                : Number.NaN,
        );
        setPriorYearPremium(Number.NaN);
        setNotes(policy?.current_policy?.notes || '');
        setErrorMsg('');
    }, [isOpen, policy]);

    const activeCategory = POLICY_CATEGORY_META[category] || POLICY_CATEGORY_META.OTHER;
    const ActiveCategoryIcon = activeCategory.icon;
    const parsedPremium = Number.isFinite(premiumPaid) && premiumPaid > 0 ? premiumPaid : 0;
    const parsedCover = Number.isFinite(coverageAmount) && coverageAmount > 0 ? coverageAmount : 0;
    const parsedPrior =
        Number.isFinite(priorYearPremium) && priorYearPremium > 0 ? priorYearPremium : 0;

    const monthlyCost = parsedPremium > 0 ? Math.round(parsedPremium / 12) : 0;
    const coverMultiple =
        parsedPremium > 0 && parsedCover > 0 ? Math.round(parsedCover / parsedPremium) : 0;
    const termStatus = calculateInsuranceStatus(expiryDate);
    const isCoreReady = Boolean(policyName.trim() && expiryDate);

    const applyTermPreset = (years: number) => {
        const base = startDate || getTodayIstDateIso();
        if (!startDate) setStartDate(base);
        const computed = computeYearsLaterDate(base, years);
        if (computed) setExpiryDate(computed);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (isSaving) return;
        setErrorMsg('');

        if (!policyName.trim()) {
            setActiveTab('details');
            setErrorMsg('Policy name is required');
            return;
        }
        if (!expiryDate) {
            setActiveTab('details');
            setErrorMsg('Select a valid expiry date');
            return;
        }

        setIsSaving(true);
        try {
            if (isEdit && policy) {
                await updateInsurancePolicy(policy._id, {
                    policy_name: policyName.trim(),
                    category,
                    covered_asset: coveredAsset.trim(),
                    current_policy: {
                        policy_number: policyNumber.trim(),
                        insurance_company: insurer.trim(),
                        start_date: startDate || getTodayIstDateIso(),
                        expiry_date: expiryDate,
                        premium_paid: parsedPremium,
                        coverage_amount: parsedCover,
                        notes: notes.trim(),
                        recorded_at:
                            policy.current_policy?.recorded_at || new Date().toISOString(),
                    },
                });
                showToast('Insurance policy updated', 'success');
            } else {
                const payload: InsurancePolicyFormData = {
                    policy_name: policyName.trim(),
                    category,
                    covered_asset: coveredAsset.trim(),
                    initial_policy_number: policyNumber.trim(),
                    initial_insurance_company: insurer.trim(),
                    initial_start_date: startDate || getTodayIstDateIso(),
                    initial_expiry_date: expiryDate,
                    initial_premium_paid: parsedPremium,
                    initial_coverage_amount: parsedCover,
                    prior_year_premium_paid: parsedPrior > 0 ? parsedPrior : undefined,
                    initial_notes: notes.trim(),
                };
                await createInsurancePolicy(payload);
                showToast('Insurance policy added', 'success');
            }
            onSuccess();
            onClose();
        } catch (err: unknown) {
            setErrorMsg(extractApiErrorMessage(err, 'Failed to save insurance policy'));
        } finally {
            setIsSaving(false);
        }
    };

    const navItems: Array<{
        id: ModalTab;
        label: string;
        icon: typeof RiShieldCheckLine;
        showStatus?: boolean;
    }> = [
        { id: 'details', label: 'Policy details', icon: RiShieldCheckLine, showStatus: true },
        { id: 'optional', label: 'Optional & notes', icon: RiFileList3Line },
    ];

    return (
        <Modal
            isOpen={isOpen}
            onOpenChange={(open) => {
                if (!open && !isSaving) onClose();
            }}
            modalClassName="w-[780px] max-w-[calc(100vw-32px)]"
            className="flex max-h-[calc(100dvh-32px)] flex-row gap-0 overflow-clip p-0 sm:h-[540px]"
            isDismissable={!isSaving}
        >
            {({ close }) => (
                <>
                    {/* Left Nav Rail (Matches HireEmployeeModal SettingsModal shell) */}
                    <nav
                        aria-label="Policy sections"
                        className="flex w-14 shrink-0 flex-col justify-between gap-4 overflow-y-auto border-e border-separator-border bg-background-secondary-default p-2.5 sm:w-52"
                    >
                        <div className="flex flex-col gap-4">
                            {/* Focused Identity + Price Card */}
                            <div className="hidden flex-col gap-2 rounded-2xl border border-separator-border bg-background-primary-default p-3 sm:flex">
                                <div className="flex items-center gap-2 min-w-0">
                                    {insurer.trim() ? (
                                        <InsurerLogoBadge companyName={insurer} />
                                    ) : (
                                        <span
                                            className={cx(
                                                'flex size-6 shrink-0 items-center justify-center rounded-md border',
                                                activeCategory.activePillClass,
                                            )}
                                        >
                                            <ActiveCategoryIcon className="size-3.5" aria-hidden />
                                        </span>
                                    )}
                                    <span className="truncate text-body-medium text-text-primary">
                                        {policyName.trim() || (isEdit ? 'Policy' : 'New policy')}
                                    </span>
                                </div>

                                <div className="flex flex-col gap-0.5 border-t border-separator-border pt-2">
                                    <div className="flex items-baseline gap-1">
                                        <span className="text-title-3-semibold text-text-primary tabular-nums">
                                            ₹{parsedPremium.toLocaleString('en-IN')}
                                        </span>
                                        <span className="text-caption-1-regular text-text-tertiary">
                                            / yr
                                        </span>
                                    </div>
                                    <span className="truncate text-caption-1-regular text-text-secondary tabular-nums">
                                        {parsedCover > 0
                                            ? `Cover ₹${parsedCover.toLocaleString('en-IN')}`
                                            : 'Cover pending'}
                                    </span>
                                </div>
                            </div>

                            {/* Compact 2-item Navigation */}
                            <div className="flex flex-col gap-1">
                                {navItems.map((item) => {
                                    const selected = activeTab === item.id;
                                    const ItemIcon = item.icon;
                                    return (
                                        <button
                                            key={item.id}
                                            type="button"
                                            aria-label={item.label}
                                            title={item.label}
                                            aria-current={selected ? 'page' : undefined}
                                            onClick={() => setActiveTab(item.id)}
                                            className={cx(
                                                'flex w-full cursor-pointer items-center justify-between gap-2 rounded-2lg p-2 text-start outline-none',
                                                'transition-colors duration-150 ease focus-visible:ring-2 focus-visible:ring-border-focus-ring',
                                                selected
                                                    ? 'bg-background-primary-default text-text-primary shadow-2xs'
                                                    : 'text-text-secondary hover:bg-background-secondary-hover',
                                            )}
                                        >
                                            <span className="flex min-w-0 items-center gap-2">
                                                <ItemIcon
                                                    className="size-4 shrink-0 text-foreground-icon-secondary"
                                                    aria-hidden
                                                />
                                                <span className="hidden truncate text-body-2-medium sm:block">
                                                    {item.label}
                                                </span>
                                            </span>
                                            {item.showStatus ? (
                                                <StatusDot
                                                    color={isCoreReady ? 'green' : 'yellow'}
                                                    halo={false}
                                                    className="hidden sm:inline-block"
                                                />
                                            ) : null}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Rail Bottom Summary */}
                        <div className="hidden flex-col gap-0.5 border-t border-separator-border px-2 pt-2.5 text-caption-1-regular text-text-secondary tabular-nums sm:flex">
                            <span>
                                {expiryDate ? termStatus.label : 'Set expiry date'}
                            </span>
                            <span>
                                ₹{monthlyCost.toLocaleString('en-IN')} / mo
                                {coverMultiple > 0 ? ` · ${coverMultiple}×` : ''}
                            </span>
                        </div>
                    </nav>

                    {/* Right Content Pane */}
                    <div className="flex min-w-0 flex-1 flex-col bg-background-full">
                        {/* Compact Header */}
                        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-separator-border px-5 py-3.5">
                            <div className="flex min-w-0 items-center gap-2">
                                <AriaHeading
                                    slot="title"
                                    className="truncate text-headline-semibold text-text-primary"
                                >
                                    {isEdit ? 'Edit insurance policy' : 'Add insurance policy'}
                                </AriaHeading>
                                <Chip
                                    variant="caption"
                                    color={activeCategory.chipColor}
                                    className="hidden sm:inline-flex"
                                >
                                    {activeCategory.label}
                                </Chip>
                            </div>
                            {!isSaving ? (
                                <CloseButton
                                    size="sm"
                                    aria-label="Close"
                                    onClick={() => {
                                        onClose();
                                        close();
                                    }}
                                />
                            ) : null}
                        </div>

                        {/* Scrollable Form Body */}
                        <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
                            <datalist id="business-policy-insurers-list">
                                {COMMON_INSURERS.map((ins) => (
                                    <option key={ins} value={ins} />
                                ))}
                            </datalist>

                            <form
                                id="insurance-policy-form"
                                onSubmit={handleSubmit}
                                onScroll={fade.onScroll}
                                className="flex flex-1 flex-col gap-4 overflow-y-auto px-4 py-4 sm:px-5"
                            >
                                {errorMsg ? (
                                    <div
                                        role="alert"
                                        className="flex items-center gap-2 rounded-xl bg-background-tertiary-error px-3 py-2 text-caption-1-medium text-text-error-primary"
                                    >
                                        <RiErrorWarningLine className="size-4 shrink-0" aria-hidden />
                                        <span>{errorMsg}</span>
                                    </div>
                                ) : null}

                                {activeTab === 'details' ? (
                                    <>
                                        {/* Group 1: Price & Coverage Amounts First */}
                                        <div className="flex flex-col gap-1.5">
                                            <FormSectionLabel>Price &amp; coverage</FormSectionLabel>
                                            <FormCard>
                                                <FormRow
                                                    label="Annual premium"
                                                    description={
                                                        monthlyCost > 0
                                                            ? `~₹${monthlyCost.toLocaleString('en-IN')} / mo`
                                                            : 'Yearly policy cost paid'
                                                    }
                                                >
                                                    <NumberField
                                                        size="small"
                                                        aria-label="Annual premium"
                                                        hideSteppers
                                                        minValue={0}
                                                        placeholder="₹28,500"
                                                        formatOptions={INR_CURRENCY_OPTIONS}
                                                        fieldClassName="bg-background-primary-default ring-1 ring-border-button-default"
                                                        className="font-semibold tabular-nums"
                                                        value={premiumPaid}
                                                        onChange={setPremiumPaid}
                                                    />
                                                </FormRow>

                                                <FormRow
                                                    label="Sum insured"
                                                    description={
                                                        coverMultiple > 0
                                                            ? `${coverMultiple}× premium cover`
                                                            : 'Maximum coverage protection'
                                                    }
                                                >
                                                    <NumberField
                                                        size="small"
                                                        aria-label="Sum insured"
                                                        hideSteppers
                                                        minValue={0}
                                                        placeholder="₹75,00,000"
                                                        formatOptions={INR_CURRENCY_OPTIONS}
                                                        fieldClassName="bg-background-primary-default ring-1 ring-border-button-default"
                                                        className="font-semibold tabular-nums"
                                                        value={coverageAmount}
                                                        onChange={setCoverageAmount}
                                                    />
                                                </FormRow>
                                            </FormCard>
                                        </div>

                                        {/* Group 2: Policy & Schedule */}
                                        <div className="flex flex-col gap-1.5">
                                            <FormSectionLabel>Policy &amp; expiry</FormSectionLabel>
                                            <FormCard>
                                                <FormRow label="Category">
                                                    <Select
                                                        size="sm"
                                                        aria-label="Policy category"
                                                        selectedKey={category}
                                                        triggerClassName="h-8 px-2.5 text-body-regular"
                                                        onSelectionChange={(key) =>
                                                            setCategory(
                                                                String(key) as BusinessPolicyCategory,
                                                            )
                                                        }
                                                    >
                                                        {CATEGORY_LIST.map((item) => {
                                                            const ItemIcon = item.icon;
                                                            return (
                                                                <SelectItem key={item.id} id={item.id}>
                                                                    <ItemIcon
                                                                        className="size-4 shrink-0 text-foreground-icon-secondary"
                                                                        aria-hidden
                                                                    />
                                                                    <span>{item.label}</span>
                                                                </SelectItem>
                                                            );
                                                        })}
                                                    </Select>
                                                </FormRow>

                                                <FormRow label="Policy name" isRequired>
                                                    <Input
                                                        size="small"
                                                        aria-label="Policy name"
                                                        autoFocus
                                                        placeholder="Factory Fire & Burglary"
                                                        value={policyName}
                                                        onChange={setPolicyName}
                                                    />
                                                </FormRow>

                                                <FormRow label="Insurer &amp; policy #">
                                                    <div className="grid grid-cols-2 gap-1.5">
                                                        <InputBase
                                                            size="small"
                                                            aria-label="Insurance company"
                                                            list="business-policy-insurers-list"
                                                            placeholder="HDFC ERGO"
                                                            value={insurer}
                                                            onChange={(e) =>
                                                                setInsurer(e.target.value)
                                                            }
                                                        />
                                                        <InputBase
                                                            size="small"
                                                            aria-label="Policy number"
                                                            placeholder="Policy #"
                                                            className="font-mono"
                                                            value={policyNumber}
                                                            onChange={(e) =>
                                                                setPolicyNumber(e.target.value)
                                                            }
                                                        />
                                                    </div>
                                                </FormRow>

                                                <FormRow label="Expiry date" isRequired>
                                                    <div className="flex items-center gap-1.5">
                                                        <IndianDateInput
                                                            value={expiryDate}
                                                            onDateChange={setExpiryDate}
                                                            placeholder="DD/MM/YYYY"
                                                            containerClassName="min-w-0 flex-1"
                                                            className={SMALL_DATE_INPUT_CLASS}
                                                        />
                                                        {TERM_PRESET_YEARS.map((yr) => {
                                                            const presetExp =
                                                                computeYearsLaterDate(
                                                                    startDate ||
                                                                        getTodayIstDateIso(),
                                                                    yr,
                                                                );
                                                            const activePreset =
                                                                Boolean(expiryDate) &&
                                                                expiryDate === presetExp;
                                                            return (
                                                                <button
                                                                    key={yr}
                                                                    type="button"
                                                                    onClick={() =>
                                                                        applyTermPreset(yr)
                                                                    }
                                                                    className={cx(
                                                                        'inline-flex h-8 shrink-0 cursor-pointer items-center rounded-lg border px-2 text-caption-1-medium outline-none',
                                                                        'transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-border-focus-ring',
                                                                        activePreset
                                                                            ? 'border-status-blue-text/30 bg-status-blue-background text-status-blue-text'
                                                                            : 'border-border-button-default bg-background-primary-default text-text-secondary hover:border-border-button-hover hover:text-text-primary',
                                                                    )}
                                                                >
                                                                    +{yr}Y
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                </FormRow>
                                            </FormCard>
                                        </div>
                                    </>
                                ) : (
                                    <div className="flex flex-col gap-1.5">
                                        <FormSectionLabel>
                                            Asset, dates &amp; notes (Optional)
                                        </FormSectionLabel>
                                        <FormCard>
                                            <FormRow label="Covered asset / unit">
                                                <Input
                                                    size="small"
                                                    aria-label="Covered asset or unit"
                                                    placeholder="Unit 1 Shed & CNC Floor"
                                                    value={coveredAsset}
                                                    onChange={setCoveredAsset}
                                                />
                                            </FormRow>

                                            <FormRow label="Policy start date">
                                                <IndianDateInput
                                                    value={startDate}
                                                    onDateChange={setStartDate}
                                                    placeholder="DD/MM/YYYY"
                                                    containerClassName="w-full"
                                                    className={SMALL_DATE_INPUT_CLASS}
                                                />
                                            </FormRow>

                                            {!isEdit ? (
                                                <FormRow
                                                    label="Last year paid"
                                                    description="For YoY comparison"
                                                >
                                                    <NumberField
                                                        size="small"
                                                        aria-label="Last year paid"
                                                        hideSteppers
                                                        minValue={0}
                                                        placeholder="₹25,000"
                                                        formatOptions={INR_CURRENCY_OPTIONS}
                                                        className="tabular-nums"
                                                        value={priorYearPremium}
                                                        onChange={setPriorYearPremium}
                                                    />
                                                </FormRow>
                                            ) : null}

                                            <FormRow label="Notes / broker">
                                                <Input
                                                    size="small"
                                                    aria-label="Notes or broker contact"
                                                    placeholder="Agent Ramesh · 98250..."
                                                    value={notes}
                                                    onChange={setNotes}
                                                />
                                            </FormRow>
                                        </FormCard>
                                    </div>
                                )}
                            </form>

                            <ScrollFade
                                progress={fade.progress}
                                surfaceClassName="from-background-full"
                            />
                        </div>

                        {/* Compact Anchored Footer */}
                        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-separator-border px-5 py-3">
                            <Button
                                type="button"
                                size="small"
                                variant="secondary"
                                disabled={isSaving}
                                onClick={() => {
                                    onClose();
                                    close();
                                }}
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                size="small"
                                form="insurance-policy-form"
                                disabled={isSaving}
                                leadingIcon={isEdit ? RiCheckLine : RiAddLine}
                            >
                                {isSaving
                                    ? 'Saving...'
                                    : isEdit
                                      ? 'Save changes'
                                      : 'Add policy'}
                            </Button>
                        </div>
                    </div>
                </>
            )}
        </Modal>
    );
};
