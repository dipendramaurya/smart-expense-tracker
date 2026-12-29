import express from 'express';
import {
	contributeToSavingsGoal,
	createSavingsGoal,
	deleteSavingsGoal,
	getSavingsGoals,
} from '../controllers/savingsGoalController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.route('/').get(protect, getSavingsGoals).post(protect, createSavingsGoal);
router.post('/:id/contribute', protect, contributeToSavingsGoal);
router.delete('/:id', protect, deleteSavingsGoal);

export default router;
