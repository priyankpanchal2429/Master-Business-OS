
import React, { useEffect, useState } from 'react';
import { GlassCard } from '../../components/ui/GlassCard';
import { Icons } from '../../components/Icons';
import api from '../../services/api';
import { useNavigate } from 'react-router-dom';

export const BonusProgramCard: React.FC = () => {
    const [amount, setAmount] = useState<number | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchBonus = async () => {
            try {
                const res = await api.get('/payroll/stats/bonus');
                if (res.data.success) {
                    setAmount(res.data.totalBonusAmount);
                }
            } catch (err) {
                console.error('Failed to fetch bonus stats', err);
                setAmount(0);
            } finally {
                setLoading(false);
            }
        };

        fetchBonus();
    }, []);

    const navigate = useNavigate();

    return (
        <div onClick={() => navigate('/payroll/bonus')} className="cursor-pointer h-full">
            <GlassCard className="p-5 flex flex-col justify-between relative overflow-hidden h-full min-h-[140px] hover:border-purple-500/50 transition-all group">
                {/* Background Gradient */}
                <div className="absolute top-0 right-0 w-32 h-32 bg-purple-500/10 blur-[50px] rounded-full pointer-events-none -mr-10 -mt-10 group-hover:bg-purple-500/20 transition-all"></div>

                <div className="flex items-center gap-3 z-10">
                    <div className="w-10 h-10 rounded-xl bg-purple-500/20 flex items-center justify-center shadow-lg shadow-purple-500/10">
                        <Icons.Zap className="w-5 h-5 text-purple-400" />
                    </div>
                    <div>
                        <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider">Bonus Program</h3>
                        <p className="text-[10px] text-purple-400 font-bold">Total Disbursed (All Time)</p>
                    </div>
                </div>

                <div className="mt-4 z-10">
                    {loading ? (
                        <div className="h-8 w-24 bg-white/10 animate-pulse rounded-lg"></div>
                    ) : (
                        <div className="flex items-baseline gap-1">
                            <span className="text-3xl font-black text-white tracking-tight">
                                ₹{amount?.toLocaleString('en-IN') || '0'}
                            </span>
                        </div>
                    )}
                </div>

                {/* Decorative */}
                <div className="absolute bottom-4 right-4 opacity-5 pointer-events-none">
                    <Icons.Zap className="w-16 h-16 text-white" />
                </div>
            </GlassCard>
        </div>
    );
};
