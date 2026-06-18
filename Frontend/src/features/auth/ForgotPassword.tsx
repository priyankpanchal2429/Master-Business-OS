import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Icons } from '../../components/Icons';
import { forgotPassword } from './auth.service';

export const ForgotPassword: React.FC = () => {
    const [email, setEmail] = useState('');
    const [loading, setLoading] = useState(false);
    const [sent, setSent] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError(null);
        try {
            await forgotPassword(email);
            setSent(true);
        } catch {
            setError('Failed to process request. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
            <div className="bg-white dark:bg-dark-card rounded-lg shadow-sm border border-gray-200 w-full max-w-md p-8">
                <div className="text-center mb-6">
                    <h1 className="text-2xl font-bold text-gray-900">Reset Password</h1>
                    <p className="text-gray-500 mt-2">Enter your email to receive instructions.</p>
                </div>

                {sent ? (
                    <div className="text-center space-y-4 animate-in fade-in">
                        <div className="w-16 h-16 bg-green-50 text-green-500 rounded-full flex items-center justify-center mx-auto">
                            <Icons.Check className="w-8 h-8" />
                        </div>
                        <h3 className="font-bold text-gray-900">Check your email</h3>
                        <p className="text-gray-500 text-sm">We have sent a password reset link to <span className="font-medium text-gray-800">{email}</span></p>
                        <Link to="/login" className="block mt-6 font-bold text-blue-600 hover:underline">Back to Login</Link>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} className="space-y-6">
                        {error && <div className="text-red-600 text-sm bg-red-50 p-3 rounded">{error}</div>}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Email Address</label>
                            <input type="email" required className="w-full px-4 py-3 bg-white dark:bg-dark-card border border-gray-200 rounded-xl text-gray-900" value={email} onChange={e => setEmail(e.target.value)} placeholder="name@company.com" />
                        </div>
                        <button disabled={loading} className="w-full py-3 px-4 rounded-xl font-bold text-white bg-blue-600 hover:bg-blue-700 transition-all">
                            {loading ? 'Sending...' : 'Send Reset Link'}
                        </button>
                        <div className="text-center">
                            <Link to="/login" className="text-sm font-medium text-gray-500 hover:text-gray-900">Cancel</Link>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
};
