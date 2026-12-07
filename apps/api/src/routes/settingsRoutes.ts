import { Router } from 'express';
import { updateOrgSettingsSchema } from '@worksphere/shared';
import {
  createApiKey,
  getOrganizationSettings,
  listApiKeys,
  listAuditAndActivityLogs,
  listPlatformOrganizations,
  revokeApiKey,
  testSecurityWebhook,
  updateOrganizationSettings,
  updatePlatformOrganizationStatus,
  updateUserProfile,
  verifyAuditIntegrityEndpoint,
} from '../controllers/settingsController.js';
import { authenticate, requirePermission, requireSuperAdmin } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.use(authenticate);

router.get('/organization', requirePermission('org:settings:read'), getOrganizationSettings);
router.patch(
  '/organization',
  requirePermission('org:settings:write'),
  validateBody(updateOrgSettingsSchema),
  updateOrganizationSettings
);
router.patch('/profile', updateUserProfile);

router.get('/audit-logs', requirePermission('org:audit:read'), listAuditAndActivityLogs);
router.get(
  '/audit-logs/verify-integrity',
  requirePermission('org:audit:read'),
  verifyAuditIntegrityEndpoint
);

router.get('/api-keys', requirePermission('org:settings:read'), listApiKeys);
router.post('/api-keys', requirePermission('org:settings:write'), createApiKey);
router.delete('/api-keys/:id', requirePermission('org:settings:write'), revokeApiKey);

router.post('/webhooks/test', requirePermission('org:settings:write'), testSecurityWebhook);

// Platform Super Admin endpoints
router.get('/platform/organizations', requireSuperAdmin, listPlatformOrganizations);
router.patch(
  '/platform/organizations/:id/status',
  requireSuperAdmin,
  updatePlatformOrganizationStatus
);

export default router;
