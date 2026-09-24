import React, { useState } from 'react';
import {
    Copy,
    Check,
    AlertCircle,
    Settings as SettingsIcon,
    CheckCircle2,
    RefreshCw,
    MapPin,
    Scale,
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
            {/* Main Widget Card: Styled with Authentic Shree Tirupati Orange & Brand Glow */}
            <div className="bg-zinc-950 text-white rounded-3xl p-5 border border-orange-500/40 shadow-[0_8px_30px_rgba(242,101,34,0.14)] ring-1 ring-orange-500/20 flex flex-col justify-between h-full relative overflow-hidden transition-all hover:border-orange-500/60">
                {/* Top Brand Accent Line */}
                <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-orange-600 via-orange-500 to-amber-500" />

                {/* Header */}
                <div>
                    <div className="flex items-center justify-between pb-3.5 mb-3.5 border-b border-zinc-800/80">
                        {/* Shree Tirupati Brand Logo Badge */}
                        <div className="flex items-center gap-2.5">
                            {/* White TCS Emblem Pill matching official logo */}
                            <div className="w-10 h-8 rounded-lg bg-white p-1 flex items-center justify-center shadow-md shrink-0 border border-orange-200">
                                <span className="text-zinc-950 font-black italic text-[11px] tracking-tighter leading-none select-none">
                                    TCS
                                </span>
                            </div>

                            <div className="leading-tight">
                                <div className="flex items-baseline gap-1">
                                    <span className="text-[10px] font-bold text-orange-400 tracking-wider">Shree</span>
                                    <h3 className="text-[13px] font-black tracking-tight text-white uppercase">
                                        TIRUPATI
                                    </h3>
                                </div>
                                <p className="text-[10px] font-semibold text-zinc-400 tracking-wide uppercase">
                                    Courier Rate
                                </p>
                            </div>
                        </div>

                        {/* Top Action Icons */}
                        <div className="flex items-center gap-1">
                            {result && (
                                <button
                                    type="button"
                                    onClick={handleReset}
                                    className="w-7 h-7 rounded-full bg-zinc-900 border border-zinc-800 hover:border-orange-500/40 text-zinc-400 hover:text-white flex items-center justify-center transition-colors"
                                    title="Reset calculator"
                                >
                                    <RefreshCw className="w-3 h-3" />
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => setShowSettings(true)}
                                className="w-7 h-7 rounded-full bg-zinc-900 border border-zinc-800 hover:border-orange-500/40 text-zinc-400 hover:text-white flex items-center justify-center transition-colors"
                                title="Rate Settings"
                            >
                                <SettingsIcon className="w-3 h-3" />
                            </button>
                        </div>
                    </div>

                    {/* Simple Form: Pincode & Weight */}
                    <form onSubmit={handleCheckRate} className="space-y-3">
                        <div className="grid grid-cols-2 gap-2">
                            <div>
                                <label className="flex items-center gap-1 text-[10.5px] font-bold text-zinc-400 mb-1">
                                    <MapPin className="w-3 h-3 text-orange-400 shrink-0" />
                                    <span>Pincode</span>
                                </label>
                                <input
                                    type="text"
                                    inputMode="numeric"
                                    maxLength={6}
                                    value={pincode}
                                    onChange={e => setPincode(e.target.value.replace(/\D/g, ''))}
                                    placeholder="Enter pincode"
                                    className="w-full bg-zinc-900/90 border border-zinc-800 rounded-xl px-2.5 py-1.5 text-xs font-bold text-white placeholder:text-zinc-600 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500/30 transition-all"
                                    disabled={loading}
                                />
                            </div>

                            <div>
                                <label className="flex items-center gap-1 text-[10.5px] font-bold text-zinc-400 mb-1">
                                    <Scale className="w-3 h-3 text-orange-400 shrink-0" />
                                    <span>Weight (kg)</span>
                                </label>
                                <input
                                    type="number"
                                    step="0.1"
                                    min="0.1"
                                    value={weight}
                                    onChange={e => setWeight(e.target.value)}
                                    placeholder="Enter weight"
                                    className="w-full bg-zinc-900/90 border border-zinc-800 rounded-xl px-2.5 py-1.5 text-xs font-bold text-white placeholder:text-zinc-600 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500/30 transition-all"
                                    disabled={loading}
                                />
                            </div>
                        </div>

                        {/* Primary Button: Tirupati Orange */}
                        <button
                            type="submit"
                            disabled={loading || pincode.length !== 6 || !weight}
                            className="w-full py-2 bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white font-black rounded-xl text-xs uppercase tracking-wider transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-md shadow-orange-500/20 active:scale-[0.99] flex items-center justify-center gap-2"
                        >
                            {loading ? (
                                <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            ) : (
                                'Check Rate'
                            )}
                        </button>
                    </form>
                </div>

                {/* Compact Results Section */}
                <div className="mt-3 pt-3 border-t border-zinc-800/80">
                    {!result ? (
                        <div className="py-2.5 text-center">
                            <p className="text-[11px] text-zinc-500 font-medium leading-relaxed">
                                Enter customer pincode & weight for instant Tirupati rate.
                            </p>
                        </div>
                    ) : result.serviceable ? (
                        <div className="bg-gradient-to-br from-orange-950/30 via-zinc-900/90 to-zinc-950 border border-orange-500/30 rounded-2xl p-3 space-y-2.5">
                            {/* Service Status Header */}
                            <div className="flex items-center justify-between">
                                <span className="text-[11px] font-black text-white tracking-tight">
                                    {result.courierName || 'Shree Tirupati Courier'}
                                </span>
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 text-[10px] font-black">
                                    <CheckCircle2 className="w-2.5 h-2.5" /> Available
                                </span>
                            </div>

                            {/* Details Specs Table */}
                            <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[11px] border-y border-zinc-800/80 py-1.5">
                                <div>
                                    <span className="text-zinc-500">Pincode: </span>
                                    <span className="text-zinc-200 font-bold">{result.pincode}</span>
                                </div>
                                <div className="truncate">
                                    <span className="text-zinc-500">Office: </span>
                                    <span className="text-zinc-200 font-bold truncate" title={result.nearestOffice}>
                                        {result.nearestOffice || 'Bardoli'}
                                    </span>
                                </div>
                                <div>
                                    <span className="text-zinc-500">Weight: </span>
                                    <span className="text-zinc-200 font-bold">{result.weightKg} kg</span>
                                </div>
                                <div>
                                    <span className="text-zinc-500">Rate: </span>
                                    <span className="text-orange-400 font-bold">₹{result.rate}</span>
                                </div>
                            </div>

                            {/* Total & Action Buttons */}
                            <div className="flex items-center justify-between pt-0.5">
                                <div>
                                    <span className="text-[10px] text-zinc-400 block font-medium uppercase tracking-wider">
                                        Customer Total
                                    </span>
                                    <span className="text-base font-black text-orange-400 tracking-tight">
                                        ₹{result.total}
                                    </span>
                                </div>

                                <div className="flex items-center gap-1.5">
                                    {/* Copy Amount */}
                                    <button
                                        type="button"
                                        onClick={handleCopyAmount}
                                        className="px-2.5 py-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 hover:text-white rounded-lg text-[11px] font-bold transition-colors flex items-center gap-1"
                                        title="Copy amount to clipboard"
                                    >
                                        <Copy className="w-2.5 h-2.5 text-zinc-400" />
                                        <span>Copy</span>
                                    </button>

                                    {/* Mark as Paid */}
                                    <button
                                        type="button"
                                        onClick={() => setIsPaid(!isPaid)}
                                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1 ${
                                            isPaid
                                                ? 'bg-emerald-500 text-white shadow-xs'
                                                : 'bg-orange-500/15 text-orange-300 hover:bg-orange-500/25 border border-orange-500/30'
                                        }`}
                                    >
                                        {isPaid ? (
                                            <>
                                                <span>Paid</span>
                                                <Check className="w-3 h-3 stroke-[3]" />
                                            </>
                                        ) : (
                                            <span>Mark Paid</span>
                                        )}
                                    </button>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="bg-red-500/10 border border-red-500/20 rounded-2xl p-3 space-y-1">
                            <div className="flex items-center gap-1.5 text-red-400 font-bold text-xs">
                                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                <span>Service Not Available</span>
                            </div>
                            <p className="text-[11px] text-zinc-400 pl-5">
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
