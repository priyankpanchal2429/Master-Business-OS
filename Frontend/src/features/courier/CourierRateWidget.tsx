import React, { useState } from 'react';
import {
    Package,
    Copy,
    Check,
    AlertCircle,
    Settings as SettingsIcon,
    CheckCircle2,
    RefreshCw,
} from 'lucide-react';
import { checkCourierRate, CourierRateResult } from './courier.service';
import { CourierSettingsModal } from './CourierSettingsModal';
import { useToast } from '../../components/ui/Toast';

export const CourierRateWidget: React.FC = () => {
    const { showToast } = useToast();

    // Inputs
    const [pincode, setPincode] = useState('');
    const [weight, setWeight] = useState('');
    const [loading, setLoading] = useState(false);

    // Results & State
    const [result, setResult] = useState<CourierRateResult | null>(null);
    const [isPaid, setIsPaid] = useState(false);
    const [showSettings, setShowSettings] = useState(false);

    const handleCheckRate = async (e: React.FormEvent) => {
        e.preventDefault();

        const cleanPin = pincode.trim();
        const weightNum = parseFloat(weight.trim());

        if (cleanPin.length !== 6) {
            showToast('Please enter a valid 6-digit pincode', 'error');
            return;
        }

        if (isNaN(weightNum) || weightNum <= 0) {
            showToast('Please enter valid parcel weight', 'error');
            return;
        }

        setLoading(true);
        setIsPaid(false);
        try {
            const data = await checkCourierRate(cleanPin, weightNum);
            setResult(data);
        } catch (err: any) {
            showToast(err.message || 'Failed to check rate', 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleCopyAmount = () => {
        if (!result || result.total === undefined) return;
        const textToCopy = `₹${result.total}`;
        navigator.clipboard.writeText(textToCopy);
        showToast(`Copied ${textToCopy} to clipboard`, 'success');
    };

    const handleReset = () => {
        setPincode('');
        setWeight('');
        setResult(null);
        setIsPaid(false);
    };

    return (
        <>
            <div className="bg-zinc-950 text-white rounded-3xl p-6 border border-zinc-800/80 shadow-2xl flex flex-col justify-between h-full transition-all">
                {/* Header */}
                <div>
                    <div className="flex items-center justify-between pb-4 mb-4 border-b border-zinc-800/80">
                        <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-amber-400">
                                <Package className="w-4 h-4 stroke-[2]" />
                            </div>
                            <div>
                                <h3 className="text-base font-bold tracking-tight text-white">Courier Rate</h3>
                                <p className="text-[11px] font-medium text-zinc-400">Shree Tirupati Courier</p>
                            </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                            {result && (
                                <button
                                    type="button"
                                    onClick={handleReset}
                                    className="w-8 h-8 rounded-full bg-zinc-900/80 border border-zinc-800 hover:bg-zinc-800 text-zinc-400 hover:text-white flex items-center justify-center transition-colors"
                                    title="Reset calculator"
                                >
                                    <RefreshCw className="w-3.5 h-3.5" />
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => setShowSettings(true)}
                                className="w-8 h-8 rounded-full bg-zinc-900/80 border border-zinc-800 hover:bg-zinc-800 text-zinc-400 hover:text-white flex items-center justify-center transition-colors"
                                title="Rate Settings"
                            >
                                <SettingsIcon className="w-3.5 h-3.5" />
                            </button>
                        </div>
                    </div>

                    {/* Simple Form: Pincode & Weight */}
                    <form onSubmit={handleCheckRate} className="space-y-3">
                        <div className="grid grid-cols-2 gap-2.5">
                            <div>
                                <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                                    Customer Pincode
                                </label>
                                <input
                                    type="text"
                                    inputMode="numeric"
                                    maxLength={6}
                                    value={pincode}
                                    onChange={e => setPincode(e.target.value.replace(/\D/g, ''))}
                                    placeholder="Enter pincode"
                                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-sm font-semibold text-white placeholder:text-zinc-600 outline-none focus:border-amber-400 transition-colors"
                                    disabled={loading}
                                />
                            </div>

                            <div>
                                <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                                    Weight (kg)
                                </label>
                                <input
                                    type="number"
                                    step="0.1"
                                    min="0.1"
                                    value={weight}
                                    onChange={e => setWeight(e.target.value)}
                                    placeholder="Enter weight"
                                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-sm font-semibold text-white placeholder:text-zinc-600 outline-none focus:border-amber-400 transition-colors"
                                    disabled={loading}
                                />
                            </div>
                        </div>

                        {/* Primary Button */}
                        <button
                            type="submit"
                            disabled={loading || pincode.length !== 6 || !weight}
                            className="w-full py-2.5 bg-amber-400 hover:bg-amber-500 text-zinc-950 font-black rounded-xl text-xs uppercase tracking-wider transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-sm flex items-center justify-center gap-2"
                        >
                            {loading ? (
                                <div className="w-4 h-4 border-2 border-zinc-950/30 border-t-zinc-950 rounded-full animate-spin" />
                            ) : (
                                'Check Rate'
                            )}
                        </button>
                    </form>
                </div>

                {/* Compact Results Section */}
                <div className="mt-4 pt-3 border-t border-zinc-800/80">
                    {!result ? (
                        <div className="py-4 text-center">
                            <p className="text-xs text-zinc-500 font-medium">
                                Enter customer pincode & weight to verify availability and estimated rate.
                            </p>
                        </div>
                    ) : result.serviceable ? (
                        <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-3.5 space-y-3">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-bold text-white tracking-tight">
                                    {result.courierName || 'Shree Tirupati Courier'}
                                </span>
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[11px] font-bold">
                                    <CheckCircle2 className="w-3 h-3" /> Available
                                </span>
                            </div>

                            {/* Key specs */}
                            <div className="grid grid-cols-2 gap-y-1 text-xs text-zinc-400 border-y border-zinc-800/80 py-2">
                                <div>
                                    <span className="text-zinc-500">Pincode: </span>
                                    <span className="text-zinc-200 font-bold">{result.pincode}</span>
                                </div>
                                <div>
                                    <span className="text-zinc-500">Nearest Office: </span>
                                    <span className="text-zinc-200 font-bold">{result.nearestOffice || 'Bardoli'}</span>
                                </div>
                                <div>
                                    <span className="text-zinc-500">Weight: </span>
                                    <span className="text-zinc-200 font-bold">{result.weightKg} kg</span>
                                </div>
                                <div>
                                    <span className="text-zinc-500">Courier Rate: </span>
                                    <span className="text-amber-400 font-bold">₹{result.rate}</span>
                                </div>
                            </div>

                            {/* Total & Payment Action */}
                            <div className="flex items-center justify-between pt-1">
                                <div>
                                    <span className="text-[11px] text-zinc-400 block font-medium">Customer Total</span>
                                    <span className="text-lg font-black text-white tracking-tight">
                                        ₹{result.total}
                                    </span>
                                </div>

                                <div className="flex items-center gap-2">
                                    {/* Copy Amount */}
                                    <button
                                        type="button"
                                        onClick={handleCopyAmount}
                                        className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 hover:text-white rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5"
                                        title="Copy amount to clipboard"
                                    >
                                        <Copy className="w-3 h-3 text-zinc-400" />
                                        <span>Copy Amount</span>
                                    </button>

                                    {/* Mark as Paid */}
                                    <button
                                        type="button"
                                        onClick={() => setIsPaid(!isPaid)}
                                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                                            isPaid
                                                ? 'bg-emerald-500 text-white shadow-sm'
                                                : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-200 hover:text-white'
                                        }`}
                                    >
                                        {isPaid ? (
                                            <>
                                                <span>Paid</span>
                                                <Check className="w-3.5 h-3.5 stroke-[3]" />
                                            </>
                                        ) : (
                                            <span>Mark as Paid</span>
                                        )}
                                    </button>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="bg-red-500/10 border border-red-500/20 rounded-2xl p-3.5 space-y-1">
                            <div className="flex items-center gap-1.5 text-red-400 font-bold text-xs">
                                <AlertCircle className="w-4 h-4 shrink-0" />
                                <span>Service Not Available</span>
                            </div>
                            <p className="text-xs text-zinc-400 pl-5">
                                Shree Tirupati Courier does not service this pincode.
                            </p>
                        </div>
                    )}
                </div>
            </div>

            {/* Admin Settings Modal */}
            <CourierSettingsModal
                isOpen={showSettings}
                onClose={() => setShowSettings(false)}
            />
        </>
    );
};
