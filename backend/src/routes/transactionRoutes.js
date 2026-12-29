import express from 'express';
import { getTransactions, addTransaction, deleteTransaction, restoreTransaction, updateTransaction } from '../controllers/transactionController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.route('/')
  .get(protect, getTransactions)
  .post(protect, addTransaction);

router.route('/:id')
  .patch(protect, updateTransaction)
  .delete(protect, deleteTransaction);
router.post('/:id/restore', protect, restoreTransaction);

export default router;