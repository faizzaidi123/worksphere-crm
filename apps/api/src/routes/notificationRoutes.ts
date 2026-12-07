import { Router } from 'express';
import { updateNotificationPrefsSchema } from '@worksphere/shared';
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  updateNotificationPreferences,
} from '../controllers/notificationController.js';
import { authenticate } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.use(authenticate);

router.get('/', listNotifications);
router.patch('/:id/read', markNotificationRead);
router.post('/read-all', markAllNotificationsRead);
router.patch(
  '/preferences',
  validateBody(updateNotificationPrefsSchema),
  updateNotificationPreferences
);

export default router;
