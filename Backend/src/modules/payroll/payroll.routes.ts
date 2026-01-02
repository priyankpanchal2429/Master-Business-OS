import { Router } from 'express';

const router = Router();

router.get('/draft', (req, res) => {
    res.json({ status: 'DRAFT', month: '2025-12', total: 45000, employees: 2 });
});

router.post('/finalize', (req, res) => {
    // Logic: verify month not already closed
    res.json({ status: 'FINALIZED', transactionId: 'TXN-' + Date.now() });
});

export default router;
