/**
 * Tax & GST Utility for MasterOS
 * Standard statutory Indian GST slabs and tax constants.
 * Serves as the single source of truth across the application.
 */

export const STANDARD_GST_RATES = [5, 12, 18, 28] as const;

export type StandardGstRate = (typeof STANDARD_GST_RATES)[number];

export const GST_RATES = STANDARD_GST_RATES;
