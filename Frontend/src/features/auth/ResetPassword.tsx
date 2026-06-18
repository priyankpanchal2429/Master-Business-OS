import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { resetPassword } from './auth.service';

interface ApiError {
    response?: {
        data?: {
            error?: string;
        };
    };
}

export const ResetPassword: React.FC = () => {
    const [searchParams] = useSearchParams();
    const token = searchParams.get('token');
    const navigate = useNavigate();

    const [pass, setPass] = useState('');
    const [confirm, setConfirm] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (pass !== confirm) {
            setError("Passwords don't match");
            return;
        }
        if (!token) {
            setError("Invalid token");
            return;
        }

        setLoading(true);
        try {
            await resetPassword(token, pass);
            alert('Password reset successful! Please login.');
            navigate('/login');
        } catch (err: unknown) {
            const errorMsg = (err as ApiError).response?.data?.error || 'Failed to reset password';
            setError(errorMsg);
        } finally {
            setLoading(false);
        }
    };

    if (!token) return <div className="p-10 text-center text-red-500 font-bold">Invalid or missing reset token.</div>;

    return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
            <div className="bg-white dark:bg-dark-card rounded-lg shadow-sm border border-gray-200 w-full max-w-md p-8">
                <div className="text-center mb-6">
                    <h1 className="text-2xl font-bold text-gray-900">Set New Password</h1>
                </div>

                {error && <div className="bg-red-50 text-red-700 p-3 rounded text-sm mb-6">{error}</div>}

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">New Password</label>
                        <input type="password" required className="w-full px-4 py-3 bg-white dark:bg-dark-card border border-gray-200 rounded-xl" value={pass} onChange={e => setPass(e.target.value)} minLength={6} placeholder="••••••••" />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Confirm Password</label>
                        <input type="password" required className="w-full px-4 py-3 bg-white dark:bg-dark-card border border-gray-200 rounded-xl" value={confirm} onChange={e => setConfirm(e.target.value)} placeholder="••••••••" />
                    </div>
                    <button disabled={loading} className="w-full py-3 px-4 rounded-xl font-bold text-white bg-blue-600 hover:bg-blue-700 transition-all">
                        {loading ? 'Reseting...' : 'Reset Password'}
                    </button>
                </form>
            </div>
        </div>
    );
};
