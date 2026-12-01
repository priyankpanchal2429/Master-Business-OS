import { Router } from 'express';
import { protect } from '../../middlewares/auth.middleware';
import {
    listQuotationCatalog,
    createQuotationCatalogItem,
    updateQuotationCatalogItem,
    deleteQuotationCatalogItem,
    getNextQuotationNumber,
    listQuotations,
    getQuotationById,
    createQuotation,
    updateQuotation,
    deleteQuotation,
} from './quotation.controller';

const router = Router();

router.use(protect);

router.get('/catalog', listQuotationCatalog);
router.post('/catalog', createQuotationCatalogItem);
router.put('/catalog/:id', updateQuotationCatalogItem);
router.delete('/catalog/:id', deleteQuotationCatalogItem);

router.get('/next-number', getNextQuotationNumber);
router.get('/', listQuotations);
router.post('/', createQuotation);
router.get('/:id', getQuotationById);
router.put('/:id', updateQuotation);
router.delete('/:id', deleteQuotation);

export default router;
