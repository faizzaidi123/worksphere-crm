import { Request, Response, NextFunction } from 'express';
import { FilterQuery, Types } from 'mongoose';
import { CreateProjectInput, UpdateProjectInput } from '@worksphere/shared';
import {
  ActivityLog,
  Attachment,
  Comment,
  IProject,
  Project,
  Task,
} from '../models/index.js';
import { createAndEmitNotification, logActivity } from '../services/notificationService.js';
import { emitToOrganization } from '../sockets/socketServer.js';
import { AppError } from '../utils/errors.js';

export async function recalculateProjectProgress(
  organizationId: string | Types.ObjectId,
  projectId: string | Types.ObjectId
): Promise<number> {
  const [tasks, project] = await Promise.all([
    Task.find({ organizationId, projectId }).select('status').lean(),
    Project.findOne({ _id: projectId, organizationId }),
  ]);

  if (!project) return 0;

  if (tasks.length === 0) {
    const milestoneTotal = project.milestones.length;
    if (milestoneTotal > 0) {
      const completedMilestones = project.milestones.filter((m) => m.completed).length;
      project.progress = Math.round((completedMilestones / milestoneTotal) * 100);
    } else {
      project.progress = project.status === 'COMPLETED' ? 100 : 0;
    }
  } else {
    const doneCount = tasks.filter((t) => t.status === 'DONE').length;
    project.progress = Math.round((doneCount / tasks.length) * 100);
  }

  await project.save();
  return project.progress;
}

export async function listProjects(req: Request, res: Response, next: NextFunction) {
  try {
    const { organizationId } = req.auth!;
    const search = String(req.query.search || '').trim();
    const status = String(req.query.status || '').trim();
    const priority = String(req.query.priority || '').trim();
    const isArchived = req.query.isArchived === 'true';

    const filter: FilterQuery<IProject> = {
      organizationId,
      isArchived,
    };

    if (status) filter.status = status;
    if (priority) filter.priority = priority;
    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: regex }, { code: regex }, { description: regex }];
    }

    const projects = await Project.find(filter)
      .populate('ownerId', 'firstName lastName email avatarUrl')
      .populate('members', 'firstName lastName email avatarUrl')
      .populate('customerId', 'companyName contactName')
      .populate('teamId', 'name color')
      .sort({ createdAt: -1 })
      .lean();

    const projectIds = projects.map((p) => p._id);
    const taskCounts = await Task.aggregate([
      {
        $match: {
          organizationId: new Types.ObjectId(organizationId),
          projectId: { $in: projectIds },
        },
      },
      {
        $group: {
          _id: '$projectId',
          totalTasks: { $sum: 1 },
          completedTasks: {
            $sum: { $cond: [{ $eq: ['$status', 'DONE'] }, 1, 0] },
          },
        },
      },
    ]);

    const countMap = new Map(
      taskCounts.map((c) => [
        String(c._id),
        { totalTasks: c.totalTasks, completedTasks: c.completedTasks },
      ])
    );

    const enriched = projects.map((p) => ({
      ...p,
      taskStats: countMap.get(String(p._id)) || { totalTasks: 0, completedTasks: 0 },
    }));

    return res.status(200).json({
      success: true,
      data: enriched,
    });
  } catch (error) {
    next(error);
  }
}

export async function getProjectById(req: Request, res: Response, next: NextFunction) {
  try {
    const { organizationId } = req.auth!;
    const project = await Project.findOne({
      _id: req.params.id,
      organizationId,
    })
      .populate('ownerId', 'firstName lastName email avatarUrl')
      .populate('members', 'firstName lastName email avatarUrl')
      .populate('customerId', 'companyName contactName email')
      .populate('teamId', 'name color department')
      .lean();

    if (!project) {
      throw AppError.notFound('Project not found');
    }

    const [tasks, activities, comments, attachments] = await Promise.all([
      Task.find({ organizationId, projectId: project._id })
        .populate('assignees', 'firstName lastName email avatarUrl')
        .populate('reporterId', 'firstName lastName email')
        .sort({ order: 1, createdAt: -1 })
        .lean(),
      ActivityLog.find({
        organizationId,
        entityType: 'PROJECT',
        entityId: project._id,
      })
        .populate('actorId', 'firstName lastName email avatarUrl')
        .sort({ createdAt: -1 })
        .limit(30)
        .lean(),
      Comment.find({
        organizationId,
        entityType: 'PROJECT',
        entityId: project._id,
      })
        .populate('authorId', 'firstName lastName email avatarUrl')
        .sort({ createdAt: 1 })
        .lean(),
      Attachment.find({
        organizationId,
        entityType: 'PROJECT',
        entityId: project._id,
      })
        .populate('uploadedBy', 'firstName lastName email')
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        ...project,
        tasks,
        activities,
        comments,
        attachments,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function createProject(req: Request, res: Response, next: NextFunction) {
  try {
    const auth = req.auth!;
    const input = req.body as CreateProjectInput;

    const code =
      input.code ||
      input.name
        .replace(/[^a-zA-Z0-9]/g, '')
        .slice(0, 4)
        .toUpperCase() +
        '-' +
        Math.floor(10 + Math.random() * 90);

    const memberSet = new Set<string>([
      auth.userId,
      ...(input.ownerId ? [input.ownerId] : []),
      ...(input.members || []),
    ]);

    const project = await Project.create({
      ...input,
      code,
      organizationId: auth.organizationId,
      ownerId: input.ownerId || auth.userId,
      customerId: input.customerId || null,
      teamId: input.teamId || null,
      members: Array.from(memberSet),
      startDate: input.startDate ? new Date(input.startDate) : new Date(),
      dueDate: input.dueDate ? new Date(input.dueDate) : null,
      createdBy: auth.userId,
    });

    const populated = await Project.findById(project._id)
      .populate('ownerId', 'firstName lastName email avatarUrl')
      .populate('members', 'firstName lastName email avatarUrl')
      .populate('customerId', 'companyName contactName')
      .lean();

    await logActivity({
      organizationId: auth.organizationId,
      actorId: auth.userId,
      entityType: 'PROJECT',
      entityId: project._id,
      action: 'PROJECT_CREATED',
      description: `Created project "${project.name}" (${project.code})`,
    });

    for (const memberId of memberSet) {
      if (memberId !== auth.userId) {
        await createAndEmitNotification({
          organizationId: auth.organizationId,
          recipientId: memberId,
          actorId: auth.userId,
          type: 'PROJECT_UPDATED',
          title: 'Added to Project',
          message: `${auth.firstName} ${auth.lastName} added you to project "${project.name}".`,
          link: `/projects/${project._id}`,
          entityType: 'PROJECT',
          entityId: project._id,
        });
      }
    }

    emitToOrganization(auth.organizationId, 'project:created', populated);

    return res.status(201).json({
      success: true,
      data: populated,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateProject(req: Request, res: Response, next: NextFunction) {
  try {
    const auth = req.auth!;
    const input = req.body as UpdateProjectInput;

    const project = await Project.findOne({
      _id: req.params.id,
      organizationId: auth.organizationId,
    });

    if (!project) {
      throw AppError.notFound('Project not found');
    }

    Object.assign(project, {
      ...input,
      ...(input.startDate !== undefined
        ? { startDate: input.startDate ? new Date(input.startDate) : null }
        : {}),
      ...(input.dueDate !== undefined
        ? { dueDate: input.dueDate ? new Date(input.dueDate) : null }
        : {}),
    });

    await project.save();
    await recalculateProjectProgress(auth.organizationId, project._id);

    const populated = await Project.findById(project._id)
      .populate('ownerId', 'firstName lastName email avatarUrl')
      .populate('members', 'firstName lastName email avatarUrl')
      .populate('customerId', 'companyName contactName')
      .lean();

    await logActivity({
      organizationId: auth.organizationId,
      actorId: auth.userId,
      entityType: 'PROJECT',
      entityId: project._id,
      action: 'PROJECT_UPDATED',
      description: `Updated project "${project.name}" (${project.status})`,
    });

    emitToOrganization(auth.organizationId, 'project:updated', populated);

    return res.status(200).json({
      success: true,
      data: populated,
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteProject(req: Request, res: Response, next: NextFunction) {
  try {
    const { organizationId } = req.auth!;
    const deleted = await Project.findOneAndDelete({
      _id: req.params.id,
      organizationId,
    });

    if (!deleted) {
      throw AppError.notFound('Project not found');
    }

    await Task.deleteMany({ organizationId, projectId: deleted._id });

    return res.status(200).json({
      success: true,
      data: { id: String(deleted._id), deleted: true },
    });
  } catch (error) {
    next(error);
  }
}
