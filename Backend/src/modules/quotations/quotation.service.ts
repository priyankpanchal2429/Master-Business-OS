import mongoose from 'mongoose';
import {
    QuotationCatalogItem,
    IQuotationCatalogItem,
    QuotationCatalogItemType,
} from '../../models/QuotationCatalogItem';
import { Quotation, IQuotation, IQuotationLineItem, QuotationStatus } from '../../models/Quotation';
import { BadRequestError, NotFoundError } from '../../errors/AppError';
import { getIstDateKey } from '../../utils/dateUtils';
import {
    calculateQuotationTotals,
    normalizeGstRate,
    normalizeItemType,
    sanitizeQuotationLineItem,
} from './quotation.calculator';

export interface CatalogQueryFilters {
    type?: string;
    category?: string;
    q?: string;
}

export interface QuotationQueryFilters {
    status?: string;
    q?: string;
}

const VALID_STATUSES: readonly QuotationStatus[] = ['draft', 'sent', 'approved'] as const;

const escapeRegex = (value: string): string =>
    value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const normalizeStatus = (status: unknown): QuotationStatus =>
    typeof status === 'string' && VALID_STATUSES.includes(status as QuotationStatus)
        ? (status as QuotationStatus)
        : 'draft';

const MAX_GALLERY_IMAGES = 6;

const sanitizeGalleryImages = (raw: unknown, primaryImage?: string): string[] => {
    if (!Array.isArray(raw)) return [];
    const seen = new Set<string>();
    if (primaryImage?.trim()) seen.add(primaryImage.trim());
    const result: string[] = [];
    for (const entry of raw) {
        if (typeof entry !== 'string') continue;
        const clean = entry.trim();
        if (!clean || seen.has(clean)) continue;
        seen.add(clean);
        result.push(clean);
        if (result.length >= MAX_GALLERY_IMAGES) break;
    }
    return result;
};

export class QuotationService {
    // ── Catalog (Machines & Accessories) ──────────────────────────────────────

    static async listCatalog(filters: CatalogQueryFilters = {}): Promise<IQuotationCatalogItem[]> {
        const query: Record<string, any> = { isActive: true };

        if (filters.type === 'machine' || filters.type === 'accessory') {
            query.item_type = filters.type as QuotationCatalogItemType;
        }

        if (filters.category && filters.category.trim()) {
            query.machine_category = new RegExp(`^${escapeRegex(filters.category.trim())}$`, 'i');
        }

        if (filters.q && filters.q.trim()) {
            const safePattern = new RegExp(escapeRegex(filters.q.trim()), 'i');
            query.$or = [
                { name: safePattern },
                { model_number: safePattern },
                { machine_category: safePattern },
                { description: safePattern },
            ];
        }

        return QuotationCatalogItem.find(query)
            .sort({ item_type: 1, machine_category: 1, sort_order: 1, name: 1 })
            .lean();
    }

    static async createCatalogItem(payload: Partial<IQuotationCatalogItem>): Promise<IQuotationCatalogItem> {
        const name = typeof payload.name === 'string' ? payload.name.trim() : '';
        if (!name) {
            throw new BadRequestError('Item name is required.', 'CATALOG_ITEM_NAME_REQUIRED');
        }

        const unitPrice = Number(payload.unit_price ?? 0);
        if (!Number.isFinite(unitPrice) || unitPrice < 0) {
            throw new BadRequestError('Unit price must be a non-negative number.', 'INVALID_UNIT_PRICE');
        }

        const item = new QuotationCatalogItem({
            item_type: normalizeItemType(payload.item_type),
            machine_category:
                typeof payload.machine_category === 'string' && payload.machine_category.trim()
                    ? payload.machine_category.trim()
                    : 'General',
            name,
            model_number: typeof payload.model_number === 'string' ? payload.model_number.trim() : '',
            description: typeof payload.description === 'string' ? payload.description.trim() : '',
            image_url: typeof payload.image_url === 'string' ? payload.image_url.trim() : '',
            gallery_images: sanitizeGalleryImages(
                payload.gallery_images,
                typeof payload.image_url === 'string' ? payload.image_url : ''
            ),
            motor_need: typeof payload.motor_need === 'string' ? payload.motor_need.trim() : '',
            capacity_cattle:
                typeof payload.capacity_cattle === 'string' ? payload.capacity_cattle.trim() : '',
            capacity_poultry:
                typeof payload.capacity_poultry === 'string' ? payload.capacity_poultry.trim() : '',
            grinder_nets_included:
                typeof payload.grinder_nets_included === 'string'
                    ? payload.grinder_nets_included.trim()
                    : '',
            unit_price: Math.round((unitPrice + Number.EPSILON) * 100) / 100,
            gst_rate: normalizeGstRate(payload.gst_rate),
            sort_order: Number.isFinite(Number(payload.sort_order)) ? Number(payload.sort_order) : 0,
            isActive: true,
        });

        return item.save();
    }

    static async updateCatalogItem(
        id: string,
        payload: Partial<IQuotationCatalogItem>
    ): Promise<IQuotationCatalogItem> {
        if (!mongoose.Types.ObjectId.isValid(id)) {
            throw new NotFoundError('Catalog item not found.');
        }

        const existing = await QuotationCatalogItem.findOne({ _id: id, isActive: true });
        if (!existing) {
            throw new NotFoundError('Catalog item not found.');
        }

        if (payload.name !== undefined) {
            const name = String(payload.name).trim();
            if (!name) {
                throw new BadRequestError('Item name cannot be empty.', 'CATALOG_ITEM_NAME_REQUIRED');
            }
            existing.name = name;
        }

        if (payload.item_type !== undefined) {
            existing.item_type = normalizeItemType(payload.item_type);
        }

        if (payload.machine_category !== undefined) {
            const cat = String(payload.machine_category).trim();
            existing.machine_category = cat || 'General';
        }

        if (payload.model_number !== undefined) {
            existing.model_number = String(payload.model_number).trim();
        }

        if (payload.description !== undefined) {
            existing.description = String(payload.description).trim();
        }

        if (payload.image_url !== undefined) {
            existing.image_url = String(payload.image_url).trim();
        }

        if (payload.gallery_images !== undefined) {
            existing.gallery_images = sanitizeGalleryImages(
                payload.gallery_images,
                existing.image_url
            );
        }

        if (payload.motor_need !== undefined) {
            existing.motor_need = String(payload.motor_need).trim();
        }

        if (payload.capacity_cattle !== undefined) {
            existing.capacity_cattle = String(payload.capacity_cattle).trim();
        }

        if (payload.capacity_poultry !== undefined) {
            existing.capacity_poultry = String(payload.capacity_poultry).trim();
        }

        if (payload.grinder_nets_included !== undefined) {
            existing.grinder_nets_included = String(payload.grinder_nets_included).trim();
        }

        if (payload.unit_price !== undefined) {
            const unitPrice = Number(payload.unit_price);
            if (!Number.isFinite(unitPrice) || unitPrice < 0) {
                throw new BadRequestError('Unit price must be a non-negative number.', 'INVALID_UNIT_PRICE');
            }
            existing.unit_price = Math.round((unitPrice + Number.EPSILON) * 100) / 100;
        }

        if (payload.gst_rate !== undefined) {
            existing.gst_rate = normalizeGstRate(payload.gst_rate);
        }

        if (payload.sort_order !== undefined && Number.isFinite(Number(payload.sort_order))) {
            existing.sort_order = Number(payload.sort_order);
        }

        return existing.save();
    }

    static async deleteCatalogItem(id: string): Promise<IQuotationCatalogItem> {
        if (!mongoose.Types.ObjectId.isValid(id)) {
            throw new NotFoundError('Catalog item not found.');
        }

        const updated = await QuotationCatalogItem.findOneAndUpdate(
            { _id: id, isActive: true },
            { $set: { isActive: false } },
            { new: true }
        );
        if (!updated) {
            throw new NotFoundError('Catalog item not found.');
        }
        return updated;
    }

    // ── Quotations ────────────────────────────────────────────────────────────

    static async getNextQuoteNumber(): Promise<string> {
        const latestQuotes = await Quotation.find({ quote_no: /^REQ-\d+$/i })
            .select('quote_no')
            .sort({ createdAt: -1 })
            .limit(50)
            .lean();

        let maxSeq = 0;
        for (const q of latestQuotes) {
            const match = /^REQ-(\d+)$/i.exec(q.quote_no || '');
            if (match) {
                const parsed = parseInt(match[1], 10);
                if (Number.isFinite(parsed) && parsed > maxSeq) {
                    maxSeq = parsed;
                }
            }
        }

        const nextSeq = String(maxSeq + 1).padStart(3, '0');
        return `REQ-${nextSeq}`;
    }

    static async listQuotations(filters: QuotationQueryFilters = {}): Promise<IQuotation[]> {
        const query: Record<string, any> = {};

        if (filters.status && VALID_STATUSES.includes(filters.status as QuotationStatus)) {
            query.status = filters.status;
        }

        if (filters.q && filters.q.trim()) {
            const safePattern = new RegExp(escapeRegex(filters.q.trim()), 'i');
            query.$or = [
                { quote_no: safePattern },
                { customer_name: safePattern },
                { customer_phone: safePattern },
                { customer_location: safePattern },
            ];
        }

        return Quotation.find(query).sort({ createdAt: -1 }).lean();
    }

    static async getQuotationById(id: string): Promise<IQuotation> {
        if (!mongoose.Types.ObjectId.isValid(id)) {
            throw new NotFoundError('Quotation not found.');
        }

        const quotation = await Quotation.findById(id).lean();
        if (!quotation) {
            throw new NotFoundError('Quotation not found.');
        }
        return quotation;
    }

    private static buildValidatedQuotationFields(payload: Partial<IQuotation>) {
        const customerName = typeof payload.customer_name === 'string' ? payload.customer_name.trim() : '';
        if (!customerName) {
            throw new BadRequestError('Customer name is required.', 'CUSTOMER_NAME_REQUIRED');
        }

        const rawItems = Array.isArray(payload.items) ? payload.items : [];
        const items: IQuotationLineItem[] = rawItems
            .map(item => sanitizeQuotationLineItem(item))
            .filter(item => item.name.length > 0);

        if (items.length === 0) {
            throw new BadRequestError(
                'At least one machine or accessory is required in a quotation.',
                'QUOTATION_ITEMS_REQUIRED'
            );
        }

        const totals = calculateQuotationTotals(items, payload.discount_amount ?? 0);
        const date =
            typeof payload.date === 'string' && payload.date.trim()
                ? payload.date.trim()
                : getIstDateKey();

        return {
            quote_no: typeof payload.quote_no === 'string' ? payload.quote_no.trim() : '',
            date,
            valid_until: typeof payload.valid_until === 'string' ? payload.valid_until.trim() : '',
            customer_name: customerName,
            customer_phone: typeof payload.customer_phone === 'string' ? payload.customer_phone.trim() : '',
            customer_location:
                typeof payload.customer_location === 'string' ? payload.customer_location.trim() : '',
            items,
            discount_amount: totals.discount_amount,
            subtotal: totals.subtotal,
            gst_5_total: totals.gst_5_total,
            gst_18_total: totals.gst_18_total,
            total_gst: totals.total_gst,
            grand_total: totals.grand_total,
            notes: typeof payload.notes === 'string' ? payload.notes.trim() : '',
            terms: typeof payload.terms === 'string' ? payload.terms.trim() : '',
            status: normalizeStatus(payload.status),
        };
    }

    static async createQuotation(payload: Partial<IQuotation>): Promise<IQuotation> {
        const fields = this.buildValidatedQuotationFields(payload);
        if (!fields.quote_no) {
            fields.quote_no = await this.getNextQuoteNumber();
        }

        const quotation = new Quotation(fields);
        return quotation.save();
    }

    static async updateQuotation(id: string, payload: Partial<IQuotation>): Promise<IQuotation> {
        if (!mongoose.Types.ObjectId.isValid(id)) {
            throw new NotFoundError('Quotation not found.');
        }

        const existing = await Quotation.findById(id);
        if (!existing) {
            throw new NotFoundError('Quotation not found.');
        }

        const merged = {
            ...existing.toObject(),
            ...payload,
        };
        const fields = this.buildValidatedQuotationFields(merged);
        if (!fields.quote_no) {
            fields.quote_no = existing.quote_no;
        }

        Object.assign(existing, fields);
        return existing.save();
    }

    static async deleteQuotation(id: string): Promise<IQuotation> {
        if (!mongoose.Types.ObjectId.isValid(id)) {
            throw new NotFoundError('Quotation not found.');
        }

        const deleted = await Quotation.findByIdAndDelete(id);
        if (!deleted) {
            throw new NotFoundError('Quotation not found.');
        }
        return deleted;
    }
}
