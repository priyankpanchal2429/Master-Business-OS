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
            {/* Main Widget Card: Prime Tirupati Orange Color Theme */}
            <div className="bg-gradient-to-br from-[#f26522] via-[#ea580c] to-[#c2410c] text-white rounded-3xl p-5 border border-orange-400/40 shadow-xl shadow-orange-500/25 flex flex-col justify-between h-full relative overflow-hidden transition-all">
                {/* Subtle top ambient glow */}
                <div className="absolute top-0 right-0 w-36 h-36 bg-amber-400/20 rounded-full blur-2xl pointer-events-none" />

                {/* Header */}
                <div className="relative z-10">
                    <div className="flex items-start justify-between pb-3.5 mb-3.5 border-b border-white/20">
                        {/* Shree Tirupati Brand Logo Badge & Headline */}
                        <div className="flex items-center gap-3">
                            {/* White TCS Emblem Badge matching official logo */}
                            <div className="w-12 h-10 rounded-xl bg-white p-1 flex items-center justify-center shadow-md shrink-0 border border-white/40">
                                <span className="text-zinc-950 font-black italic text-xs tracking-tighter leading-none select-none">
                                    TCS
                                </span>
                            </div>

                            <div className="leading-tight">
                                <span className="text-[11px] font-black uppercase tracking-widest text-orange-100 block">
                                    Shree
                                </span>
                                <h3 className="text-2xl sm:text-[25px] font-black tracking-tight text-white uppercase leading-none drop-shadow-md">
                                    TIRUPATI
                                </h3>
                                <p className="text-[11px] font-black uppercase tracking-wider text-amber-300 block mt-0.5">
                                    Courier Rate
                                </p>
                            </div>
                        </div>

                        {/* Top Action Icons */}
                        <div className="flex items-center gap-1.5 pt-0.5">
                            {result && (
                                <button
                                    type="button"
                                    onClick={handleReset}
                                    className="w-7 h-7 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center transition-colors"
                                    title="Reset calculator"
                                >
                                    <RefreshCw className="w-3 h-3" />
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => setShowSettings(true)}
                                className="w-7 h-7 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center transition-colors"
                                title="Rate Settings"
                            >
                                <SettingsIcon className="w-3 h-3" />
                            </button>
                        </div>
                    </div>

                    {/* Simple Form: Pincode & Weight */}
                    <form onSubmit={handleCheckRate} className="space-y-3.5">
                        <div className="grid grid-cols-2 gap-2.5">
                            <div>
                                <label className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-white mb-1.5 drop-shadow-xs">
                                    <MapPin className="w-3.5 h-3.5 text-orange-200 shrink-0" />
                                    <span>Pincode</span>
                                </label>
                                <input
                                    type="text"
                                    inputMode="numeric"
                                    maxLength={6}
                                    value={pincode}
                                    onChange={e => setPincode(e.target.value.replace(/\D/g, ''))}
                                    placeholder="Enter pincode"
                                    className="w-full h-11 bg-white text-zinc-950 placeholder:text-zinc-400 placeholder:font-normal font-black rounded-2xl px-3.5 text-base shadow-md outline-none focus:ring-2 focus:ring-zinc-950 transition-all"
                                    disabled={loading}
                                />
                            </div>

                            <div>
                                <label className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-white mb-1.5 drop-shadow-xs">
                                    <Scale className="w-3.5 h-3.5 text-orange-200 shrink-0" />
                                    <span>Weight (kg)</span>
                                </label>
                                <input
                                    type="number"
                                    step="0.1"
                                    min="0.1"
                                    value={weight}
                                    onChange={e => setWeight(e.target.value)}
                                    placeholder="e.g. 2.5"
                                    className="w-full h-11 bg-white text-zinc-950 placeholder:text-zinc-400 placeholder:font-normal font-black rounded-2xl px-3.5 text-base shadow-md outline-none focus:ring-2 focus:ring-zinc-950 transition-all"
                                    disabled={loading}
                                />
                            </div>
                        </div>

                        {/* Primary Button: Solid Obsidian Black for Maximum Contrast on Orange */}
                        <button
                            type="submit"
                            disabled={loading || pincode.length !== 6 || !weight}
                            className="w-full h-11 bg-zinc-950 hover:bg-zinc-900 text-white font-black rounded-2xl text-xs sm:text-sm uppercase tracking-wider transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-md hover:shadow-xl active:scale-[0.99] flex items-center justify-center gap-2"
                        >
                            {loading ? (
                                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            ) : (
                                'Check Rate'
                            )}
                        </button>
                    </form>
                </div>

                {/* Compact Results Section */}
                <div className="mt-3.5 pt-3.5 border-t border-white/20 relative z-10">
                    {!result ? (
                        <div className="py-2.5 text-center">
                            <p className="text-xs text-orange-100 font-bold leading-relaxed drop-shadow-xs">
                                Enter customer pincode & weight for instant Tirupati rate.
                            </p>
                        </div>
                    ) : result.serviceable ? (
                        <div className="bg-black/30 backdrop-blur-md border border-white/20 rounded-2xl p-3.5 space-y-2.5 text-white shadow-inner">
                            {/* Service Status Header */}
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-black tracking-tight text-white uppercase">
                                    {result.courierName || 'Shree Tirupati Courier'}
                                </span>
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500 text-white text-[11px] font-black shadow-xs">
                                    <CheckCircle2 className="w-3 h-3" /> Available
                                </span>
                            </div>

                            {/* Details Specs Table */}
                            <div className="grid grid-cols-2 gap-x-2 gap-y-1.5 text-xs sm:text-[13px] border-y border-white/15 py-2 text-orange-100 font-bold">
                                <div>
                                    <span className="text-orange-200/80 font-medium">Pincode: </span>
                                    <span className="text-white font-black">{result.pincode}</span>
                                </div>
                                <div className="truncate">
                                    <span className="text-orange-200/80 font-medium">Office: </span>
                                    <span className="text-white font-black truncate" title={result.nearestOffice}>
                                        {result.nearestOffice || 'Bardoli'}
                                    </span>
                                </div>
                                <div>
                                    <span className="text-orange-200/80 font-medium">Weight: </span>
                                    <span className="text-white font-black">{result.weightKg} kg</span>
                                </div>
                                <div>
                                    <span className="text-orange-200/80 font-medium">Rate: </span>
                                    <span className="text-amber-300 font-black">₹{result.rate}</span>
                                </div>
                            </div>

                            {/* Total & Action Buttons */}
                            <div className="flex items-center justify-between pt-1">
                                <div>
                                    <span className="text-[10px] sm:text-[11px] text-orange-200 block font-bold uppercase tracking-wider">
                                        Customer Total
                                    </span>
                                    <span className="text-2xl font-black text-amber-300 tracking-tight drop-shadow-sm leading-none mt-0.5 block">
                                        ₹{result.total}
                                    </span>
                                </div>

                                <div className="flex items-center gap-2">
                                    {/* Copy Amount */}
                                    <button
                                        type="button"
                                        onClick={handleCopyAmount}
                                        className="px-3 py-1.5 bg-white/20 hover:bg-white/30 text-white rounded-xl text-xs font-black transition-colors flex items-center gap-1.5"
                                        title="Copy amount to clipboard"
                                    >
                                        <Copy className="w-3 h-3 text-white" />
                                        <span>Copy</span>
                                    </button>

                                    {/* Mark as Paid */}
                                    <button
                                        type="button"
                                        onClick={() => setIsPaid(!isPaid)}
                                        className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 ${
                                            isPaid
                                                ? 'bg-emerald-500 text-white shadow-xs'
                                                : 'bg-zinc-950/80 hover:bg-zinc-950 text-white border border-white/20'
                                        }`}
                                    >
                                        {isPaid ? (
                                            <>
                                                <span>Paid</span>
                                                <Check className="w-3.5 h-3.5 stroke-[3]" />
                                            </>
                                        ) : (
                                            <span>Mark Paid</span>
                                        )}
                                    </button>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="bg-black/35 border border-white/20 rounded-2xl p-3.5 space-y-1 text-white">
                            <div className="flex items-center gap-1.5 text-amber-200 font-black text-xs">
                                <AlertCircle className="w-4 h-4 shrink-0" />
                                <span>Service Not Available</span>
                            </div>
                            <p className="text-xs text-orange-100/90 pl-5 font-medium">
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
