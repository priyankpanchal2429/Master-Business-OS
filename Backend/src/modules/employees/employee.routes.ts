import { Router } from 'express';
import {
    createEmployee,
    getEmployees,
    getEmployeeById,
    updateEmployee,
    deleteEmployee,
    getEmployeeAvatar,
    reorderEmployees
} from './employee.controller';
import {
    getArchiveStats,
    logArchiveDownload,
    toggleArchiveLock
} from './archive.controller';
import { protect } from '../../middlewares/auth.middleware';
import { LoanController } from '../loans/loan.controller';

const router = Router();

// Apply Auth to all
router.use(protect);

// --- LOAN DISBURSEMENT SYSTEM ---
router.post('/:employeeId/loans', LoanController.addLoan);
router.get('/:employeeId/loans', LoanController.getLoans);
router.put('/:employeeId/loans/:loanId', LoanController.updateLoan);
router.delete('/:employeeId/loans/:loanId', LoanController.deleteLoan);

router.get('/:employeeId/loans/ledger', LoanController.getLedger);
router.put('/:employeeId/loans/ledger/:id', LoanController.updateDeduction);

// Archive Routes
router.get('/:id/archive/stats', getArchiveStats);
router.post('/:id/archive/log', logArchiveDownload);
router.put('/:id/archive/lock', toggleArchiveLock);

// Routes
router.post('/', createEmployee);
router.get('/', getEmployees); // Controller handles filtering
router.put('/reorder', reorderEmployees); // Bulk Reorder
router.get('/:id/avatar', getEmployeeAvatar); // Lazy Avatar Load
router.get('/:id', getEmployeeById);

router.put('/:id', updateEmployee);
router.delete('/:id', deleteEmployee);

export default router;
