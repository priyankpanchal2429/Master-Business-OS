import React from 'react';

export const Settings: React.FC = () => {
    return (
        <div className="h-full flex flex-col gap-6">
            <div className="page-header">
                <div>
                    <h1 className="page-title">Settings</h1>
                    <p className="page-subtitle">Manage workspace preferences and account details.</p>
                </div>
                <button className="btn btn-primary">Save Changes</button>
            </div>

            <div className="card bg-white p-6 md:p-8">
                <h3 className="text-lg font-bold text-gray-900 mb-6 pb-2 border-b border-gray-100">
                    Organization Profile
                </h3>

                <form className="max-w-2xl space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="form-group">
                            <label className="form-label">Company Name</label>
                            <input type="text" className="form-input" defaultValue="Master Business Inc." />
                        </div>
                        <div className="form-group">
                            <label className="form-label">Tax ID / GSTIN</label>
                            <input type="text" className="form-input" defaultValue="pending" disabled />
                        </div>
                    </div>

                    <div className="form-group">
                        <label className="form-label">Admin Email</label>
                        <input type="email" className="form-input" defaultValue="admin@master.com" disabled />
                        <p className="text-xs text-gray-500 mt-1">Contact support to change admin email.</p>
                    </div>

                    <div className="form-group">
                        <label className="form-label">Timezone</label>
                        <select className="form-select">
                            <option>UTC (Coordinated Universal Time)</option>
                            <option selected>IST (Indian Standard Time)</option>
                            <option>EST (Eastern Standard Time)</option>
                        </select>
                    </div>

                    <div className="pt-4 flex items-center gap-4">
                        <button type="button" className="btn btn-secondary">Cancel</button>
                        <button type="button" className="btn btn-primary">Update Profile</button>
                    </div>
                </form>
            </div>
        </div>
    );
};
