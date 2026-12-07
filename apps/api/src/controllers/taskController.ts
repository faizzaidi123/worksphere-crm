import { Request, Response, NextFunction } from 'express';
import { FilterQuery } from 'mongoose';
import path from 'path';
import fs from 'fs';
import os from 'os';
import crypto from 'crypto';
import multer from 'multer';
import {
  CreateTaskInput,
  UpdateTaskInput,
  UpdateTaskStatusInput,
} from '@worksphere/shared';
import { env } from '../config/env.js';
import {
  ActivityLog,
  Attachment,
  Comment,
  ITask,
  Project,
  Task,
} from '../models/index.js';
import { recalculateProjectProgress } from './projectController.js';
import { createAndEmitNotification, logActivity } from '../services/notificationService.js';
import { emitToOrganization } from '../sockets/socketServer.js';
import { AppError } from '../utils/errors.js';

export function resolveUploadDirectory(): string {
  if (process.env.VERCEL) {
    const tmpUpload = path.join(os.tmpdir(), 'worksphere-uploads');
    if (!fs.existsSync(tmpUpload)) {
      fs.mkdirSync(tmpUpload, { recursive: true });
    }
    return tmpUpload;
  }
  try {
    const dir = path.resolve(process.cwd(), env.UPLOAD_DIR);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    return dir;
  } catch {
    const fallback = path.join(os.tmpdir(), 'worksphere-uploads');
    if (!fs.existsSync(fallback)) {
      fs.mkdirSync(fallback, { recursive: true });
    }
    return fallback;
  }
}

const uploadDir = resolveUploadDirectory();

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase().slice(0, 10);
    const safeName = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;
    cb(null, safeName);
  },
});

const ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'application/pdf',
  'text/plain',
  'text/csv',
  'application/json',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
]);

export const MAX_ATTACHMENT_SIZE_MB = 70;
export const MAX_ATTACHMENT_SIZE_BYTES = MAX_ATTACHMENT_SIZE_MB * 1024 * 1024; // 70 MB

export const uploadAttachmentMiddleware = multer({
  storage,
  limits: {
    fileSize: MAX_ATTACHMENT_SIZE_BYTES, // 70MB max file size
  },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new AppError(`Unsupported file type: ${file.mimetype}`, 400, 'INVALID_FILE_TYPE'));
    }
  },
});

export async function listTasks(req: Request, res: Response, next: NextFunction) {
  try {
    const auth = req.auth!;
    const projectId = String(req.query.projectId || '').trim();
    const status = String(req.query.status || '').trim();
    const priority = String(req.query.priority || '').trim();
    const assignee = String(req.query.assignee || '').trim();
    const myTasks = req.query.myTasks === 'true';
    const search = String(req.query.search || '').trim();

    const filter: FilterQuery<ITask> = {
      organizationId: auth.organizationId,
    };

    if (projectId) filter.projectId = projectId;
    if (status) filter.status = status;
    if (priority) filter.priority = priority;
    if (myTasks) {
      filter.assignees = auth.userId;
    } else if (assignee) {
      filter.assignees = assignee;
    }

    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ title: regex }, { taskKey: regex }, { description: regex }, { labels: regex }];
    }

    const tasks = await Task.find(filter)
      .populate('projectId', 'name code status color')
      .populate('assignees', 'firstName lastName email avatarUrl')
      .populate('reporterId', 'firstName lastName email avatarUrl')
      .populate('dependencies', 'taskKey title status')
      .sort({ order: 1, dueDate: 1, createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      data: tasks,
    });
  } catch (error) {
    next(error);
  }
}

export async function getTaskById(req: Request, res: Response, next: NextFunction) {
  try {
    const { organizationId } = req.auth!;
    const task = await Task.findOne({
      _id: req.params.id,
      organizationId,
    })
      .populate('projectId', 'name code status')
      .populate('assignees', 'firstName lastName email avatarUrl')
      .populate('reporterId', 'firstName lastName email avatarUrl')
      .populate('dependencies', 'taskKey title status priority')
      .lean();

    if (!task) {
      throw AppError.notFound('Task not found');
    }

    const [comments, attachments, activities] = await Promise.all([
      Comment.find({
        organizationId,
        entityType: 'TASK',
        entityId: task._id,
      })
        .populate('authorId', 'firstName lastName email avatarUrl')
        .sort({ createdAt: 1 })
        .lean(),
      Attachment.find({
        organizationId,
        entityType: 'TASK',
        entityId: task._id,
      })
        .populate('uploadedBy', 'firstName lastName email')
        .sort({ createdAt: -1 })
        .lean(),
      ActivityLog.find({
        organizationId,
        entityType: 'TASK',
        entityId: task._id,
      })
        .populate('actorId', 'firstName lastName email avatarUrl')
        .sort({ createdAt: -1 })
        .limit(30)
        .lean(),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        ...task,
        comments,
        attachments,
        activities,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function createTask(req: Request, res: Response, next: NextFunction) {
  try {
    const auth = req.auth!;
    const input = req.body as CreateTaskInput;

    const project = await Project.findOne({
      _id: input.projectId,
      organizationId: auth.organizationId,
    });

    if (!project) {
      throw AppError.notFound('Target project not found in your organization');
    }

    const existingCount = await Task.countDocuments({
      organizationId: auth.organizationId,
      projectId: project._id,
    });

    const prefix = project.code.split('-')[0] || 'TASK';
    const taskKey = `${prefix}-${existingCount + 1}`;

    const task = await Task.create({
      ...input,
      organizationId: auth.organizationId,
      projectId: project._id,
      taskKey,
      reporterId: auth.userId,
      dueDate: input.dueDate ? new Date(input.dueDate) : null,
      completedAt: input.status === 'DONE' ? new Date() : null,
    });

    await recalculateProjectProgress(auth.organizationId, project._id);

    const populated = await Task.findById(task._id)
      .populate('projectId', 'name code status')
      .populate('assignees', 'firstName lastName email avatarUrl')
      .populate('reporterId', 'firstName lastName email avatarUrl')
      .populate('dependencies', 'taskKey title status')
      .lean();

    await logActivity({
      organizationId: auth.organizationId,
      actorId: auth.userId,
      entityType: 'TASK',
      entityId: task._id,
      action: 'TASK_CREATED',
      description: `Created task ${task.taskKey}: "${task.title}" in ${project.name}`,
    });

    for (const assigneeId of input.assignees || []) {
      if (assigneeId !== auth.userId) {
        await createAndEmitNotification({
          organizationId: auth.organizationId,
          recipientId: assigneeId,
          actorId: auth.userId,
          type: 'TASK_ASSIGNED',
          title: `Task Assigned: ${task.taskKey}`,
          message: `${auth.firstName} ${auth.lastName} assigned "${task.title}" to you.`,
          link: `/tasks?taskId=${task._id}`,
          entityType: 'TASK',
          entityId: task._id,
        });
      }
    }

    emitToOrganization(auth.organizationId, 'task:created', populated);

    return res.status(201).json({
      success: true,
      data: populated,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateTask(req: Request, res: Response, next: NextFunction) {
  try {
    const auth = req.auth!;
    const input = req.body as UpdateTaskInput;

    const task = await Task.findOne({
      _id: req.params.id,
      organizationId: auth.organizationId,
    });

    if (!task) {
      throw AppError.notFound('Task not found');
    }

    const previousAssignees = new Set(task.assignees.map((id) => String(id)));

    if (input.status && input.status !== task.status) {
      task.completedAt = input.status === 'DONE' ? new Date() : null;
    }

    Object.assign(task, {
      ...input,
      ...(input.dueDate !== undefined
        ? { dueDate: input.dueDate ? new Date(input.dueDate) : null }
        : {}),
    });

    await task.save();
    await recalculateProjectProgress(auth.organizationId, task.projectId);

    const populated = await Task.findById(task._id)
      .populate('projectId', 'name code status')
      .populate('assignees', 'firstName lastName email avatarUrl')
      .populate('reporterId', 'firstName lastName email avatarUrl')
      .populate('dependencies', 'taskKey title status')
      .lean();

    await logActivity({
      organizationId: auth.organizationId,
      actorId: auth.userId,
      entityType: 'TASK',
      entityId: task._id,
      action: 'TASK_UPDATED',
      description: `Updated task ${task.taskKey}: "${task.title}"`,
    });

    for (const assigneeId of input.assignees || []) {
      if (!previousAssignees.has(assigneeId) && assigneeId !== auth.userId) {
        await createAndEmitNotification({
          organizationId: auth.organizationId,
          recipientId: assigneeId,
          actorId: auth.userId,
          type: 'TASK_ASSIGNED',
          title: `Task Assigned: ${task.taskKey}`,
          message: `${auth.firstName} ${auth.lastName} assigned "${task.title}" to you.`,
          link: `/tasks?taskId=${task._id}`,
          entityType: 'TASK',
          entityId: task._id,
        });
      }
    }

    emitToOrganization(auth.organizationId, 'task:updated', populated);

    return res.status(200).json({
      success: true,
      data: populated,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateTaskStatus(req: Request, res: Response, next: NextFunction) {
  try {
    const auth = req.auth!;
    const input = req.body as UpdateTaskStatusInput;

    const task = await Task.findOne({
      _id: req.params.id,
      organizationId: auth.organizationId,
    });

    if (!task) {
      throw AppError.notFound('Task not found');
    }

    const previousStatus = task.status;
    task.status = input.status;
    if (input.order !== undefined) {
      task.order = input.order;
    }
    task.completedAt = input.status === 'DONE' ? new Date() : null;

    await task.save();
    const projectProgress = await recalculateProjectProgress(auth.organizationId, task.projectId);

    const populated = await Task.findById(task._id)
      .populate('projectId', 'name code status')
      .populate('assignees', 'firstName lastName email avatarUrl')
      .populate('reporterId', 'firstName lastName email avatarUrl')
      .lean();

    await logActivity({
      organizationId: auth.organizationId,
      actorId: auth.userId,
      entityType: 'TASK',
      entityId: task._id,
      action: 'TASK_STATUS_CHANGED',
      description: `Changed ${task.taskKey} status from ${previousStatus} to ${input.status}`,
      metadata: { fromStatus: previousStatus, toStatus: input.status, projectProgress },
    });

    const recipients = new Set<string>([
      String(task.reporterId),
      ...task.assignees.map((a) => String(a)),
    ]);
    recipients.delete(auth.userId);

    for (const recipientId of recipients) {
      await createAndEmitNotification({
        organizationId: auth.organizationId,
        recipientId,
        actorId: auth.userId,
        type: 'TASK_STATUS_CHANGED',
        title: `${task.taskKey} moved to ${input.status.replace('_', ' ')}`,
        message: `${auth.firstName} ${auth.lastName} updated "${task.title}" to ${input.status}.`,
        link: `/tasks?taskId=${task._id}`,
        entityType: 'TASK',
        entityId: task._id,
      });
    }

    emitToOrganization(auth.organizationId, 'task:status_changed', {
      task: populated,
      projectId: String(task.projectId),
      projectProgress,
    });

    return res.status(200).json({
      success: true,
      data: populated,
    });
  } catch (error) {
    next(error);
  }
}

export async function addTaskComment(req: Request, res: Response, next: NextFunction) {
  try {
    const auth = req.auth!;
    const { content } = req.body as { content: string };

    const task = await Task.findOne({
      _id: req.params.id,
      organizationId: auth.organizationId,
    });

    if (!task) {
      throw AppError.notFound('Task not found');
    }

    const comment = await Comment.create({
      organizationId: auth.organizationId,
      entityType: 'TASK',
      entityId: task._id,
      authorId: auth.userId,
      content,
    });

    task.commentCount = (task.commentCount || 0) + 1;
    await task.save();

    const populatedComment = await Comment.findById(comment._id)
      .populate('authorId', 'firstName lastName email avatarUrl')
      .lean();

    const recipients = new Set<string>([
      String(task.reporterId),
      ...task.assignees.map((a) => String(a)),
    ]);
    recipients.delete(auth.userId);

    for (const recipientId of recipients) {
      await createAndEmitNotification({
        organizationId: auth.organizationId,
        recipientId,
        actorId: auth.userId,
        type: 'TASK_COMMENTED',
        title: `New Comment on ${task.taskKey}`,
        message: `${auth.firstName} ${auth.lastName}: "${content.slice(0, 90)}"`,
        link: `/tasks?taskId=${task._id}`,
        entityType: 'TASK',
        entityId: task._id,
      });
    }

    emitToOrganization(auth.organizationId, 'task:comment_added', {
      taskId: String(task._id),
      comment: populatedComment,
    });

    return res.status(201).json({
      success: true,
      data: populatedComment,
    });
  } catch (error) {
    next(error);
  }
}

export async function addTaskAttachment(req: Request, res: Response, next: NextFunction) {
  try {
    const auth = req.auth!;
    const file = req.file;

    if (!file) {
      throw AppError.validation('No file uploaded');
    }

    const task = await Task.findOne({
      _id: req.params.id,
      organizationId: auth.organizationId,
    });

    if (!task) {
      throw AppError.notFound('Task not found');
    }

    const attachment = await Attachment.create({
      organizationId: auth.organizationId,
      entityType: 'TASK',
      entityId: task._id,
      uploadedBy: auth.userId,
      originalName: file.originalname,
      fileName: file.filename,
      mimeType: file.mimetype,
      sizeBytes: file.size,
      url: `/uploads/${file.filename}`,
    });

    task.attachmentCount = (task.attachmentCount || 0) + 1;
    await task.save();

    const populated = await Attachment.findById(attachment._id)
      .populate('uploadedBy', 'firstName lastName email')
      .lean();

    return res.status(201).json({
      success: true,
      data: populated,
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteTask(req: Request, res: Response, next: NextFunction) {
  try {
    const { organizationId } = req.auth!;
    const deleted = await Task.findOneAndDelete({
      _id: req.params.id,
      organizationId,
    });

    if (!deleted) {
      throw AppError.notFound('Task not found');
    }

    await recalculateProjectProgress(organizationId, deleted.projectId);
    emitToOrganization(organizationId, 'task:deleted', { id: String(deleted._id) });

    return res.status(200).json({
      success: true,
      data: { id: String(deleted._id), deleted: true },
    });
  } catch (error) {
    next(error);
  }
}
