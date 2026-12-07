import { Request, Response, NextFunction } from 'express';
import { FilterQuery, Types } from 'mongoose';
import {
  CreateDealInput,
  DealStage,
  UpdateDealInput,
  UpdateDealStageInput,
} from '@worksphere/shared';
import { Deal, IDeal } from '../models/index.js';
import { createAndEmitNotification, logActivity } from '../services/notificationService.js';
import { emitToOrganization } from '../sockets/socketServer.js';
import { AppError } from '../utils/errors.js';

const STAGE_PROBABILITIES: Record<DealStage, number> = {
  NEW: 15,
  QUALIFIED: 35,
  PROPOSAL: 60,
  NEGOTIATION: 80,
  WON: 100,
  LOST: 0,
};

export async function listDeals(req: Request, res: Response, next: NextFunction) {
  try {
    const { organizationId } = req.auth!;
    const search = String(req.query.search || '').trim();
    const stage = String(req.query.stage || '').trim();
    const ownerId = String(req.query.ownerId || '').trim();
    const customerId = String(req.query.customerId || '').trim();

    const filter: FilterQuery<IDeal> = { organizationId };
    if (stage) filter.stage = stage;
    if (ownerId) filter.ownerId = ownerId;
    if (customerId) filter.customerId = customerId;

    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ title: regex }, { notes: regex }];
    }

    const deals = await Deal.find(filter)
      .populate('ownerId', 'firstName lastName email avatarUrl')
      .populate('customerId', 'companyName contactName email')
      .sort({ stage: 1, order: 1, createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      data: deals,
    });
  } catch (error) {
    next(error);
  }
}

export async function getDealById(req: Request, res: Response, next: NextFunction) {
  try {
    const { organizationId } = req.auth!;
    const deal = await Deal.findOne({
      _id: req.params.id,
      organizationId,
    })
      .populate('ownerId', 'firstName lastName email avatarUrl')
      .populate('customerId', 'companyName contactName email phone')
      .populate('stageHistory.changedBy', 'firstName lastName email')
      .lean();

    if (!deal) {
      throw AppError.notFound('Deal not found');
    }

    return res.status(200).json({
      success: true,
      data: deal,
    });
  } catch (error) {
    next(error);
  }
}

export async function createDeal(req: Request, res: Response, next: NextFunction) {
  try {
    const auth = req.auth!;
    const input = req.body as CreateDealInput;
    const stage: DealStage = input.stage || 'NEW';

    const deal = await Deal.create({
      ...input,
      organizationId: auth.organizationId,
      stage,
      probability: input.probability ?? STAGE_PROBABILITIES[stage],
      ownerId: input.ownerId || auth.userId,
      customerId: input.customerId || null,
      leadId: input.leadId || null,
      expectedCloseDate: input.expectedCloseDate ? new Date(input.expectedCloseDate) : null,
      closedAt: stage === 'WON' || stage === 'LOST' ? new Date() : null,
      createdBy: auth.userId,
      stageHistory: [
        {
          fromStage: null,
          toStage: stage,
          changedBy: new Types.ObjectId(auth.userId),
          changedAt: new Date(),
          reason: 'Initial deal creation',
        },
      ],
    });

    const populated = await Deal.findById(deal._id)
      .populate('ownerId', 'firstName lastName email avatarUrl')
      .populate('customerId', 'companyName contactName email')
      .lean();

    await logActivity({
      organizationId: auth.organizationId,
      actorId: auth.userId,
      entityType: 'DEAL',
      entityId: deal._id,
      action: 'DEAL_CREATED',
      description: `Created deal "${deal.title}" ($${deal.value.toLocaleString()}) in stage ${deal.stage}`,
    });

    emitToOrganization(auth.organizationId, 'deal:created', populated);

    return res.status(201).json({
      success: true,
      data: populated,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateDeal(req: Request, res: Response, next: NextFunction) {
  try {
    const auth = req.auth!;
    const input = req.body as UpdateDealInput;

    const deal = await Deal.findOne({
      _id: req.params.id,
      organizationId: auth.organizationId,
    });

    if (!deal) {
      throw AppError.notFound('Deal not found');
    }

    const previousStage = deal.stage;
    if (input.stage && input.stage !== previousStage) {
      deal.stageHistory.push({
        fromStage: previousStage,
        toStage: input.stage,
        changedBy: new Types.ObjectId(auth.userId),
        changedAt: new Date(),
        reason: input.winLossReason || 'Stage updated',
      });
      deal.probability = input.probability ?? STAGE_PROBABILITIES[input.stage];
      if (input.stage === 'WON' || input.stage === 'LOST') {
        deal.closedAt = new Date();
      } else {
        deal.closedAt = null;
      }
    }

    Object.assign(deal, {
      ...input,
      ...(input.expectedCloseDate !== undefined
        ? { expectedCloseDate: input.expectedCloseDate ? new Date(input.expectedCloseDate) : null }
        : {}),
    });

    await deal.save();

    const populated = await Deal.findById(deal._id)
      .populate('ownerId', 'firstName lastName email avatarUrl')
      .populate('customerId', 'companyName contactName email')
      .lean();

    emitToOrganization(auth.organizationId, 'deal:updated', populated);

    return res.status(200).json({
      success: true,
      data: populated,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateDealStage(req: Request, res: Response, next: NextFunction) {
  try {
    const auth = req.auth!;
    const input = req.body as UpdateDealStageInput;

    const deal = await Deal.findOne({
      _id: req.params.id,
      organizationId: auth.organizationId,
    });

    if (!deal) {
      throw AppError.notFound('Deal not found');
    }

    const previousStage = deal.stage;
    deal.stage = input.stage;
    deal.probability = STAGE_PROBABILITIES[input.stage];
    if (input.order !== undefined) {
      deal.order = input.order;
    }
    if (input.winLossReason !== undefined) {
      deal.winLossReason = input.winLossReason;
    }

    if (input.stage === 'WON' || input.stage === 'LOST') {
      deal.closedAt = new Date();
    } else {
      deal.closedAt = null;
    }

    if (previousStage !== input.stage) {
      deal.stageHistory.push({
        fromStage: previousStage,
        toStage: input.stage,
        changedBy: new Types.ObjectId(auth.userId),
        changedAt: new Date(),
        reason: input.winLossReason || `Moved from ${previousStage} to ${input.stage}`,
      });
    }

    await deal.save();

    const populated = await Deal.findById(deal._id)
      .populate('ownerId', 'firstName lastName email avatarUrl')
      .populate('customerId', 'companyName contactName email')
      .lean();

    await logActivity({
      organizationId: auth.organizationId,
      actorId: auth.userId,
      entityType: 'DEAL',
      entityId: deal._id,
      action: 'DEAL_STAGE_CHANGED',
      description: `Moved deal "${deal.title}" from ${previousStage} to ${input.stage}`,
      metadata: { fromStage: previousStage, toStage: input.stage, value: deal.value },
    });

    if (deal.ownerId && String(deal.ownerId) !== auth.userId) {
      await createAndEmitNotification({
        organizationId: auth.organizationId,
        recipientId: deal.ownerId,
        actorId: auth.userId,
        type: 'DEAL_STAGE_CHANGED',
        title: `Deal Moved to ${input.stage}`,
        message: `${auth.firstName} ${auth.lastName} moved "${deal.title}" ($${deal.value.toLocaleString()}) to ${input.stage}.`,
        link: '/pipeline',
        entityType: 'DEAL',
        entityId: deal._id,
      });
    }

    emitToOrganization(auth.organizationId, 'deal:stage_changed', populated);

    return res.status(200).json({
      success: true,
      data: populated,
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteDeal(req: Request, res: Response, next: NextFunction) {
  try {
    const { organizationId } = req.auth!;
    const deleted = await Deal.findOneAndDelete({
      _id: req.params.id,
      organizationId,
    });

    if (!deleted) {
      throw AppError.notFound('Deal not found');
    }

    emitToOrganization(organizationId, 'deal:deleted', { id: String(deleted._id) });

    return res.status(200).json({
      success: true,
      data: { id: String(deleted._id), deleted: true },
    });
  } catch (error) {
    next(error);
  }
}
