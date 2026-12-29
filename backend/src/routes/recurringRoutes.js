import express from 'express';
import {
	createRecurringTransaction,
	deleteRecurringTransaction,
	getRecurringTransactions,
	updateRecurringStatus,
} from '../controllers/recurringController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.route('/').get(protect, getRecurringTransactions).post(protect, createRecurringTransaction);
router.patch('/:id', protect, updateRecurringStatus);
router.delete('/:id', protect, deleteRecurringTransaction);

export default router;