import { Router } from 'express';
import { AuthController } from './auth.controller';
import { requireAuth } from '../../middlewares/auth';
import { authRateLimiter } from '../../middlewares/rateLimit';

const router = Router();

router.post('/signup', authRateLimiter, AuthController.register);
router.post('/login', authRateLimiter, AuthController.login);
router.post('/refresh', authRateLimiter, AuthController.refresh);
router.post('/logout', AuthController.logout);
router.post('/logout-everywhere', requireAuth, AuthController.logoutEverywhere);
router.get('/me', requireAuth, AuthController.me);
router.get('/profile', requireAuth, AuthController.getProfile);
router.patch('/profile', requireAuth, AuthController.updateProfile);

export default router;
