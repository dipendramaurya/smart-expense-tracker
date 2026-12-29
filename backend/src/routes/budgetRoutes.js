import express from 'express';
import { updateBudget, updateCategoryBudgets, getBudgetStatus } from '../controllers/budgetController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.put('/', protect, updateBudget);
router.put('/categories', protect, updateCategoryBudgets);
router.get('/status', protect, getBudgetStatus);

export default router;