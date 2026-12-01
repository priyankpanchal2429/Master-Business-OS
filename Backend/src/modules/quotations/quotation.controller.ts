import { NextFunction, Request, Response } from 'express';
import { QuotationService } from './quotation.service';

export const listQuotationCatalog = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const items = await QuotationService.listCatalog({
            type: typeof req.query.type === 'string' ? req.query.type : undefined,
            category: typeof req.query.category === 'string' ? req.query.category : undefined,
            q: typeof req.query.q === 'string' ? req.query.q : undefined,
        });
        res.json({ success: true, data: items });
    } catch (error) {
        next(error);
    }
};

export const createQuotationCatalogItem = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const created = await QuotationService.createCatalogItem(req.body || {});
        res.status(201).json({ success: true, data: created });
    } catch (error) {
        next(error);
    }
};

export const updateQuotationCatalogItem = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const updated = await QuotationService.updateCatalogItem(req.params.id, req.body || {});
        res.json({ success: true, data: updated });
    } catch (error) {
        next(error);
    }
};

export const deleteQuotationCatalogItem = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        await QuotationService.deleteCatalogItem(req.params.id);
        res.json({ success: true, message: 'Catalog item deleted successfully' });
    } catch (error) {
        next(error);
    }
};

export const getNextQuotationNumber = async (
    _req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const quote_no = await QuotationService.getNextQuoteNumber();
        res.json({ success: true, data: { quote_no } });
    } catch (error) {
        next(error);
    }
};

export const listQuotations = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const quotations = await QuotationService.listQuotations({
            status: typeof req.query.status === 'string' ? req.query.status : undefined,
            q: typeof req.query.q === 'string' ? req.query.q : undefined,
        });
        res.json({ success: true, data: quotations });
    } catch (error) {
        next(error);
    }
};

export const getQuotationById = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const quotation = await QuotationService.getQuotationById(req.params.id);
        res.json({ success: true, data: quotation });
    } catch (error) {
        next(error);
    }
};

export const createQuotation = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const created = await QuotationService.createQuotation(req.body || {});
        res.status(201).json({ success: true, data: created });
    } catch (error) {
        next(error);
    }
};

export const updateQuotation = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const updated = await QuotationService.updateQuotation(req.params.id, req.body || {});
        res.json({ success: true, data: updated });
    } catch (error) {
        next(error);
    }
};

export const deleteQuotation = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        await QuotationService.deleteQuotation(req.params.id);
        res.json({ success: true, message: 'Quotation deleted successfully' });
    } catch (error) {
        next(error);
    }
};
