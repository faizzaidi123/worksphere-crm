import { Request, Response, NextFunction } from 'express';
import { FilterQuery } from 'mongoose';
import {
  ConvertLeadInput,
  CreateLeadInput,
  createLeadSchema,
  UpdateLeadInput,
} from '@worksphere/shared';
import { ActivityLog, Comment, Customer, Deal, ILead, Lead } from '../models/index.js';
import { createAndEmitNotification, logActivity } from '../services/notificationService.js';
import { emitToOrganization } from '../sockets/socketServer.js';
import { AppError } from '../utils/errors.js';

export async function listLeads(req: Request, res: Response, next: NextFunction) {
  try {
    const { organizationId } = req.auth!;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const search = String(req.query.search || '').trim();
    const status = String(req.query.status || '').trim();
    const priority = String(req.query.priority || '').trim();
    const source = String(req.query.source || '').trim();
    const assignedTo = String(req.query.assignedTo || '').trim();
    const isArchived = req.query.isArchived === 'true';
    const sortBy = String(req.query.sortBy || 'createdAt');
    const sortOrder = req.query.sortOrder === 'asc' ? 1 : -1;

    const filter: FilterQuery<ILead> = {
      organizationId,
      isArchived,
    };

    if (status) filter.status = status;
    if (priority) filter.priority = priority;
    if (source) filter.source = source;
    if (assignedTo) filter.assignedTo = assignedTo;

    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { firstName: regex },
        { lastName: regex },
        { email: regex },
        { company: regex },
        { jobTitle: regex },
      ];
    }

    const [items, total] = await Promise.all([
      Lead.find(filter)
        .populate('assignedTo', 'firstName lastName email avatarUrl')
        .populate('createdBy', 'firstName lastName email')
        .sort({ [sortBy]: sortOrder })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Lead.countDocuments(filter),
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

export async function getLeadById(req: Request, res: Response, next: NextFunction) {
  try {
    const { organizationId } = req.auth!;
    const lead = await Lead.findOne({
      _id: req.params.id,
      organizationId,
    })
      .populate('assignedTo', 'firstName lastName email avatarUrl')
      .populate('createdBy', 'firstName lastName email')
      .populate('convertedCustomerId', 'companyName contactName status')
      .populate('convertedDealId', 'title value stage')
      .lean();

    if (!lead) {
      throw AppError.notFound('Lead not found');
    }

    const [activities, comments] = await Promise.all([
      ActivityLog.find({
        organizationId,
        entityType: 'LEAD',
        entityId: lead._id,
      })
        .populate('actorId', 'firstName lastName email avatarUrl')
        .sort({ createdAt: -1 })
        .limit(30)
        .lean(),
      Comment.find({
        organizationId,
        entityType: 'LEAD',
        entityId: lead._id,
      })
        .populate('authorId', 'firstName lastName email avatarUrl')
        .sort({ createdAt: 1 })
        .lean(),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        ...lead,
        activities,
        comments,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function createLead(req: Request, res: Response, next: NextFunction) {
  try {
    const auth = req.auth!;
    const input = req.body as CreateLeadInput;

    const lead = await Lead.create({
      ...input,
      organizationId: auth.organizationId,
      assignedTo: input.assignedTo || auth.userId,
      followUpDate: input.followUpDate ? new Date(input.followUpDate) : null,
      createdBy: auth.userId,
    });

    const populated = await Lead.findById(lead._id)
      .populate('assignedTo', 'firstName lastName email avatarUrl')
      .populate('createdBy', 'firstName lastName email')
      .lean();

    await logActivity({
      organizationId: auth.organizationId,
      actorId: auth.userId,
      entityType: 'LEAD',
      entityId: lead._id,
      action: 'LEAD_CREATED',
      description: `Created lead ${lead.firstName} ${lead.lastName} (${lead.company})`,
    });

    if (lead.assignedTo && String(lead.assignedTo) !== auth.userId) {
      await createAndEmitNotification({
        organizationId: auth.organizationId,
        recipientId: lead.assignedTo,
        actorId: auth.userId,
        type: 'LEAD_ASSIGNED',
        title: 'New Lead Assigned',
        message: `${auth.firstName} ${auth.lastName} assigned lead ${lead.firstName} ${lead.lastName} (${lead.company}) to you.`,
        link: `/crm?leadId=${lead._id}`,
        entityType: 'LEAD',
        entityId: lead._id,
      });
    }

    emitToOrganization(auth.organizationId, 'lead:created', populated);

    return res.status(201).json({
      success: true,
      data: populated,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateLead(req: Request, res: Response, next: NextFunction) {
  try {
    const auth = req.auth!;
    const input = req.body as UpdateLeadInput;

    const existing = await Lead.findOne({
      _id: req.params.id,
      organizationId: auth.organizationId,
    });

    if (!existing) {
      throw AppError.notFound('Lead not found');
    }

    const previousAssignee = existing.assignedTo ? String(existing.assignedTo) : null;

    Object.assign(existing, {
      ...input,
      ...(input.followUpDate !== undefined
        ? { followUpDate: input.followUpDate ? new Date(input.followUpDate) : null }
        : {}),
    });

    await existing.save();

    const populated = await Lead.findById(existing._id)
      .populate('assignedTo', 'firstName lastName email avatarUrl')
      .populate('createdBy', 'firstName lastName email')
      .lean();

    await logActivity({
      organizationId: auth.organizationId,
      actorId: auth.userId,
      entityType: 'LEAD',
      entityId: existing._id,
      action: 'LEAD_UPDATED',
      description: `Updated lead ${existing.firstName} ${existing.lastName} (${existing.status})`,
    });

    if (
      input.assignedTo &&
      input.assignedTo !== previousAssignee &&
      input.assignedTo !== auth.userId
    ) {
      await createAndEmitNotification({
        organizationId: auth.organizationId,
        recipientId: input.assignedTo,
        actorId: auth.userId,
        type: 'LEAD_ASSIGNED',
        title: 'Lead Assigned to You',
        message: `${auth.firstName} ${auth.lastName} assigned lead ${existing.firstName} ${existing.lastName} (${existing.company}) to you.`,
        link: `/crm?leadId=${existing._id}`,
        entityType: 'LEAD',
        entityId: existing._id,
      });
    }

    emitToOrganization(auth.organizationId, 'lead:updated', populated);

    return res.status(200).json({
      success: true,
      data: populated,
    });
  } catch (error) {
    next(error);
  }
}

export async function convertLeadToCustomer(req: Request, res: Response, next: NextFunction) {
  try {
    const auth = req.auth!;
    const input = req.body as ConvertLeadInput;

    const lead = await Lead.findOne({
      _id: req.params.id,
      organizationId: auth.organizationId,
    });

    if (!lead) {
      throw AppError.notFound('Lead not found');
    }

    if (lead.status === 'CONVERTED' && lead.convertedCustomerId) {
      throw AppError.conflict('This lead has already been converted to a customer');
    }

    const customer = await Customer.create({
      organizationId: auth.organizationId,
      companyName: lead.company,
      contactName: `${lead.firstName} ${lead.lastName}`.trim(),
      email: lead.email,
      phone: lead.phone,
      status: 'ACTIVE',
      ownerId: lead.assignedTo || auth.userId,
      annualRevenue: lead.estimatedValue || 0,
      tags: lead.tags,
      notes: lead.notes,
      sourceLeadId: lead._id,
      createdBy: auth.userId,
      interactions: [
        {
          type: 'NOTE',
          summary: `Customer converted from qualified lead (${lead.source}).`,
          loggedBy: auth.userId,
          createdAt: new Date(),
        },
      ],
    });

    let createdDeal = null;
    if (input.createDeal !== false) {
      createdDeal = await Deal.create({
        organizationId: auth.organizationId,
        title: input.dealTitle || `${lead.company} — Enterprise Opportunity`,
        value: input.dealValue ?? lead.estimatedValue ?? 15000,
        stage: input.dealStage || 'QUALIFIED',
        probability: 40,
        customerId: customer._id,
        leadId: lead._id,
        ownerId: lead.assignedTo || auth.userId,
        expectedCloseDate: input.expectedCloseDate
          ? new Date(input.expectedCloseDate)
          : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        createdBy: auth.userId,
        stageHistory: [
          {
            fromStage: null,
            toStage: input.dealStage || 'QUALIFIED',
            changedBy: auth.userId,
            changedAt: new Date(),
            reason: 'Created via lead conversion',
          },
        ],
      });
    }

    lead.status = 'CONVERTED';
    lead.convertedAt = new Date();
    lead.convertedCustomerId = customer._id;
    if (createdDeal) {
      lead.convertedDealId = createdDeal._id;
    }
    await lead.save();

    await logActivity({
      organizationId: auth.organizationId,
      actorId: auth.userId,
      entityType: 'LEAD',
      entityId: lead._id,
      action: 'LEAD_CONVERTED',
      description: `Converted lead ${lead.firstName} ${lead.lastName} to customer ${customer.companyName}`,
    });

    emitToOrganization(auth.organizationId, 'lead:converted', {
      leadId: String(lead._id),
      customer,
      deal: createdDeal,
    });

    return res.status(200).json({
      success: true,
      data: {
        lead,
        customer,
        deal: createdDeal,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function exportLeads(req: Request, res: Response, next: NextFunction) {
  try {
    const { organizationId } = req.auth!;
    const format = String(req.query.format || 'csv').toLowerCase();
    const leads = await Lead.find({ organizationId, isArchived: false })
      .sort({ createdAt: -1 })
      .lean();

    if (format === 'json') {
      return res.status(200).json({
        success: true,
        data: leads,
      });
    }

    const headers = [
      'firstName',
      'lastName',
      'email',
      'phone',
      'company',
      'jobTitle',
      'source',
      'status',
      'priority',
      'estimatedValue',
    ];
    const escapeCsv = (val: unknown) => {
      const str = String(val ?? '').replace(/"/g, '""');
      return `"${str}"`;
    };

    const rows = leads.map((l) =>
      [
        l.firstName,
        l.lastName,
        l.email,
        l.phone,
        l.company,
        l.jobTitle,
        l.source,
        l.status,
        l.priority,
        l.estimatedValue,
      ]
        .map(escapeCsv)
        .join(',')
    );

    const csv = [headers.join(','), ...rows].join('\n');
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="worksphere-leads.csv"');
    return res.status(200).send(csv);
  } catch (error) {
    next(error);
  }
}

export async function importLeads(req: Request, res: Response, next: NextFunction) {
  try {
    const auth = req.auth!;
    const rawLeads = Array.isArray(req.body?.leads) ? req.body.leads : [];
    if (rawLeads.length === 0) {
      throw AppError.validation('Provide a non-empty leads array for import');
    }

    const validDocs = [];
    const errors: Array<{ row: number; message: string }> = [];

    for (let i = 0; i < rawLeads.length; i++) {
      const parsed = createLeadSchema.safeParse(rawLeads[i]);
      if (!parsed.success) {
        errors.push({
          row: i + 1,
          message: parsed.error.errors[0]?.message || 'Invalid lead row',
        });
      } else {
        validDocs.push({
          ...parsed.data,
          organizationId: auth.organizationId,
          assignedTo: parsed.data.assignedTo || auth.userId,
          createdBy: auth.userId,
        });
      }
    }

    const inserted = validDocs.length > 0 ? await Lead.insertMany(validDocs) : [];

    return res.status(201).json({
      success: true,
      data: {
        importedCount: inserted.length,
        failedCount: errors.length,
        errors,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteLead(req: Request, res: Response, next: NextFunction) {
  try {
    const { organizationId } = req.auth!;
    const deleted = await Lead.findOneAndDelete({
      _id: req.params.id,
      organizationId,
    });

    if (!deleted) {
      throw AppError.notFound('Lead not found');
    }

    return res.status(200).json({
      success: true,
      data: { id: String(deleted._id), deleted: true },
    });
  } catch (error) {
    next(error);
  }
}
