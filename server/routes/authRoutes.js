import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  changePassword,
  forgotPassword,
  login,
  logout,
  me,
  register,
  resetPassword,
  updateProfile,
} from '../controllers/authController.js';
import { authGuard } from '../middleware/auth.js';

const router = Router();

const resetLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: Number(process.env.RESET_RATE_LIMIT || 10),
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many reset requests. Try again later.' },
});

router.post('/register', register);
router.post('/login', login);
router.post('/logout', logout);
router.post('/forgot-password', resetLimiter, forgotPassword);
router.post('/reset-password', resetLimiter, resetPassword);
router.get('/me', authGuard, me);
router.patch('/profile', authGuard, updateProfile);
router.post('/change-password', authGuard, changePassword);

export default router;
