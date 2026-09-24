import React, { useState, useEffect } from 'react';
import {
    Copy,
    Check,
    AlertCircle,
    Settings as SettingsIcon,
    CheckCircle2,
    RefreshCw,
    MapPin,
    Scale,
    Phone,
    Mail,
    Building2,
} from 'lucide-react';
import {
    checkCourierRate,
    getNearestCourierOffice,
    CourierRateResult,
    CourierOfficeDetails,
} from './courier.service';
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
    const [liveOffice, setLiveOffice] = useState<CourierOfficeDetails | null>(null);
    const [liveOfficeLoading, setLiveOfficeLoading] = useState(false);
    const [isPaid, setIsPaid] = useState(false);
    const [showSettings, setShowSettings] = useState(false);

    // Quick live nearest office lookup as user types 6-digit pincode
    useEffect(() => {
        const cleanPin = pincode.trim();
        if (cleanPin.length === 6) {
            setLiveOfficeLoading(true);
            getNearestCourierOffice(cleanPin)
                .then(office => setLiveOffice(office))
                .catch(() => setLiveOffice(null))
                .finally(() => setLiveOfficeLoading(false));
        } else {
            setLiveOffice(null);
        }
    }, [pincode]);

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
            if (data.officeDetails) {
                setLiveOffice(data.officeDetails);
            }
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
        setLiveOffice(null);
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
                        {/* New TCS Icon & Shree Tirupati Courier Heading */}
                        <div className="flex items-center gap-2.5">
                            <img
                                src="/tirupati-courier-icon.png"
                                alt="Shree Tirupati Courier Icon"
                                className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl object-contain shadow-md shrink-0 border border-white/30 select-none"
                            />
                            <div className="leading-tight">
                                <h3 className="text-base sm:text-lg font-black tracking-tight text-white uppercase drop-shadow-xs leading-tight">
                                    Shree Tirupati Courier
                                </h3>
                                <p className="text-[11px] sm:text-xs font-black uppercase tracking-wider text-white mt-0.5 drop-shadow-xs">
                                    Rate Calculator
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

                        {/* Live Nearest Office Pill (as soon as 6 digits entered) */}
                        {pincode.length === 6 && (
                            <div className="pt-0.5">
                                {liveOfficeLoading ? (
                                    <div className="text-[11px] text-white/80 flex items-center gap-1.5 font-medium">
                                        <div className="w-3 h-3 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                                        <span>Locating nearest Tirupati branch...</span>
                                    </div>
                                ) : liveOffice ? (
                                    <div className="bg-black/30 border border-white/25 rounded-xl px-3 py-1.5 text-[11px] flex items-center justify-between text-white backdrop-blur-xs">
                                        <div className="flex items-center gap-1.5 truncate">
                                            <Building2 className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                                            <span className="font-black text-amber-200 truncate">{liveOffice.officeName}</span>
                                            <span className="text-white/80 font-semibold">({liveOffice.officePincode})</span>
                                        </div>
                                        {(liveOffice.phone || liveOffice.mobile) && (
                                            <a
                                                href={`tel:${(liveOffice.mobile || liveOffice.phone || '').replace(/[^0-9+]/g, '')}`}
                                                className="text-emerald-300 hover:text-emerald-200 font-bold shrink-0 ml-2 hover:underline flex items-center gap-1 text-[10.5px]"
                                                title="Call branch"
                                            >
                                                <Phone className="w-2.5 h-2.5" />
                                                <span>{(liveOffice.mobile || liveOffice.phone || '').split('/')[0].trim()}</span>
                                            </a>
                                        )}
                                    </div>
                                ) : null}
                            </div>
                        )}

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
                                    <span className="text-orange-200/80 font-medium">Zone: </span>
                                    <span className="text-white font-black">{result.zone || 'Gujarat'}</span>
                                </div>
                                <div className="truncate">
                                    <span className="text-orange-200/80 font-medium">City/Hub: </span>
                                    <span className="text-white font-black truncate" title={`${result.city || result.nearestOffice} (${result.pincode})`}>
                                        {result.city || result.nearestOffice || result.pincode}
                                    </span>
                                </div>
                                <div>
                                    <span className="text-orange-200/80 font-medium">Weight: </span>
                                    <span className="text-white font-black">
                                        {result.actualWeightKg ?? result.weightKg} kg
                                        {result.chargeableWeightKg !== undefined && result.chargeableWeightKg !== (result.actualWeightKg ?? result.weightKg) && (
                                            <span className="text-[10.5px] text-amber-200 font-semibold ml-1">({result.chargeableWeightKg}kg)</span>
                                        )}
                                    </span>
                                </div>
                                <div>
                                    <span className="text-orange-200/80 font-medium">Base Rate: </span>
                                    <span className="text-white font-black">
                                        ₹{result.rate}
                                        {result.ratePerKg && (
                                            <span className="text-[10px] text-orange-200/80 font-normal ml-1">(₹{result.ratePerKg}/kg)</span>
                                        )}
                                    </span>
                                </div>
                                <div className="col-span-2 flex items-center justify-between pt-1 border-t border-white/10 text-xs">
                                    <span className="text-orange-200/90 font-medium">GST ({result.gstPercent ?? 18}%): </span>
                                    <span className="text-amber-300 font-black">+₹{result.gstAmount !== undefined ? result.gstAmount : Math.round((result.rate || 0) * 0.18 * 100) / 100}</span>
                                </div>
                            </div>

                            {/* Nearest Branch Office Card */}
                            {(result.officeDetails || liveOffice) && (() => {
                                const office = result.officeDetails || liveOffice;
                                if (!office) return null;
                                return (
                                    <div className="bg-black/40 border border-white/20 rounded-xl p-2.5 space-y-1.5 text-xs text-white">
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-1.5 font-black text-amber-300 uppercase tracking-wide">
                                                <Building2 className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                                                <span className="truncate">Nearest Branch: {office.officeName}</span>
                                            </div>
                                            <span className="bg-orange-500/80 text-white text-[10px] font-black px-2 py-0.5 rounded-md shrink-0 ml-1">
                                                PIN {office.officePincode}
                                            </span>
                                        </div>

                                        {office.agencyName && office.agencyName !== office.officeName && (
                                            <p className="text-[11px] text-orange-200 font-semibold leading-tight">
                                                Agency: {office.agencyName}
                                            </p>
                                        )}

                                        {office.address && (
                                            <div className="flex items-start justify-between gap-2 pt-0.5">
                                                <p className="text-[11px] text-white/90 leading-tight">
                                                    {office.address}
                                                </p>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        const fullInfo = `${office.officeName} (${office.officePincode})\n${office.address}\nPhone: ${office.phone || office.mobile || 'N/A'}`;
                                                        navigator.clipboard.writeText(fullInfo);
                                                        showToast('Office address copied', 'success');
                                                    }}
                                                    className="p-1 hover:bg-white/20 rounded text-orange-200 hover:text-white shrink-0 transition-colors"
                                                    title="Copy branch address"
                                                >
                                                    <Copy className="w-3 h-3" />
                                                </button>
                                            </div>
                                        )}

                                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 border-t border-white/10 text-[11px]">
                                            {(office.phone || office.mobile) && (
                                                <div className="flex items-center gap-1 text-orange-200">
                                                    <Phone className="w-3 h-3 text-emerald-400 shrink-0" />
                                                    <a
                                                        href={`tel:${(office.mobile || office.phone || '').replace(/[^0-9+]/g, '')}`}
                                                        className="text-white hover:text-amber-200 hover:underline font-bold"
                                                    >
                                                        {office.phone || office.mobile}
                                                    </a>
                                                </div>
                                            )}
                                            {office.email && (
                                                <div className="flex items-center gap-1 text-orange-200">
                                                    <Mail className="w-3 h-3 text-sky-400 shrink-0" />
                                                    <a
                                                        href={`mailto:${office.email}`}
                                                        className="text-white hover:text-amber-200 hover:underline truncate max-w-[170px]"
                                                    >
                                                        {office.email}
                                                    </a>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                );
                            })()}

                            {/* Total & Action Buttons */}
                            <div className="flex items-center justify-between pt-1">
                                <div>
                                    <span className="text-[10px] sm:text-[11px] text-orange-200 block font-bold uppercase tracking-wider">
                                        Customer Total (incl. GST)
                                    </span>
                                    <span className="text-2xl font-black text-amber-300 tracking-tight drop-shadow-sm leading-none mt-0.5 block">
                                        ₹{result.total !== undefined ? result.total : Math.round(((result.rate || 0) + (result.gstAmount || ((result.rate || 0) * 0.18))) * 100) / 100}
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
