import { Router } from 'express';

const router = Router();

router.get('/dashboard', (req, res) => {
    res.json({
        revenue: 12500,
        employees: 24,
        inventory_value: 45200,
        pending_tasks: 3
    });
});

export default router;
