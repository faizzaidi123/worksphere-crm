import { Request, Response, NextFunction } from 'express';
import { FilterQuery, Types } from 'mongoose';
import { CreateCustomerInput, UpdateCustomerInput } from '@worksphere/shared';
import {
  ActivityLog,
  Attachment,
  Customer,
  Deal,
  ICustomer,
  Project,
} from '../models/index.js';
import { logActivity } from '../services/notificationService.js';
import { AppError } from '../utils/errors.js';

export async function listCustomers(req: Request, res: Response, next: NextFunction) {
  try {
    const { organizationId } = req.auth!;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const search = String(req.query.search || '').trim();
    const status = String(req.query.status || '').trim();
    const ownerId = String(req.query.ownerId || '').trim();

    const filter: FilterQuery<ICustomer> = { organizationId };
    if (status) filter.status = status;
    if (ownerId) filter.ownerId = ownerId;

    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { companyName: regex },
        { contactName: regex },
        { email: regex },
        { industry: regex },
      ];
    }

    const [items, total] = await Promise.all([
      Customer.find(filter)
        .populate('ownerId', 'firstName lastName email avatarUrl')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Customer.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      data: items,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getCustomerById(req: Request, res: Response, next: NextFunction) {
  try {
    const { organizationId } = req.auth!;
    const customer = await Customer.findOne({
      _id: req.params.id,
      organizationId,
    })
      .populate('ownerId', 'firstName lastName email avatarUrl')
      .populate('interactions.loggedBy', 'firstName lastName email avatarUrl')
      .lean();

    if (!customer) {
      throw AppError.notFound('Customer not found');
    }

    const [relatedDeals, relatedProjects, attachments, activities] = await Promise.all([
      Deal.find({ organizationId, customerId: customer._id })
        .populate('ownerId', 'firstName lastName email')
        .sort({ createdAt: -1 })
        .lean(),
      Project.find({ organizationId, customerId: customer._id, isArchived: false })
        .populate('ownerId', 'firstName lastName email')
        .sort({ createdAt: -1 })
        .lean(),
      Attachment.find({
        organizationId,
        entityType: 'CUSTOMER',
        entityId: customer._id,
      })
        .populate('uploadedBy', 'firstName lastName email')
        .sort({ createdAt: -1 })
        .lean(),
      ActivityLog.find({
        organizationId,
        entityType: 'CUSTOMER',
        entityId: customer._id,
      })
        .populate('actorId', 'firstName lastName email')
        .sort({ createdAt: -1 })
        .limit(25)
        .lean(),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        ...customer,
        relatedDeals,
        relatedProjects,
        attachments,
        activities,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function createCustomer(req: Request, res: Response, next: NextFunction) {
  try {
    const auth = req.auth!;
    const input = req.body as CreateCustomerInput;

    const customer = await Customer.create({
      ...input,
      organizationId: auth.organizationId,
      ownerId: input.ownerId || auth.userId,
      createdBy: auth.userId,
    });

    const populated = await Customer.findById(customer._id)
      .populate('ownerId', 'firstName lastName email avatarUrl')
      .lean();

    await logActivity({
      organizationId: auth.organizationId,
      actorId: auth.userId,
      entityType: 'CUSTOMER',
      entityId: customer._id,
      action: 'CUSTOMER_CREATED',
      description: `Created customer account ${customer.companyName}`,
    });

    return res.status(201).json({
      success: true,
      data: populated,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateCustomer(req: Request, res: Response, next: NextFunction) {
  try {
    const auth = req.auth!;
    const input = req.body as UpdateCustomerInput;

    const customer = await Customer.findOneAndUpdate(
      { _id: req.params.id, organizationId: auth.organizationId },
      { $set: input },
      { new: true }
    )
      .populate('ownerId', 'firstName lastName email avatarUrl')
      .lean();

    if (!customer) {
      throw AppError.notFound('Customer not found');
    }

    await logActivity({
      organizationId: auth.organizationId,
      actorId: auth.userId,
      entityType: 'CUSTOMER',
      entityId: customer._id,
      action: 'CUSTOMER_UPDATED',
      description: `Updated customer account ${customer.companyName}`,
    });

    return res.status(200).json({
      success: true,
      data: customer,
    });
  } catch (error) {
    next(error);
  }
}

export async function addCustomerInteraction(req: Request, res: Response, next: NextFunction) {
  try {
    const auth = req.auth!;
    const { type = 'NOTE', summary } = req.body as {
      type?: 'CALL' | 'EMAIL' | 'MEETING' | 'NOTE';
      summary: string;
    };

    if (!summary || !summary.trim()) {
      throw AppError.validation('Interaction summary is required');
    }

    const customer = await Customer.findOneAndUpdate(
      { _id: req.params.id, organizationId: auth.organizationId },
      {
        $push: {
          interactions: {
            $each: [
              {
                type,
                summary: summary.trim(),
                loggedBy: new Types.ObjectId(auth.userId),
                createdAt: new Date(),
              },
            ],
            $position: 0,
          },
        },
      },
      { new: true }
    )
      .populate('ownerId', 'firstName lastName email avatarUrl')
      .populate('interactions.loggedBy', 'firstName lastName email avatarUrl')
      .lean();

    if (!customer) {
      throw AppError.notFound('Customer not found');
    }

    return res.status(201).json({
      success: true,
      data: customer,
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteCustomer(req: Request, res: Response, next: NextFunction) {
  try {
    const { organizationId } = req.auth!;
    const deleted = await Customer.findOneAndDelete({
      _id: req.params.id,
      organizationId,
    });

    if (!deleted) {
      throw AppError.notFound('Customer not found');
    }

    return res.status(200).json({
      success: true,
      data: { id: String(deleted._id), deleted: true },
    });
  } catch (error) {
    next(error);
  }
}
