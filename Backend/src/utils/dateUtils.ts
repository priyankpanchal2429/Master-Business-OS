/**
 * Backend IST (+05:30) date utilities.
 * Ensures server-side default dates match Indian Standard Time regardless of host UTC timezone.
 */
export function getIstDateKey(now: Date = new Date()): string {
    const istMs = now.getTime() + 5.5 * 3600 * 1000;
    return new Date(istMs).toISOString().split('T')[0];
}
