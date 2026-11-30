import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { applyThemePreference, getInitialDarkMode } from '../theme';

describe('theme utilities', () => {
    let store: Record<string, string>;
    let classes: Set<string>;

    beforeEach(() => {
        store = {};
        classes = new Set<string>();

        vi.stubGlobal('localStorage', {
            getItem: (key: string) => (key in store ? store[key] : null),
            setItem: (key: string, val: string) => {
                store[key] = val;
            },
            removeItem: (key: string) => {
                delete store[key];
            },
            clear: () => {
                store = {};
            }
        });

        vi.stubGlobal('window', {
            document: {
                documentElement: {
                    classList: {
                        add: (cls: string) => classes.add(cls),
                        remove: (cls: string) => classes.delete(cls),
                        contains: (cls: string) => classes.has(cls)
                    }
                }
            }
        });
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('defaults to Light Mode when no preference is stored', () => {
        expect(getInitialDarkMode()).toBe(false);
    });

    it('reads stored dark preference accurately', () => {
        store.theme = 'dark';
        expect(getInitialDarkMode()).toBe(true);
    });

    it('applies and persists theme class cleanly', () => {
        applyThemePreference(true);
        expect(classes.has('dark')).toBe(true);
        expect(store.theme).toBe('dark');

        applyThemePreference(false);
        expect(classes.has('dark')).toBe(false);
        expect(store.theme).toBe('light');
    });
});
