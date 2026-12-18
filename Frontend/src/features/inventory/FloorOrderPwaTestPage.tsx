import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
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
    /FBAN|FBAV|Instagram|WhatsApp|Line\/|MicroMessenger|wv\)/i.test(ua);

const detectAndroidDevice = (ua: string): boolean => /Android/i.test(ua);

/**
 * Public Floor Order PWA Install & QR Test Page (/pwa-test).
 * Lets admins scan a QR code from desktop and verify the real HTTPS PWA install flow
 * across Android Chrome, iOS Safari, and standalone Home Screen mode before adding setup tokens.
 */
export const FloorOrderPwaTestPage: React.FC = () => {
    const navigate = useNavigate();
    const { showToast } = useToast();
    const [isDarkMode, setIsDarkMode] = useState(getInitialDarkMode);
    const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
    const [installing, setInstalling] = useState(false);
    const [installedThisSession, setInstalledThisSession] = useState(false);

    useEffect(() => {
        applyThemePreference(isDarkMode);
    }, [isDarkMode]);

    useEffect(() => {
        const onBeforeInstall = (e: Event) => {
            e.preventDefault();
            setInstallPrompt(e as BeforeInstallPromptEvent);
        };
        const onInstalled = () => {
            setInstalledThisSession(true);
            setInstallPrompt(null);
            showToast('Floor Order installed to Home Screen', 'success');
        };
        window.addEventListener('beforeinstallprompt', onBeforeInstall);
        window.addEventListener('appinstalled', onInstalled);
        return () => {
            window.removeEventListener('beforeinstallprompt', onBeforeInstall);
            window.removeEventListener('appinstalled', onInstalled);
        };
    }, [showToast]);

    const platform = useMemo(() => {
        if (typeof window === 'undefined' || typeof navigator === 'undefined') {
            return {
                isStandalone: false,
                isIos: false,
                isAndroid: false,
                isInApp: false,
                isHttpsSecure: true,
                originUrl: 'https://masteros.local/pwa-test',
            };
        }
        const ua = navigator.userAgent || '';
        const host = window.location.hostname;
        const isLocal = host === 'localhost' || host === '127.0.0.1';
        const isHttpsSecure = window.location.protocol === 'https:' || isLocal;
        const isIos = isIosSafariNotInstalled() || /iPad|iPhone|iPod/.test(ua);

        return {
            isStandalone: isStandalonePwa(),
            isIos,
            isAndroid: detectAndroidDevice(ua),
            isInApp: detectInAppBrowser(ua),
            isHttpsSecure,
            originUrl: `${window.location.origin}/pwa-test`,
        };
    }, []);

    const handleAndroidInstall = async () => {
        if (!installPrompt) return;
        setInstalling(true);
        try {
            await installPrompt.prompt();
            const choice = await installPrompt.userChoice;
            if (choice.outcome === 'accepted') {
                setInstalledThisSession(true);
                showToast('Added Floor Order to Home Screen', 'success');
            }
            setInstallPrompt(null);
        } catch {
            showToast('Could not open browser install dialog', 'error');
        } finally {
            setInstalling(false);
        }
    };

    const handleCopyLink = async () => {
        try {
            await navigator.clipboard.writeText(platform.originUrl);
            showToast('Test link copied', 'success');
        } catch {
            showToast('Copy not supported in this browser', 'warning');
        }
    };

    const iosNeedsInstall = isIosSafariNotInstalled();
    const isPhoneFormFactor = platform.isAndroid || platform.isIos || platform.isStandalone;

    return (
        <div className="min-h-[100dvh] bg-bg-app dark:bg-dark-bg text-slate-900 dark:text-dark-text font-['DM_Sans',sans-serif] flex flex-col">
            {/* Compact Top Bar */}
            <header className="sticky top-0 z-20 bg-white/95 dark:bg-dark-card/95 backdrop-blur-md border-b border-slate-200/80 dark:border-dark-border px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                    <img
                        src="/quick-order-icon-192.png"
                        alt="Floor Order icon"
                        className="w-9 h-9 rounded-xl border border-slate-200/80 dark:border-dark-border shrink-0"
                    />
                    <div className="min-w-0">
                        <div className="flex items-center gap-2">
                            <h1 className="text-sm sm:text-base font-extrabold tracking-tight truncate">
                                Floor Order PWA Test
                            </h1>
                            <span className="px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-500/15 text-primary dark:text-blue-400 text-[10px] font-bold shrink-0">
                                Preview
                            </span>
                        </div>
                        <p className="text-[11px] font-medium text-slate-500 dark:text-dark-muted truncate">
                            Scan QR &amp; test Home Screen install before login setup
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                    <button
                        type="button"
                        onClick={() => navigate('/quick-order')}
                        className="h-9 px-3 rounded-xl border border-slate-200 dark:border-dark-border bg-slate-50 dark:bg-dark-bg text-xs font-semibold text-slate-700 dark:text-slate-200"
                    >
                        Floor Order
                    </button>
                    <button
                        type="button"
                        onClick={() => setIsDarkMode(prev => !prev)}
                        aria-label={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                        className="w-9 h-9 rounded-xl border border-slate-200 dark:border-dark-border bg-slate-50 dark:bg-dark-bg text-slate-600 dark:text-slate-300 flex items-center justify-center"
                    >
                        {isDarkMode ? <Icons.Sun className="w-4 h-4" /> : <Icons.Moon className="w-4 h-4" />}
                    </button>
                </div>
            </header>

            <main className="flex-1 max-w-4xl w-full mx-auto p-4 sm:p-6 flex flex-col justify-center">
                {!platform.isHttpsSecure && (
                    <div className="mb-4 rounded-2xl border border-amber-300 bg-amber-50 dark:bg-amber-500/10 dark:border-amber-500/30 p-3.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
                        You are viewing over non-HTTPS ({window.location.origin}). Android/iOS browsers block real PWA installation on local HTTP LAN URLs — test this QR on your deployed HTTPS URL.
                    </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
                    {/* Phone / Scanned Device Card (Shown first on mobile viewports) */}
                    <section
                        className={`bg-white dark:bg-dark-card rounded-3xl border border-slate-200/80 dark:border-dark-border p-5 sm:p-6 shadow-sm flex flex-col justify-between gap-4 ${
                            isPhoneFormFactor ? 'order-1' : 'order-2 md:order-2'
                        }`}
                    >
                        <div className="space-y-4">
                            <div className="flex items-center gap-3">
                                <img
                                    src="/quick-order-icon-192.png"
                                    alt="Floor Order"
                                    className="w-12 h-12 rounded-2xl border border-slate-200 dark:border-dark-border shrink-0"
                                />
                                <div>
                                    <h2 className="text-lg font-extrabold leading-tight">
                                        Floor Quick Order
                                    </h2>
                                    <p className="text-xs font-semibold text-slate-500 dark:text-dark-muted mt-0.5">
                                        Rajesh Engineering Works
                                    </p>
                                </div>
                            </div>

                            {platform.isStandalone || installedThisSession ? (
                                <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 p-4 space-y-1">
                                    <div className="flex items-center gap-2 text-sm font-bold text-emerald-700 dark:text-emerald-300">
                                        <Icons.Check className="w-4 h-4 shrink-0" />
                                        <span>Installed on Home Screen</span>
                                    </div>
                                    <p className="text-xs text-emerald-700/90 dark:text-emerald-200/85 leading-relaxed">
                                        This phone is running inside the standalone Floor Order app cleanly.
                                    </p>
                                </div>
                            ) : platform.isInApp ? (
                                <div className="rounded-2xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 p-4 space-y-1.5">
                                    <p className="text-xs font-bold text-amber-800 dark:text-amber-300">
                                        Opened inside an In-App Browser
                                    </p>
                                    <p className="text-xs text-amber-700 dark:text-amber-200/85 leading-relaxed">
                                        WhatsApp/Instagram browsers block Home Screen installation. Tap the menu (⋯) and choose <b>Open in Chrome</b> or <b>Open in Safari</b>.
                                    </p>
                                </div>
                            ) : iosNeedsInstall ? (
                                <div className="space-y-3">
                                    <div className="rounded-2xl bg-blue-50 dark:bg-blue-500/15 border border-blue-200/80 dark:border-blue-500/30 p-3.5 text-xs font-semibold text-blue-900 dark:text-blue-200">
                                        Apple requires 3 quick taps in Safari to save Floor Order to your iPhone Home Screen:
                                    </div>
                                    <ol className="space-y-2.5 text-xs font-medium text-slate-700 dark:text-slate-200">
                                        <li className="flex items-start gap-3 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200/80 dark:border-dark-border p-3">
                                            <span className="w-6 h-6 rounded-full bg-primary text-white font-bold flex items-center justify-center shrink-0">
                                                1
                                            </span>
                                            <span>
                                                Tap the <b>Share</b> icon (box with arrow) at the bottom of Safari.
                                            </span>
                                        </li>
                                        <li className="flex items-start gap-3 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200/80 dark:border-dark-border p-3">
                                            <span className="w-6 h-6 rounded-full bg-primary text-white font-bold flex items-center justify-center shrink-0">
                                                2
                                            </span>
                                            <span>
                                                Scroll and tap <b>Add to Home Screen</b>, then tap <b>Add</b>.
                                            </span>
                                        </li>
                                        <li className="flex items-start gap-3 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200/80 dark:border-dark-border p-3">
                                            <span className="w-6 h-6 rounded-full bg-primary text-white font-bold flex items-center justify-center shrink-0">
                                                3
                                            </span>
                                            <span>
                                                Open the new <b>Floor Order</b> icon from your Home Screen.
                                            </span>
                                        </li>
                                    </ol>
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    <div className="rounded-2xl bg-slate-50 dark:bg-dark-bg border border-slate-200/80 dark:border-dark-border p-3.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                                        {installPrompt
                                            ? 'Chrome detected! Tap Install App below to add Floor Order directly to your Home Screen in one step.'
                                            : 'To install from Chrome Android, tap the Install button (when Chrome offers it) or open Chrome menu (⋮) → Install app / Add to Home screen.'}
                                    </div>
                                    {installPrompt && (
                                        <button
                                            type="button"
                                            disabled={installing}
                                            onClick={() => void handleAndroidInstall()}
                                            className="w-full h-11 rounded-xl bg-primary hover:bg-primary-hover text-white text-sm font-bold flex items-center justify-center gap-2 shadow-xs active:scale-[0.99] transition-transform disabled:opacity-60"
                                        >
                                            <Icons.Download className="w-4 h-4" />
                                            <span>
                                                {installing ? 'Opening Install...' : 'Install Floor Order App'}
                                            </span>
                                        </button>
                                    )}
                                </div>
                            )}
                        </div>

                        <div className="pt-2 space-y-2">
                            <button
                                type="button"
                                onClick={() => navigate('/quick-order')}
                                className={`w-full h-11 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
                                    platform.isStandalone || installedThisSession || !installPrompt
                                        ? 'bg-primary hover:bg-primary-hover text-white'
                                        : 'border border-slate-200 dark:border-dark-border bg-slate-50 dark:bg-dark-bg text-slate-800 dark:text-slate-100'
                                }`}
                            >
                                <span>Open Floor Order</span>
                                <Icons.ChevronRight className="w-4 h-4" />
                            </button>
                        </div>
                    </section>

                    {/* Scannable QR Card */}
                    <section
                        className={`bg-white dark:bg-dark-card rounded-3xl border border-slate-200/80 dark:border-dark-border p-5 sm:p-6 shadow-sm flex flex-col items-center justify-between text-center gap-4 ${
                            isPhoneFormFactor ? 'order-2' : 'order-1 md:order-1'
                        }`}
                    >
                        <div className="space-y-1">
                            <h2 className="text-lg font-extrabold">Scan with Phone Camera</h2>
                            <p className="text-xs font-medium text-slate-500 dark:text-dark-muted max-w-xs">
                                Point any iPhone or Android camera at this QR code to open this PWA install test page directly.
                            </p>
                        </div>

                        <QrCodeBox
                            value={platform.originUrl}
                            size={208}
                            alt="QR code for Floor Order PWA test page"
                        />

                        <div className="w-full space-y-2">
                            <div className="rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200/80 dark:border-dark-border px-3 py-2 text-[11px] font-mono text-slate-600 dark:text-slate-300 truncate">
                                {platform.originUrl}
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
                    </section>
                </div>
            </main>
        </div>
    );
};
