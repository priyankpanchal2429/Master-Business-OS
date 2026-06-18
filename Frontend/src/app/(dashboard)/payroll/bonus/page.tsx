import React, { useEffect, useState } from 'react';
import { PageHeader } from '../../../../components/ui/PageHeader';
import { GlassCard } from '../../../../components/ui/GlassCard';
import { Icons } from '../../../../components/Icons';
import { MagnifyingAvatar } from '../../../../components/ui/MagnifyingAvatar';
import api from '../../../../services/api';

interface BonusEmployee {
    employeeId: string;
    employeeName: string;
    department?: string;
    profile_picture?: string;
    totalBonus: number;
}

const BonusProgramPage = () => {
    const [employees, setEmployees] = useState<BonusEmployee[]>([]);
    const [loading, setLoading] = useState(true);
    const [totalDisbursed, setTotalDisbursed] = useState(0);

    useEffect(() => {
        const fetchData = async () => {
            try {
                const res = await api.get('/payroll/stats/bonus/employees');
                if (res.data.success) {
                    setEmployees(res.data.data);
                    const total = res.data.data.reduce((sum: number, emp: BonusEmployee) => sum + emp.totalBonus, 0);
                    setTotalDisbursed(total);
                }
            } catch (err) {
                console.error('Failed to fetch bonus data', err);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, []);

    return (
        <div className="space-y-8 font-['Inter'] text-slate-200">
            <PageHeader
                title="Bonus Program"
                subtitle="Employee-wise Total Bonus Distribution (All Time)"
                backButton={true}
                actions={
                    <div className="flex items-center gap-2 px-4 py-2 bg-purple-500/10 border border-purple-500/20 rounded-full">
                        <Icons.Zap className="w-4 h-4 text-purple-400" />
                        <span className="text-sm font-bold text-purple-400">Total: ₹{totalDisbursed.toLocaleString()}</span>
                    </div>
                }
            />

            <GlassCard className="p-0 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-white dark:bg-dark-card/5 text-slate-400 font-bold uppercase tracking-wider text-xs border-b border-white/5">
                            <tr>
                                <th className="p-4 pl-6">Employee</th>
                                <th className="p-4">Department</th>
                                <th className="p-4 text-right pr-6">Total Bonus Received</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                            {loading ? (
                                <tr>
                                    <td colSpan={3} className="p-8 text-center text-slate-500 dark:text-dark-muted animate-pulse">
                                        Loading bonus records...
                                    </td>
                                </tr>
                            ) : employees.length === 0 ? (
                                <tr>
                                    <td colSpan={3} className="p-8 text-center text-slate-500 dark:text-dark-muted italic">
                                        No bonus records found.
                                    </td>
                                </tr>
                            ) : (
                                employees.map((emp) => (
                                    <tr key={emp.employeeId} className="hover:bg-white/5 transition-colors group">
                                        <td className="p-4 pl-6">
                                            <div className="flex items-center gap-3">
                                                <MagnifyingAvatar
                                                    src={emp.profile_picture}
                                                    alt={emp.employeeName}
                                                    fallback={emp.employeeName?.charAt(0)}
                                                    size={32}
                                                />
                                                <span className="font-bold text-white group-hover:text-purple-300 transition-colors">
                                                    {emp.employeeName}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="p-4 text-slate-400">
                                            {emp.department || '-'}
                                        </td>
                                        <td className="p-4 pr-6 text-right">
                                            <span className="font-bold text-emerald-400 text-base">
                                                ₹{emp.totalBonus.toLocaleString()}
                                            </span>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </GlassCard>
        </div>
    );
};

export default BonusProgramPage;
