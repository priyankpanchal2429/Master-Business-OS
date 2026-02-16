import React, { useState, useEffect } from 'react';
import { GlassCard } from '../../components/ui/GlassCard';
import { Icons } from '../../components/Icons';
import { LazyAvatar } from '../../components/ui/LazyAvatar';
import { getSettlement } from '../payroll/payroll.service'; // Import service

interface SettlementData {
    currentMonthSalary?: number;
    unpaidBonus?: number;
    outstandingLoan?: number;
    netPayable?: number;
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
    const [activeTab, setActiveTab] = useState<'overview' | 'attendance' | 'payroll' | 'settlement'>('overview');
    const [settlementData, setSettlementData] = useState<SettlementData | null>(null);
    const [loadingSettlement, setLoadingSettlement] = useState(false);

    useEffect(() => {
        let mounted = true;
        if (activeTab === 'settlement' && !settlementData) {
            const fetchSettlement = async () => {
                if (mounted) setLoadingSettlement(true);
                try {
                    const res = await getSettlement(employee.id);
                    if (mounted && res.success) {
                        setSettlementData(res.data);
                    }
                } catch (err) {
                    console.error("Failed to load settlement", err);
                } finally {
                    if (mounted) setLoadingSettlement(false);
                }
            };
            fetchSettlement();
        }
        return () => { mounted = false; };
    }, [activeTab, employee.id, settlementData]);

    // Derived Dates
    const joinDate = new Date(employee.date_of_joining || employee.createdAt || Date.now()).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    const resignDate = employee.resign_date ? new Date(employee.resign_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '-';
    const lastWorkingDay = employee.last_working_day ? new Date(employee.last_working_day).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '-';

    return (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-xl flex items-center justify-center z-[100] p-4 lg:p-10 animate-in fade-in duration-300">
            <div className="w-full max-w-6xl h-full max-h-[90vh] flex flex-col bg-[#0f172a] rounded-3xl border border-white/10 shadow-2xl overflow-hidden relative">

                {/* Header */}
                <div className="absolute top-0 left-0 right-0 h-40 bg-gradient-to-b from-red-900/20 to-transparent pointer-events-none"></div>

                <div className="relative p-8 pb-0 flex justify-between items-start z-10 shrink-0">
                    <div className="flex items-center gap-6">
                        <div className="relative">
                            <div className="absolute inset-0 bg-red-500 blur-2xl opacity-20 rounded-full"></div>
                            <LazyAvatar
                                employeeId={employee.id}
                                name={employee.first_name}
                                className="w-24 h-24 rounded-2xl border-2 border-red-500/30 relative z-10"
                            />
                            <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 bg-red-500 text-white text-[10px] font-bold px-3 py-1 rounded-full border border-red-400 shadow-lg z-20">
                                RESIGNED
                            </div>
                        </div>
                        <div>
                            <h1 className="text-3xl font-black text-white tracking-tight">{employee.first_name} {employee.last_name}</h1>
                            <p className="text-slate-400 font-medium mt-1 flex items-center gap-2">
                                {employee.role || employee.job_title} <span className="w-1 h-1 rounded-full bg-slate-600"></span> {employee.department}
                            </p>
                            <div className="flex items-center gap-4 mt-4 text-xs font-bold uppercase tracking-wider text-slate-500">
                                <span className="flex items-center gap-2">
                                    <Icons.Users className="w-4 h-4" />
                                    Joined: <span className="text-slate-300">{joinDate}</span>
                                </span>
                                <span className="w-px h-3 bg-white/10"></span>
                                <span className="flex items-center gap-2 text-red-400">
                                    <Icons.LogOut className="w-4 h-4" />
                                    Resigned: <span className="text-white">{resignDate}</span>
                                </span>
                            </div>
                        </div>
                    </div>

                    <button
                        onClick={onClose}
                        className="w-10 h-10 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center transition-all hover:rotate-90 text-slate-400 hover:text-white"
                    >
                        <Icons.X className="w-6 h-6" />
                    </button>
                </div>

                {/* Tabs */}
                <div className="px-8 mt-8 border-b border-white/5 flex gap-8 relative z-10 shrink-0">
                    {[
                        { id: 'overview', label: 'Overview', icon: Icons.Info },
                        { id: 'attendance', label: 'Attendance History', icon: Icons.Clock },
                        { id: 'payroll', label: 'Payslips', icon: Icons.Money },
                        { id: 'settlement', label: 'Final Settlement', icon: Icons.Wallet },
                    ].map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id as 'overview' | 'attendance' | 'payroll' | 'settlement')}
                            className={`pb-4 text-sm font-bold flex items-center gap-2 transition-all relative ${activeTab === tab.id ? 'text-white' : 'text-slate-500 hover:text-slate-300'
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
                <div className="flex-1 overflow-y-auto p-8 relative z-0">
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
                                        <label className="text-xs font-bold text-slate-500 uppercase">Resignation Date</label>
                                        <p className="text-lg font-medium text-white mt-1">{resignDate}</p>
                                    </div>
                                    <div>
                                        <label className="text-xs font-bold text-slate-500 uppercase">Last Working Day</label>
                                        <p className="text-lg font-medium text-white mt-1">{lastWorkingDay}</p>
                                    </div>
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-slate-500 uppercase">Resignation Reason</label>
                                    <div className="mt-2 p-4 rounded-xl bg-white/5 border border-white/5 text-slate-300 italic leading-relaxed">
                                        "{employee.resignation_reason || 'No reason provided.'}"
                                    </div>
                                </div>
                            </GlassCard>

                            {/* Contact Info Card */}
                            <GlassCard className="p-6 lg:col-span-1">
                                <h3 className="text-lg font-bold text-white mb-6">Contact Information</h3>
                                <div className="space-y-4">
                                    <div className="flex items-center gap-3 p-3 rounded-xl bg-white/5">
                                        <Icons.Mail className="text-blue-400 w-5 h-5" />
                                        <div className="truncate">
                                            <p className="text-xs text-slate-500 font-bold uppercase">Email</p>
                                            <p className="text-sm text-white truncate" title={employee.email}>{employee.email}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3 p-3 rounded-xl bg-white/5">
                                        <Icons.Phone className="text-emerald-400 w-5 h-5" />
                                        <div>
                                            <p className="text-xs text-slate-500 font-bold uppercase">Mobile</p>
                                            <p className="text-sm text-white">{employee.mobile_number || '-'}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3 p-3 rounded-xl bg-white/5">
                                        <Icons.Landmark className="text-purple-400 w-5 h-5" />
                                        <div className="break-words w-full">
                                            <p className="text-xs text-slate-500 font-bold uppercase mb-1">Address</p>
                                            <p className="text-xs text-white leading-relaxed">{employee.address || '-'}</p>
                                        </div>
                                    </div>
                                </div>
                            </GlassCard>
                        </div>
                    )}

                    {activeTab === 'attendance' && (
                        <div className="text-center py-20">
                            <Icons.Clock className="w-16 h-16 text-slate-600 mx-auto mb-4" />
                            <h3 className="text-xl font-bold text-slate-400">Attendance History</h3>
                            <p className="text-slate-500 mt-2">Historical data fetching not fully implemented in UI yet.</p>
                        </div>
                    )}

                    {activeTab === 'payroll' && (
                        <div className="text-center py-20">
                            <Icons.Money className="w-16 h-16 text-slate-600 mx-auto mb-4" />
                            <h3 className="text-xl font-bold text-slate-400">Payslip Archive</h3>
                            <p className="text-slate-500 mt-2">All past payslips will be listed here for download.</p>
                        </div>
                    )}

                    {activeTab === 'settlement' && (
                        <div className="max-w-3xl mx-auto">
                            {loadingSettlement ? (
                                <div className="text-center py-20">
                                    <Icons.Loader className="w-10 h-10 text-slate-500 animate-spin mx-auto mb-4" />
                                    <p className="text-slate-400">Calculating final dues...</p>
                                </div>
                            ) : settlementData ? (
                                <GlassCard className="p-8 border-amber-500/20 bg-gradient-to-br from-[#0f172a] to-amber-900/10">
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
                                        <div className="flex justify-between items-center py-3 border-b border-white/5">
                                            <span className="text-slate-400 font-medium">Outstanding Advances</span>
                                            <span className="text-red-400 font-bold text-lg">- ₹ 0.00</span>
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
                                    <div className="mt-6 flex justify-end">
                                        <button className="px-6 py-3 bg-white/10 hover:bg-white/20 text-white font-bold rounded-xl transition-all flex items-center gap-2">
                                            <Icons.Download className="w-4 h-4" />
                                            Download Settlement Statement
                                        </button>
                                    </div>
                                </GlassCard>
                            ) : (
                                <div className="text-center py-20 text-red-400">
                                    <Icons.AlertTriangle className="w-10 h-10 mx-auto mb-4" />
                                    <p>Failed to load settlement data.</p>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
