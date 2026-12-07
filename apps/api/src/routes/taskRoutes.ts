import { Router } from 'express';
import {
  createCommentSchema,
  createTaskSchema,
  updateTaskSchema,
  updateTaskStatusSchema,
} from '@worksphere/shared';
import {
  addTaskAttachment,
  addTaskComment,
  createTask,
  deleteTask,
  getTaskById,
  listTasks,
  updateTask,
  updateTaskStatus,
  uploadAttachmentMiddleware,
} from '../controllers/taskController.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.use(authenticate);

router.get('/', requirePermission('task:read'), listTasks);
router.post('/', requirePermission('task:write'), validateBody(createTaskSchema), createTask);
router.get('/:id', requirePermission('task:read'), getTaskById);
router.patch('/:id', requirePermission('task:write'), validateBody(updateTaskSchema), updateTask);
router.patch(
  '/:id/status',
  requirePermission('task:write'),
  validateBody(updateTaskStatusSchema),
  updateTaskStatus
);
router.post(
  '/:id/comments',
  requirePermission('task:write'),
  validateBody(createCommentSchema),
  addTaskComment
);
router.post(
  '/:id/attachments',
  requirePermission('task:write'),
  uploadAttachmentMiddleware.single('file'),
  addTaskAttachment
);
router.delete('/:id', requirePermission('task:delete'), deleteTask);

export default router;
