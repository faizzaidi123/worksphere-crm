import { Router } from 'express';
import { createCustomerSchema, updateCustomerSchema } from '@worksphere/shared';
import {
  addCustomerInteraction,
  createCustomer,
  deleteCustomer,
  getCustomerById,
  listCustomers,
  updateCustomer,
} from '../controllers/customerController.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.use(authenticate);

router.get('/', requirePermission('customer:read'), listCustomers);
router.post('/', requirePermission('customer:write'), validateBody(createCustomerSchema), createCustomer);
router.get('/:id', requirePermission('customer:read'), getCustomerById);
router.patch('/:id', requirePermission('customer:write'), validateBody(updateCustomerSchema), updateCustomer);
router.post('/:id/interactions', requirePermission('customer:write'), addCustomerInteraction);
router.delete('/:id', requirePermission('customer:delete'), deleteCustomer);

export default router;
