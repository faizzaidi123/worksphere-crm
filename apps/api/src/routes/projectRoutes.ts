import { Router } from 'express';
import { createProjectSchema, updateProjectSchema } from '@worksphere/shared';
import {
  createProject,
  deleteProject,
  getProjectById,
  listProjects,
  updateProject,
} from '../controllers/projectController.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.use(authenticate);

router.get('/', requirePermission('project:read'), listProjects);
router.post('/', requirePermission('project:write'), validateBody(createProjectSchema), createProject);
router.get('/:id', requirePermission('project:read'), getProjectById);
router.patch(
  '/:id',
  requirePermission('project:write'),
  validateBody(updateProjectSchema),
  updateProject
);
router.delete('/:id', requirePermission('project:delete'), deleteProject);

export default router;
