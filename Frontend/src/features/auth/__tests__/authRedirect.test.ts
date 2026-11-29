import { describe, it, expect } from 'vitest';
import { buildLoginRedirectUrl, resolveSafeRedirect } from '../authRedirect';

describe('authRedirect utilities', () => {
    it('allows relative internal routes like /quick-order', () => {
        expect(resolveSafeRedirect('/quick-order')).toBe('/quick-order');
        expect(resolveSafeRedirect('/inventory?tab=floor')).toBe('/inventory?tab=floor');
    });

    it('rejects external, protocol-relative, and auth loop URLs', () => {
        expect(resolveSafeRedirect('https://evil.example/phish')).toBe('/dashboard');
        expect(resolveSafeRedirect('//evil.example')).toBe('/dashboard');
        expect(resolveSafeRedirect('/login?session=expired')).toBe('/dashboard');
        expect(resolveSafeRedirect(null)).toBe('/dashboard');
    });

    it('builds /login URL preserving /quick-order target and session flag', () => {
        expect(buildLoginRedirectUrl('/quick-order', false)).toBe('/login?redirect=%2Fquick-order');
        expect(buildLoginRedirectUrl('/quick-order', true)).toBe('/login?session=expired&redirect=%2Fquick-order');
        expect(buildLoginRedirectUrl('/login', true)).toBe('/login?session=expired');
    });
});
