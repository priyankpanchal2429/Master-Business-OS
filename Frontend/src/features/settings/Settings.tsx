import React from 'react';
import { Icons } from '../../components/Icons';
import { PageHeader } from '../../components/ui/PageHeader';
import { GlassCard } from '../../components/ui/GlassCard';

export const Settings: React.FC = () => {
    return (
        <div className="h-full flex flex-col gap-8">
            <PageHeader
                title="Settings"
                subtitle="Manage workspace preferences and account details."
                actions={
                    <button className="bg-blue-600 hover:bg-blue-500 text-white px-8 py-3 rounded-full font-bold shadow-lg shadow-blue-500/30 transition-all transform hover:scale-105 flex items-center gap-2 border border-blue-400/20">
                        <Icons.Tasks className="w-5 h-5" /> Save Changes
                    </button>
                }
            />

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Navigation / Sidebar (Visual Only for now) */}
                <GlassCard className="lg:col-span-1 h-fit !bg-[#151e32]/80 backdrop-blur-2xl !border-white/5">
                    <div className="p-2 space-y-1">
                        <button className="w-full flex items-center gap-3 px-4 py-3 bg-blue-500/10 text-blue-400 border border-blue-500/20 rounded-xl font-bold transition-colors shadow-sm shadow-blue-900/20">
                            <Icons.Users className="w-5 h-5" />
                            <span>General Profile</span>
                        </button>
                        <button className="w-full flex items-center gap-3 px-4 py-3 text-slate-400 hover:bg-white/5 rounded-xl font-medium transition-colors">
                            <Icons.Rupee className="w-5 h-5" />
                            <span>Billing & Plans</span>
                        </button>
                        <button className="w-full flex items-center gap-3 px-4 py-3 text-slate-400 hover:bg-white/5 rounded-xl font-medium transition-colors">
                            <Icons.Tasks className="w-5 h-5" />
                            <span>Notifications</span>
                        </button>
                        <button className="w-full flex items-center gap-3 px-4 py-3 text-slate-400 hover:bg-white/5 rounded-xl font-medium transition-colors">
                            <Icons.Alert className="w-5 h-5" />
                            <span>Security</span>
                        </button>
                    </div>
                </GlassCard>

                {/* Main Content */}
                <GlassCard className="lg:col-span-2 !bg-[#151e32]/80 backdrop-blur-2xl !border-white/5">
                    <div className="p-8 border-b border-white/5">
                        <h3 className="text-xl font-black text-white flex items-center gap-2">
                            Organization Profile
                        </h3>
                        <p className="text-slate-400 mt-1">Update your company details and primary contact info.</p>
                    </div>

                    <form className="p-8 space-y-8">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label className="block text-xs font-bold text-slate-400 uppercase mb-2">Company Name</label>
                                <input
                                    type="text"
                                    className="w-full bg-[#0f172a]/50 border border-white/10 rounded-xl px-4 py-3 text-white font-bold focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all"
                                    defaultValue="Master Business Inc."
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-400 uppercase mb-2">Tax ID / GSTIN</label>
                                <input
                                    type="text"
                                    className="w-full bg-white/5 border border-white/5 rounded-xl px-4 py-3 text-slate-500 font-medium cursor-not-allowed"
                                    defaultValue="GSTIN-PENDING-001"
                                    disabled
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-400 uppercase mb-2">Admin Email</label>
                            <div className="relative">
                                <input
                                    type="email"
                                    className="w-full bg-white/5 border border-white/5 rounded-xl px-4 py-3 text-slate-500 font-medium cursor-not-allowed pl-10"
                                    defaultValue="admin@master.com"
                                    disabled
                                />
                                <Icons.Users className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 w-4 h-4" />
                            </div>
                            <p className="text-xs text-blue-400 mt-2 font-medium cursor-pointer hover:underline">Contact support to change admin email.</p>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-400 uppercase mb-2">Regional Settings</label>
                            <select className="w-full bg-[#0f172a]/50 border border-white/10 rounded-xl px-4 py-3 text-white font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all">
                                <option>UTC (Coordinated Universal Time)</option>
                                <option selected>IST (Indian Standard Time)</option>
                                <option>EST (Eastern Standard Time)</option>
                            </select>
                        </div>

                        <div className="pt-6 flex justify-end gap-4 border-t border-white/5">
                            <button type="button" className="px-6 py-3 rounded-xl font-bold text-slate-400 hover:bg-white/5 transition-colors">Discard</button>
                            <button type="button" className="px-8 py-3 rounded-xl font-bold bg-white text-slate-900 hover:bg-slate-200 shadow-lg shadow-white/10 transition-all transform hover:scale-105">Update Profile</button>
                        </div>
                    </form>
                </GlassCard>
            </div>
        </div>
    );
};
