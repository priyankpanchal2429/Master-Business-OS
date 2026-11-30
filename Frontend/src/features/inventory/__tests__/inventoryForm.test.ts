import { describe, it, expect } from 'vitest';
import { buildSubmitPayload, parseNumericField } from '../InventoryForm';
import {
    applyHydratedImageMap,
    mergeCompactWithHydratedImages,
    toCompactSnapshotItem
} from '../inventory.service';
import { fitImageDimensions } from '../../../utils/imageCompression';

describe('InventoryForm payload and numeric helpers', () => {
    it('preserves explicit 0 values while falling back on empty or NaN inputs', () => {
        expect(parseNumericField(0, 18)).toBe(0);
        expect(parseNumericField('0', 20)).toBe(0);
        expect(parseNumericField(undefined, 18)).toBe(18);
        expect(parseNumericField('', 20)).toBe(20);
        expect(parseNumericField(Number.NaN, 5)).toBe(5);
    });

    it('strips immutable Mongo metadata and keeps 0 gst/margin rates', () => {
        const rawForm: any = {
            _id: '67890',
            id: '67890',
            sku: 'SKU-INV-2026-000010',
            createdAt: '2026-01-01T00:00:00Z',
            updatedAt: '2026-01-02T00:00:00Z',
            __v: 0,
            deleted_at: null,
            current_stock: 15,
            name: '  UCP 208 Bearing  ',
            category: '  Pillow Block  ',
            size: ' 40mm ',
            model_number: ' M-208 ',
            unit_price: 450,
            gst_rate: 0,
            margin_rate: 0,
            vendor_id: '',
            vendor_name: '',
            in_use: 'Lathe',
        };

        const payload: any = buildSubmitPayload(rawForm);

        expect(payload._id).toBeUndefined();
        expect(payload.id).toBeUndefined();
        expect(payload.sku).toBeUndefined();
        expect(payload.createdAt).toBeUndefined();
        expect(payload.updatedAt).toBeUndefined();
        expect(payload.__v).toBeUndefined();
        expect(payload.deleted_at).toBeUndefined();
        expect(payload.current_stock).toBeUndefined();
        expect(payload.vendor_id).toBeUndefined();
        expect(payload.name).toBe('UCP 208 Bearing');
        expect(payload.category).toBe('Pillow Block');
        expect(payload.size).toBe('40mm');
        expect(payload.gst_rate).toBe(0);
        expect(payload.margin_rate).toBe(0);
        expect(payload.unit_price).toBe(450);
    });

    it('omits image_url when preserve option is set for unhydrated inline images', () => {
        const payload = buildSubmitPayload({ name: 'Bearing', image_url: '' }, { omitImageUrl: true });
        expect('image_url' in payload).toBe(false);
    });

    it('compacts oversized inline images for snapshot storage and preserves hydrated images on refresh', () => {
        const largeBlob = `data:image/jpeg;base64,${'a'.repeat(3000)}`;
        const compact = toCompactSnapshotItem({
            _id: '1',
            id: '1',
            name: 'Motor',
            image_url: largeBlob,
        });

        expect(compact.image_url).toBe('');
        expect(compact.has_inline_image).toBe(true);

        const merged = mergeCompactWithHydratedImages(
            [compact],
            [{ _id: '1', id: '1', name: 'Motor', image_url: largeBlob }]
        );
        expect(merged[0].image_url).toBe(largeBlob);

        const hydrated = applyHydratedImageMap(
            [{ _id: '1', name: 'Motor', image_url: '' }, { _id: '2', name: 'Bolt', image_url: '' }],
            { '1': 'data:image/webp;base64,xyz' }
        );
        expect(hydrated[0].image_url).toBe('data:image/webp;base64,xyz');
        expect(hydrated[1].image_url).toBe('');
    });

    it('scales oversized images proportionally without upscaling smaller ones', () => {
        expect(fitImageDimensions(1600, 800, 800)).toEqual({ width: 800, height: 400 });
        expect(fitImageDimensions(640, 480, 800)).toEqual({ width: 640, height: 480 });
    });
});
