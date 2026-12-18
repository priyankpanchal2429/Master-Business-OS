import { Request, Response } from 'express';
import { FloorOrderService } from './floorOrder.service';

export const searchCatalog = async (req: Request, res: Response): Promise<void> => {
    try {
        const query = typeof req.query.q === 'string' ? req.query.q : '';
        const limit = typeof req.query.limit === 'string' ? Number(req.query.limit) : 40;
        const compact = req.query.compact === '1' || req.query.compact === 'true';
        const items = compact
            ? await FloorOrderService.searchCatalog(query, limit, true)
            : await FloorOrderService.searchCatalog(query, limit);
        res.json({ success: true, data: items });
    } catch (error: any) {
        res.status(500).json({ success: false, message: error.message || 'Failed to search inventory catalog' });
    }
};

export const getFrequentCatalogItems = async (req: Request, res: Response): Promise<void> => {
    try {
        const limit = typeof req.query.limit === 'string' ? Number(req.query.limit) : 10;
        const compact = req.query.compact === '1' || req.query.compact === 'true';
        const items = compact
            ? await FloorOrderService.getFrequentCatalogItems(limit, true)
            : await FloorOrderService.getFrequentCatalogItems(limit);
        res.json({ success: true, data: items });
    } catch (error: any) {
        res.status(500).json({ success: false, message: error.message || 'Failed to load frequent catalog items' });
    }
};

export const listFloorOrders = async (req: Request, res: Response): Promise<void> => {
    try {
        const status = typeof req.query.status === 'string' ? req.query.status : undefined;
        const vendor = typeof req.query.vendor === 'string' ? req.query.vendor : undefined;
        const orders = await FloorOrderService.listOrders({ status, vendor });
        res.json({ success: true, data: orders });
    } catch (error: any) {
        res.status(500).json({ success: false, message: error.message || 'Failed to fetch floor orders' });
    }
};

export const createFloorOrderBatch = async (req: Request, res: Response): Promise<void> => {
    try {
        const items = Array.isArray(req.body?.items) ? req.body.items : req.body ? [req.body] : [];
        const rawRequester = typeof req.body?.requested_by === 'string' ? req.body.requested_by.trim() : '';
        const requestedBy = rawRequester && !rawRequester.includes('@') ? rawRequester : 'Unknown';
        const excludeEndpoint =
            typeof req.headers['x-push-endpoint'] === 'string'
                ? req.headers['x-push-endpoint'].trim()
                : undefined;
        const created = await FloorOrderService.createBatch(items, requestedBy, excludeEndpoint);
        res.status(201).json({ success: true, data: created });
    } catch (error: any) {
        res.status(400).json({ success: false, message: error.message || 'Failed to create floor orders' });
    }
};

export const updateFloorOrder = async (req: Request, res: Response): Promise<void> => {
    try {
        const actor = req.user?.email || 'Workshop Manager';
        const updated = await FloorOrderService.updateOrder(req.params.id, req.body, actor);
        if (!updated) {
            res.status(404).json({ success: false, message: 'Floor order not found' });
            return;
        }
        res.json({ success: true, data: updated });
    } catch (error: any) {
        res.status(400).json({ success: false, message: error.message || 'Failed to update floor order' });
    }
};

export const completeFloorOrders = async (req: Request, res: Response): Promise<void> => {
    try {
        const actor = req.body?.completed_by || req.user?.email || 'Workshop Manager';
        const rawItems = Array.isArray(req.body?.items)
            ? req.body.items
            : Array.isArray(req.body?.ids)
              ? req.body.ids.map((id: string) => ({ id }))
              : [];

        if (rawItems.length === 0) {
            res.status(400).json({ success: false, message: 'items or ids array is required.' });
            return;
        }

        const result = await FloorOrderService.markCompletedBatch(
            rawItems,
            actor,
            typeof req.body?.completion_notes === 'string' ? req.body.completion_notes : undefined
        );
        res.json({ success: true, data: result });
    } catch (error: any) {
        res.status(400).json({ success: false, message: error.message || 'Failed to mark floor orders completed' });
    }
};

export const markVendorOrdered = async (req: Request, res: Response): Promise<void> => {
    try {
        const vendorName = req.body?.vendor_name;
        if (!vendorName || typeof vendorName !== 'string') {
            res.status(400).json({ success: false, message: 'vendor_name is required.' });
            return;
        }
        const result = await FloorOrderService.markVendorOrdered(vendorName);
        res.json({ success: true, data: result });
    } catch (error: any) {
        res.status(400).json({ success: false, message: error.message || 'Failed to mark vendor orders as ordered' });
    }
};

export const deleteFloorOrder = async (req: Request, res: Response): Promise<void> => {
    try {
        const deleted = await FloorOrderService.deleteOrder(req.params.id);
        if (!deleted) {
            res.status(404).json({ success: false, message: 'Floor order not found' });
            return;
        }
        res.json({ success: true, message: 'Floor order deleted successfully' });
    } catch (error: any) {
        res.status(400).json({ success: false, message: error.message || 'Failed to delete floor order' });
    }
};

export const bulkDeleteFloorOrders = async (req: Request, res: Response): Promise<void> => {
    try {
        const ids = req.body?.ids;
        if (!Array.isArray(ids) || ids.length === 0) {
            res.status(400).json({ success: false, message: 'ids array is required.' });
            return;
        }
        const result = await FloorOrderService.deleteBatch(ids);
        res.json({ success: true, data: result });
    } catch (error: any) {
        res.status(400).json({ success: false, message: error.message || 'Failed to bulk delete floor orders' });
    }
};
