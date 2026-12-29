import express from 'express';
import {
	createHousehold,
	createSettlement,
	createSharedExpense,
	deleteSettlement,
	deleteSharedExpense,
	getHouseholdLedger,
	getHouseholds,
	joinHousehold,
} from '../controllers/householdController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/', protect, getHouseholds);
router.post('/', protect, createHousehold);
router.post('/join', protect, joinHousehold);
router.get('/:id', protect, getHouseholdLedger);
router.post('/:id/expenses', protect, createSharedExpense);
router.post('/:id/settlements', protect, createSettlement);
router.delete('/:id/expenses/:expenseId', protect, deleteSharedExpense);
router.delete('/:id/settlements/:settlementId', protect, deleteSettlement);

export default router;
