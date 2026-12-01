import { describe, it, expect, vi, beforeEach } from 'vitest';
import { InventoryService } from '../inventory.service';
import { InventoryItem, InventoryTransaction } from '../../../models/Inventory';
import Vendor from '../../../models/Vendor';
import AuditLog from '../../../models/AuditLog';
import { BadRequestError, NotFoundError } from '../../../errors/AppError';

describe('InventoryService - Domain Integrity & Concurrency Guardrail Tests', () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

    describe('createItem', () => {
        it('throws an error if an active item with the same name already exists (case-insensitive)', async () => {
            vi.spyOn(InventoryItem, 'findOne').mockResolvedValue({
                _id: 'item-1',
                name: 'Stainless Steel Bolt',
                deleted_at: null,
            } as any);

            await expect(
                InventoryService.createItem('user-1', {
                    name: 'stainless steel bolt',
                    sku: 'BOLT-001',
                    unit_price: 10,
                })
            ).rejects.toThrowError(/An item with name "stainless steel bolt" already exists/);
        });

        it('auto-generates an SKU when none is provided and creates audit log', async () => {
            vi.spyOn(InventoryItem, 'findOne').mockImplementation(((filter: any) => {
                if (filter?.name) {
                    return Promise.resolve(null) as any;
                }
                return {
                    sort: vi.fn().mockResolvedValue(null),
                } as any;
            }) as any);
            const createdItem = {
                _id: 'item-created',
                name: 'Brass Fitting 1/2"',
                sku: 'SKU-INV-2026-000001',
                current_stock: 0,
            };
            vi.spyOn(InventoryItem, 'create').mockResolvedValue(createdItem as any);
            const auditSpy = vi.spyOn(AuditLog, 'create').mockResolvedValue({} as any);

            const result = await InventoryService.createItem('user-admin', {
                name: 'Brass Fitting 1/2"',
                unit_price: 45,
                image_url: 'https://example.com/brass.jpg',
            });

            expect(result).toBeDefined();
            expect(result.name).toBe('Brass Fitting 1/2"');
            expect(auditSpy).toHaveBeenCalledWith(
                expect.objectContaining({
                    actor_user_id: 'user-admin',
                    target_collection: 'inventory_items',
                    action_type: 'CREATE',
                })
            );
        });

        it('synchronizes vendor_name when vendor_id is supplied without a name', async () => {
            vi.spyOn(InventoryItem, 'findOne').mockImplementation(((filter: any) => {
                if (filter?.name) {
                    return Promise.resolve(null) as any;
                }
                return {
                    sort: vi.fn().mockResolvedValue(null),
                } as any;
            }) as any);
            vi.spyOn(Vendor, 'findById').mockResolvedValue({
                _id: 'vendor-123',
                name: 'Apex Precision Metals',
            } as any);

            const createSpy = vi.spyOn(InventoryItem, 'create').mockImplementation(async (doc: any) => ({
                _id: 'item-vendor',
                ...doc,
            }));
            vi.spyOn(AuditLog, 'create').mockResolvedValue({} as any);

            await InventoryService.createItem('user-admin', {
                name: 'Copper Rod 10mm',
                vendor_id: 'vendor-123',
                unit_price: 120,
                image_url: 'https://example.com/copper.jpg',
            });

            expect(createSpy).toHaveBeenCalledWith(
                expect.objectContaining({
                    vendor_id: 'vendor-123',
                    vendor_name: 'Apex Precision Metals',
                })
            );
        });
    });

    describe('createMovement (Atomic Concurrency & Anti-Overdraw)', () => {
        it('throws NotFoundError when the target inventory item does not exist', async () => {
            const mockQuery = {
                session: vi.fn().mockReturnThis(),
                then: (resolve: any) => resolve(null),
            };
            vi.spyOn(InventoryItem, 'findById').mockReturnValue(mockQuery as any);

            await expect(
                InventoryService.createMovement('user-1', {
                    item_id: 'non-existent-id',
                    transaction_type: 'IN',
                    quantity: 10,
                })
            ).rejects.toThrowError(NotFoundError);
        });

        it('throws BadRequestError when requesting OUT movement exceeding current stock', async () => {
            const mockItem = {
                _id: 'item-100',
                name: 'Flange Bearing',
                current_stock: 5,
            };

            const mockQuery = {
                session: vi.fn().mockReturnThis(),
                then: (resolve: any) => resolve(mockItem),
            };
            vi.spyOn(InventoryItem, 'findById').mockReturnValue(mockQuery as any);

            // findOneAndUpdate with condition filter.current_stock = { $gte: 15 } returns null
            vi.spyOn(InventoryItem, 'findOneAndUpdate').mockResolvedValue(null);

            await expect(
                InventoryService.createMovement('user-1', {
                    item_id: 'item-100',
                    transaction_type: 'OUT',
                    quantity: 15,
                })
            ).rejects.toThrowError(BadRequestError);

            await expect(
                InventoryService.createMovement('user-1', {
                    item_id: 'item-100',
                    transaction_type: 'OUT',
                    quantity: 15,
                })
            ).rejects.toThrowError(/Insufficient stock. Current: 5, Requested: 15/);
        });

        it('successfully executes IN movement, updates stock, creates transaction, and logs audit', async () => {
            const mockItem = {
                _id: 'item-100',
                name: 'Flange Bearing',
                current_stock: 5,
            };

            const mockQuery = {
                session: vi.fn().mockReturnThis(),
                then: (resolve: any) => resolve(mockItem),
            };
            vi.spyOn(InventoryItem, 'findById').mockReturnValue(mockQuery as any);

            const updatedMockItem = {
                _id: 'item-100',
                current_stock: 25,
            };
            vi.spyOn(InventoryItem, 'findOneAndUpdate').mockResolvedValue(updatedMockItem as any);

            const mockTransaction = {
                _id: 'tx-555',
                item_id: 'item-100',
                transaction_type: 'IN',
                quantity: 20,
            };
            vi.spyOn(InventoryTransaction, 'create').mockResolvedValue([mockTransaction] as any);
            const auditSpy = vi.spyOn(AuditLog, 'create').mockResolvedValue([{} as any] as any);

            const movement = await InventoryService.createMovement('user-1', {
                item_id: 'item-100',
                transaction_type: 'IN',
                quantity: 20,
                notes: 'Received shipment from vendor',
            });

            expect(movement).toBeDefined();
            expect(movement.transaction_type).toBe('IN');
            expect(movement.quantity).toBe(20);
            expect(auditSpy).toHaveBeenCalledWith(
                expect.arrayContaining([
                    expect.objectContaining({
                        actor_user_id: 'user-1',
                        target_collection: 'inventory_transactions',
                        action_type: 'CREATE',
                    }),
                ]),
                expect.anything()
            );
        });

        it('successfully executes OUT movement when current stock is sufficient', async () => {
            const mockItem = {
                _id: 'item-100',
                name: 'Flange Bearing',
                current_stock: 20,
            };

            const mockQuery = {
                session: vi.fn().mockReturnThis(),
                then: (resolve: any) => resolve(mockItem),
            };
            vi.spyOn(InventoryItem, 'findById').mockReturnValue(mockQuery as any);

            const updatedMockItem = {
                _id: 'item-100',
                current_stock: 12,
            };
            vi.spyOn(InventoryItem, 'findOneAndUpdate').mockResolvedValue(updatedMockItem as any);

            const mockTransaction = {
                _id: 'tx-556',
                item_id: 'item-100',
                transaction_type: 'OUT',
                quantity: -8,
            };
            vi.spyOn(InventoryTransaction, 'create').mockResolvedValue([mockTransaction] as any);
            vi.spyOn(AuditLog, 'create').mockResolvedValue([{} as any] as any);

            const movement = await InventoryService.createMovement('user-1', {
                item_id: 'item-100',
                transaction_type: 'OUT',
                quantity: 8,
                notes: 'Issued to Machine #4 assembly',
            });

            expect(movement).toBeDefined();
            expect(movement.quantity).toBe(-8);
        });
    });

    describe('updateItem', () => {
        it('throws an error if item does not exist', async () => {
            vi.spyOn(InventoryItem, 'findById').mockResolvedValue(null);

            await expect(
                InventoryService.updateItem('user-1', 'non-existent', {
                    name: 'New Name',
                })
            ).rejects.toThrowError(/Item not found/);
        });

        it('throws an error if new name clashes with another active item', async () => {
            vi.spyOn(InventoryItem, 'findById').mockResolvedValue({
                _id: 'item-1',
                name: 'Original Bolt',
            } as any);

            vi.spyOn(InventoryItem, 'findOne').mockResolvedValue({
                _id: 'item-2',
                name: 'Clashing Bolt',
                deleted_at: null,
            } as any);

            await expect(
                InventoryService.updateItem('user-1', 'item-1', {
                    name: 'Clashing Bolt',
                })
            ).rejects.toThrowError(/An item with name "Clashing Bolt" already exists/);
        });

        it('whitelists editable fields, escapes regex characters in name, preserves 0 rates, and ignores empty vendor_id', async () => {
            vi.spyOn(InventoryItem, 'findById').mockResolvedValue({
                _id: 'item-1',
                name: 'Old Bolt',
                sku: 'SKU-INV-2026-000001',
            } as any);
            const findOneSpy = vi.spyOn(InventoryItem, 'findOne').mockResolvedValue(null);
            const updateSpy = vi.spyOn(InventoryItem, 'findByIdAndUpdate').mockResolvedValue({
                _id: 'item-1',
                name: 'Bolt (10mm+',
                gst_rate: 0,
                margin_rate: 0,
                unit_price: 250,
            } as any);
            vi.spyOn(AuditLog, 'create').mockResolvedValue({} as any);

            const dirtyPayload: any = {
                _id: 'should-ignore-id',
                id: 'should-ignore-id',
                sku: 'SKU-CHANGED',
                updatedAt: '2020-01-01T00:00:00Z',
                name: '  Bolt (10mm+  ',
                unit_price: 250,
                gst_rate: 0,
                margin_rate: 0,
                vendor_id: '',
                size: ' 10mm ',
            };

            const updated = await InventoryService.updateItem('user-1', 'item-1', dirtyPayload);

            expect(updated.name).toBe('Bolt (10mm+');
            expect(findOneSpy).toHaveBeenCalledWith(
                expect.objectContaining({
                    name: { $regex: /^Bolt \(10mm\+$/i },
                })
            );
            expect(updateSpy).toHaveBeenCalledWith(
                'item-1',
                {
                    $set: {
                        name: 'Bolt (10mm+',
                        unit_price: 250,
                        gst_rate: 0,
                        margin_rate: 0,
                        size: '10mm',
                    },
                },
                { returnDocument: 'after' }
            );
        });
    });

    describe('deleteItem', () => {
        it('soft-deletes the item and creates an audit record', async () => {
            const updateSpy = vi.spyOn(InventoryItem, 'findByIdAndUpdate').mockResolvedValue({} as any);
            const auditSpy = vi.spyOn(AuditLog, 'create').mockResolvedValue({} as any);

            await InventoryService.deleteItem('user-admin', 'item-delete-1');

            expect(updateSpy).toHaveBeenCalledWith(
                'item-delete-1',
                expect.objectContaining({ deleted_at: expect.any(Date) })
            );
            expect(auditSpy).toHaveBeenCalledWith(
                expect.objectContaining({
                    actor_user_id: 'user-admin',
                    target_collection: 'inventory_items',
                    action_type: 'SOFT_DELETE',
                })
            );
        });
    });

    describe('compact catalog & progressive image loading', () => {
        it('uses compact aggregation projection when compact mode is requested', async () => {
            const aggregateSpy = vi.spyOn(InventoryItem, 'aggregate').mockResolvedValue([
                { _id: 'item-1', name: 'Bearing', image_url: '', has_inline_image: true }
            ] as any);

            const items = await InventoryService.getItems({ compact: true });

            expect(aggregateSpy).toHaveBeenCalledTimes(1);
            expect(items).toHaveLength(1);
            expect(items[0].has_inline_image).toBe(true);
        });

        it('returns valid image map for requested IDs and ignores malformed IDs', async () => {
            const validId = '507f1f77bcf86cd799439011';
            const selectMock = vi.fn().mockReturnValue({
                lean: vi.fn().mockResolvedValue([{ _id: validId, image_url: 'data:image/webp;base64,abc' }]),
            });
            const findSpy = vi.spyOn(InventoryItem, 'find').mockReturnValue({ select: selectMock } as any);

            const imageMap = await InventoryService.getItemImagesByIds([validId, 'invalid-id', validId]);

            expect(findSpy).toHaveBeenCalledWith({
                _id: { $in: [validId] },
                deleted_at: null,
            });
            expect(imageMap).toEqual({ [validId]: 'data:image/webp;base64,abc' });
        });

        it('throws NotFoundError from getItemById for invalid ObjectId', async () => {
            await expect(InventoryService.getItemById('not-an-object-id')).rejects.toThrow(NotFoundError);
        });
    });

    describe('mergeSizeIntoDescription & migrateSizeToDescription', () => {
        it('merges size text into description cleanly and ignores duplicates or dash placeholders', () => {
            expect(InventoryService.mergeSizeIntoDescription('', '40mm')).toBe('40mm');
            expect(InventoryService.mergeSizeIntoDescription('Heavy duty', '40mm')).toBe('Heavy duty\n40mm');
            expect(InventoryService.mergeSizeIntoDescription('Heavy duty 40mm', '40mm')).toBe('Heavy duty 40mm');
            expect(InventoryService.mergeSizeIntoDescription('Heavy duty', '-')).toBe('Heavy duty');
        });

        it('migrates legacy size fields into description via bulkWrite', async () => {
            const leanMock = vi.fn().mockResolvedValue([
                { _id: 'id-1', description: '', size: '40mm' },
                { _id: 'id-2', description: 'Heavy duty', size: '50mm' },
            ]);
            const selectMock = vi.fn().mockReturnValue({ lean: leanMock });
            const findSpy = vi.spyOn(InventoryItem, 'find').mockReturnValue({ select: selectMock } as any);
            const bulkWriteSpy = vi.spyOn(InventoryItem, 'bulkWrite').mockResolvedValue({ modifiedCount: 2 } as any);

            const result = await InventoryService.migrateSizeToDescription();

            expect(findSpy).toHaveBeenCalledTimes(1);
            expect(bulkWriteSpy).toHaveBeenCalledWith([
                { updateOne: { filter: { _id: 'id-1' }, update: { $set: { description: '40mm', size: '' } } } },
                { updateOne: { filter: { _id: 'id-2' }, update: { $set: { description: 'Heavy duty\n50mm', size: '' } } } },
            ]);
            expect(result).toEqual({ scanned: 2, updated: 2 });
        });

        it('skips bulkWrite when no items have legacy size text', async () => {
            const leanMock = vi.fn().mockResolvedValue([]);
            const selectMock = vi.fn().mockReturnValue({ lean: leanMock });
            vi.spyOn(InventoryItem, 'find').mockReturnValue({ select: selectMock } as any);
            const bulkWriteSpy = vi.spyOn(InventoryItem, 'bulkWrite');

            const result = await InventoryService.migrateSizeToDescription();

            expect(bulkWriteSpy).not.toHaveBeenCalled();
            expect(result).toEqual({ scanned: 0, updated: 0 });
        });
    });
});
