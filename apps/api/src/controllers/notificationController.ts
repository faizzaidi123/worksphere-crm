import { Request, Response, NextFunction } from 'express';
import { UpdateNotificationPrefsInput } from '@worksphere/shared';
import { Notification, User } from '../models/index.js';
import { AppError } from '../utils/errors.js';

export async function listNotifications(req: Request, res: Response, next: NextFunction) {
  try {
    const auth = req.auth!;
    const unreadOnly = req.query.unreadOnly === 'true';
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 40));

    const filter = {
      organizationId: auth.organizationId,
      recipientId: auth.userId,
      ...(unreadOnly ? { isRead: false } : {}),
    };

    const [items, unreadCount] = await Promise.all([
      Notification.find(filter)
        .populate('actorId', 'firstName lastName email avatarUrl')
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean(),
      Notification.countDocuments({
        organizationId: auth.organizationId,
        recipientId: auth.userId,
        isRead: false,
      }),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        items,
        unreadCount,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function markNotificationRead(req: Request, res: Response, next: NextFunction) {
  try {
    const auth = req.auth!;
    const notification = await Notification.findOneAndUpdate(
      {
        _id: req.params.id,
        organizationId: auth.organizationId,
        recipientId: auth.userId,
      },
      { $set: { isRead: true, readAt: new Date() } },
      { new: true }
    ).lean();

    if (!notification) {
      throw AppError.notFound('Notification not found');
    }

    const unreadCount = await Notification.countDocuments({
      organizationId: auth.organizationId,
      recipientId: auth.userId,
      isRead: false,
    });

    return res.status(200).json({
      success: true,
      data: {
        notification,
        unreadCount,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function markAllNotificationsRead(req: Request, res: Response, next: NextFunction) {
  try {
    const auth = req.auth!;
    await Notification.updateMany(
      {
        organizationId: auth.organizationId,
        recipientId: auth.userId,
        isRead: false,
      },
      { $set: { isRead: true, readAt: new Date() } }
    );

    return res.status(200).json({
      success: true,
      data: { unreadCount: 0 },
    });
  } catch (error) {
    next(error);
  }
}

export async function updateNotificationPreferences(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const auth = req.auth!;
    const input = req.body as UpdateNotificationPrefsInput;

    const user = await User.findById(auth.userId);
    if (!user) {
      throw AppError.notFound('User not found');
    }

    user.notificationPreferences = {
      ...user.notificationPreferences,
      ...input,
    };
    await user.save();

    return res.status(200).json({
      success: true,
      data: user.notificationPreferences,
    });
  } catch (error) {
    next(error);
  }
}
