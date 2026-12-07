import { Router } from 'express';
import {
  convertLeadSchema,
  createLeadSchema,
  updateLeadSchema,
} from '@worksphere/shared';
import {
  convertLeadToCustomer,
  createLead,
  deleteLead,
  exportLeads,
  getLeadById,
  importLeads,
  listLeads,
  updateLead,
} from '../controllers/leadController.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.use(authenticate);

router.get('/', requirePermission('lead:read'), listLeads);
router.get('/export', requirePermission('lead:read'), exportLeads);
router.post('/import', requirePermission('lead:write'), importLeads);
router.post('/', requirePermission('lead:write'), validateBody(createLeadSchema), createLead);
router.get('/:id', requirePermission('lead:read'), getLeadById);
router.patch('/:id', requirePermission('lead:write'), validateBody(updateLeadSchema), updateLead);
router.post(
  '/:id/convert',
  requirePermission('lead:convert'),
  validateBody(convertLeadSchema),
  convertLeadToCustomer
);
router.delete('/:id', requirePermission('lead:delete'), deleteLead);

export default router;
