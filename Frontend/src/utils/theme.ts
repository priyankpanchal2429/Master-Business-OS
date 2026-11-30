/**
 * Reads persisted theme preference, defaulting to Light Mode when unset.
 */
export function getInitialDarkMode(): boolean {
    if (typeof window === 'undefined') {
        return false;
    }
    try {
        return localStorage.getItem('theme') === 'dark';
    } catch {
        return false;
    }
}

/**
 * Applies Light or Dark class, updates color-scheme (using "only light" to prevent
 * Android browser Auto-Dark inversion), updates theme-color, and persists preference.
 */
export function applyThemePreference(isDarkMode: boolean): void {
    if (typeof window === 'undefined') {
        return;
    }
    const doc = window.document;
    const root = doc.documentElement;
    const scheme = isDarkMode ? 'dark' : 'only light';

    if (isDarkMode) {
        root.classList.add('dark');
    } else {
        root.classList.remove('dark');
    }

    if (root.style) {
        root.style.colorScheme = scheme;
    }

    if (typeof doc.querySelector === 'function') {
        const colorSchemeMeta = doc.querySelector('meta[name="color-scheme"]');
        if (colorSchemeMeta) {
            colorSchemeMeta.setAttribute('content', scheme);
        }
        const themeColorMeta = doc.querySelector('meta[name="theme-color"]');
        if (themeColorMeta) {
            themeColorMeta.setAttribute('content', isDarkMode ? '#181818' : '#ffffff');
        }
    }

    try {
        localStorage.setItem('theme', isDarkMode ? 'dark' : 'light');
    } catch {
        // Ignore storage errors in strict/private mobile webviews
    }
}
