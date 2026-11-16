import React, { useState, useEffect } from 'react';
import { GlassCard } from '../../components/ui/GlassCard';
import { Icons } from '../../components/Icons';
import { LazyAvatar } from '../../components/ui/LazyAvatar';
import { getSettlement, getArchiveStats, getEmployeeAttendanceHistory, getEmployeePayslipsHistory, getPayrollRecord } from '../payroll/payroll.service';
import { PayslipModal } from '../payroll/PayslipModal';
import { isDayPresent } from '../payroll/salary-utils';
import { formatIndianDate } from '../../utils/dateUtils';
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

export const ResignedEmployeeProfile: React.FC<ResignedEmployeeProfileProps> = ({ employee, onClose }) => {
    const [activeTab, setActiveTab] = useState<'overview' | 'attendance' | 'payroll' | 'settlement' | 'documents'>('overview');
    const [settlementData, setSettlementData] = useState<SettlementData | null>(null);
    const [archiveStats, setArchiveStats] = useState<ArchiveStats | null>(null);
    const [loadingSettlement, setLoadingSettlement] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // History Data
    const [attendanceHistory, setAttendanceHistory] = useState<any[]>([]);
    const [payslipHistory, setPayslipHistory] = useState<any[]>([]);
    const [loadingHistory, setLoadingHistory] = useState(false);
    const [viewingPayslipRecord, setViewingPayslipRecord] = useState<any | null>(null);

    const handleViewPayslip = async (recordId: string) => {
        try {
            const res = await getPayrollRecord(recordId);
            if (res.success) {
                const raw = res.data;
                // Backend populates employee_id and payroll_period_id as objects.
                // PayslipModal expects flat fields — normalize here to avoid modal breakage.
                const empObj: any = raw.employee_id || {};
                const periodObj: any = raw.payroll_period_id || {};
                const normalized = {
                    ...raw,
                    // Flatten employee fields
                    employee_id: empObj._id || empObj.id || raw.employee_id,
                    first_name: empObj.first_name || raw.first_name || '',
                    last_name: empObj.last_name || raw.last_name || '',
                    job_title: empObj.job_title || raw.job_title || '',
                    department: empObj.department || raw.department || '',
                    mobile_number: empObj.mobile_number || raw.mobile_number || '',
                    // Flatten period fields
                    period_start: periodObj.start_date || raw.period_start || '',
                    period_end: periodObj.end_date || raw.period_end || '',
                    // Keep the original period object for the periodLabel computation below
                    payroll_period_id: periodObj,
                };
                setViewingPayslipRecord(normalized);
            }
        } catch (err) {
            console.error("Failed to load payslip record", err);
        }
    };

    // Archive Generator Hook
    const { generateArchive, isGenerating } = useArchiveGenerator();
    const [progress, setProgress] = useState<{ value: number; status: string } | null>(null);

    useEffect(() => {
        // Fetch Archive Stats on mount
        const fetchStats = async () => {
            try {
                const res = await getArchiveStats(employee.id);
                if (res.success) {
                    setArchiveStats(res.data);
                }
            } catch (err: any) {
                console.error("Failed to load archive stats", err);
                // Don't block UI for stats failure
            }
        };
        fetchStats();
    }, [employee.id]);

    useEffect(() => {
        let mounted = true;
        if (activeTab === 'settlement' && !settlementData) {
            const fetchSettlement = async () => {
                if (mounted) {
                    setLoadingSettlement(true);
                    setError(null);
                }
                try {
                    const res = await getSettlement(employee.id);
                    if (mounted && res.success) {
                        setSettlementData(res.data);
                    }
                } catch (err: any) {
                    console.error("Failed to load settlement", err);
                    if (mounted) {
                        setError(err.response?.data?.message || err.message || "Failed to load settlement data");
                    }
                } finally {
                    if (mounted) setLoadingSettlement(false);
                }
            };
            fetchSettlement();
        }
        return () => { mounted = false; };
    }, [activeTab, employee.id, settlementData]);

    // Fetch History Data
    useEffect(() => {
        let mounted = true;
        const fetchHistory = async () => {
            if (activeTab === 'attendance' && attendanceHistory.length === 0) {
                setLoadingHistory(true);
                try {
                    const res = await getEmployeeAttendanceHistory(employee.id);
                    if (mounted && res.success) setAttendanceHistory(res.data);
                } catch (err) { console.error(err); }
                finally { if (mounted) setLoadingHistory(false); }
            }
            if (activeTab === 'payroll' && payslipHistory.length === 0) {
                setLoadingHistory(true);
                try {
                    const res = await getEmployeePayslipsHistory(employee.id);
                    if (mounted && res.success) setPayslipHistory(res.data);
                } catch (err) { console.error(err); }
                finally { if (mounted) setLoadingHistory(false); }
            }
        };
        fetchHistory();
        return () => { mounted = false; };
    }, [activeTab, employee.id, attendanceHistory.length, payslipHistory.length]);

    const handleDownloadArchive = async () => {
        setProgress({ value: 0, status: 'Starting...' });
        await generateArchive({
            employeeId: employee.id,
            employeeName: `${employee.first_name} ${employee.last_name}`,
            onProgress: (val, status) => setProgress({ value: val, status })
        });
        setTimeout(() => setProgress(null), 2000);
    };

    // Derived Dates
    const joinDate = new Date(employee.date_of_joining || employee.createdAt || Date.now()).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    const resignDate = employee.resign_date ? new Date(employee.resign_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '-';

    const isLocked = archiveStats?.archiveLocked;

    return (
        <div className="fixed inset-0 bg-black/95 backdrop-blur-xl flex items-center justify-center z-[100] p-4 lg:p-10 animate-in fade-in duration-300">
            <div className="w-full max-w-7xl h-[95vh] flex flex-col bg-slate-900 rounded-3xl border border-white/10 shadow-2xl overflow-hidden relative">

                {/* Visual Archive Tape */}
                <div className="absolute top-0 left-0 right-0 h-2 bg-stripes-red z-50 opacity-50"></div>

                {/* Header */}
                <div className="relative p-8 pb-0 flex justify-between items-start z-10 shrink-0 bg-gradient-to-b from-red-950/30 to-transparent">
                    <div className="flex items-center gap-8">
                        <div className="relative group">
                            <div className="absolute inset-0 bg-red-500 blur-2xl opacity-20 rounded-full group-hover:opacity-30 transition-opacity"></div>
                            <LazyAvatar
                                employeeId={employee.id}
                                name={employee.first_name}
                                className="w-28 h-28 rounded-2xl border-4 border-slate-900 shadow-2xl relative z-10 grayscale hover:grayscale-0 transition-all duration-500"
                            />
                            {isLocked && (
                                <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 bg-red-600 text-white text-[10px] font-black tracking-widest px-3 py-1 rounded-full border border-red-400 shadow-lg z-20 flex items-center gap-1 whitespace-nowrap">
                                    <Icons.Lock className="w-3 h-3" /> LOCKED
                                </div>
                            )}
                        </div>
                        <div>
                            <div className="flex items-center gap-3 mb-2">
                                <span className="px-3 py-1 rounded-lg bg-red-500/10 text-red-400 border border-red-500/20 text-xs font-bold uppercase tracking-wider">
                                    Resigned Archive
                                </span>
                            </div>
                            <h1 className="text-4xl font-black text-white tracking-tight">{employee.first_name} {employee.last_name}</h1>
                            <p className="text-slate-400 font-medium mt-1 flex items-center gap-2">
                                {employee.role || employee.job_title} <span className="w-1.5 h-1.5 rounded-full bg-slate-600"></span> {employee.department}
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-col items-end gap-4">
                        <button
                            onClick={onClose}
                            className="w-10 h-10 rounded-xl bg-white dark:bg-dark-card/5 hover:bg-white/10 flex items-center justify-center transition-all hover:rotate-90 text-slate-400 hover:text-white"
                        >
                            <Icons.X className="w-6 h-6" />
                        </button>

                        {/* Download Archive Button */}
                        <button
                            onClick={handleDownloadArchive}
                            disabled={isGenerating}
                            className={`
                                group relative overflow-hidden rounded-xl px-6 py-3 font-bold transition-all
                                ${isGenerating ? 'bg-slate-700 cursor-wait' : 'bg-white dark:bg-dark-card text-slate-900 dark:text-dark-text hover:bg-slate-200'}
                            `}
                        >
                            {isGenerating ? (
                                <div className="flex items-center gap-3">
                                    <Icons.Loader className="w-4 h-4 animate-spin" />
                                    <span>{progress?.status || 'Processing...'}</span>
                                </div>
                            ) : (
                                <div className="flex items-center gap-3">
                                    <Icons.Download className="w-4 h-4" />
                                    <span>Download Full Archive</span>
                                </div>
                            )}
                            {/* Progress Bar */}
                            {isGenerating && (
                                <div
                                    className="absolute bottom-0 left-0 h-1 bg-red-500 transition-all duration-300"
                                    style={{ width: `${progress?.value || 0}%` }}
                                ></div>
                            )}
                        </button>
                    </div>
                </div>

                {/* Stats Grid */}
                <div className="px-8 mt-8 grid grid-cols-4 gap-4 relative z-10 shrink-0">
                    <div className="p-4 rounded-2xl bg-white dark:bg-dark-card/5 border border-white/5">
                        <div className="flex items-center gap-3 mb-2">
                            <div className="p-2 rounded-lg bg-blue-500/20 text-blue-400">
                                <Icons.FileText className="w-4 h-4" />
                            </div>
                            <span className="text-xs font-bold text-slate-400 uppercase">Payslips</span>
                        </div>
                        <p className="text-2xl font-black text-white">{archiveStats?.totalPayslips || 0}</p>
                    </div>
                    <div className="p-4 rounded-2xl bg-white dark:bg-dark-card/5 border border-white/5">
                        <div className="flex items-center gap-3 mb-2">
                            <div className="p-2 rounded-lg bg-emerald-500/20 text-emerald-400">
                                <Icons.DollarSign className="w-4 h-4" />
                            </div>
                            <span className="text-xs font-bold text-slate-400 uppercase">Total Earnings</span>
                        </div>
                        <p className="text-2xl font-black text-white">₹ {(archiveStats?.totalEarnings || 0).toLocaleString()}</p>
                    </div>
                    <div className="p-4 rounded-2xl bg-white dark:bg-dark-card/5 border border-white/5">
                        <div className="flex items-center gap-3 mb-2">
                            <div className="p-2 rounded-lg bg-amber-500/20 text-amber-400">
                                <Icons.Clock className="w-4 h-4" />
                            </div>
                            <span className="text-xs font-bold text-slate-400 uppercase">Overtime Hours</span>
                        </div>
                        <p className="text-2xl font-black text-white">{archiveStats?.totalOTHours || 0}</p>
                    </div>
                    <div className="p-4 rounded-2xl bg-white dark:bg-dark-card/5 border border-white/5">
                        <div className="flex items-center gap-3 mb-2">
                            <div className="p-2 rounded-lg bg-purple-500/20 text-purple-400">
                                <Icons.MapPin className="w-4 h-4" />
                            </div>
                            <span className="text-xs font-bold text-slate-400 uppercase">Site Visits</span>
                        </div>
                        <p className="text-2xl font-black text-white">{archiveStats?.totalSiteVisits || 0}</p>
                    </div>
                </div>

                {/* Tabs */}
                <div className="px-8 mt-8 border-b border-white/5 flex gap-8 relative z-10 shrink-0">
                    {[
                        { id: 'overview', label: 'Overview', icon: Icons.Info },
                        { id: 'attendance', label: 'Attendance Log', icon: Icons.Clock },
                        { id: 'payroll', label: 'Payslip History', icon: Icons.FileCode },
                        { id: 'settlement', label: 'Final Settlement', icon: Icons.Wallet },
                        { id: 'documents', label: 'Documents', icon: Icons.File },
                    ].map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id as any)}
                            className={`pb-4 text-sm font-bold flex items-center gap-2 transition-all relative ${activeTab === tab.id ? 'text-white' : 'text-slate-500 dark:text-dark-muted hover:text-slate-300'
                                }`}
                        >
                            <tab.icon className={`w-4 h-4 ${activeTab === tab.id ? 'text-red-400' : ''}`} />
                            {tab.label}
                            {activeTab === tab.id && (
                                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-red-500 shadow-[0_-2px_8px_rgba(239,68,68,0.5)]"></div>
                            )}
                        </button>
                    ))}
                </div>

                {/* Content Area */}
                <div className="flex-1 overflow-y-auto p-8 relative z-0 scrollbar-hide">
                    {activeTab === 'overview' && (
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                            {/* Resignation Details Card */}
                            <GlassCard className="p-6 border-red-500/20 lg:col-span-2">
                                <h3 className="text-lg font-bold text-white mb-6 flex items-center gap-2">
                                    <Icons.List className="text-red-400" />
                                    Resignation Details
                                </h3>
                                <div className="grid grid-cols-2 gap-8 mb-6">
                                    <div>
                                        <label className="text-xs font-bold text-slate-500 dark:text-dark-muted uppercase">Resignation Date</label>
                                        <p className="text-lg font-medium text-white mt-1">{resignDate}</p>
                                    </div>
                                    <div>
                                        <label className="text-xs font-bold text-slate-500 dark:text-dark-muted uppercase">Joined</label>
                                        <p className="text-lg font-medium text-white mt-1">{joinDate}</p>
                                    </div>
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-slate-500 dark:text-dark-muted uppercase">Resignation Reason</label>
                                    <div className="mt-2 p-4 rounded-xl bg-white dark:bg-dark-card/5 border border-white/5 text-slate-300 italic leading-relaxed">
                                        "{employee.resignation_reason || 'No reason provided.'}"
                                    </div>
                                </div>
                            </GlassCard>

                            {/* Contact Info Card */}
                            <GlassCard className="p-6 lg:col-span-1">
                                <h3 className="text-lg font-bold text-white mb-6">Contact Information</h3>
                                <div className="space-y-4">
                                    <div className="flex items-center gap-3 p-3 rounded-xl bg-white dark:bg-dark-card/5">
                                        <Icons.Mail className="text-blue-400 w-5 h-5" />
                                        <div className="truncate">
                                            <p className="text-xs text-slate-500 dark:text-dark-muted font-bold uppercase">Email</p>
                                            <p className="text-sm text-white truncate" title={employee.email}>{employee.email}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3 p-3 rounded-xl bg-white dark:bg-dark-card/5">
                                        <Icons.Phone className="text-emerald-400 w-5 h-5" />
                                        <div>
                                            <p className="text-xs text-slate-500 dark:text-dark-muted font-bold uppercase">Mobile</p>
                                            <p className="text-sm text-white">{employee.mobile_number || '-'}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3 p-3 rounded-xl bg-white dark:bg-dark-card/5">
                                        <Icons.Landmark className="text-purple-400 w-5 h-5" />
                                        <div className="break-words w-full">
                                            <p className="text-xs text-slate-500 dark:text-dark-muted font-bold uppercase mb-1">Address</p>
                                            <p className="text-xs text-white leading-relaxed">{employee.address || '-'}</p>
                                        </div>
                                    </div>
                                </div>
                            </GlassCard>
                        </div>
                    )}

                    {activeTab === 'attendance' && (
                        <div className="max-w-4xl mx-auto">
                            {loadingHistory ? (
                                <div className="text-center py-20 text-slate-500 dark:text-dark-muted">Loading attendance records...</div>
                            ) : attendanceHistory.length > 0 ? (
                                <GlassCard className="overflow-hidden p-0 border-slate-700/50">
                                    <table className="w-full text-left text-sm text-slate-400">
                                        <thead className="bg-slate-900/50 text-slate-200 font-bold uppercase text-xs">
                                            <tr>
                                                <th className="p-4">Date</th>
                                                <th className="p-4">Clock In</th>
                                                <th className="p-4">Clock Out</th>
                                                <th className="p-4">Duration</th>
                                                <th className="p-4">OT</th>
                                                <th className="p-4">Status</th>
                                                <th className="p-4 text-right">Amt</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-800/50">
                                            {attendanceHistory.map((row, idx) => (
                                                <tr key={idx} className="hover:bg-white/5 transition-colors">
                                                    <td className="p-4 text-white font-medium">{new Date(row.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                                                    <td className="p-4">{row.clockIn || '-'}</td>
                                                    <td className="p-4">{row.clockOut || '-'}</td>
                                                    <td className="p-4">{row.duration}</td>
                                                    <td className="p-4 text-amber-400">{row.otHours}</td>
                                                    <td className="p-4">
                                                        <span className="px-2 py-1 rounded bg-emerald-500/20 text-emerald-400 text-xs font-bold uppercase">{row.status}</span>
                                                    </td>
                                                    <td className="p-4 text-right font-mono text-slate-300">₹{row.dailyEarnings?.toLocaleString() || '0'}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </GlassCard>
                            ) : (
                                <div className="text-center py-20">
                                    <Icons.Clock className="w-16 h-16 text-slate-600 dark:text-slate-300 mx-auto mb-4" />
                                    <h3 className="text-xl font-bold text-slate-400">No Attendance Records Found</h3>
                                    <p className="text-slate-500 dark:text-dark-muted mt-2">No digital attendance logs were found for this employee.</p>
                                </div>
                            )}
                        </div>
                    )}

                    {activeTab === 'payroll' && (
                        <div className="max-w-4xl mx-auto">
                            {loadingHistory ? (
                                <div className="text-center py-20 text-slate-500 dark:text-dark-muted">Loading payslips...</div>
                            ) : payslipHistory.length > 0 ? (
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                    {payslipHistory.map((slip) => (
                                        <GlassCard key={slip.id} className="p-5 border-slate-700/50 hover:bg-white/5 transition-all group">
                                            <div className="flex justify-between items-start mb-4">
                                                <div className="p-3 rounded-xl bg-blue-500/10 text-blue-400 group-hover:bg-blue-500 group-hover:text-white transition-colors">
                                                    <Icons.FileText className="w-6 h-6" />
                                                </div>
                                                <span className={`px-2 py-1 rounded text-xs font-bold uppercase ${slip.status === 'PAID' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'}`}>
                                                    {slip.status}
                                                </span>
                                            </div>
                                            <h4 className="text-white font-bold text-lg mb-1">{slip.periodName}</h4>
                                            <p className="text-slate-500 dark:text-dark-muted text-xs mb-4">Generated: {formatIndianDate(slip.generatedAt)}</p>
                                            <div className="flex justify-between items-center pt-4 border-t border-white/5">
                                                <span className="text-slate-400 font-medium text-sm">Net Pay</span>
                                                <span className="text-white font-bold text-lg">₹ {slip.netPay.toLocaleString()}</span>
                                            </div>
                                            <button
                                                onClick={(e) => { e.stopPropagation(); handleViewPayslip(slip.id); }}
                                                className="w-full mt-4 py-2 rounded-lg bg-white dark:bg-dark-card/5 hover:bg-white/10 text-sm font-bold text-slate-300 hover:text-white transition-colors flex items-center justify-center gap-2 border border-white/5"
                                            >
                                                <Icons.Eye className="w-4 h-4" /> View Details
                                            </button>
                                        </GlassCard>
                                    ))}
                                </div>
                            ) : (
                                <div className="text-center py-20">
                                    <Icons.FileText className="w-16 h-16 text-slate-600 dark:text-slate-300 mx-auto mb-4" />
                                    <h3 className="text-xl font-bold text-slate-400">No Payslips Found</h3>
                                    <p className="text-slate-500 dark:text-dark-muted mt-2">No generated payslips were found in the digital records.</p>
                                </div>
                            )}
                        </div>
                    )}

                    {activeTab === 'documents' && (
                        <div className="text-center py-20">
                            <Icons.Folder className="w-16 h-16 text-slate-600 dark:text-slate-300 mx-auto mb-4" />
                            <h3 className="text-xl font-bold text-slate-400">No Documents Uploaded</h3>
                            <p className="text-slate-500 dark:text-dark-muted mt-2">There are no digital documents stored for this employee.</p>
                        </div>
                    )}

                    {activeTab === 'settlement' && (
                        <div className="max-w-3xl mx-auto">
                            {loadingSettlement ? (
                                <div className="text-center py-20">
                                    <Icons.Loader className="w-10 h-10 text-slate-500 dark:text-dark-muted animate-spin mx-auto mb-4" />
                                    <p className="text-slate-400">Calculating final dues...</p>
                                </div>
                            ) : settlementData ? (
                                <GlassCard className="p-8 border-amber-500/20 bg-gradient-to-br from-slate-900 to-amber-900/10">
                                    <div className="flex items-center gap-4 mb-8">
                                        <div className="w-12 h-12 rounded-xl bg-amber-500/20 flex items-center justify-center text-amber-500">
                                            <Icons.Wallet className="w-6 h-6" />
                                        </div>
                                        <div>
                                            <h2 className="text-2xl font-black text-white">Final Settlement</h2>
                                            <p className="text-amber-400 font-bold text-xs uppercase tracking-wider">Calculation & Dues</p>
                                        </div>
                                    </div>

                                    <div className="space-y-4 mb-8">
                                        <div className="flex justify-between items-center py-3 border-b border-white/5">
                                            <span className="text-slate-400 font-medium">Last Salary (Pending)</span>
                                            <span className="text-white font-bold text-lg">₹ {settlementData.currentMonthSalary?.toLocaleString() || '0.00'}</span>
                                        </div>
                                        <div className="flex justify-between items-center py-3 border-b border-white/5">
                                            <span className="text-slate-400 font-medium">Unpaid Bonus</span>
                                            <span className="text-white font-bold text-lg">₹ {settlementData.unpaidBonus?.toLocaleString() || '0.00'}</span>
                                        </div>
                                        <div className="flex justify-between items-center py-3 border-b border-white/5">
                                            <span className="text-slate-400 font-medium">Outstanding Loan</span>
                                            <span className="text-red-400 font-bold text-lg">- ₹ {(settlementData.outstandingLoan || 0).toLocaleString()}</span>
                                        </div>
                                    </div>

                                    <div className="bg-amber-500/10 rounded-2xl p-6 border border-amber-500/20 flex justify-between items-center">
                                        <div>
                                            <p className="text-xs font-bold text-amber-400 uppercase tracking-wider mb-1">Net Payable Amount</p>
                                            <p className="text-xs text-amber-500/70">To be paid to employee</p>
                                        </div>
                                        <div className="text-4xl font-black text-white tracking-tighter">
                                            ₹ <span className="text-amber-400">{(settlementData.netPayable || 0).toLocaleString()}</span>
                                        </div>
                                    </div>
                                </GlassCard>
                            ) : (
                                <div className="text-center py-20 text-red-400">
                                    <Icons.AlertTriangle className="w-10 h-10 mx-auto mb-4" />
                                    <p className="font-bold">Failed to load settlement data</p>
                                    {error && <p className="text-sm mt-2 opacity-80 max-w-md mx-auto">{error}</p>}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* Payslip Modal */}
            {viewingPayslipRecord && (() => {
                const record = viewingPayslipRecord;
                const dailyRecords = record.timesheet || [];

                // Calculate derived stats from stored record
                const presentDays = dailyRecords.filter((d: any) => isDayPresent(d) || (d.normalHours || 0) + (d.otHours || 0) > 0 || d.isTravel).length;
                const totalOTHours = dailyRecords.reduce((sum: number, d: any) => sum + (d.otHours || 0), 0);

                // Estimate hourly rate from base salary if not stored (Base Salary in record IS the calculated amount usually, but let's try to derive or use 0)
                // Actually base_salary in PayrollRecord is usually the *Total Basic Pay* for the period.
                // We need hourly rate for display.
                // Let's use 0 or try to calc from daily earnings relative to hours.
                const hourlyRate = 0;

                // Advance deduction
                const advanceDeduction = (record.advance_entries || []).reduce((sum: number, e: any) => sum + e.amount, 0);

                return (
                    <PayslipModal
                        record={record}
                        dailyRecords={dailyRecords}
                        periodLabel={record.payroll_period_id ? `${new Date(record.payroll_period_id.start_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} - ${new Date(record.payroll_period_id.end_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}` : 'Unknown Period'}
                        onClose={() => setViewingPayslipRecord(null)}
                        employeeIndex={1}
                        presentDays={presentDays}
                        advanceDeduction={advanceDeduction}
                        hourlyRate={hourlyRate}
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

            {/* Styles for striped tape */}
            <style>{`
                .bg-stripes-red {
                    background-image: repeating-linear-gradient(45deg, transparent, transparent 10px, #ef4444 10px, #ef4444 20px);
                }
            `}</style>
        </div>
    );
};
