import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { Types } from 'mongoose';
import {
  CreateTeamInput,
  InviteEmployeeInput,
  ROLE_HIERARCHY,
  UpdateMemberInput,
} from '@worksphere/shared';
import {
  Invitation,
  Organization,
  OrganizationMembership,
  Task,
  Team,
  User,
} from '../models/index.js';
import { createAndEmitNotification, logActivity, logAudit } from '../services/notificationService.js';
import { emitToOrganization } from '../sockets/socketServer.js';
import { AppError } from '../utils/errors.js';
import { sendTransactionalEmail } from '../utils/email.js';

function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

export async function listMembers(req: Request, res: Response, next: NextFunction) {
  try {
    const { organizationId } = req.auth!;
    const search = String(req.query.search || '').trim().toLowerCase();
    const department = String(req.query.department || '').trim();
    const role = String(req.query.role || '').trim();

    const memberships = await OrganizationMembership.find({
      organizationId,
      ...(department ? { department } : {}),
      ...(role ? { role } : {}),
    })
      .populate('userId', 'firstName lastName email phone avatarUrl lastLoginAt isEmailVerified')
      .populate('teamIds', 'name color department')
      .sort({ role: 1, joinedAt: 1 })
      .lean();

    const taskAggregation = await Task.aggregate([
      {
        $match: {
          organizationId: new Types.ObjectId(organizationId),
        },
      },
      { $unwind: '$assignees' },
      {
        $group: {
          _id: '$assignees',
          totalAssigned: { $sum: 1 },
          completed: {
            $sum: { $cond: [{ $eq: ['$status', 'DONE'] }, 1, 0] },
          },
          inProgress: {
            $sum: {
              $cond: [{ $in: ['$status', ['IN_PROGRESS', 'IN_REVIEW']] }, 1, 0],
            },
          },
          pending: {
            $sum: {
              $cond: [{ $in: ['$status', ['BACKLOG', 'TODO']] }, 1, 0],
            },
          },
          overdue: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $ne: ['$status', 'DONE'] },
                    { $ne: ['$dueDate', null] },
                    { $lt: ['$dueDate', new Date()] },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
    ]);

    const workloadMap = new Map(
      taskAggregation.map((w) => [
        String(w._id),
        {
          totalAssigned: w.totalAssigned,
          completed: w.completed,
          inProgress: w.inProgress,
          pending: w.pending,
          overdue: w.overdue,
          completionRate:
            w.totalAssigned > 0 ? Math.round((w.completed / w.totalAssigned) * 100) : 0,
        },
      ])
    );

    const formatted = memberships
      .filter((m) => m.userId)
      .map((m) => {
        const u = m.userId as unknown as {
          _id: Types.ObjectId;
          firstName: string;
          lastName: string;
          email: string;
          phone: string;
          avatarUrl: string;
          lastLoginAt?: Date;
        };
        const userIdStr = String(u._id);
        return {
          membershipId: String(m._id),
          userId: userIdStr,
          firstName: u.firstName,
          lastName: u.lastName,
          fullName: `${u.firstName} ${u.lastName}`.trim(),
          email: u.email,
          phone: u.phone || '',
          avatarUrl: u.avatarUrl || '',
          role: m.role,
          department: m.department,
          jobTitle: m.jobTitle,
          status: m.status,
          teams: m.teamIds,
          joinedAt: m.joinedAt,
          lastLoginAt: u.lastLoginAt,
          workload: workloadMap.get(userIdStr) || {
            totalAssigned: 0,
            completed: 0,
            inProgress: 0,
            pending: 0,
            overdue: 0,
            completionRate: 0,
          },
        };
      })
      .filter((item) => {
        if (!search) return true;
        return (
          item.fullName.toLowerCase().includes(search) ||
          item.email.toLowerCase().includes(search) ||
          item.department.toLowerCase().includes(search) ||
          item.jobTitle.toLowerCase().includes(search)
        );
      });

    return res.status(200).json({
      success: true,
      data: formatted,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateMember(req: Request, res: Response, next: NextFunction) {
  try {
    const auth = req.auth!;
    const input = req.body as UpdateMemberInput;

    const membership = await OrganizationMembership.findOne({
      _id: req.params.membershipId,
      organizationId: auth.organizationId,
    }).populate('userId', 'firstName lastName email');

    if (!membership) {
      throw AppError.notFound('Organization member not found');
    }

    if (input.role && input.role !== membership.role) {
      if (ROLE_HIERARCHY[auth.role] < ROLE_HIERARCHY['ORG_ADMIN']) {
        throw AppError.forbidden('Only Organization Admins can modify member roles');
      }
      if (input.role === 'SUPER_ADMIN' && !auth.isSuperAdmin) {
        throw AppError.forbidden('Cannot assign Super Admin role');
      }
    }

    if (
      (input.status === 'INACTIVE' || (input.role && input.role !== 'ORG_ADMIN')) &&
      membership.role === 'ORG_ADMIN'
    ) {
      const activeAdmins = await OrganizationMembership.countDocuments({
        organizationId: auth.organizationId,
        role: 'ORG_ADMIN',
        status: 'ACTIVE',
      });
      if (activeAdmins <= 1) {
        throw AppError.conflict('Cannot demote or deactivate the sole active Organization Admin');
      }
    }

    Object.assign(membership, input);
    await membership.save();

    await logAudit({
      organizationId: auth.organizationId,
      actorId: auth.userId,
      actorEmail: auth.email,
      category: 'RBAC',
      action: 'MEMBER_UPDATED',
      details: {
        membershipId: String(membership._id),
        changes: input,
      },
    });

    return res.status(200).json({
      success: true,
      data: membership,
    });
  } catch (error) {
    next(error);
  }
}

export async function listTeams(req: Request, res: Response, next: NextFunction) {
  try {
    const { organizationId } = req.auth!;
    const teams = await Team.find({ organizationId })
      .populate('leadId', 'firstName lastName email avatarUrl')
      .populate('members', 'firstName lastName email avatarUrl')
      .sort({ name: 1 })
      .lean();

    return res.status(200).json({
      success: true,
      data: teams,
    });
  } catch (error) {
    next(error);
  }
}

export async function createTeam(req: Request, res: Response, next: NextFunction) {
  try {
    const auth = req.auth!;
    const input = req.body as CreateTeamInput;

    const memberIds = Array.from(
      new Set([...(input.members || []), ...(input.leadId ? [input.leadId] : [])])
    );

    const team = await Team.create({
      ...input,
      organizationId: auth.organizationId,
      leadId: input.leadId || auth.userId,
      members: memberIds,
    });

    if (memberIds.length > 0) {
      await OrganizationMembership.updateMany(
        {
          organizationId: auth.organizationId,
          userId: { $in: memberIds },
        },
        { $addToSet: { teamIds: team._id } }
      );
    }

    const populated = await Team.findById(team._id)
      .populate('leadId', 'firstName lastName email avatarUrl')
      .populate('members', 'firstName lastName email avatarUrl')
      .lean();

    await logActivity({
      organizationId: auth.organizationId,
      actorId: auth.userId,
      entityType: 'TEAM',
      entityId: team._id,
      action: 'TEAM_CREATED',
      description: `Created team "${team.name}" (${team.department})`,
    });

    return res.status(201).json({
      success: true,
      data: populated,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateTeam(req: Request, res: Response, next: NextFunction) {
  try {
    const auth = req.auth!;
    const input = req.body as Partial<CreateTeamInput>;

    const team = await Team.findOneAndUpdate(
      { _id: req.params.id, organizationId: auth.organizationId },
      { $set: input },
      { new: true }
    )
      .populate('leadId', 'firstName lastName email avatarUrl')
      .populate('members', 'firstName lastName email avatarUrl')
      .lean();

    if (!team) {
      throw AppError.notFound('Team not found');
    }

    return res.status(200).json({
      success: true,
      data: team,
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteTeam(req: Request, res: Response, next: NextFunction) {
  try {
    const { organizationId } = req.auth!;
    const deleted = await Team.findOneAndDelete({
      _id: req.params.id,
      organizationId,
    });

    if (!deleted) {
      throw AppError.notFound('Team not found');
    }

    await OrganizationMembership.updateMany(
      { organizationId, teamIds: deleted._id },
      { $pull: { teamIds: deleted._id } }
    );

    return res.status(200).json({
      success: true,
      data: { id: String(deleted._id), deleted: true },
    });
  } catch (error) {
    next(error);
  }
}

export async function listInvitations(req: Request, res: Response, next: NextFunction) {
  try {
    const { organizationId } = req.auth!;
    const invitations = await Invitation.find({ organizationId })
      .populate('invitedBy', 'firstName lastName email')
      .populate('teamId', 'name color')
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      data: invitations,
    });
  } catch (error) {
    next(error);
  }
}

export async function inviteEmployee(req: Request, res: Response, next: NextFunction) {
  try {
    const auth = req.auth!;
    const input = req.body as InviteEmployeeInput;

    if (input.role === 'SUPER_ADMIN') {
      throw AppError.forbidden('Cannot invite someone as Platform Super Admin');
    }
    if (input.role === 'ORG_ADMIN' && ROLE_HIERARCHY[auth.role] < ROLE_HIERARCHY['ORG_ADMIN']) {
      throw AppError.forbidden('Only Organization Admins can invite another Organization Admin');
    }

    const existingUser = await User.findOne({ email: input.email });
    if (existingUser) {
      const existingMember = await OrganizationMembership.findOne({
        organizationId: auth.organizationId,
        userId: existingUser._id,
        status: 'ACTIVE',
      });
      if (existingMember) {
        throw AppError.conflict('This user is already an active member of your organization');
      }
    }

    const organization = await Organization.findById(auth.organizationId).lean();
    const rawToken = crypto.randomBytes(24).toString('hex');
    const tokenHash = hashToken(rawToken);

    const invitation = await Invitation.create({
      organizationId: auth.organizationId,
      email: input.email,
      firstName: input.firstName || '',
      lastName: input.lastName || '',
      role: input.role,
      department: input.department || 'Engineering',
      jobTitle: input.jobTitle || 'Specialist',
      teamId: input.teamId || null,
      tokenHash,
      rawTokenPreview: rawToken,
      status: 'PENDING',
      invitedBy: auth.userId,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });

    const inviteUrl = `/accept-invitation?token=${rawToken}&email=${encodeURIComponent(input.email)}`;

    await sendTransactionalEmail({
      to: input.email,
      subject: `You've been invited to join ${organization?.name || 'WorkSphere'}`,
      html: `<p>Hi ${input.firstName || 'there'},</p><p>${auth.firstName} ${auth.lastName} invited you to join <strong>${organization?.name}</strong> as <strong>${input.role}</strong>.</p><p>Accept link: <code>${inviteUrl}</code></p>`,
    });

    if (existingUser) {
      await createAndEmitNotification({
        organizationId: auth.organizationId,
        recipientId: existingUser._id,
        actorId: auth.userId,
        type: 'ORG_INVITATION',
        title: `Invitation to ${organization?.name}`,
        message: `${auth.firstName} ${auth.lastName} invited you to join ${organization?.name}.`,
        link: inviteUrl,
        entityType: 'INVITATION',
        entityId: invitation._id,
      });
    }

    await logAudit({
      organizationId: auth.organizationId,
      actorId: auth.userId,
      actorEmail: auth.email,
      category: 'RBAC',
      action: 'EMPLOYEE_INVITED',
      details: { email: input.email, role: input.role, department: input.department },
    });

    const populated = await Invitation.findById(invitation._id)
      .populate('invitedBy', 'firstName lastName email')
      .populate('teamId', 'name color')
      .lean();

    emitToOrganization(auth.organizationId, 'invitation:created', populated);

    return res.status(201).json({
      success: true,
      data: {
        ...populated,
        inviteUrl,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function revokeInvitation(req: Request, res: Response, next: NextFunction) {
  try {
    const auth = req.auth!;
    const invitation = await Invitation.findOneAndUpdate(
      { _id: req.params.id, organizationId: auth.organizationId },
      { $set: { status: 'REVOKED' } },
      { new: true }
    ).lean();

    if (!invitation) {
      throw AppError.notFound('Invitation not found');
    }

    return res.status(200).json({
      success: true,
      data: invitation,
    });
  } catch (error) {
    next(error);
  }
}
