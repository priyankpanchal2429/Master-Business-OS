import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Icons } from '../../components/Icons';
import { PageHeader } from '../../components/ui/PageHeader';
import { Calendar } from 'lucide-react';
import { BusinessYearSettingsTab } from './BusinessYearSettingsTab';
import { useToast } from '../../components/ui/Toast';

export const Settings: React.FC = () => {
    const [searchParams] = useSearchParams();
    const { showToast } = useToast();

    // Basic state for navigation tabs
    const [activeTab, setActiveTab] = React.useState(() => searchParams.get('tab') || 'profile');

    useEffect(() => {
        const tabParam = searchParams.get('tab');
        if (tabParam) {
            setActiveTab(tabParam);
        }
    }, [searchParams]);

    // Form State
    const [companyName, setCompanyName] = useState(() => localStorage.getItem('settings_org_name') || 'RAJESH ENGINEERING');
    const [taxId, setTaxId] = useState(() => localStorage.getItem('settings_tax_id') || 'GSTIN-PENDING-001');
    const [region, setRegion] = useState(() => localStorage.getItem('settings_region') || 'IST (Indian Standard Time)');

    // Notifications State
    const [emailAlerts, setEmailAlerts] = useState(() => localStorage.getItem('settings_email_alerts') !== 'false');
    const [browserAlerts, setBrowserAlerts] = useState(() => localStorage.getItem('settings_browser_alerts') !== 'false');

    // Security State
    const [twoFactor, setTwoFactor] = useState(() => localStorage.getItem('settings_2fa') === 'true');

    // Password State (Temporary)
    const [currentPass, setCurrentPass] = useState('');
    const [newPass, setNewPass] = useState('');
    const [confirmPass, setConfirmPass] = useState('');

    const handleSave = (e: any) => {
        e.preventDefault();

        // Persist to LocalStorage
        localStorage.setItem('settings_org_name', companyName);
        localStorage.setItem('settings_tax_id', taxId);
        localStorage.setItem('settings_region', region);

        localStorage.setItem('settings_email_alerts', String(emailAlerts));
        localStorage.setItem('settings_browser_alerts', String(browserAlerts));
        localStorage.setItem('settings_2fa', String(twoFactor));

        // Feedback
        showToast('Settings updated successfully!', 'success');

        // Clear sensitive fields
        setCurrentPass('');
        setNewPass('');
        setConfirmPass('');
    };

    const handlePasswordUpdate = (e: React.FormEvent) => {
        e.preventDefault();
        if (newPass !== confirmPass) {
            showToast("New passwords do not match", "error");
            return;
        }
        if (newPass.length < 6) {
            showToast("Password must be at least 6 characters", "error");
            return;
        }
        showToast("Password updated successfully", "success");
        setCurrentPass('');
        setNewPass('');
        setConfirmPass('');
    };

    return (
        <div className="h-full flex flex-col gap-8">
            <PageHeader
                title="Settings"
                subtitle="Manage workspace preferences and account details."
                backButton={true}
                actions={
                    activeTab !== 'business-years' ? (
                        <button
                            onClick={handleSave}
                            className="bg-slate-900 hover:bg-slate-800 text-white px-8 py-3 rounded-xl font-bold shadow-sm transition-all flex items-center gap-2 active:scale-95"
                        >
                            <Icons.Tasks className="w-5 h-5" /> Save Changes
                        </button>
                    ) : null
                }
            />

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Navigation / Sidebar */}
                <div className="lg:col-span-1 h-fit bg-white dark:bg-dark-card rounded-3xl shadow-sm border border-slate-200 dark:border-dark-border p-2">
                    <div className="space-y-1">
                        <button
                            onClick={() => setActiveTab('profile')}
                            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold transition-colors ${activeTab === 'profile'
                                ? 'bg-blue-50 text-blue-600 border border-blue-100'
                                : 'text-slate-500 dark:text-dark-muted hover:bg-slate-50 dark:hover:bg-dark-hover hover:text-slate-900'
                                }`}
                        >
                            <Icons.Users className="w-5 h-5" />
                            <span>General Profile</span>
                        </button>
                        <button
                            onClick={() => setActiveTab('billing')}
                            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold transition-colors ${activeTab === 'billing'
                                ? 'bg-blue-50 text-blue-600 border border-blue-100'
                                : 'text-slate-500 dark:text-dark-muted hover:bg-slate-50 dark:hover:bg-dark-hover hover:text-slate-900'
                                }`}
                        >
                            <Icons.Rupee className="w-5 h-5" />
                            <span>Billing & Plans</span>
                        </button>
                        <button
                            onClick={() => setActiveTab('notifications')}
                            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold transition-colors ${activeTab === 'notifications'
                                ? 'bg-blue-50 text-blue-600 border border-blue-100'
                                : 'text-slate-500 dark:text-dark-muted hover:bg-slate-50 dark:hover:bg-dark-hover hover:text-slate-900'
                                }`}
                        >
                            <Icons.Tasks className="w-5 h-5" />
                            <span>Notifications</span>
                        </button>
                        <button
                            onClick={() => setActiveTab('security')}
                            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold transition-colors ${activeTab === 'security'
                                ? 'bg-blue-50 text-blue-600 border border-blue-100'
                                : 'text-slate-500 dark:text-dark-muted hover:bg-slate-50 dark:hover:bg-dark-hover hover:text-slate-900'
                                }`}
                        >
                            <Icons.Alert className="w-5 h-5" />
                            <span>Security</span>
                        </button>
                        <button
                            onClick={() => setActiveTab('business-years')}
                            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold transition-colors ${activeTab === 'business-years'
                                ? 'bg-blue-50 text-blue-600 border border-blue-100'
                                : 'text-slate-500 dark:text-dark-muted hover:bg-slate-50 dark:hover:bg-dark-hover hover:text-slate-900'
                                }`}
                        >
                            <Calendar className="w-5 h-5" />
                            <span>Business Years</span>
                        </button>
                    </div>
                </div>

                {/* Main Content */}
                <div className="lg:col-span-2 bg-white dark:bg-dark-card rounded-3xl shadow-sm border border-slate-200 dark:border-dark-border overflow-hidden">
                    <div className="p-8 border-b border-slate-200 dark:border-dark-border">
                        <h3 className="text-xl font-black text-slate-900 dark:text-dark-text flex items-center gap-2">
                            {activeTab === 'profile' && 'Organization Profile'}
                            {activeTab === 'billing' && 'Billing & Plans'}
                            {activeTab === 'notifications' && 'Notification Preferences'}
                            {activeTab === 'security' && 'Security Settings'}
                            {activeTab === 'business-years' && 'Business Financial Years'}
                        </h3>
                        <p className="text-slate-500 dark:text-dark-muted mt-1">
                            {activeTab === 'profile' && 'Update your company details and primary contact info.'}
                            {activeTab === 'billing' && 'Manage your subscription and billing details.'}
                            {activeTab === 'notifications' && 'Choose what alerts you want to receive.'}
                            {activeTab === 'security' && 'Manage password and security preferences.'}
                            {activeTab === 'business-years' && 'Configure custom operating calendars, end dates, and annual shutdown periods.'}
                        </p>
                    </div>

                    {/* Rendering Content */}
                    {activeTab === 'profile' && (
                        <form className="p-8 space-y-8" onSubmit={handleSave}>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 dark:text-dark-muted uppercase mb-2">Company Name</label>
                                    <input
                                        type="text"
                                        className="w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl px-4 py-3 text-slate-900 dark:text-dark-text font-bold focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all shadow-sm"
                                        value={companyName}
                                        onChange={(e) => setCompanyName(e.target.value)}
                                        placeholder="Enter company name"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 dark:text-dark-muted uppercase mb-2">Tax ID / GSTIN</label>
                                    <input
                                        type="text"
                                        className="w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl px-4 py-3 text-slate-900 dark:text-dark-text font-bold focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all shadow-sm"
                                        value={taxId}
                                        onChange={(e) => setTaxId(e.target.value)}
                                        placeholder="Enter GSTIN / Tax ID"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-500 dark:text-dark-muted uppercase mb-2">Admin Email</label>
                                <div className="relative">
                                    <input
                                        type="email"
                                        className="w-full bg-slate-100 dark:bg-dark-hover border border-slate-200 dark:border-dark-border rounded-xl px-4 py-3 text-slate-500 dark:text-dark-muted font-medium cursor-not-allowed pl-10 shadow-sm"
                                        defaultValue="admin@master.com"
                                        disabled
                                    />
                                    <Icons.Users className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                                </div>
                                <p className="text-xs text-blue-600 mt-2 font-medium cursor-pointer hover:underline">Contact support to change admin email.</p>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-500 dark:text-dark-muted uppercase mb-2">Regional Settings</label>
                                <select
                                    className="w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl px-4 py-3 text-slate-900 dark:text-dark-text font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all shadow-sm"
                                    value={region}
                                    onChange={(e) => setRegion(e.target.value)}
                                >
                                    <option>UTC (Coordinated Universal Time)</option>
                                    <option>IST (Indian Standard Time)</option>
                                    <option>EST (Eastern Standard Time)</option>
                                </select>
                            </div>

                            <div className="pt-6 flex justify-end gap-4 border-t border-slate-200 dark:border-dark-border">
                                <button type="button" className="px-6 py-3 rounded-xl font-bold text-slate-500 dark:text-dark-muted hover:bg-slate-100 dark:hover:bg-dark-hover transition-colors active:scale-95">Discard</button>
                                <button type="submit" className="px-8 py-3 rounded-xl font-bold bg-slate-900 text-white hover:bg-slate-800 shadow-sm transition-all transform hover:scale-105 active:scale-95">Update Profile</button>
                            </div>
                        </form>
                    )}

                    {activeTab === 'billing' && (
                        <div className="p-8 space-y-8">
                            {/* Current Plan Card */}
                            <div className="bg-gradient-to-br from-blue-600 to-indigo-700 rounded-2xl p-8 relative overflow-hidden shadow-2xl shadow-blue-900/40">
                                <div className="absolute top-0 right-0 w-64 h-64 bg-white dark:bg-dark-card/10 rounded-full blur-3xl -mr-16 -mt-16"></div>
                                <div className="relative z-10 flex justify-between items-start">
                                    <div>
                                        <div className="text-blue-100 font-bold uppercase tracking-wider text-xs mb-2">Current Plan</div>
                                        <h2 className="text-3xl font-black text-white mb-4">Professional Plan</h2>
                                        <p className="text-blue-100/80 max-w-sm text-sm">You have access to all advanced features including payroll automation, unlimited employees, and priority support.</p>
                                    </div>
                                    <div className="bg-white dark:bg-dark-card/20 backdrop-blur-md px-4 py-2 rounded-lg border border-white/10">
                                        <span className="font-bold text-white">Active</span>
                                    </div>
                                </div>
                                <div className="mt-8 flex items-center gap-6">
                                    <div>
                                        <div className="text-blue-200 text-xs font-bold mb-1">Billing Cycle</div>
                                        <div className="text-white font-bold">Monthly</div>
                                    </div>
                                    <div>
                                        <div className="text-blue-200 text-xs font-bold mb-1">Next Payment</div>
                                        <div className="text-white font-bold">Feb 28, 2026</div>
                                    </div>
                                    <div className="flex-1 text-right">
                                        <div className="text-2xl font-black text-white">$29<span className="text-lg text-blue-200 font-medium">/mo</span></div>
                                    </div>
                                </div>
                            </div>

                            {/* Payment Method */}
                            <div>
                                <h4 className="text-lg font-bold text-slate-900 dark:text-dark-text mb-4">Payment Method</h4>
                                <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl shadow-sm">
                                    <div className="flex items-center gap-4">
                                        <div className="w-12 h-8 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded flex items-center justify-center">
                                            <div className="w-6 h-4 bg-blue-600/20 rounded-sm"></div> {/* Visa-ish */}
                                        </div>
                                        <div>
                                            <div className="font-bold text-slate-900 dark:text-dark-text">Visa ending in 4242</div>
                                            <div className="text-xs text-slate-500 dark:text-dark-muted">Expires 12/28</div>
                                        </div>
                                    </div>
                                    <button className="text-sm font-bold text-blue-600 hover:text-blue-500">Update</button>
                                </div>
                            </div>

                            <div className="pt-6 flex justify-end gap-4 border-t border-slate-200 dark:border-dark-border">
                                <button className="px-6 py-3 rounded-xl font-bold text-red-600 hover:bg-red-50 transition-colors">Cancel Subscription</button>
                                <button className="px-8 py-3 rounded-xl font-bold bg-slate-900 text-white hover:bg-slate-800 shadow-sm transition-all">Upgrade Plan</button>
                            </div>
                        </div>
                    )}

                    {activeTab === 'notifications' && (
                        <div className="p-8 space-y-8">
                            <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl shadow-sm">
                                <div className="flex items-center gap-4">
                                    <div className="p-3 rounded-full bg-blue-50 text-blue-600">
                                        <Icons.Users className="w-6 h-6" /> {/* Placeholder icon */}
                                    </div>
                                    <div>
                                        <h4 className="font-bold text-slate-900 dark:text-dark-text">Email Notifications</h4>
                                        <p className="text-sm text-slate-500 dark:text-dark-muted">Receive weekly summaries and important updates via email.</p>
                                    </div>
                                </div>
                                <label className="relative inline-flex items-center cursor-pointer">
                                    <input type="checkbox" className="sr-only peer" checked={emailAlerts} onChange={(e) => setEmailAlerts(e.target.checked)} />
                                    <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                                </label>
                            </div>

                            <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl shadow-sm">
                                <div className="flex items-center gap-4">
                                    <div className="p-3 rounded-full bg-emerald-50 text-emerald-600">
                                        <Icons.Grid className="w-6 h-6" />
                                    </div>
                                    <div>
                                        <h4 className="font-bold text-slate-900 dark:text-dark-text">Browser Notifications</h4>
                                        <p className="text-sm text-slate-500 dark:text-dark-muted">Get real-time alerts for task completions and warnings.</p>
                                    </div>
                                </div>
                                <label className="relative inline-flex items-center cursor-pointer">
                                    <input type="checkbox" className="sr-only peer" checked={browserAlerts} onChange={(e) => setBrowserAlerts(e.target.checked)} />
                                    <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
                                </label>
                            </div>

                            <div className="pt-6 flex justify-end gap-4 border-t border-slate-200 dark:border-dark-border">
                                <button onClick={handleSave} className="px-8 py-3 rounded-xl font-bold bg-slate-900 text-white hover:bg-slate-800 shadow-sm transition-all">Save Preferences</button>
                            </div>
                        </div>
                    )}

                    {activeTab === 'security' && (
                        <div className="p-8 space-y-8">
                            {/* Password Change */}
                            <form onSubmit={handlePasswordUpdate}>
                                <h4 className="text-lg font-bold text-slate-900 dark:text-dark-text mb-4">Change Password</h4>
                                <div className="grid grid-cols-1 gap-4 max-w-md">
                                    <input
                                        type="password"
                                        placeholder="Current Password"
                                        className="w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl px-4 py-3 text-slate-900 dark:text-dark-text focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 shadow-sm"
                                        value={currentPass}
                                        onChange={e => setCurrentPass(e.target.value)}
                                    />
                                    <input
                                        type="password"
                                        placeholder="New Password"
                                        className="w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl px-4 py-3 text-slate-900 dark:text-dark-text focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 shadow-sm"
                                        value={newPass}
                                        onChange={e => setNewPass(e.target.value)}
                                    />
                                    <input
                                        type="password"
                                        placeholder="Confirm New Password"
                                        className="w-full bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl px-4 py-3 text-slate-900 dark:text-dark-text focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 shadow-sm"
                                        value={confirmPass}
                                        onChange={e => setConfirmPass(e.target.value)}
                                    />
                                    <button type="submit" className="self-start px-6 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-bold text-sm shadow-sm">
                                        Update Password
                                    </button>
                                </div>
                            </form>

                            <div className="h-px bg-slate-200"></div>

                            {/* 2FA */}
                            <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border rounded-xl shadow-sm">
                                <div className="flex items-center gap-4">
                                    <div className="p-3 rounded-full bg-violet-50 text-violet-600">
                                        <Icons.Alert className="w-6 h-6" />
                                    </div>
                                    <div>
                                        <h4 className="font-bold text-slate-900 dark:text-dark-text">Two-Factor Authentication (2FA)</h4>
                                        <p className="text-sm text-slate-500 dark:text-dark-muted">Add an extra layer of security to your account.</p>
                                    </div>
                                </div>
                                <label className="relative inline-flex items-center cursor-pointer">
                                    <input type="checkbox" className="sr-only peer" checked={twoFactor} onChange={(e) => setTwoFactor(e.target.checked)} />
                                    <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-[#1C47C5]/25 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#1C47C5]"></div>
                                </label>
                            </div>

                            <div className="pt-6 flex justify-end gap-4 border-t border-slate-200 dark:border-dark-border">
                                <button onClick={handleSave} className="px-8 py-3 rounded-xl font-bold bg-[#1C47C5] text-white hover:bg-[#16389E] shadow-sm transition-all">Save Security Settings</button>
                            </div>
                        </div>
                    )}

                    {/* Business Years Tab */}
                    {activeTab === 'business-years' && (
                        <div className="p-8">
                            <BusinessYearSettingsTab />
                        </div>
                    )}

                </div>
            </div>
        </div>
    );
};
