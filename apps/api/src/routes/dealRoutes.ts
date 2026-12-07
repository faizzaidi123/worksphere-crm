import { Router } from 'express';
import {
  createDealSchema,
  updateDealSchema,
  updateDealStageSchema,
} from '@worksphere/shared';
import {
  createDeal,
  deleteDeal,
  getDealById,
  listDeals,
  updateDeal,
  updateDealStage,
} from '../controllers/dealController.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.use(authenticate);

router.get('/', requirePermission('deal:read'), listDeals);
router.post('/', requirePermission('deal:write'), validateBody(createDealSchema), createDeal);
router.get('/:id', requirePermission('deal:read'), getDealById);
router.patch('/:id', requirePermission('deal:write'), validateBody(updateDealSchema), updateDeal);
router.patch(
  '/:id/stage',
  requirePermission('deal:write'),
  validateBody(updateDealStageSchema),
  updateDealStage
);
router.delete('/:id', requirePermission('deal:delete'), deleteDeal);

export default router;
