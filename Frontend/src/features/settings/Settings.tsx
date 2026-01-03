import React from 'react';
import { Icons } from '../../components/Icons';
import { PageHeader } from '../../components/UI/PageHeader';
import { GlassCard } from '../../components/UI/GlassCard';

export const Settings: React.FC = () => {
    return (
        <div className="h-full flex flex-col gap-8">
            <PageHeader
                title="Settings"
                subtitle="Manage workspace preferences and account details."
                actions={
                    <button className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-3 rounded-full font-bold shadow-lg transition-all transform hover:scale-105 flex items-center gap-2">
                        <Icons.Tasks className="w-5 h-5" /> Save Changes
                    </button>
                }
            />

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Navigation / Sidebar (Visual Only for now) */}
                <GlassCard className="lg:col-span-1 h-fit">
                    <div className="p-2 space-y-1">
                        <button className="w-full flex items-center gap-3 px-4 py-3 bg-blue-50 text-blue-700 rounded-xl font-bold transition-colors">
                            <Icons.Users className="w-5 h-5" />
                            <span>General Profile</span>
                        </button>
                        <button className="w-full flex items-center gap-3 px-4 py-3 text-gray-500 hover:bg-gray-50 rounded-xl font-medium transition-colors">
                            <Icons.Rupee className="w-5 h-5" />
                            <span>Billing & Plans</span>
                        </button>
                        <button className="w-full flex items-center gap-3 px-4 py-3 text-gray-500 hover:bg-gray-50 rounded-xl font-medium transition-colors">
                            <Icons.Tasks className="w-5 h-5" />
                            <span>Notifications</span>
                        </button>
                        <button className="w-full flex items-center gap-3 px-4 py-3 text-gray-500 hover:bg-gray-50 rounded-xl font-medium transition-colors">
                            <Icons.Alert className="w-5 h-5" />
                            <span>Security</span>
                        </button>
                    </div>
                </GlassCard>

                {/* Main Content */}
                <GlassCard className="lg:col-span-2">
                    <div className="p-8 border-b border-gray-100">
                        <h3 className="text-xl font-black text-gray-900 flex items-center gap-2">
                            Organization Profile
                        </h3>
                        <p className="text-gray-500 mt-1">Update your company details and primary contact info.</p>
                    </div>

                    <form className="p-8 space-y-8">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Company Name</label>
                                <input
                                    type="text"
                                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 font-bold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                                    defaultValue="Master Business Inc."
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Tax ID / GSTIN</label>
                                <input
                                    type="text"
                                    className="w-full bg-gray-100 border border-gray-200 rounded-xl px-4 py-3 text-gray-500 font-medium cursor-not-allowed"
                                    defaultValue="GSTIN-PENDING-001"
                                    disabled
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Admin Email</label>
                            <div className="relative">
                                <input
                                    type="email"
                                    className="w-full bg-gray-100 border border-gray-200 rounded-xl px-4 py-3 text-gray-500 font-medium cursor-not-allowed pl-10"
                                    defaultValue="admin@master.com"
                                    disabled
                                />
                                <Icons.Users className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
                            </div>
                            <p className="text-xs text-blue-500 mt-2 font-medium cursor-pointer hover:underline">Contact support to change admin email.</p>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Regional Settings</label>
                            <select className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all">
                                <option>UTC (Coordinated Universal Time)</option>
                                <option selected>IST (Indian Standard Time)</option>
                                <option>EST (Eastern Standard Time)</option>
                            </select>
                        </div>

                        <div className="pt-6 flex justify-end gap-4 border-t border-gray-100">
                            <button type="button" className="px-6 py-3 rounded-xl font-bold text-gray-500 hover:bg-gray-100 transition-colors">Discard</button>
                            <button type="button" className="px-8 py-3 rounded-xl font-bold bg-gray-900 text-white hover:bg-black shadow-lg shadow-gray-200 transition-all transform hover:scale-105">Update Profile</button>
                        </div>
                    </form>
                </GlassCard>
            </div>
        </div>
    );
};
