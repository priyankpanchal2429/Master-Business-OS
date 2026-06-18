import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Icons } from '../../components/Icons';
import { signup } from './auth.service';

interface ApiError {
    response?: {
        data?: {
            error?: string;
        };
    };
}

export const Signup: React.FC = () => {
    const navigate = useNavigate();
    // const { login: contextLogin } = useAuth(); // We might manually set state from response instead of re-login? 
    // Actually, contextLogin calls API. If signup auto-logs in via API, we just need to setContext.
    // Simplifying: Just let user login or use the token from signup if we refactor Context to accept pre-loaded token.
    // For MVP strict mode: Signup -> Redirect to Dashboard (if we use the token) or Login.
    // Let's implement auto-login logic inside context or just manually set localStorage and window refresh for simplicity 
    // OR calling contextLogin with inputs if we want flow.
    // Better: Signup returns token. We can inject it? AuthContext doesn't support injection yet.
    // Easier: Signup -> Redirect to Login with "Account created! Please sign in." message. 
    // Wait, requirement said "Auto-login recommended". 
    // I will stick to "Redirect to Login" for absolute safety/simplicity first, or attempt usage if easy.

    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError(null);

        try {
            const data = await signup({ name, email, password });
            if (data.success) {
                // Auto-Login Hack: manually save token and reload/redirect
                // Ideally AuthContext exposes a 'setSession' method.
                // For now, let's redirect to Login to be 100% safe on state mgmt.
                alert('Account created! Please sign in.');
                navigate('/login');
            }
        } catch (err: unknown) {
            const errorMsg = (err as ApiError).response?.data?.error || 'Signup failed';
            setError(errorMsg);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
            <div className="bg-white dark:bg-dark-card rounded-lg shadow-sm border border-gray-200 w-full max-w-md p-8">
                <div className="text-center mb-8">
                    <div className="inline-flex p-3 bg-blue-50 rounded-full text-blue-600 mb-4">
                        <Icons.Logo />
                    </div>
                    <h1 className="text-2xl font-bold text-gray-900">Create Account</h1>
                    <p className="text-gray-500 mt-2">Join Master Business OS</p>
                </div>

                {error && (
                    <div className="bg-red-50 text-red-700 p-3 rounded text-sm mb-6 flex items-center gap-2">
                        <Icons.Alert /> {error}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
                        <input className="w-full px-4 py-3 bg-white dark:bg-dark-card border border-gray-200 rounded-xl text-gray-900" required value={name} onChange={e => setName(e.target.value)} placeholder="John Doe" />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                        <input type="email" className="w-full px-4 py-3 bg-white dark:bg-dark-card border border-gray-200 rounded-xl text-gray-900" required value={email} onChange={e => setEmail(e.target.value)} placeholder="name@company.com" />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
                        <input type="password" className="w-full px-4 py-3 bg-white dark:bg-dark-card border border-gray-200 rounded-xl text-gray-900" required value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" minLength={6} />
                    </div>

                    <button disabled={loading} className="w-full py-3 px-4 rounded-xl shadow-lg border border-transparent shadow-blue-200 text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 transition-all">
                        {loading ? 'Creating Account...' : 'Sign Up'}
                    </button>
                </form>

                <div className="mt-6 text-center text-sm">
                    <span className="text-gray-500">Already have an account? </span>
                    <Link to="/login" className="font-bold text-blue-600 hover:text-blue-500">Sign in</Link>
                </div>
            </div>
        </div>
    );
};
