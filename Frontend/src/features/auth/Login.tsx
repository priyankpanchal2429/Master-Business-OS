import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icons } from '../../components/Icons';
import useAuth from './useAuth'; // Hybrid import

export const Login: React.FC = () => {
    const { login } = useAuth(); // Stashed Logic
    const navigate = useNavigate();

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const emailRef = useRef<HTMLInputElement>(null);

    // UX Rule: Focus on mount
    useEffect(() => {
        emailRef.current?.focus();
    }, []);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError(null);

        try {
            await login(email, password); // Stashed Logic
            navigate('/dashboard');
        } catch (err: any) {
            setError(err.response?.data?.error || 'Invalid credentials.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 w-full max-w-md p-8">
                <div className="text-center mb-8">
                    <div className="inline-flex p-3 bg-blue-50 rounded-full text-blue-600 mb-4">
                        <Icons.Logo />
                    </div>
                    <h1 className="text-2xl font-bold text-gray-900">Master Business OS</h1>
                    <p className="text-gray-500 mt-2">Sign in to your workspace</p>
                </div>

                {error && (
                    <div className="bg-red-50 text-red-700 p-3 rounded text-sm mb-6 flex items-center gap-2">
                        <Icons.Alert /> {error}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-6">
                    <div className="form-group">
                        <label className="form-label">Email Address</label>
                        <input
                            ref={emailRef}
                            type="email"
                            required
                            className="form-input"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="name@company.com"
                        />
                    </div>

                    <div className="form-group">
                        <label className="form-label">Password</label>
                        <input
                            type="password"
                            required
                            className="form-input"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="••••••••"
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full btn btn-primary py-2.5 justify-center"
                    >
                        {loading ? 'Signing in...' : 'Sign In'}
                    </button>
                </form>
            </div>
        </div>
    );
};

export default Login;
