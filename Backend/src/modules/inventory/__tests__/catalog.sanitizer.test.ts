import { describe, it, expect } from 'vitest';
import { CatalogSanitizer } from '../inventory.import.service';

describe('CatalogSanitizer - Industrial Noise Filtering & Product Validation', () => {
    describe('isNoiseLine', () => {
        it('rejects totals, subtotals, and rounding rows', () => {
            expect(CatalogSanitizer.isNoiseLine('SUBTOTAL')).toBe(true);
            expect(CatalogSanitizer.isNoiseLine('Sub Total')).toBe(true);
            expect(CatalogSanitizer.isNoiseLine('Grand Total: 45,200.00')).toBe(true);
            expect(CatalogSanitizer.isNoiseLine('Round Off -0.45')).toBe(true);
            expect(CatalogSanitizer.isNoiseLine('Total Amount Chargeable (in words)')).toBe(true);
            expect(CatalogSanitizer.isNoiseLine('Total Pieces: 140')).toBe(true);
        });

        it('rejects taxes and GST slabs', () => {
            expect(CatalogSanitizer.isNoiseLine('CGST @ 9%')).toBe(true);
            expect(CatalogSanitizer.isNoiseLine('SGST @ 9%')).toBe(true);
            expect(CatalogSanitizer.isNoiseLine('Integrated Goods and Services Tax (IGST)')).toBe(true);
            expect(CatalogSanitizer.isNoiseLine('Total Tax Amount: 1,800.00')).toBe(true);
            expect(CatalogSanitizer.isNoiseLine('Taxable Value: 10,000.00')).toBe(true);
        });

        it('rejects freight, transport, delivery, and handling charges', () => {
            expect(CatalogSanitizer.isNoiseLine('Freight & Transport Charges')).toBe(true);
            expect(CatalogSanitizer.isNoiseLine('Courier Delivery Charges')).toBe(true);
            expect(CatalogSanitizer.isNoiseLine('Packing & Forwarding (P&F)')).toBe(true);
            expect(CatalogSanitizer.isNoiseLine('Loading and Unloading 250.00')).toBe(true);
            expect(CatalogSanitizer.isNoiseLine('Vehicle No: GJ-01-AB-1234')).toBe(true);
            expect(CatalogSanitizer.isNoiseLine('E-Way Bill No: 123456789012')).toBe(true);
        });

        it('rejects terms, banking details, and authorized signatures', () => {
            expect(CatalogSanitizer.isNoiseLine('Terms & Conditions: Interest @ 18% p.a.')).toBe(true);
            expect(CatalogSanitizer.isNoiseLine('Subject to Ahmedabad Jurisdiction')).toBe(true);
            expect(CatalogSanitizer.isNoiseLine('HDFC Bank A/c No: 50200012345678')).toBe(true);
            expect(CatalogSanitizer.isNoiseLine('IFSC Code: HDFC0001234')).toBe(true);
            expect(CatalogSanitizer.isNoiseLine('Authorized Signatory')).toBe(true);
            expect(CatalogSanitizer.isNoiseLine('E. & O.E.')).toBe(true);
            expect(CatalogSanitizer.isNoiseLine('Page 1 of 4')).toBe(true);
        });

        it('rejects GSTIN, PAN, dates, pincodes, and empty or symbol strings', () => {
            expect(CatalogSanitizer.isNoiseLine('GSTIN: 24ABCDE1234F1Z5')).toBe(true);
            expect(CatalogSanitizer.isNoiseLine('PAN No: ABCDE1234F')).toBe(true);
            expect(CatalogSanitizer.isNoiseLine('15/04/2026')).toBe(true);
            expect(CatalogSanitizer.isNoiseLine('Pin: 382445')).toBe(true);
            expect(CatalogSanitizer.isNoiseLine('-------------------------')).toBe(true);
            expect(CatalogSanitizer.isNoiseLine('========')).toBe(true);
            expect(CatalogSanitizer.isNoiseLine('')).toBe(true);
            expect(CatalogSanitizer.isNoiseLine('ab')).toBe(true);
        });
    });

    describe('isValidItem', () => {
        it('accepts legitimate industrial engineering products with valid prices', () => {
            expect(CatalogSanitizer.isValidItem('6204 2RS C3 Deep Groove Ball Bearing', 145)).toBe(true);
            expect(CatalogSanitizer.isValidItem('M6 x 25 High Tensile Hex Bolt', 4.5)).toBe(true);
            expect(CatalogSanitizer.isValidItem('Siemens 3-Phase Induction Motor 2HP 1440RPM', 8500)).toBe(true);
            expect(CatalogSanitizer.isValidItem('Pneumatic Cylinder 50mm Bore 100mm Stroke', 2400)).toBe(true);
            expect(CatalogSanitizer.isValidItem('Timing Belt 5M 25mm Width', 380)).toBe(true);
            expect(CatalogSanitizer.isValidItem('SS 304 Bush 20x30x40mm', 120)).toBe(true);
        });

        it('rejects document noise lines even if they have a numeric value', () => {
            expect(CatalogSanitizer.isValidItem('Freight Charges', 500)).toBe(false);
            expect(CatalogSanitizer.isValidItem('Subtotal', 4500)).toBe(false);
            expect(CatalogSanitizer.isValidItem('Grand Total', 5310)).toBe(false);
            expect(CatalogSanitizer.isValidItem('Round Off', 0.45)).toBe(false);
            expect(CatalogSanitizer.isValidItem('Cash Discount 2%', 100)).toBe(false);
            expect(CatalogSanitizer.isValidItem('Interest @ 18%', 18)).toBe(false);
            expect(CatalogSanitizer.isValidItem('Bank Charges', 50)).toBe(false);
            expect(CatalogSanitizer.isValidItem('Courier Delivery', 150)).toBe(false);
            expect(CatalogSanitizer.isValidItem('Authorized Signatory', 1)).toBe(false);
        });

        it('rejects invalid or extreme prices', () => {
            expect(CatalogSanitizer.isValidItem('6204 Bearing', 0)).toBe(false);
            expect(CatalogSanitizer.isValidItem('6204 Bearing', -150)).toBe(false);
            expect(CatalogSanitizer.isValidItem('6204 Bearing', NaN)).toBe(false);
            expect(CatalogSanitizer.isValidItem('6204 Bearing', 50000000)).toBe(false); // Over 1 crore
        });
    });

    describe('sanitizeItemName', () => {
        it('strips leading line numbers, bullets, OCR noise words, and stray symbols', () => {
            expect(CatalogSanitizer.sanitizeItemName('1. 6204 2RS Bearing')).toBe('6204 2RS Bearing');
            expect(CatalogSanitizer.sanitizeItemName('a) M6x20 Bolt')).toBe('M6x20 Bolt');
            expect(CatalogSanitizer.sanitizeItemName('[6205] joell Bearing sanz')).toBe('6205 Bearing');
            expect(CatalogSanitizer.sanitizeItemName('Deep Groove Bearing 84821011')).toBe('Deep Groove Bearing');
        });
    });
});
