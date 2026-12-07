import { Router } from 'express';
import {
  createTeamSchema,
  inviteEmployeeSchema,
  updateMemberSchema,
} from '@worksphere/shared';
import {
  createTeam,
  deleteTeam,
  inviteEmployee,
  listInvitations,
  listMembers,
  listTeams,
  revokeInvitation,
  updateMember,
  updateTeam,
} from '../controllers/teamController.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.use(authenticate);

router.get('/members', requirePermission('team:read'), listMembers);
router.patch(
  '/members/:membershipId',
  requirePermission('team:write'),
  validateBody(updateMemberSchema),
  updateMember
);

router.get('/teams', requirePermission('team:read'), listTeams);
router.post('/teams', requirePermission('team:write'), validateBody(createTeamSchema), createTeam);
router.patch('/teams/:id', requirePermission('team:write'), updateTeam);
router.delete('/teams/:id', requirePermission('team:write'), deleteTeam);

router.get('/invitations', requirePermission('team:read'), listInvitations);
router.post(
  '/invitations',
  requirePermission('team:invite'),
  validateBody(inviteEmployeeSchema),
  inviteEmployee
);
router.delete('/invitations/:id', requirePermission('team:invite'), revokeInvitation);

export default router;
