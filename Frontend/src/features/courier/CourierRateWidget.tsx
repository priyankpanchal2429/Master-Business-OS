import React, { useState, useEffect, useRef } from 'react';
import {
    Copy,
    Check,
    RotateCcw,
    Settings as SettingsIcon,
    MapPin,
    Scale,
    Phone,
    Building2,
    ChevronDown,
    ChevronUp,
    MessageCircle,
    AlertCircle,
    Send,
    X,
} from 'lucide-react';
import {
    checkCourierRate,
    getNearestCourierOffice,
    CourierRateResult,
    CourierOfficeDetails,
} from './courier.service';
import {
    formatWhatsAppQuote,
    sanitizeIndianMobile,
    buildWhatsAppUrl,
    getBranchShortName,
} from './courier.utils';
import { CourierSettingsModal } from './CourierSettingsModal';
import { useToast } from '../../components/ui/Toast';

export const CourierRateWidget: React.FC = () => {
    const { showToast } = useToast();

    // Inputs
    const [pincode, setPincode] = useState('');
    const [weight, setWeight] = useState('');

    // Nearest Branch State (Independent of weight)
    const [branch, setBranch] = useState<CourierOfficeDetails | null>(null);
    const [availableOffices, setAvailableOffices] = useState<CourierOfficeDetails[]>([]);
    const [branchLoading, setBranchLoading] = useState(false);
    const [branchSearched, setBranchSearched] = useState(false);
    const [showAddress, setShowAddress] = useState(false);

    // Price / Calculation State (Updates only when weight or pincode changes)
    const [rateResult, setRateResult] = useState<CourierRateResult | null>(null);
    const [priceLoading, setPriceLoading] = useState(false);

    // WhatsApp & Action feedback states
    const [showPhonePrompt, setShowPhonePrompt] = useState(false);
    const [customerPhone, setCustomerPhone] = useState('');
    const [copiedRate, setCopiedRate] = useState(false);
    const [copiedQuote, setCopiedQuote] = useState(false);
    const [showSettings, setShowSettings] = useState(false);

    // Refs
    const priceDebounceTimer = useRef<NodeJS.Timeout | null>(null);
    const phoneInputRef = useRef<HTMLInputElement>(null);

    // Auto-focus phone input when prompt opens
    useEffect(() => {
        if (showPhonePrompt) {
            setTimeout(() => {
                phoneInputRef.current?.focus();
            }, 50);
        }
    }, [showPhonePrompt]);

    // 1. PINCODE EFFECT: Instant Nearest Branch Lookup (No weight needed)
    useEffect(() => {
        const cleanPin = pincode.trim();

        if (cleanPin.length === 6) {
            setBranchLoading(true);
            setBranchSearched(true);

            getNearestCourierOffice(cleanPin)
                .then(res => {
                    const primary = res.office;
                    const list = res.offices && res.offices.length > 0 ? res.offices : (primary ? [primary] : []);
                    setBranch(primary);
                    setAvailableOffices(list);
                })
                .catch(() => {
                    setBranch(null);
                    setAvailableOffices([]);
                })
                .finally(() => {
                    setBranchLoading(false);
                });
        } else {
            setBranch(null);
            setAvailableOffices([]);
            setBranchLoading(false);
            setBranchSearched(false);
            setRateResult(null);
            setShowAddress(false);
            setShowPhonePrompt(false);
        }
    }, [pincode]);

    // 2. WEIGHT EFFECT: Price Update Only (Does NOT touch or reload the branch)
    useEffect(() => {
        if (priceDebounceTimer.current) clearTimeout(priceDebounceTimer.current);

        const cleanPin = pincode.trim();
        const weightNum = parseFloat(weight.trim());

        if (cleanPin.length === 6 && !isNaN(weightNum) && weightNum > 0) {
            priceDebounceTimer.current = setTimeout(async () => {
                setPriceLoading(true);
                try {
                    const data = await checkCourierRate(cleanPin, weightNum);
                    setRateResult(data);
                    // Sync available offices if not yet populated
                    if (data.offices && data.offices.length > 0) {
                        setAvailableOffices(prev => (prev.length > 0 ? prev : data.offices!));
                        setBranch(prev => prev || data.officeDetails || data.offices![0]);
                    }
                } catch (err: any) {
                    setRateResult(null);
                    showToast(err.message || 'Failed to calculate rate', 'error');
                } finally {
                    setPriceLoading(false);
                }
            }, 250);
        } else {
            setRateResult(null);
            setShowPhonePrompt(false);
        }

        return () => {
            if (priceDebounceTimer.current) clearTimeout(priceDebounceTimer.current);
        };
    }, [pincode, weight]);

    // Copy Raw Price (e.g. ₹180)
    const handleCopyAmount = () => {
        if (!rateResult || rateResult.total === undefined) return;
        const text = `₹${rateResult.total}`;
        navigator.clipboard.writeText(text);
        setCopiedRate(true);
        showToast(`Copied ${text}`, 'success');
        setTimeout(() => setCopiedRate(false), 2000);
    };

    // Send WhatsApp quote (with optional specific mobile or directly to chat chooser)
    const handleSendWhatsApp = (mobileInput?: string) => {
        if (!rateResult) return;

        const quoteText = formatWhatsAppQuote({
            rateResult,
            branch,
            availableOffices,
            weight,
        });

        let targetPhone = '';
        if (mobileInput && mobileInput.trim()) {
            const validation = sanitizeIndianMobile(mobileInput);
            if (!validation.valid) {
                showToast(validation.error || 'Please enter a valid 10-digit mobile number', 'error');
                return;
            }
            targetPhone = validation.formatted;
        }

        const waUrl = buildWhatsAppUrl(targetPhone, quoteText);

        // Always copy full quote text to clipboard as well so the user has it ready
        navigator.clipboard.writeText(quoteText).catch(() => {});

        // Open WhatsApp in new tab
        window.open(waUrl, '_blank', 'noopener,noreferrer');

        showToast(
            targetPhone ? 'WhatsApp opened & quotation copied!' : 'WhatsApp opened with quotation!',
            'success'
        );
        setShowPhonePrompt(false);
        setCustomerPhone('');
    };

    // Copy Quote Text Only without opening WhatsApp
    const handleCopyQuoteOnly = () => {
        if (!rateResult) return;
        const quoteText = formatWhatsAppQuote({
            rateResult,
            branch,
            availableOffices,
            weight,
        });
        navigator.clipboard.writeText(quoteText);
        setCopiedQuote(true);
        showToast('Quotation copied to clipboard!', 'success');
        setTimeout(() => setCopiedQuote(false), 2000);
        setShowPhonePrompt(false);
    };

    // Clear All
    const handleReset = () => {
        setPincode('');
        setWeight('');
        setBranch(null);
        setAvailableOffices([]);
        setRateResult(null);
        setShowAddress(false);
        setShowPhonePrompt(false);
        setCustomerPhone('');
    };

    return (
        <>
            {/* Main Widget: Vibrant Tirupati Orange Card */}
            <div className="bg-gradient-to-br from-[#f26522] via-[#ea580c] to-[#c2410c] text-white rounded-3xl p-5 border border-orange-400/40 shadow-xl shadow-orange-500/25 flex flex-col justify-between h-full relative overflow-hidden transition-all">
                {/* Ambient glow */}
                <div className="absolute top-0 right-0 w-44 h-44 bg-amber-300/20 rounded-full blur-3xl pointer-events-none" />

                <div className="relative z-10 flex flex-col gap-3">
                    {/* 1. Header Bar */}
                    <div className="flex items-center justify-between pb-3 border-b border-white/20">
                        <div className="flex items-center gap-2.5">
                            <img
                                src="/tirupati-courier-icon.png"
                                alt="Tirupati Icon"
                                className="w-9 h-9 rounded-xl object-contain shadow-md shrink-0 border border-white/30 bg-white/10 p-0.5 select-none"
                            />
                            <div>
                                <h3 className="text-xs font-black uppercase tracking-wider text-white leading-none">
                                    Rate Calculator
                                </h3>
                                <div className="flex items-center gap-1.5 mt-1 text-[10px] font-bold text-orange-100">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                    <span>Origin: Bardoli (Gujarat)</span>
                                </div>
                            </div>
                        </div>

                        {/* Top Actions */}
                        <div className="flex items-center gap-1.5">
                            {(pincode || weight || rateResult) && (
                                <button
                                    type="button"
                                    onClick={handleReset}
                                    className="w-7 h-7 rounded-xl bg-black/25 hover:bg-black/45 text-white/90 hover:text-white flex items-center justify-center transition-all"
                                    title="Reset"
                                >
                                    <RotateCcw className="w-3.5 h-3.5" />
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => setShowSettings(true)}
                                className="w-7 h-7 rounded-xl bg-black/25 hover:bg-black/45 text-white/90 hover:text-white flex items-center justify-center transition-all"
                                title="Rates & GST Settings"
                            >
                                <SettingsIcon className="w-3.5 h-3.5" />
                            </button>
                        </div>
                    </div>

                    {/* 2. Manual Inputs: Pincode & Weight */}
                    <div className="grid grid-cols-2 gap-2.5">
                        {/* Pincode Field */}
                        <div>
                            <label className="flex items-center gap-1 text-[11px] font-black uppercase tracking-wider text-orange-100 mb-1">
                                <MapPin className="w-3 h-3 text-amber-200" />
                                <span>Pincode</span>
                            </label>
                            <div className="relative">
                                <input
                                    type="text"
                                    inputMode="numeric"
                                    maxLength={6}
                                    value={pincode}
                                    onChange={e => setPincode(e.target.value.replace(/\D/g, ''))}
                                    placeholder="6 digits..."
                                    className="w-full h-11 bg-white text-zinc-950 placeholder:text-zinc-400 font-black rounded-2xl px-3 text-sm shadow-sm outline-none focus:ring-2 focus:ring-zinc-950 transition-all"
                                />
                                {branchLoading && (
                                    <div className="absolute right-3 top-1/2 -translate-y-1/2">
                                        <div className="w-3.5 h-3.5 border-2 border-orange-500/40 border-t-orange-500 rounded-full animate-spin" />
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Manual Weight Field */}
                        <div>
                            <label className="flex items-center gap-1 text-[11px] font-black uppercase tracking-wider text-orange-100 mb-1">
                                <Scale className="w-3 h-3 text-amber-200" />
                                <span>Weight (kg)</span>
                            </label>
                            <div className="relative">
                                <input
                                    type="number"
                                    step="any"
                                    min="0.1"
                                    value={weight}
                                    onChange={e => setWeight(e.target.value)}
                                    placeholder="e.g. 1.5"
                                    className="w-full h-11 bg-white text-zinc-950 placeholder:text-zinc-400 font-black rounded-2xl px-3 text-sm shadow-sm outline-none focus:ring-2 focus:ring-zinc-950 transition-all"
                                />
                                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-400 pointer-events-none">
                                    kg
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* 3. AMOUNT SECTION (Moved UP: Directly Below Inputs) */}
                    <div>
                        {priceLoading ? (
                            <div className="bg-black/30 backdrop-blur-md rounded-2xl p-3.5 flex items-center justify-center gap-2 border border-white/15">
                                <div className="w-4 h-4 border-2 border-white/40 border-t-amber-300 rounded-full animate-spin" />
                                <span className="text-xs font-bold text-white">Updating price...</span>
                            </div>
                        ) : rateResult && rateResult.serviceable ? (
                            <div className="bg-black/40 backdrop-blur-md rounded-2xl p-3.5 border border-white/20 space-y-2.5 shadow-xl">
                                {/* Hero Pricing Display & Action Buttons */}
                                <div className="flex items-start justify-between gap-2">
                                    <div>
                                        <span className="text-[10px] uppercase font-black tracking-wider text-orange-200 block">
                                            Total Customer Fare
                                        </span>
                                        <div className="flex items-baseline gap-1 mt-0.5">
                                            <span className="text-3xl font-black text-amber-300 tracking-tight leading-none">
                                                ₹{rateResult.total ?? rateResult.rate ?? 0}
                                            </span>
                                            <span className="text-[10.5px] font-bold text-white/80">
                                                (incl. {rateResult.gstPercent ?? 18}% GST)
                                            </span>
                                        </div>
                                    </div>

                                    {/* Action Buttons: Copy ₹ & WhatsApp Quote */}
                                    <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
                                        <button
                                            type="button"
                                            onClick={handleCopyAmount}
                                            className="h-8 px-2.5 bg-white/20 hover:bg-white/30 text-white rounded-xl text-xs font-black transition-all flex items-center gap-1 border border-white/10"
                                            title="Copy Price Only"
                                        >
                                            {copiedRate ? (
                                                <Check className="w-3.5 h-3.5 text-emerald-300 stroke-[3]" />
                                            ) : (
                                                <Copy className="w-3.5 h-3.5" />
                                            )}
                                            <span>₹</span>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => setShowPhonePrompt(!showPhonePrompt)}
                                            className={`h-8 px-2.5 text-white rounded-xl text-xs font-black transition-all flex items-center gap-1 shadow-sm ${
                                                showPhonePrompt
                                                    ? 'bg-emerald-600 ring-2 ring-emerald-300/50'
                                                    : 'bg-emerald-500 hover:bg-emerald-600 active:scale-95'
                                            }`}
                                            title="Share Quote on WhatsApp"
                                        >
                                            <MessageCircle className="w-3.5 h-3.5 fill-current" />
                                            <span>Quote</span>
                                        </button>
                                    </div>
                                </div>

                                {/* Inline WhatsApp Phone Prompt */}
                                {showPhonePrompt && (
                                    <div className="bg-black/50 rounded-xl p-2.5 border border-emerald-400/40 space-y-2 animate-in fade-in zoom-in-95 duration-150">
                                        <div className="flex items-center justify-between text-[11px] font-bold text-emerald-300">
                                            <span className="flex items-center gap-1">
                                                <MessageCircle className="w-3 h-3 fill-current" />
                                                Send Quote via WhatsApp
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setShowPhonePrompt(false);
                                                    setCustomerPhone('');
                                                }}
                                                className="text-white/60 hover:text-white p-0.5 rounded transition-colors"
                                                title="Close prompt"
                                            >
                                                <X className="w-3.5 h-3.5" />
                                            </button>
                                        </div>

                                        <div className="flex items-center gap-1.5">
                                            <div className="relative flex-1">
                                                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] font-bold text-zinc-400 select-none">
                                                    +91
                                                </span>
                                                <input
                                                    ref={phoneInputRef}
                                                    type="tel"
                                                    inputMode="numeric"
                                                    maxLength={10}
                                                    value={customerPhone}
                                                    onChange={e =>
                                                        setCustomerPhone(e.target.value.replace(/\D/g, '').slice(0, 10))
                                                    }
                                                    onKeyDown={e => {
                                                        if (e.key === 'Enter') handleSendWhatsApp(customerPhone);
                                                        if (e.key === 'Escape') setShowPhonePrompt(false);
                                                    }}
                                                    placeholder="10-digit mobile..."
                                                    className="w-full h-8 bg-white text-zinc-950 text-xs font-bold pl-9 pr-2 rounded-lg outline-none focus:ring-2 focus:ring-emerald-400 placeholder:text-zinc-400"
                                                />
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => handleSendWhatsApp(customerPhone)}
                                                disabled={customerPhone.length < 10}
                                                className="h-8 px-2.5 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-white rounded-lg text-xs font-black flex items-center gap-1 transition-all shrink-0 shadow-sm"
                                                title="Send to Mobile Number"
                                            >
                                                <span>Send</span>
                                                <Send className="w-3 h-3" />
                                            </button>
                                        </div>

                                        {/* Direct Options: Select Contact or Copy Quote Text */}
                                        <div className="flex items-center justify-between pt-1 border-t border-white/10 text-[10.5px]">
                                            <button
                                                type="button"
                                                onClick={() => handleSendWhatsApp('')}
                                                className="text-emerald-200 hover:text-white font-semibold transition-colors flex items-center gap-0.5"
                                                title="Open WhatsApp directly to choose any contact"
                                            >
                                                <span>Pick contact in WhatsApp ↗</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={handleCopyQuoteOnly}
                                                className="text-orange-200 hover:text-white font-semibold transition-colors flex items-center gap-1"
                                                title="Copy quote text to clipboard only"
                                            >
                                                {copiedQuote ? (
                                                    <Check className="w-3 h-3 text-emerald-300 stroke-[3]" />
                                                ) : (
                                                    <Copy className="w-3 h-3" />
                                                )}
                                                <span>Copy Text</span>
                                            </button>
                                        </div>
                                    </div>
                                )}

                                {/* Crisp Breakdown Pills */}
                                <div className="grid grid-cols-3 gap-1 pt-1 border-t border-white/15 text-[10.5px]">
                                    <div className="bg-black/30 rounded-lg p-1.5 text-center">
                                        <span className="text-orange-200/80 block text-[9.5px]">Zone</span>
                                        <span className="text-white font-black truncate block">{rateResult.zone || 'Gujarat'}</span>
                                    </div>
                                    <div className="bg-black/30 rounded-lg p-1.5 text-center">
                                        <span className="text-orange-200/80 block text-[9.5px]">Billed Wt</span>
                                        <span className="text-white font-black block">
                                            {rateResult.chargeableWeightKg ?? rateResult.actualWeightKg ?? weight} kg
                                        </span>
                                    </div>
                                    <div className="bg-black/30 rounded-lg p-1.5 text-center">
                                        <span className="text-orange-200/80 block text-[9.5px]">Base</span>
                                        <span className="text-amber-200 font-black block">₹{rateResult.rate}</span>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="bg-black/20 rounded-2xl p-2.5 border border-white/10 text-center">
                                <p className="text-xs font-medium text-orange-100/80">
                                    {pincode.length === 6 && (!weight || parseFloat(weight) <= 0)
                                        ? 'Enter weight above to calculate live fare.'
                                        : 'Enter 6-digit pincode & weight to calculate.'}
                                </p>
                            </div>
                        )}
                    </div>
                </div>

                {/* 4. BRANCH DETAILS SECTION (Anchored to the BOTTOM of the card) */}
                <div className="mt-3 relative z-10 flex-1 flex flex-col justify-end">
                    {branchLoading ? (
                        <div className="bg-black/25 backdrop-blur-xs rounded-2xl p-2.5 flex items-center justify-center gap-2 border border-white/10 text-xs font-semibold text-white/90">
                            <div className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                            <span>Locating Tirupati delivery branches...</span>
                        </div>
                    ) : branch ? (
                        <div className="space-y-2">
                            {/* Multi-Branch Selector Chips (Shown when multiple branches service this pincode) */}
                            {availableOffices.length > 1 && (
                                <div className="space-y-1">
                                    <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-orange-100">
                                        <span className="flex items-center gap-1">
                                            <MapPin className="w-3 h-3 text-amber-300" />
                                            <span>{availableOffices.length} Delivery Branches ({pincode})</span>
                                        </span>
                                        <span className="text-[9.5px] text-white/70 font-semibold lowercase">
                                            tap to switch
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                                        {availableOffices.map((off) => {
                                            const isSelected = branch.officeName === off.officeName;
                                            const shortLabel = getBranchShortName(off.officeName, off.city);
                                            return (
                                                <button
                                                    key={off.officeName}
                                                    type="button"
                                                    onClick={() => {
                                                        setBranch(off);
                                                        setShowAddress(false);
                                                    }}
                                                    className={`px-2.5 py-1 rounded-xl text-xs font-black transition-all shrink-0 border flex items-center gap-1.5 shadow-sm ${
                                                        isSelected
                                                            ? 'bg-white text-orange-600 border-white shadow-md scale-[1.02] ring-2 ring-white/40'
                                                            : 'bg-black/35 hover:bg-black/50 text-orange-100 hover:text-white border-white/15'
                                                    }`}
                                                    title={off.officeName}
                                                >
                                                    {isSelected && (
                                                        <span className="w-1.5 h-1.5 rounded-full bg-orange-600 animate-pulse" />
                                                    )}
                                                    <span>{shortLabel}</span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}

                            {/* Active Branch Card */}
                            <div className="bg-black/35 backdrop-blur-md rounded-2xl p-2.5 border border-white/20 space-y-1.5 shadow-md">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-1.5 min-w-0">
                                        <Building2 className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                                        <span className="font-black text-white text-xs truncate">
                                            {branch.officeName}
                                        </span>
                                        <span className="text-orange-200/90 text-[10.5px] font-bold shrink-0">
                                            ({branch.officePincode})
                                        </span>
                                    </div>

                                    <div className="flex items-center gap-1.5 shrink-0 ml-1">
                                        {(branch.mobile || branch.phone) && (
                                            <a
                                                href={`tel:${(branch.mobile || branch.phone || '').replace(/[^0-9+]/g, '')}`}
                                                className="px-2 py-0.5 bg-emerald-500/90 hover:bg-emerald-500 text-white rounded-lg text-[10.5px] font-black flex items-center gap-1 transition-all"
                                                title="Call Branch"
                                            >
                                                <Phone className="w-2.5 h-2.5" />
                                                <span>Call</span>
                                            </a>
                                        )}
                                        {branch.address && (
                                            <button
                                                type="button"
                                                onClick={() => setShowAddress(!showAddress)}
                                                className="p-1 hover:bg-white/20 text-orange-200 hover:text-white rounded-lg transition-colors"
                                                title="View Address"
                                            >
                                                {showAddress ? (
                                                    <ChevronUp className="w-3 h-3" />
                                                ) : (
                                                    <ChevronDown className="w-3 h-3" />
                                                )}
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {/* Delivery Areas preview if available */}
                                {branch.deliveryAreas && branch.deliveryAreas.length > 0 && (
                                    <div className="text-[10px] text-amber-200 font-semibold truncate pt-0.5 border-t border-white/10">
                                        Areas: {branch.deliveryAreas.join(' • ')}
                                    </div>
                                )}

                                {/* Collapsible Address Details */}
                                {showAddress && branch.address && (
                                    <div className="p-2 bg-black/45 rounded-xl text-[10.5px] text-white/95 border border-white/10 space-y-1 animate-in fade-in duration-150">
                                        <p className="leading-snug">{branch.address}</p>
                                        {branch.agencyName && (
                                            <p className="text-orange-200 text-[10px]">
                                                Agency: {branch.agencyName}
                                            </p>
                                        )}
                                        {(branch.mobile || branch.phone) && (
                                            <p className="text-amber-300 font-bold pt-0.5">
                                                Phone: {branch.mobile || branch.phone}
                                            </p>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    ) : branchSearched && !branchLoading ? (
                        <div className="bg-black/35 rounded-2xl p-2.5 border border-red-500/40 flex items-center gap-2">
                            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                            <span className="text-[11px] font-bold text-orange-100">
                                No direct Tirupati branch for PIN {pincode}.
                            </span>
                        </div>
                    ) : null}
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

