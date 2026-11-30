/**
 * Reads persisted theme preference, defaulting to Light Mode when unset.
 */
export function getInitialDarkMode(): boolean {
    if (typeof window === 'undefined') {
        return false;
    }
    return localStorage.getItem('theme') === 'dark';
}

/**
 * Applies Light or Dark class to document root and persists the preference.
 */
export function applyThemePreference(isDarkMode: boolean): void {
    if (typeof window === 'undefined') {
        return;
    }
    const root = window.document.documentElement;
    if (isDarkMode) {
        root.classList.add('dark');
        localStorage.setItem('theme', 'dark');
    } else {
        root.classList.remove('dark');
        localStorage.setItem('theme', 'light');
    }
}
