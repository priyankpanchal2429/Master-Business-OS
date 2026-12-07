import { describe, it, expect } from 'vitest';
import { buildSubmitPayload, mergeSizeIntoDescription, parseNumericField } from '../inventoryForm.utils';
import {
    INVENTORY_SNAPSHOT_KEY,
    QUICK_ORDER_CATALOG_SNAPSHOT_KEY,
    QUICK_ORDER_FREQUENT_SNAPSHOT_KEY,
    applyHydratedImageMap,
    invalidateAllInventorySnapshots,
    invalidateQuickOrderSnapshots,
    mergeCompactWithHydratedImages,
    toCompactSnapshotItem
} from '../inventory.service';
import { collectNextHydrationWork } from '../useProgressiveImageHydration';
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
        expect(payload.size).toBe('');
        expect(payload.description).toBe('40mm');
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

    it('collects prioritized hydration batches and serves previously hydrated items from cache', () => {
        const cachedImages = new Map<string, string>([['cached-id', 'data:image/webp;base64,cached']]);
        const completedIds = new Set<string>(['done-id']);

        const prioritized = [
            { _id: 'p1', image_url: '', has_inline_image: true },
            { _id: 'cached-id', image_url: '', has_inline_image: true },
            { _id: 'done-id', image_url: '', has_inline_image: true },
        ];
        const all = [
            ...prioritized,
            { _id: 'a1', image_url: '', has_inline_image: true },
            { _id: 'a2', image_url: '', has_inline_image: true },
            { _id: 'no-img', image_url: '', has_inline_image: false },
        ];

        const work = collectNextHydrationWork(prioritized, all, completedIds, cachedImages, 2);

        expect(work.cachedHits).toEqual({ 'cached-id': 'data:image/webp;base64,cached' });
        expect(work.nextBatch).toEqual(['p1', 'a1']);
    });

    it('trims description in buildSubmitPayload and clears snapshots cleanly', () => {
        const payload = buildSubmitPayload({ name: 'Valve', description: '  Brass gate valve  ' });
        expect(payload.description).toBe('Brass gate valve');

        const store = new Map<string, string>();
        (globalThis as any).window = {
            localStorage: {
                getItem: (k: string) => store.get(k) ?? null,
                setItem: (k: string, v: string) => store.set(k, v),
                removeItem: (k: string) => store.delete(k),
            }
        };

        store.set(INVENTORY_SNAPSHOT_KEY, '[]');
        store.set(QUICK_ORDER_CATALOG_SNAPSHOT_KEY, '[]');
        store.set(QUICK_ORDER_FREQUENT_SNAPSHOT_KEY, '[]');

        invalidateQuickOrderSnapshots();
        expect(store.has(INVENTORY_SNAPSHOT_KEY)).toBe(true);
        expect(store.has(QUICK_ORDER_CATALOG_SNAPSHOT_KEY)).toBe(false);
        expect(store.has(QUICK_ORDER_FREQUENT_SNAPSHOT_KEY)).toBe(false);

        store.set(QUICK_ORDER_CATALOG_SNAPSHOT_KEY, '[]');
        invalidateAllInventorySnapshots();
        expect(store.has(INVENTORY_SNAPSHOT_KEY)).toBe(false);
        expect(store.has(QUICK_ORDER_CATALOG_SNAPSHOT_KEY)).toBe(false);
        delete (globalThis as any).window;
    });

    it('merges legacy size text into description without duplicating or keeping placeholders', () => {
        expect(mergeSizeIntoDescription('', '40mm')).toBe('40mm');
        expect(mergeSizeIntoDescription('Heavy duty pillow block', '40mm')).toBe('Heavy duty pillow block\n40mm');
        expect(mergeSizeIntoDescription('Heavy duty 40mm bearing', '40mm')).toBe('Heavy duty 40mm bearing');
        expect(mergeSizeIntoDescription('Existing notes', '-')).toBe('Existing notes');
    });
});
