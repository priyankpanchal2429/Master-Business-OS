/**
 * Validates and resolves an in-app post-login redirect target.
 * Rejects protocol-relative ("//...") or cross-origin URLs and auth routes to prevent open redirects or loops.
 */
export function resolveSafeRedirect(candidate?: string | null, fallback = '/dashboard'): string {
    if (!candidate || typeof candidate !== 'string') {
        return fallback;
    }
    const trimmed = candidate.trim();
    if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
        return fallback;
    }
    if (
        trimmed.startsWith('/login') ||
        trimmed.startsWith('/signup') ||
        trimmed.startsWith('/forgot-password') ||
        trimmed.startsWith('/reset-password')
    ) {
        return fallback;
    }
    return trimmed;
}

/**
 * Builds a /login URL preserving the current path and optional flags such as session expiration.
 */
export function buildLoginRedirectUrl(currentPath?: string | null, sessionExpired = false): string {
    const params = new URLSearchParams();
    if (sessionExpired) {
        params.set('session', 'expired');
    }
    const safeTarget = resolveSafeRedirect(currentPath, '');
    if (safeTarget && safeTarget !== '/') {
        params.set('redirect', safeTarget);
    }
    const qs = params.toString();
    return qs ? `/login?${qs}` : '/login';
}
