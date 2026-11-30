import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { applyThemePreference, getInitialDarkMode } from '../theme';

describe('theme utilities', () => {
    let store: Record<string, string>;
    let classes: Set<string>;
    let styleObj: { colorScheme: string };
    let metaValues: Record<string, string>;

    beforeEach(() => {
        store = {};
        classes = new Set<string>();
        styleObj = { colorScheme: '' };
        metaValues = {
            'color-scheme': 'only light',
            'theme-color': '#ffffff'
        };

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
                    style: styleObj,
                    classList: {
                        add: (cls: string) => classes.add(cls),
                        remove: (cls: string) => classes.delete(cls),
                        contains: (cls: string) => classes.has(cls)
                    }
                },
                querySelector: (selector: string) => {
                    const match = selector.match(/meta\[name="([^"]+)"\]/);
                    const name = match?.[1];
                    if (!name) return null;
                    return {
                        setAttribute: (_attr: string, value: string) => {
                            metaValues[name] = value;
                        }
                    };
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

    it('applies and persists theme class, color-scheme, and theme-color cleanly', () => {
        applyThemePreference(true);
        expect(classes.has('dark')).toBe(true);
        expect(store.theme).toBe('dark');
        expect(styleObj.colorScheme).toBe('dark');
        expect(metaValues['color-scheme']).toBe('dark');
        expect(metaValues['theme-color']).toBe('#181818');

        applyThemePreference(false);
        expect(classes.has('dark')).toBe(false);
        expect(store.theme).toBe('light');
        expect(styleObj.colorScheme).toBe('only light');
        expect(metaValues['color-scheme']).toBe('only light');
        expect(metaValues['theme-color']).toBe('#ffffff');
    });
});
