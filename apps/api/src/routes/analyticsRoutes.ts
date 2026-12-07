import { Router } from 'express';
import {
  getOverviewAnalytics,
  getProjectAnalytics,
  getSalesAnalytics,
} from '../controllers/analyticsController.js';
import { authenticate, requirePermission } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router.get('/overview', requirePermission('analytics:read'), getOverviewAnalytics);
router.get('/sales', requirePermission('analytics:read'), getSalesAnalytics);
router.get('/projects', requirePermission('analytics:read'), getProjectAnalytics);

export default router;
