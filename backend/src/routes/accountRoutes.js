import express from 'express';
import {
	createAccount,
	createAccountTransfer,
	deleteAccount,
	getAccounts,
	getAccountTransfers,
	updateAccount,
} from '../controllers/accountController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/', protect, getAccounts);
router.get('/transfers', protect, getAccountTransfers);
router.post('/', protect, createAccount);
router.post('/transfers', protect, createAccountTransfer);
router.patch('/:id', protect, updateAccount);
router.delete('/:id', protect, deleteAccount);

export default router;
