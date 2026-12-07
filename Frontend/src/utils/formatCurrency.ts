/**
 * Canonical Indian Rupee currency formatting helpers.
 * Single source of truth across Quotation, Inventory, Dashboard, and Payroll UI.
 */

export function formatInr(amount: number, maxFractionDigits = 2): string {
    return (Number(amount) || 0).toLocaleString('en-IN', {
        minimumFractionDigits: 0,
        maximumFractionDigits: maxFractionDigits,
    });
}

export function formatInrRounded(amount: number): string {
    return Math.round(Number(amount) || 0).toLocaleString('en-IN');
}
