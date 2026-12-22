import { Router } from 'express';
import authRoutes from './modules/auth/auth.routes';
import categoriesRoutes from './modules/categories/categories.routes';
import providersRoutes from './modules/providers/providers.routes';
import bookingsRoutes from './modules/bookings/bookings.routes';
import paymentsRoutes from './modules/payments/payments.routes';
import notificationsRoutes from './modules/notifications/notifications.routes';
import chatRoutes from './modules/chat/chat.routes';
import remindersRoutes from './modules/reminders/reminders.routes';
import reviewsRoutes from './modules/reviews/reviews.routes';
import adminRoutes from './modules/admin/admin.routes';

const router = Router();

router.use('/auth', authRoutes);
router.use('/categories', categoriesRoutes);
router.use('/providers', providersRoutes);
router.use('/bookings', bookingsRoutes);
router.use('/payments', paymentsRoutes);
router.use('/notifications', notificationsRoutes);
router.use('/chat', chatRoutes);
router.use('/reminders', remindersRoutes);
router.use('/reviews', reviewsRoutes);
router.use('/admin', adminRoutes);

export default router;
