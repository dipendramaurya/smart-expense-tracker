import express from 'express';
import { registerUser, loginUser, getUserProfile, updateUserAvatar } from '../controllers/authController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.post('/register', registerUser);
router.post('/login', loginUser);
router.get('/profile', protect, getUserProfile);
router.patch('/profile/avatar', protect, updateUserAvatar);

export default router;