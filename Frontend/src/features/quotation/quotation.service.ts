import api from '../../services/api';
import {
    QuotationCatalogInput,
    QuotationCatalogItem,
    QuotationRecord,
} from './quotation.types';

export function extractQuotationError(error: any, fallback: string): string {
    return (
        error?.response?.data?.error?.message ||
        error?.response?.data?.message ||
        error?.message ||
        fallback
    );
}

// ── Catalog API (Machines & Accessories) ──────────────────────────────────────

export async function getQuotationCatalog(params?: {
    type?: 'machine' | 'accessory';
    category?: string;
    q?: string;
}): Promise<QuotationCatalogItem[]> {
    const res = await api.get('/quotations/catalog', { params });
    return res.data?.data || [];
}

export async function createQuotationCatalogItem(
    payload: QuotationCatalogInput
): Promise<QuotationCatalogItem> {
    const res = await api.post('/quotations/catalog', payload);
    return res.data.data;
}

export async function updateQuotationCatalogItem(
    id: string,
    payload: Partial<QuotationCatalogInput>
): Promise<QuotationCatalogItem> {
    const res = await api.put(`/quotations/catalog/${id}`, payload);
    return res.data.data;
}

export async function deleteQuotationCatalogItem(id: string): Promise<void> {
    await api.delete(`/quotations/catalog/${id}`);
}

// ── Quotation Documents API ───────────────────────────────────────────────────

export async function getNextQuoteNumber(): Promise<string> {
    const res = await api.get('/quotations/next-number');
    return res.data?.data?.quote_no || 'REQ-001';
}

export async function getQuotations(params?: {
    status?: string;
    q?: string;
}): Promise<QuotationRecord[]> {
    const res = await api.get('/quotations', { params });
    return res.data?.data || [];
}

export async function getQuotationById(id: string): Promise<QuotationRecord> {
    const res = await api.get(`/quotations/${id}`);
    return res.data.data;
}

export async function createQuotation(
    payload: Partial<QuotationRecord>
): Promise<QuotationRecord> {
    const res = await api.post('/quotations', payload);
    return res.data.data;
}

export async function updateQuotation(
    id: string,
    payload: Partial<QuotationRecord>
): Promise<QuotationRecord> {
    const res = await api.put(`/quotations/${id}`, payload);
    return res.data.data;
}

export async function deleteQuotation(id: string): Promise<void> {
    await api.delete(`/quotations/${id}`);
}
