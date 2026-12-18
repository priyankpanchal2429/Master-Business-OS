import { describe, it, expect } from 'vitest';
import {
    appendCatalogItemToLines,
    buildMachineSpecsLines,
    calculateQuotationTotals,
    DEFAULT_QUOTATION_NOTE,
    filterNonDuplicateDescription,
    getCatalogItemImages,
    groupQuotationCatalogByCategory,
    isExternalImageUrl,
    isValidCatalogImageUrl,
    QuotationCatalogItem,
    QuotationRecord,
    resolveInitialPhoneCategory,
    sortMachineCategoriesForPicker,
    splitCapacityMetric,
    splitMotorSpec,
} from '../quotation.types';
import { buildQuotationTextSummary } from '../quotationOutput';
import {
    getOpaqueBoundingBox,
    replaceDarkBorderWithWhite,
    stripDarkBackgroundToTransparent,
} from '../../../utils/imageCompression';
import { buildQuotationPdfDoc, buildQuotationPdfFilename } from '../quotationPdf';

describe('Quotation calculation and PDF helpers', () => {
    it('strips duplicate motor exclusion notes from descriptions and converts dark edge backdrops to white', () => {
        expect(
            filterNonDuplicateDescription(
                'Note: Due to Motor Price Changes Motor Price is not Included.\nHeavy duty steel hopper'
            )
        ).toBe('Heavy duty steel hopper');
        expect(
            filterNonDuplicateDescription('Due to motor price changes, motor price is not included.')
        ).toBe('');

        // 3x3 RGBA buffer: black border around a blue center pixel [0, 80, 220, 255]
        const buf = new Uint8ClampedArray([
            0, 0, 0, 255,   0, 0, 0, 255,    0, 0, 0, 255,
            0, 0, 0, 255,   0, 80, 220, 255, 0, 0, 0, 255,
            0, 0, 0, 255,   0, 0, 0, 255,    0, 0, 0, 255,
        ]);
        replaceDarkBorderWithWhite(buf, 3, 3);
        expect([buf[0], buf[1], buf[2]]).toEqual([255, 255, 255]);
        // Center blue pixel stays untouched
        expect([buf[4 * 4], buf[4 * 4 + 1], buf[4 * 4 + 2]]).toEqual([0, 80, 220]);
    });
    it('places Grinder category first and selects it by default for phone view', () => {
        const categories = sortMachineCategoriesForPicker([
            { machine_category: 'Pellet Mill' },
            { machine_category: 'Mixer' },
            { machine_category: 'Grinder' },
            { machine_category: 'grinder' },
        ]);
        expect(categories).toEqual(['Grinder', 'Mixer', 'Pellet Mill']);
        expect(resolveInitialPhoneCategory(categories)).toBe('Grinder');
        expect(resolveInitialPhoneCategory(['Mixer', 'Pellet Mill'])).toBe('ALL');
    });
    it('formats machine specs cleanly and provides default motor exclusion note', () => {
        expect(DEFAULT_QUOTATION_NOTE).toBe(
            'Due to motor price changes, motor price is not included.'
        );

        expect(
            buildMachineSpecsLines({
                motor_need: '20 HP',
                capacity_cattle: '500 kg/hr',
                capacity_poultry: '800 kg/hr',
                grinder_nets_included: '2 Set',
            })
        ).toEqual([
            'Motor Need: 20 HP',
            'Capacity - Cattle Feed: 500 kg/hr | Poultry Feed: 800 kg/hr',
            'Grinder Net Included: 2 Set',
        ]);

        expect(buildMachineSpecsLines({ motor_need: '15 HP' })).toEqual(['Motor Need: 15 HP']);
    });

    it('calculates 5% and 18% GST totals accurately', () => {
        const totals = calculateQuotationTotals([
            { qty: 1, unit_price: 100000, gst_rate: 18 },
            { qty: 2, unit_price: 5000, gst_rate: 5 },
        ]);

        expect(totals.subtotal).toBe(110000);
        expect(totals.gst_5_total).toBe(500);
        expect(totals.gst_18_total).toBe(18000);
        expect(totals.total_gst).toBe(18500);
        expect(totals.grand_total).toBe(128500);
    });

    it('builds safe PDF filenames and multi-item A4 quotation PDF documents', () => {
        const quotation: QuotationRecord = {
            quote_no: 'REQ-012',
            date: '2026-12-01',
            valid_until: '2026-12-15',
            customer_name: 'Patel Agro & Feeds',
            customer_phone: '9876543210',
            customer_location: 'Anand, GJ',
            items: [
                {
                    item_type: 'machine',
                    machine_category: 'Pellet Mill',
                    name: 'Cattle Feed Pellet Mill',
                    model_number: 'REPM-500',
                    description: '500 kg/hr capacity, Heavy Duty Gear Box',
                    image_url: 'data:image/png;base64,iVBORw0KGgo=',
                    motor_need: '30 HP',
                    capacity_cattle: '500 kg/hr',
                    capacity_poultry: '750 kg/hr',
                    grinder_nets_included: '2 Set',
                    qty: 1,
                    unit_price: 250000,
                    gst_rate: 18,
                },
                {
                    item_type: 'accessory',
                    machine_category: 'Pellet Mill',
                    name: 'Ring Die 6mm',
                    model_number: 'RD-6',
                    description: 'Alloy steel hardened die',
                    qty: 2,
                    unit_price: 12000,
                    gst_rate: 5,
                },
            ],
            discount_amount: 0,
            subtotal: 274000,
            gst_5_total: 1200,
            gst_18_total: 45000,
            total_gst: 46200,
            grand_total: 320200,
            notes: 'Ex-works delivery',
            terms: '50% advance',
            status: 'draft',
        };

        expect(buildQuotationPdfFilename(quotation)).toBe('REQ-012_Patel_Agro_Feeds.pdf');

        const { doc, filename } = buildQuotationPdfDoc(quotation);
        expect(filename).toBe('REQ-012_Patel_Agro_Feeds.pdf');
        expect(doc.getNumberOfPages()).toBe(1);
    });

    it('throws a clear error when generating PDF without any line items', () => {
        expect(() =>
            buildQuotationPdfDoc({
                quote_no: 'REQ-013',
                date: '2026-12-01',
                valid_until: '',
                customer_name: 'Test Customer',
                customer_phone: '',
                customer_location: '',
                items: [],
                discount_amount: 0,
                subtotal: 0,
                gst_5_total: 0,
                gst_18_total: 0,
                total_gst: 0,
                grand_total: 0,
                notes: '',
                terms: '',
                status: 'draft',
            })
        ).toThrow('At least one machine or accessory is required');
    });

    it('splits motor power from RPM and capacity numbers from units for UI cards', () => {
        expect(splitMotorSpec('3/5 HP 1440 RPM')).toEqual({
            primary: '3/5 HP',
            secondary: '1440 RPM',
        });
        expect(splitMotorSpec('20 HP')).toEqual({ primary: '20 HP', secondary: '' });
        expect(splitMotorSpec('')).toEqual({ primary: '-', secondary: '' });

        expect(splitCapacityMetric('50 kg/hr')).toEqual({ numberPart: '50', unitPart: 'kg/hr' });
        expect(splitCapacityMetric('100 kg/hr')).toEqual({ numberPart: '100', unitPart: 'kg/hr' });
        expect(splitCapacityMetric('-')).toEqual({ numberPart: '-', unitPart: '' });
    });

    it('strips edge dark borders to transparent alpha 0 and computes tight subject bounding box', () => {
        // 4x4 RGBA image: black frame around a 2x2 blue/white subject in center (1..2, 1..2)
        const buf = new Uint8ClampedArray([
            0, 0, 0, 255,   0, 0, 0, 255,       0, 0, 0, 255,      0, 0, 0, 255,
            0, 0, 0, 255,   30, 90, 220, 255,   240, 240, 220, 255, 0, 0, 0, 255,
            0, 0, 0, 255,   20, 80, 210, 255,   235, 235, 215, 255, 0, 0, 0, 255,
            0, 0, 0, 255,   0, 0, 0, 255,       0, 0, 0, 255,      0, 0, 0, 255,
        ]);

        stripDarkBackgroundToTransparent(buf, 4, 4);

        // Top-left dark border pixel becomes transparent
        expect(buf[3]).toBe(0);
        // Center machine pixel remains fully opaque
        expect(buf[(1 * 4 + 1) * 4 + 3]).toBe(255);

        expect(getOpaqueBoundingBox(buf, 4, 4)).toEqual({
            x: 1,
            y: 1,
            width: 2,
            height: 2,
        });
    });

    it('validates catalog image URLs and detects external image addresses', () => {
        expect(isValidCatalogImageUrl('')).toBe(true);
        expect(isValidCatalogImageUrl('https://cdn.example.com/machine.jpg')).toBe(true);
        expect(isValidCatalogImageUrl('http://localhost:3000/img.png')).toBe(true);
        expect(isValidCatalogImageUrl('data:image/png;base64,iVBORw0KGgo=')).toBe(true);
        expect(isValidCatalogImageUrl('javascript:alert(1)')).toBe(false);
        expect(isValidCatalogImageUrl('not-a-valid-url')).toBe(false);

        expect(isExternalImageUrl('https://cdn.example.com/machine.jpg')).toBe(true);
        expect(isExternalImageUrl('data:image/png;base64,abc=')).toBe(false);
        expect(isExternalImageUrl('')).toBe(false);
    });

    it('groups catalog items in canonical Grinder -> Grinder Conveyor -> Mixer -> Mixer Conveyor -> Store Tank order', () => {
        const makeItem = (id: string, cat: string): QuotationCatalogItem => ({
            _id: id,
            item_type: 'machine',
            machine_category: cat,
            name: id,
            model_number: id,
            description: '',
            unit_price: 1000,
            gst_rate: 18,
        });

        const groups = groupQuotationCatalogByCategory([
            makeItem('t1', 'Store Tank'),
            makeItem('z1', 'Pellet Mill'),
            makeItem('m1', 'mixer'),
            makeItem('gc1', 'Grinder Conveyor'),
            makeItem('g1', 'Grinder'),
            makeItem('mc1', 'Mixer Conveyor'),
            makeItem('g2', 'Grinder'),
        ]);

        expect(groups.map(g => g.category)).toEqual([
            'Grinder',
            'Grinder Conveyor',
            'Mixer',
            'Mixer Conveyor',
            'Store Tank',
            'Pellet Mill',
        ]);
        expect(groups[0].items).toHaveLength(2);
    });

    it('appends new catalog items and increments qty on repeat selection', () => {
        const machine: QuotationCatalogItem = {
            _id: 'cat-10',
            item_type: 'machine',
            machine_category: 'Grinder',
            name: 'Hammer Mill Grinder',
            model_number: 'REG-1816',
            description: 'Heavy duty',
            motor_need: '20 HP',
            capacity_cattle: '500 kg/hr',
            capacity_poultry: '800 kg/hr',
            grinder_nets_included: '2 Set',
            unit_price: 145000,
            gst_rate: 18,
        };

        const once = appendCatalogItemToLines([], machine);
        expect(once).toHaveLength(1);
        expect(once[0].qty).toBe(1);
        expect(once[0].catalog_item_id).toBe('cat-10');

        const twice = appendCatalogItemToLines(once, machine);
        expect(twice).toHaveLength(1);
        expect(twice[0].qty).toBe(2);
    });

    it('deduplicates primary and extra gallery images for product photo swiping', () => {
        expect(
            getCatalogItemImages({
                image_url: ' https://cdn.example.com/main.jpg ',
                gallery_images: [
                    'https://cdn.example.com/main.jpg',
                    'https://cdn.example.com/chamber.jpg',
                    '  ',
                    'https://cdn.example.com/blower.jpg',
                ],
            })
        ).toEqual([
            'https://cdn.example.com/main.jpg',
            'https://cdn.example.com/chamber.jpg',
            'https://cdn.example.com/blower.jpg',
        ]);
    });

    it('formats clipboard summary text with dual GST breakdown', () => {
        const summary = buildQuotationTextSummary({
            quote_no: 'REQ-099',
            date: '2026-12-18',
            valid_until: '',
            customer_name: 'Patel Agro Mill',
            customer_phone: '9876543210',
            customer_location: 'Surat',
            items: [
                {
                    item_type: 'machine',
                    machine_category: 'Grinder',
                    name: 'Couple Grinder',
                    model_number: 'RECG1416',
                    description: '',
                    qty: 2,
                    unit_price: 75000,
                    gst_rate: 5,
                },
                {
                    item_type: 'accessory',
                    machine_category: 'Universal',
                    name: 'Cyclone',
                    model_number: '',
                    description: '',
                    qty: 1,
                    unit_price: 10000,
                    gst_rate: 18,
                },
            ],
            discount_amount: 0,
            subtotal: 160000,
            gst_5_total: 7500,
            gst_18_total: 1800,
            total_gst: 9300,
            grand_total: 169300,
            notes: '',
            terms: '',
            status: 'draft',
        });

        expect(summary).toContain('RE Quote #REQ-099');
        expect(summary).toContain('Party: Patel Agro Mill · Surat');
        expect(summary).toContain('RECG1416 · Couple Grinder × 2');
        expect(summary).toContain('GST @ 5%:');
        expect(summary).toContain('GST @ 18%:');
        expect(summary).toContain('Grand Total:');
    });
});
