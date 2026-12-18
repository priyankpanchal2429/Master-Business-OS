import React, { useEffect, useMemo, useState } from 'react';
import { Icons } from '../../components/Icons';
import { QrCodeBox } from '../../components/ui/QrCodeBox';
import { useToast } from '../../components/ui/Toast';
import { applyThemePreference, getInitialDarkMode } from '../../utils/theme';
import { isIosSafariNotInstalled, isStandalonePwa } from './pushNotifications.service';

interface BeforeInstallPromptEvent extends Event {
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const detectInAppBrowser = (ua: string): boolean =>
    /FBAN|FBAV|Instagram|WhatsApp|Line\/|MicroMessenger|\bwv\b|GSA\//i.test(ua);

const detectIosDevice = (ua: string): boolean => {
    const touchMac = typeof navigator !== 'undefined' && navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
    return /iPad|iPhone|iPod/.test(ua) || touchMac;
};

/**
 * Ultra-simple, customer-style Home Screen install test page (/pwa-test).
 * Mobile view shows zero technical jargon — just 1 primary action (Android)
 * or 2 visual picture steps (iPhone). Desktop view shows the scannable QR card.
 */
export const FloorOrderPwaTestPage: React.FC = () => {
    const { showToast } = useToast();
    const [isDarkMode, setIsDarkMode] = useState(getInitialDarkMode);
    const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
    const [installing, setInstalling] = useState(false);
    const [installedThisSession, setInstalledThisSession] = useState(false);
    const [showManualHint, setShowManualHint] = useState(false);

    useEffect(() => {
        applyThemePreference(isDarkMode);
    }, [isDarkMode]);

    useEffect(() => {
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.register('/sw.js').catch(() => {});
        }

        const onBeforeInstall = (e: Event) => {
            e.preventDefault();
            setInstallPrompt(e as BeforeInstallPromptEvent);
        };
        const onInstalled = () => {
            setInstalledThisSession(true);
            setInstallPrompt(null);
            showToast('App saved to Home Screen', 'success');
        };

        window.addEventListener('beforeinstallprompt', onBeforeInstall);
        window.addEventListener('appinstalled', onInstalled);
        return () => {
            window.removeEventListener('beforeinstallprompt', onBeforeInstall);
            window.removeEventListener('appinstalled', onInstalled);
        };
    }, [showToast]);

    const env = useMemo(() => {
        if (typeof window === 'undefined' || typeof navigator === 'undefined') {
            return {
                isStandalone: false,
                isIos: false,
                isInApp: false,
                isHttpsSecure: true,
                qrUrl: 'https://master-business-os.vercel.app/pwa-test',
            };
        }
        const ua = navigator.userAgent || '';
        const host = window.location.hostname;
        const isLocal = host === 'localhost' || host === '127.0.0.1';
        const isHttpsSecure = window.location.protocol === 'https:' || isLocal;

        return {
            isStandalone: isStandalonePwa(),
            isIos: isIosSafariNotInstalled() || detectIosDevice(ua),
            isInApp: detectInAppBrowser(ua),
            isHttpsSecure,
            qrUrl: `${window.location.origin}/pwa-test`,
        };
    }, []);

    const handleAndroidInstall = async () => {
        if (!installPrompt) {
            setShowManualHint(true);
            return;
        }
        setInstalling(true);
        try {
            await installPrompt.prompt();
            const choice = await installPrompt.userChoice;
            if (choice.outcome === 'accepted') {
                setInstalledThisSession(true);
                showToast('Added to Home Screen', 'success');
            } else {
                setShowManualHint(true);
            }
            setInstallPrompt(null);
        } catch {
            setShowManualHint(true);
        } finally {
            setInstalling(false);
        }
    };

    const handleCopyLink = async () => {
        try {
            await navigator.clipboard.writeText(env.qrUrl);
            showToast('QR link copied', 'success');
        } catch {
            showToast('Could not copy link', 'warning');
        }
    };

    return (
        <div className="min-h-[100dvh] bg-white dark:bg-dark-bg md:bg-bg-app text-slate-900 dark:text-dark-text font-['DM_Sans',sans-serif] flex flex-col relative">
            {/* Subtle top-right Dark/Light toggle */}
            <button
                type="button"
                onClick={() => setIsDarkMode(prev => !prev)}
                aria-label={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                className="fixed top-4 right-4 z-20 w-10 h-10 rounded-full border border-slate-200 dark:border-dark-border bg-slate-50 dark:bg-dark-card text-slate-600 dark:text-slate-300 flex items-center justify-center shadow-2xs"
            >
                {isDarkMode ? <Icons.Sun className="w-4 h-4" /> : <Icons.Moon className="w-4 h-4" />}
            </button>

            {/* ================= MOBILE SCREEN (Dummy-Proof, Zero Clutter) ================= */}
            <main className="md:hidden flex-1 px-6 pt-12 pb-8 flex flex-col items-center justify-center text-center max-w-sm w-full mx-auto">
                {env.isStandalone || installedThisSession ? (
                    <>
                        <div className="w-20 h-20 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-5">
                            <Icons.Check className="w-10 h-10" />
                        </div>
                        <h1 className="text-[26px] font-extrabold tracking-tight leading-tight">
                            App Installed!
                        </h1>
                        <p className="mt-2.5 text-[15px] font-medium text-slate-500 dark:text-dark-muted leading-relaxed max-w-[280px]">
                            Rajesh Engineering is now saved on your phone Home Screen.
                        </p>
                    </>
                ) : env.isInApp ? (
                    <>
                        <div className="w-[74px] h-[74px] rounded-full bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-5">
                            <Icons.Globe className="w-9 h-9" />
                        </div>
                        <h1 className="text-[26px] font-extrabold tracking-tight leading-tight">
                            Open in Browser First
                        </h1>
                        <p className="mt-2.5 text-[15px] font-medium text-slate-500 dark:text-dark-muted leading-relaxed max-w-[280px]">
                            This app browser cannot save Home Screen icons. Open in Safari or Chrome:
                        </p>
                        <div className="w-full mt-6 rounded-2xl bg-slate-50 dark:bg-dark-card border border-slate-200 dark:border-dark-border p-4 flex items-center gap-3.5 text-left">
                            <span className="w-12 h-12 rounded-xl bg-white dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-primary dark:text-blue-400 font-extrabold text-xl flex items-center justify-center shrink-0">
                                ⋯
                            </span>
                            <div>
                                <p className="text-base font-extrabold leading-tight">
                                    Tap ⋯ at the corner
                                </p>
                                <p className="text-[13px] font-semibold text-slate-500 dark:text-dark-muted mt-0.5">
                                    Choose <b>Open in Safari</b> or <b>Chrome</b>
                                </p>
                            </div>
                        </div>
                    </>
                ) : env.isIos ? (
                    <>
                        <img
                            src="/pwa-icon-192.png"
                            alt="Rajesh Engineering"
                            className="w-[88px] h-[88px] rounded-[22px] shadow-lg shadow-blue-900/15 mb-5"
                        />
                        <h1 className="text-[26px] font-extrabold tracking-tight leading-tight">
                            Save to Home Screen
                        </h1>
                        <p className="mt-2 text-[15px] font-medium text-slate-500 dark:text-dark-muted leading-relaxed max-w-[270px]">
                            Tap these 2 buttons in Safari to save the app icon:
                        </p>

                        <div className="w-full mt-6 space-y-3 text-left">
                            <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-[#f4f7fe] dark:bg-dark-card border border-blue-200/70 dark:border-dark-border">
                                <span className="w-12 h-12 rounded-xl bg-white dark:bg-dark-bg border border-blue-200/80 dark:border-dark-border text-primary dark:text-blue-400 flex items-center justify-center shrink-0">
                                    <Icons.Share2 className="w-5 h-5" />
                                </span>
                                <div>
                                    <p className="text-base font-extrabold leading-tight">
                                        1. Tap Share at bottom
                                    </p>
                                    <p className="text-[13px] font-semibold text-slate-500 dark:text-dark-muted mt-0.5">
                                        Square icon with up-arrow
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-[#f4f7fe] dark:bg-dark-card border border-blue-200/70 dark:border-dark-border">
                                <span className="w-12 h-12 rounded-xl bg-white dark:bg-dark-bg border border-blue-200/80 dark:border-dark-border text-primary dark:text-blue-400 flex items-center justify-center shrink-0">
                                    <Icons.PlusSquare className="w-5 h-5" />
                                </span>
                                <div>
                                    <p className="text-base font-extrabold leading-tight">
                                        2. Add to Home Screen
                                    </p>
                                    <p className="text-[13px] font-semibold text-slate-500 dark:text-dark-muted mt-0.5">
                                        Scroll down slightly, tap Add
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div className="mt-6 inline-flex items-center gap-1.5 text-[13px] font-extrabold text-primary dark:text-blue-400">
                            <span>Tap Share right below</span>
                            <Icons.ArrowDown className="w-4 h-4" />
                        </div>
                    </>
                ) : (
                    <>
                        <img
                            src="/pwa-icon-192.png"
                            alt="Rajesh Engineering"
                            className="w-[88px] h-[88px] rounded-[22px] shadow-lg shadow-blue-900/15 mb-5"
                        />
                        <h1 className="text-[26px] font-extrabold tracking-tight leading-tight">
                            Rajesh Engineering
                        </h1>
                        <p className="mt-2 text-[15px] font-medium text-slate-500 dark:text-dark-muted leading-relaxed max-w-[270px]">
                            Tap the blue button below to save this app to your Home Screen.
                        </p>

                        <button
                            type="button"
                            disabled={installing}
                            onClick={() => void handleAndroidInstall()}
                            className="mt-7 w-full h-[60px] rounded-2xl bg-primary hover:bg-primary-hover text-white text-[18px] font-extrabold flex items-center justify-center gap-2.5 shadow-lg shadow-blue-900/25 active:scale-[0.98] transition-transform disabled:opacity-60"
                        >
                            <Icons.Download className="w-5 h-5" />
                            <span>{installing ? 'Installing...' : 'Install App'}</span>
                        </button>

                        {showManualHint ? (
                            <div className="w-full mt-5 rounded-2xl bg-[#f4f7fe] dark:bg-dark-card border border-blue-200/70 dark:border-dark-border p-4 text-left space-y-1">
                                <p className="text-sm font-extrabold text-slate-900 dark:text-dark-text">
                                    Tap ⋮ at top right → Install app
                                </p>
                                <p className="text-xs font-medium text-slate-500 dark:text-dark-muted leading-relaxed">
                                    {env.isHttpsSecure
                                        ? 'Your browser paused the instant popup — you can still add it in 2 taps from Chrome menu (⋮) → Install app / Add to Home screen.'
                                        : 'Testing over HTTP blocks instant install popups — scan on HTTPS Vercel to trigger the 1-tap Install popup.'}
                                </p>
                            </div>
                        ) : (
                            <p className="mt-4 text-xs font-semibold text-slate-400 dark:text-dark-muted">
                                No popup? Tap <b>⋮</b> at top right → <b>Install app</b>
                            </p>
                        )}
                    </>
                )}
            </main>

            {/* ================= DESKTOP / PRINTABLE QR SCREEN ================= */}
            <main className="hidden md:flex flex-1 items-center justify-center p-8">
                <div className="max-w-md w-full bg-white dark:bg-dark-card rounded-3xl border border-slate-200/80 dark:border-dark-border p-8 shadow-sm flex flex-col items-center text-center gap-5">
                    <div className="flex items-center gap-3">
                        <img
                            src="/pwa-icon-192.png"
                            alt="Rajesh Engineering"
                            className="w-12 h-12 rounded-2xl border border-slate-200 dark:border-dark-border"
                        />
                        <div className="text-left">
                            <h1 className="text-lg font-extrabold leading-tight">
                                Rajesh Engineering
                            </h1>
                            <p className="text-xs font-semibold text-slate-500 dark:text-dark-muted">
                                Phone Home Screen Install Test
                            </p>
                        </div>
                    </div>

                    <div className="relative p-5 rounded-2xl bg-white border border-slate-200">
                        <QrCodeBox
                            value={env.qrUrl}
                            size={200}
                            alt="QR code to open install test page on phone"
                            className="border-0! p-0! shadow-none!"
                        />
                    </div>

                    <p className="text-xs font-medium text-slate-500 dark:text-dark-muted max-w-xs leading-relaxed">
                        Scan with any Android or iPhone camera. Phones automatically see the clean 1-screen install page with zero clutter.
                    </p>

                    <div className="w-full space-y-2">
                        <div className="rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200/80 dark:border-dark-border px-3 py-2 text-[11px] font-mono text-slate-500 dark:text-slate-300 truncate">
                            {env.qrUrl}
                        </div>
                        <button
                            type="button"
                            onClick={() => void handleCopyLink()}
                            className="w-full h-10 rounded-xl border border-slate-200 dark:border-dark-border bg-slate-50 dark:bg-dark-bg hover:bg-slate-100 dark:hover:bg-dark-hover text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-1.5"
                        >
                            <Icons.Copy className="w-3.5 h-3.5" />
                            <span>Copy Test Link</span>
                        </button>
                    </div>
                </div>
            </main>
        </div>
    );
};
