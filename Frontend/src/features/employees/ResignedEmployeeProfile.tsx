import React, { useEffect, useMemo, useState } from 'react';
import {
    RiBankCardLine,
    RiCalendarCheckLine,
    RiDownload2Line,
    RiErrorWarningLine,
    RiEyeLine,
    RiFileList3Line,
    RiFileTextLine,
    RiFolderLine,
    RiLockLine,
    RiMailLine,
    RiMapPinLine,
    RiMoneyRupeeCircleLine,
    RiPhoneLine,
    RiTimeLine,
    RiWallet3Line,
} from '@remixicon/react';
import { StatCards, type Stat } from '@/components/application/dashboard/stat-cards';
import { Chip } from '@/components/base/badges/chip';
import { Button } from '@/components/base/buttons/button';
import { Modal, ModalBody, ModalFooter, ModalHeader } from '@/components/base/modal/modal';
import { ProgressBar } from '@/components/base/progress/progress';
import { Skeleton } from '@/components/base/skeleton/skeleton';
import {
    Table,
    TableBody,
    TableCell,
    TableColumn,
    TableHeader,
    TableRow,
} from '@/components/base/table/table';
import { Tab, TabList, Tabs } from '@/components/base/tabs/tabs';
import { LazyAvatar } from '@/components/ui/LazyAvatar';
import { formatIndianDate, formatTime12Hour } from '@/utils/dateUtils';
import {
    getArchiveStats,
    getEmployeeAttendanceHistory,
    getEmployeePayslipsHistory,
    getPayrollRecord,
    getSettlement,
} from '../payroll/payroll.service';
import { PayslipModal } from '../payroll/PayslipModal';
import { isDayPresent } from '../payroll/salary-utils';
import { useArchiveGenerator } from './hooks/useArchiveGenerator';

interface SettlementData {
    currentMonthSalary?: number;
    unpaidBonus?: number;
    outstandingLoan?: number;
    netPayable?: number;
}

interface ArchiveStats {
    totalPayslips: number;
    totalEarnings: number;
    totalOTHours: number;
    totalSiteVisits: number;
    isArchived: boolean;
    archiveLocked: boolean;
}

interface ResignedEmployee {
    id: string;
    first_name: string;
    last_name: string;
    job_title?: string;
    role?: string;
    department?: string;
    email?: string;
    mobile_number?: string;
    address?: string;
    date_of_joining?: string;
    createdAt?: string;
    resign_date?: string;
    last_working_day?: string;
    resignation_reason?: string;
}

interface ResignedEmployeeProfileProps {
    employee: ResignedEmployee;
    onClose: () => void;
}

type ArchiveTab = 'overview' | 'attendance' | 'payroll' | 'settlement' | 'documents';

/** BoardUI Resigned Archive dialog supporting light/dark semantic tokens, tabs, stats, and PDF export. */
export const ResignedEmployeeProfile: React.FC<ResignedEmployeeProfileProps> = ({
    employee,
    onClose,
}) => {
    const [activeTab, setActiveTab] = useState<ArchiveTab>('overview');
    const [settlementData, setSettlementData] = useState<SettlementData | null>(null);
    const [archiveStats, setArchiveStats] = useState<ArchiveStats | null>(null);
    const [loadingSettlement, setLoadingSettlement] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const [attendanceHistory, setAttendanceHistory] = useState<any[]>([]);
    const [payslipHistory, setPayslipHistory] = useState<any[]>([]);
    const [loadingHistory, setLoadingHistory] = useState(false);
    const [viewingPayslipRecord, setViewingPayslipRecord] = useState<any | null>(null);

    const { generateArchive, isGenerating } = useArchiveGenerator();
    const [progress, setProgress] = useState<{ value: number; status: string } | null>(null);

    useEffect(() => {
        let mounted = true;
        const fetchStats = async () => {
            try {
                const res = await getArchiveStats(employee.id);
                if (mounted && res.success) {
                    setArchiveStats(res.data);
                }
            } catch (err) {
                console.error('Failed to load archive stats', err);
            }
        };
        fetchStats();
        return () => {
            mounted = false;
        };
    }, [employee.id]);

    useEffect(() => {
        let mounted = true;
        if (activeTab === 'settlement' && !settlementData) {
            const fetchSettlement = async () => {
                setLoadingSettlement(true);
                setError(null);
                try {
                    const res = await getSettlement(employee.id);
                    if (mounted && res.success) {
                        setSettlementData(res.data);
                    }
                } catch (err: any) {
                    console.error('Failed to load settlement', err);
                    if (mounted) {
                        setError(
                            err.response?.data?.message ||
                                err.message ||
                                'Failed to load settlement data',
                        );
                    }
                } finally {
                    if (mounted) setLoadingSettlement(false);
                }
            };
            fetchSettlement();
        }
        return () => {
            mounted = false;
        };
    }, [activeTab, employee.id, settlementData]);

    useEffect(() => {
        let mounted = true;
        const fetchHistory = async () => {
            if (activeTab === 'attendance' && attendanceHistory.length === 0) {
                setLoadingHistory(true);
                try {
                    const res = await getEmployeeAttendanceHistory(employee.id);
                    if (mounted && res.success) setAttendanceHistory(res.data);
                } catch (err) {
                    console.error(err);
                } finally {
                    if (mounted) setLoadingHistory(false);
                }
            }
            if (activeTab === 'payroll' && payslipHistory.length === 0) {
                setLoadingHistory(true);
                try {
                    const res = await getEmployeePayslipsHistory(employee.id);
                    if (mounted && res.success) setPayslipHistory(res.data);
                } catch (err) {
                    console.error(err);
                } finally {
                    if (mounted) setLoadingHistory(false);
                }
            }
        };
        fetchHistory();
        return () => {
            mounted = false;
        };
    }, [activeTab, employee.id, attendanceHistory.length, payslipHistory.length]);

    const handleViewPayslip = async (recordId: string) => {
        try {
            const res = await getPayrollRecord(recordId);
            if (res.success) {
                const raw = res.data;
                const empObj: any = raw.employee_id || {};
                const periodObj: any = raw.payroll_period_id || {};
                setViewingPayslipRecord({
                    ...raw,
                    employee_id: empObj._id || empObj.id || raw.employee_id,
                    first_name: empObj.first_name || raw.first_name || '',
                    last_name: empObj.last_name || raw.last_name || '',
                    job_title: empObj.job_title || raw.job_title || '',
                    department: empObj.department || raw.department || '',
                    mobile_number: empObj.mobile_number || raw.mobile_number || '',
                    period_start: periodObj.start_date || raw.period_start || '',
                    period_end: periodObj.end_date || raw.period_end || '',
                    payroll_period_id: periodObj,
                });
            }
        } catch (err) {
            console.error('Failed to load payslip record', err);
        }
    };

    const handleDownloadArchive = async () => {
        setProgress({ value: 0, status: 'Starting...' });
        await generateArchive({
            employeeId: employee.id,
            employeeName: `${employee.first_name} ${employee.last_name}`.trim(),
            onProgress: (val, status) => setProgress({ value: val, status }),
        });
        setTimeout(() => setProgress(null), 2000);
    };

    const fullName = `${employee.first_name} ${employee.last_name}`.trim();
    const joinDate = formatIndianDate(employee.date_of_joining || employee.createdAt);
    const resignDate = formatIndianDate(employee.resign_date);
    const isLocked = Boolean(archiveStats?.archiveLocked);

    const summaryStats = useMemo<Stat[]>(
        () => [
            {
                icon: RiFileTextLine,
                label: 'Payslips',
                value: String(archiveStats?.totalPayslips ?? 0),
                delta: 'Records',
                deltaColor: 'neutral',
            },
            {
                icon: RiMoneyRupeeCircleLine,
                label: 'Total earnings',
                value: `₹${(archiveStats?.totalEarnings ?? 0).toLocaleString('en-IN')}`,
                delta: 'Lifetime',
                deltaColor: 'lime',
            },
            {
                icon: RiTimeLine,
                label: 'Overtime hours',
                value: String(archiveStats?.totalOTHours ?? 0),
                delta: 'Logged',
                deltaColor: 'neutral',
            },
            {
                icon: RiMapPinLine,
                label: 'Site visits',
                value: String(archiveStats?.totalSiteVisits ?? 0),
                delta: 'Completed',
                deltaColor: 'neutral',
            },
        ],
        [archiveStats],
    );

    return (
        <>
            <Modal
                isOpen={true}
                onOpenChange={(open) => {
                    if (!open && !viewingPayslipRecord) onClose();
                }}
                modalClassName="max-w-6xl"
            >
                {({ close }) => (
                    <>
                        <ModalHeader
                            title={
                                <div className="flex flex-wrap items-center gap-2">
                                    <span>{fullName}</span>
                                    <Chip variant="caption" color="rose">
                                        Resigned archive
                                    </Chip>
                                    {isLocked && (
                                        <Chip variant="caption" color="orange" className="gap-1">
                                            <RiLockLine className="size-3" aria-hidden />
                                            Locked
                                        </Chip>
                                    )}
                                </div>
                            }
                            description={`${employee.role || employee.job_title || 'Team member'} · ${employee.department || 'General'}`}
                        >
                            <div className="mt-3 flex flex-col gap-3">
                                <div className="flex flex-col gap-3 rounded-2xl border border-border-button-default bg-background-secondary-default p-3 sm:flex-row sm:items-center sm:justify-between">
                                    <div className="flex items-center gap-3">
                                        <LazyAvatar
                                            employeeId={employee.id}
                                            name={fullName}
                                            size={48}
                                            shape="circle"
                                            className="rounded-full border border-border-button-default"
                                        />
                                        <div className="flex flex-col gap-0.5 text-caption-1-regular text-text-secondary">
                                            <span>Joined: {joinDate}</span>
                                            <span>Resigned: {resignDate}</span>
                                        </div>
                                    </div>

                                    <div className="flex flex-col items-stretch gap-2 sm:items-end">
                                        <Button
                                            size="small"
                                            leadingIcon={RiDownload2Line}
                                            disabled={isGenerating}
                                            onClick={handleDownloadArchive}
                                        >
                                            {isGenerating
                                                ? progress?.status || 'Preparing archive...'
                                                : 'Download full archive'}
                                        </Button>
                                        {isGenerating && (
                                            <ProgressBar
                                                aria-label="Archive export progress"
                                                value={progress?.value ?? 0}
                                                size="sm"
                                                className="w-full sm:w-56"
                                            />
                                        )}
                                    </div>
                                </div>

                                <Tabs
                                    selectedKey={activeTab}
                                    onSelectionChange={(key) => setActiveTab(key as ArchiveTab)}
                                >
                                    <TabList aria-label="Resigned profile sections">
                                        <Tab id="overview" icon={RiFileList3Line}>
                                            Overview
                                        </Tab>
                                        <Tab id="attendance" icon={RiCalendarCheckLine}>
                                            Attendance log
                                        </Tab>
                                        <Tab id="payroll" icon={RiFileTextLine}>
                                            Payslip history
                                        </Tab>
                                        <Tab id="settlement" icon={RiWallet3Line}>
                                            Final settlement
                                        </Tab>
                                        <Tab id="documents" icon={RiFolderLine}>
                                            Documents
                                        </Tab>
                                    </TabList>
                                </Tabs>
                            </div>
                        </ModalHeader>

                        <ModalBody>
                            <div className="flex flex-col gap-5 py-2">
                                <StatCards variant="plain" columns={4} stats={summaryStats} />

                                {activeTab === 'overview' && (
                                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                                        <section className="flex flex-col gap-4 rounded-3xl border border-border-button-default bg-background-primary-default p-5 lg:col-span-2">
                                            <h3 className="text-headline-medium text-text-primary">
                                                Resignation details
                                            </h3>
                                            <div className="grid grid-cols-2 gap-4">
                                                <div className="flex flex-col gap-1">
                                                    <span className="text-caption-1-medium text-text-tertiary">
                                                        Resignation date
                                                    </span>
                                                    <span className="text-body-medium text-text-primary tabular-nums">
                                                        {resignDate}
                                                    </span>
                                                </div>
                                                <div className="flex flex-col gap-1">
                                                    <span className="text-caption-1-medium text-text-tertiary">
                                                        Joined date
                                                    </span>
                                                    <span className="text-body-medium text-text-primary tabular-nums">
                                                        {joinDate}
                                                    </span>
                                                </div>
                                            </div>
                                            <div className="flex flex-col gap-1.5">
                                                <span className="text-caption-1-medium text-text-tertiary">
                                                    Resignation reason
                                                </span>
                                                <p className="rounded-2xl border border-separator-border bg-background-secondary-default p-4 text-body-regular text-text-secondary">
                                                    {employee.resignation_reason || 'No reason provided.'}
                                                </p>
                                            </div>
                                        </section>

                                        <section className="flex flex-col gap-3 rounded-3xl border border-border-button-default bg-background-primary-default p-5">
                                            <h3 className="text-headline-medium text-text-primary">
                                                Contact information
                                            </h3>
                                            <div className="flex items-center gap-3 rounded-2xl bg-background-secondary-default p-3">
                                                <RiMailLine className="size-4 shrink-0 text-foreground-icon-secondary" aria-hidden />
                                                <div className="min-w-0">
                                                    <p className="text-caption-1-medium text-text-tertiary">Email</p>
                                                    <p className="truncate text-body-regular text-text-primary">
                                                        {employee.email || '—'}
                                                    </p>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-3 rounded-2xl bg-background-secondary-default p-3">
                                                <RiPhoneLine className="size-4 shrink-0 text-foreground-icon-secondary" aria-hidden />
                                                <div className="min-w-0">
                                                    <p className="text-caption-1-medium text-text-tertiary">Mobile</p>
                                                    <p className="text-body-regular text-text-primary tabular-nums">
                                                        {employee.mobile_number || '—'}
                                                    </p>
                                                </div>
                                            </div>
                                            <div className="flex items-start gap-3 rounded-2xl bg-background-secondary-default p-3">
                                                <RiMapPinLine className="mt-0.5 size-4 shrink-0 text-foreground-icon-secondary" aria-hidden />
                                                <div className="min-w-0">
                                                    <p className="text-caption-1-medium text-text-tertiary">Address</p>
                                                    <p className="text-body-regular text-text-primary">
                                                        {employee.address || '—'}
                                                    </p>
                                                </div>
                                            </div>
                                        </section>
                                    </div>
                                )}

                                {activeTab === 'attendance' && (
                                    <div className="overflow-hidden rounded-2xl border border-border-table bg-background-primary-default">
                                        {loadingHistory ? (
                                            <div className="flex flex-col gap-2 p-4" aria-busy="true">
                                                {Array.from({ length: 5 }).map((_, i) => (
                                                    <Skeleton key={i} className="h-10 w-full rounded-xl" />
                                                ))}
                                            </div>
                                        ) : attendanceHistory.length > 0 ? (
                                            <Table aria-label="Archived attendance history" size="sm" selectionMode="none">
                                                <TableHeader>
                                                    <TableColumn id="date" isRowHeader>
                                                        Date
                                                    </TableColumn>
                                                    <TableColumn id="in">Clock in</TableColumn>
                                                    <TableColumn id="out">Clock out</TableColumn>
                                                    <TableColumn id="duration">Duration</TableColumn>
                                                    <TableColumn id="ot">OT</TableColumn>
                                                    <TableColumn id="status">Status</TableColumn>
                                                    <TableColumn id="amount" className="text-end">
                                                        Amount
                                                    </TableColumn>
                                                </TableHeader>
                                                <TableBody>
                                                    {attendanceHistory.map((row, idx) => (
                                                        <TableRow key={idx} id={`att-${idx}`}>
                                                            <TableCell>
                                                                <span className="text-body-medium text-text-primary tabular-nums">
                                                                    {formatIndianDate(row.date)}
                                                                </span>
                                                            </TableCell>
                                                            <TableCell>{formatTime12Hour(row.clockIn, '—')}</TableCell>
                                                            <TableCell>{formatTime12Hour(row.clockOut, '—')}</TableCell>
                                                            <TableCell>{row.duration || '—'}</TableCell>
                                                            <TableCell>{row.otHours ?? 0}</TableCell>
                                                            <TableCell>
                                                                <Chip variant="caption" color="lime">
                                                                    {row.status}
                                                                </Chip>
                                                            </TableCell>
                                                            <TableCell className="text-end">
                                                                <span className="tabular-nums">
                                                                    ₹{(row.dailyEarnings ?? 0).toLocaleString('en-IN')}
                                                                </span>
                                                            </TableCell>
                                                        </TableRow>
                                                    ))}
                                                </TableBody>
                                            </Table>
                                        ) : (
                                            <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
                                                <RiTimeLine className="size-8 text-foreground-icon-tertiary" aria-hidden />
                                                <p className="text-headline-medium text-text-primary">
                                                    No attendance records found
                                                </p>
                                                <p className="text-body-regular text-text-secondary">
                                                    No digital attendance logs were recorded for this employee.
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                )}

                                {activeTab === 'payroll' && (
                                    <div>
                                        {loadingHistory ? (
                                            <div className="grid grid-cols-1 gap-4 md:grid-cols-3" aria-busy="true">
                                                {Array.from({ length: 3 }).map((_, i) => (
                                                    <Skeleton key={i} className="h-44 rounded-3xl" />
                                                ))}
                                            </div>
                                        ) : payslipHistory.length > 0 ? (
                                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                                                {payslipHistory.map((slip) => (
                                                    <div
                                                        key={slip.id}
                                                        className="flex flex-col justify-between gap-4 rounded-3xl border border-border-button-default bg-background-primary-default p-5"
                                                    >
                                                        <div className="flex items-start justify-between gap-2">
                                                            <div className="flex size-10 items-center justify-center rounded-xl bg-background-secondary-default text-foreground-icon-secondary">
                                                                <RiFileTextLine className="size-5" aria-hidden />
                                                            </div>
                                                            <Chip
                                                                variant="caption"
                                                                color={slip.status === 'PAID' ? 'lime' : 'yellow'}
                                                            >
                                                                {slip.status}
                                                            </Chip>
                                                        </div>

                                                        <div className="flex flex-col gap-0.5">
                                                            <h4 className="text-headline-medium text-text-primary">
                                                                {slip.periodName}
                                                            </h4>
                                                            <p className="text-caption-1-regular text-text-secondary tabular-nums">
                                                                Generated: {formatIndianDate(slip.generatedAt)}
                                                            </p>
                                                        </div>

                                                        <div className="flex items-center justify-between border-t border-separator-border pt-3">
                                                            <span className="text-body-regular text-text-secondary">
                                                                Net pay
                                                            </span>
                                                            <span className="text-headline-semibold text-text-primary tabular-nums">
                                                                ₹{Number(slip.netPay || 0).toLocaleString('en-IN')}
                                                            </span>
                                                        </div>

                                                        <Button
                                                            variant="secondary"
                                                            size="small"
                                                            leadingIcon={RiEyeLine}
                                                            onClick={() => handleViewPayslip(slip.id)}
                                                        >
                                                            View details
                                                        </Button>
                                                    </div>
                                                ))}
                                            </div>
                                        ) : (
                                            <div className="flex flex-col items-center gap-2 rounded-3xl border border-border-button-default bg-background-primary-default px-6 py-14 text-center">
                                                <RiFileTextLine className="size-8 text-foreground-icon-tertiary" aria-hidden />
                                                <p className="text-headline-medium text-text-primary">
                                                    No payslips found
                                                </p>
                                                <p className="text-body-regular text-text-secondary">
                                                    No generated payslips were found in the digital records.
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                )}

                                {activeTab === 'documents' && (
                                    <div className="flex flex-col items-center gap-2 rounded-3xl border border-border-button-default bg-background-primary-default px-6 py-14 text-center">
                                        <RiFolderLine className="size-8 text-foreground-icon-tertiary" aria-hidden />
                                        <p className="text-headline-medium text-text-primary">
                                            No documents uploaded
                                        </p>
                                        <p className="text-body-regular text-text-secondary">
                                            There are no digital documents stored for this employee.
                                        </p>
                                    </div>
                                )}

                                {activeTab === 'settlement' && (
                                    <div className="mx-auto w-full max-w-2xl">
                                        {loadingSettlement ? (
                                            <div className="flex flex-col gap-3 rounded-3xl border border-border-button-default bg-background-primary-default p-6" aria-busy="true">
                                                <Skeleton className="h-6 w-48" />
                                                <Skeleton className="h-12 w-full" />
                                                <Skeleton className="h-12 w-full" />
                                                <Skeleton className="h-20 w-full rounded-2xl" />
                                            </div>
                                        ) : settlementData ? (
                                            <section className="flex flex-col gap-5 rounded-3xl border border-border-button-default bg-background-primary-default p-6">
                                                <div className="flex items-center gap-3">
                                                    <div className="flex size-10 items-center justify-center rounded-xl bg-background-secondary-default text-foreground-icon-secondary">
                                                        <RiBankCardLine className="size-5" aria-hidden />
                                                    </div>
                                                    <div>
                                                        <h3 className="text-title-3-semibold text-text-primary">
                                                            Final settlement
                                                        </h3>
                                                        <p className="text-caption-1-regular text-text-secondary">
                                                            Calculation & dues summary
                                                        </p>
                                                    </div>
                                                </div>

                                                <div className="flex flex-col divide-y divide-separator-border">
                                                    <div className="flex items-center justify-between py-3">
                                                        <span className="text-body-regular text-text-secondary">
                                                            Last salary (pending)
                                                        </span>
                                                        <span className="text-headline-medium text-text-primary tabular-nums">
                                                            ₹{(settlementData.currentMonthSalary ?? 0).toLocaleString('en-IN')}
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center justify-between py-3">
                                                        <span className="text-body-regular text-text-secondary">
                                                            Unpaid bonus
                                                        </span>
                                                        <span className="text-headline-medium text-text-primary tabular-nums">
                                                            ₹{(settlementData.unpaidBonus ?? 0).toLocaleString('en-IN')}
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center justify-between py-3">
                                                        <span className="text-body-regular text-text-secondary">
                                                            Outstanding loan
                                                        </span>
                                                        <span className="text-headline-medium text-text-error-primary tabular-nums">
                                                            − ₹{(settlementData.outstandingLoan ?? 0).toLocaleString('en-IN')}
                                                        </span>
                                                    </div>
                                                </div>

                                                <div className="flex items-center justify-between rounded-2xl border border-border-button-default bg-background-secondary-default p-5">
                                                    <div>
                                                        <p className="text-caption-1-semibold text-text-secondary">
                                                            Net payable amount
                                                        </p>
                                                        <p className="text-caption-1-regular text-text-tertiary">
                                                            To be settled with employee
                                                        </p>
                                                    </div>
                                                    <span className="text-title-1-medium text-text-primary tabular-nums">
                                                        ₹{(settlementData.netPayable ?? 0).toLocaleString('en-IN')}
                                                    </span>
                                                </div>
                                            </section>
                                        ) : (
                                            <div className="flex flex-col items-center gap-2 rounded-3xl border border-border-error-default bg-background-primary-default px-6 py-12 text-center">
                                                <RiErrorWarningLine className="size-8 text-text-error-primary" aria-hidden />
                                                <p className="text-headline-medium text-text-error-primary">
                                                    Failed to load settlement data
                                                </p>
                                                {error && (
                                                    <p className="max-w-md text-body-regular text-text-secondary">
                                                        {error}
                                                    </p>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )}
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

            {viewingPayslipRecord && (() => {
                const record = viewingPayslipRecord;
                const dailyRecords = record.timesheet || [];
                const presentDays = dailyRecords.filter(
                    (d: any) => isDayPresent(d) || (d.normalHours || 0) + (d.otHours || 0) > 0 || d.isTravel,
                ).length;
                const totalOTHours = dailyRecords.reduce(
                    (sum: number, d: any) => sum + (d.otHours || 0),
                    0,
                );
                const advanceDeduction = (record.advance_entries || []).reduce(
                    (sum: number, e: any) => sum + e.amount,
                    0,
                );

                return (
                    <PayslipModal
                        record={record}
                        dailyRecords={dailyRecords}
                        periodLabel={
                            record.payroll_period_id
                                ? `${formatIndianDate(record.payroll_period_id.start_date)} – ${formatIndianDate(record.payroll_period_id.end_date)}`
                                : 'Unknown Period'
                        }
                        onClose={() => setViewingPayslipRecord(null)}
                        employeeIndex={1}
                        presentDays={presentDays}
                        advanceDeduction={advanceDeduction}
                        hourlyRate={0}
                        otHours={totalOTHours}
                        otAmount={record.total_additions || 0}
                        advanceEntries={record.advance_entries || []}
                        loanDeduction={record.loan_emi_amount || 0}
                        loanOpeningBalance={0}
                        loanTotalAmount={0}
                        perDaySalary={0}
                        bonusDays={record.total_present_days_till_date || 0}
                        bonusAmount={record.bonus_amount_till_date || 0}
                        manualAdditions={record.manual_additions || 0}
                        manualDeductions={record.manual_deductions || 0}
                        manualReason={record.manual_reason}
                    />
                );
            })()}
        </>
    );
};
