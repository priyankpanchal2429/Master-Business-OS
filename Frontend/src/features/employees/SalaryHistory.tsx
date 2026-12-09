import React, { useEffect, useState } from 'react';
import {
    RiCalendarLine,
    RiDeleteBin6Line,
    RiEditLine,
    RiHistoryLine,
    RiSaveLine,
} from '@remixicon/react';
import { Chip } from '@/components/base/badges/chip';
import { Button } from '@/components/base/buttons/button';
import { InputBase } from '@/components/base/input/input';
import { Label } from '@/components/base/input/label';
import {
    Table,
    TableBody,
    TableCell,
    TableColumn,
    TableHeader,
    TableRow,
} from '@/components/base/table/table';
import { IndianDateInput } from '@/components/ui/IndianDateInput';
import { cx } from '@/utils/cx';
import { formatIndianDate } from '@/utils/dateUtils';

export interface SalaryRecord {
    amount: number;
    currency: string;
    effective_date: string;
    end_date?: string;
    created_at: string;
}

interface SalaryHistoryProps {
    history?: SalaryRecord[];
    currentSalary: number;
    currency?: string;
    onUpdateHistory: (newHistory: SalaryRecord[]) => void;
}

const getTodayISO = () => new Date().toISOString().split('T')[0];

const getWeekDate = (year: number, week: number, isEnd = false) => {
    const simple = new Date(year, 0, 1 + (week - 1) * 7);
    const dayOfWeek = simple.getDay();
    const isoWeekStart = simple;
    if (dayOfWeek <= 4) {
        isoWeekStart.setDate(simple.getDate() - simple.getDay() + 1);
    } else {
        isoWeekStart.setDate(simple.getDate() + 8 - simple.getDay());
    }

    if (!isEnd) return isoWeekStart;

    const end = new Date(isoWeekStart);
    end.setDate(end.getDate() + 6);
    return end;
};

/** Editable salary revision log built with BoardUI Table, Inputs, and Chips. */
export const SalaryHistory: React.FC<SalaryHistoryProps> = ({
    history,
    currentSalary,
    currency = 'INR',
    onUpdateHistory,
}) => {
    const [editing, setEditing] = useState(false);
    const [tempHistory, setTempHistory] = useState<SalaryRecord[]>(history || []);
    const [formState, setFormState] = useState({
        amount: currentSalary,
        effective_date: getTodayISO(),
        end_date: '',
        weekStart: '',
        weekEnd: '',
        year: new Date().getFullYear(),
    });

    useEffect(() => {
        setTempHistory(history || []);
    }, [history]);

    useEffect(() => {
        if (!editing) {
            setFormState((prev) => ({ ...prev, amount: currentSalary }));
        }
    }, [currentSalary, editing]);

    const sortedHistory = [...tempHistory].sort(
        (a, b) => new Date(b.effective_date).getTime() - new Date(a.effective_date).getTime(),
    );

    const handleAdd = () => {
        if (!formState.amount || Number.isNaN(formState.amount) || !formState.effective_date) {
            return;
        }
        const newRecord: SalaryRecord = {
            amount: formState.amount,
            currency,
            effective_date: new Date(formState.effective_date).toISOString(),
            end_date: formState.end_date ? new Date(formState.end_date).toISOString() : undefined,
            created_at: new Date().toISOString(),
        };
        setTempHistory([newRecord, ...tempHistory]);
        setFormState((prev) => ({
            ...prev,
            effective_date: getTodayISO(),
            end_date: '',
            weekStart: '',
            weekEnd: '',
        }));
    };

    const handleDelete = (recordToDelete: SalaryRecord) => {
        setTempHistory(tempHistory.filter((item) => item !== recordToDelete));
    };

    const handleSave = () => {
        onUpdateHistory(tempHistory);
        setEditing(false);
    };

    const applyWeekRange = () => {
        if (formState.weekStart && formState.weekEnd && formState.year) {
            const start = getWeekDate(formState.year, Number.parseInt(formState.weekStart, 10));
            const end = getWeekDate(formState.year, Number.parseInt(formState.weekEnd, 10), true);
            setFormState((prev) => ({
                ...prev,
                effective_date: start.toISOString().split('T')[0],
                end_date: end.toISOString().split('T')[0],
            }));
        }
    };

    return (
        <div className="flex flex-col gap-3 rounded-2xl border border-border-button-default bg-background-primary-default p-4">
            <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-body-medium text-text-primary">
                    <RiHistoryLine className="size-4 text-foreground-icon-secondary" aria-hidden />
                    <span>Salary history</span>
                </div>

                {!editing ? (
                    <Button
                        type="button"
                        variant="secondary"
                        size="xs"
                        leadingIcon={RiEditLine}
                        onClick={() => setEditing(true)}
                    >
                        Edit history
                    </Button>
                ) : (
                    <div className="flex items-center gap-1.5">
                        <Button
                            type="button"
                            variant="ghost"
                            size="xs"
                            onClick={() => {
                                setEditing(false);
                                setTempHistory(history || []);
                            }}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            size="xs"
                            leadingIcon={RiSaveLine}
                            onClick={handleSave}
                        >
                            Save history
                        </Button>
                    </div>
                )}
            </div>

            {editing && (
                <div className="flex flex-col gap-3 rounded-2xl border border-separator-border bg-background-secondary-default p-3.5">
                    <div className="flex flex-wrap items-end gap-2 rounded-xl border border-separator-border bg-background-primary-default p-2.5">
                        <div className="flex flex-col gap-1">
                            <Label className="text-caption-1-medium text-text-tertiary">Year</Label>
                            <InputBase
                                size="small"
                                type="number"
                                aria-label="Week helper year"
                                value={formState.year}
                                onChange={(e) =>
                                    setFormState((prev) => ({
                                        ...prev,
                                        year: Number.parseInt(e.target.value, 10) || new Date().getFullYear(),
                                    }))
                                }
                                fieldClassName="w-20"
                                className="tabular-nums"
                            />
                        </div>
                        <div className="flex flex-col gap-1">
                            <Label className="text-caption-1-medium text-text-tertiary">Week start</Label>
                            <InputBase
                                size="small"
                                type="number"
                                aria-label="Week start"
                                placeholder="44"
                                value={formState.weekStart}
                                onChange={(e) =>
                                    setFormState((prev) => ({ ...prev, weekStart: e.target.value }))
                                }
                                fieldClassName="w-16"
                                className="tabular-nums"
                            />
                        </div>
                        <div className="flex flex-col gap-1">
                            <Label className="text-caption-1-medium text-text-tertiary">Week end</Label>
                            <InputBase
                                size="small"
                                type="number"
                                aria-label="Week end"
                                placeholder="50"
                                value={formState.weekEnd}
                                onChange={(e) =>
                                    setFormState((prev) => ({ ...prev, weekEnd: e.target.value }))
                                }
                                fieldClassName="w-16"
                                className="tabular-nums"
                            />
                        </div>
                        <Button
                            type="button"
                            variant="secondary"
                            size="small"
                            leadingIcon={RiCalendarLine}
                            onClick={applyWeekRange}
                        >
                            Apply range
                        </Button>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="flex flex-col gap-1">
                            <Label>New amount ({currency})</Label>
                            <InputBase
                                size="small"
                                type="number"
                                aria-label={`New amount in ${currency}`}
                                value={Number.isNaN(formState.amount) ? '' : formState.amount}
                                onChange={(e) =>
                                    setFormState((prev) => ({
                                        ...prev,
                                        amount: Number.parseFloat(e.target.value),
                                    }))
                                }
                                className="tabular-nums"
                            />
                        </div>

                        <div className="flex flex-col gap-1">
                            <Label>Effective date</Label>
                            <IndianDateInput
                                value={formState.effective_date}
                                onChange={(e) =>
                                    setFormState((prev) => ({ ...prev, effective_date: e.target.value }))
                                }
                                containerClassName="w-full"
                                className="h-8 w-full rounded-2lg bg-background-tertiary-default px-2.5 text-body-regular text-text-primary outline-none ring-2 ring-inset ring-transparent focus:ring-border-button-active"
                            />
                        </div>

                        <div className="flex flex-col gap-1 sm:col-span-2">
                            <Label>End date (optional, blank = open-ended)</Label>
                            <IndianDateInput
                                value={formState.end_date}
                                onChange={(e) =>
                                    setFormState((prev) => ({ ...prev, end_date: e.target.value }))
                                }
                                containerClassName="w-full"
                                className="h-8 w-full rounded-2lg bg-background-tertiary-default px-2.5 text-body-regular text-text-primary outline-none ring-2 ring-inset ring-transparent focus:ring-border-button-active"
                            />
                        </div>
                    </div>

                    <Button type="button" variant="secondary" size="small" onClick={handleAdd}>
                        Add record
                    </Button>
                </div>
            )}

            {sortedHistory.length === 0 ? (
                <div className="rounded-xl border border-separator-border bg-background-secondary-default px-4 py-3 text-center text-body-regular text-text-tertiary">
                    No history recorded. Current salary is active.
                </div>
            ) : (
                <div className="overflow-hidden rounded-xl border border-border-table">
                    <Table aria-label="Salary history" size="sm" selectionMode="none">
                        <TableHeader>
                            <TableColumn id="range" isRowHeader>
                                Effective range
                            </TableColumn>
                            <TableColumn id="amount" className="text-end">
                                Amount
                            </TableColumn>
                            {editing && (
                                <TableColumn id="remove" className="w-12 text-end">
                                    <span className="sr-only">Remove</span>
                                </TableColumn>
                            )}
                        </TableHeader>
                        <TableBody>
                            {sortedHistory.map((rec, idx) => {
                                const isFuture = new Date(rec.effective_date) > new Date();
                                const isRange = Boolean(rec.end_date);
                                const isCurrent = idx === 0 && !isFuture && !isRange;

                                return (
                                    <TableRow
                                        key={`${rec.created_at}-${idx}`}
                                        id={`${rec.created_at}-${idx}`}
                                        className={cx(isCurrent && 'bg-background-secondary-default')}
                                    >
                                        <TableCell>
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="text-body-regular text-text-primary tabular-nums">
                                                    {formatIndianDate(rec.effective_date)}
                                                    {rec.end_date ? ` → ${formatIndianDate(rec.end_date)}` : ''}
                                                </span>
                                                {isRange ? (
                                                    <Chip variant="caption" color="neutral">
                                                        Temporary
                                                    </Chip>
                                                ) : isCurrent ? (
                                                    <Chip variant="caption" color="lime">
                                                        Current
                                                    </Chip>
                                                ) : null}
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-end">
                                            <span className="text-body-medium text-text-primary tabular-nums">
                                                {currency} {rec.amount.toLocaleString('en-IN')}
                                            </span>
                                        </TableCell>
                                        {editing && (
                                            <TableCell className="text-end">
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="xs"
                                                    iconOnly
                                                    leadingIcon={RiDeleteBin6Line}
                                                    aria-label="Delete salary record"
                                                    onClick={() => handleDelete(rec)}
                                                />
                                            </TableCell>
                                        )}
                                    </TableRow>
                                );
                            })}
                        </TableBody>
                    </Table>
                </div>
            )}
        </div>
    );
};
