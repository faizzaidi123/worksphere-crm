import { Request, Response, NextFunction } from 'express';
import { Types } from 'mongoose';
import {
  DEAL_STAGES,
  LEAD_STATUSES,
  TASK_STATUSES,
} from '@worksphere/shared';
import {
  ActivityLog,
  Customer,
  Deal,
  Lead,
  Project,
  Task,
} from '../models/index.js';

export async function getOverviewAnalytics(req: Request, res: Response, next: NextFunction) {
  try {
    const { organizationId } = req.auth!;
    const orgObjectId = new Types.ObjectId(organizationId);
    const days = Number(req.query.days) || 0;
    const dateFilter =
      days > 0 ? { createdAt: { $gte: new Date(Date.now() - days * 24 * 60 * 60 * 1000) } } : {};

    const now = new Date();

    const [
      leadFacet,
      customerFacet,
      dealFacet,
      projectFacet,
      taskFacet,
      recentActivities,
    ] = await Promise.all([
      Lead.aggregate([
        { $match: { organizationId: orgObjectId, isArchived: false, ...dateFilter } },
        {
          $facet: {
            total: [{ $count: 'count' }],
            byStatus: [{ $group: { _id: '$status', count: { $sum: 1 }, value: { $sum: '$estimatedValue' } } }],
            bySource: [{ $group: { _id: '$source', count: { $sum: 1 }, value: { $sum: '$estimatedValue' } } }],
          },
        },
      ]),
      Customer.aggregate([
        { $match: { organizationId: orgObjectId, ...dateFilter } },
        {
          $facet: {
            active: [{ $match: { status: 'ACTIVE' } }, { $count: 'count' }],
            total: [{ $count: 'count' }],
            byStatus: [{ $group: { _id: '$status', count: { $sum: 1 }, revenue: { $sum: '$annualRevenue' } } }],
          },
        },
      ]),
      Deal.aggregate([
        { $match: { organizationId: orgObjectId, ...dateFilter } },
        {
          $facet: {
            openStats: [
              { $match: { stage: { $nin: ['WON', 'LOST'] } } },
              {
                $group: {
                  _id: null,
                  count: { $sum: 1 },
                  totalValue: { $sum: '$value' },
                },
              },
            ],
            wonStats: [
              { $match: { stage: 'WON' } },
              {
                $group: {
                  _id: null,
                  count: { $sum: 1 },
                  totalValue: { $sum: '$value' },
                },
              },
            ],
            byStage: [
              {
                $group: {
                  _id: '$stage',
                  count: { $sum: 1 },
                  totalValue: { $sum: '$value' },
                  weightedValue: {
                    $sum: { $multiply: ['$value', { $divide: ['$probability', 100] }] },
                  },
                },
              },
            ],
            monthly: [
              {
                $group: {
                  _id: {
                    year: { $year: '$createdAt' },
                    month: { $month: '$createdAt' },
                  },
                  totalDeals: { $sum: 1 },
                  pipelineValue: { $sum: '$value' },
                  wonValue: {
                    $sum: { $cond: [{ $eq: ['$stage', 'WON'] }, '$value', 0] },
                  },
                  wonCount: {
                    $sum: { $cond: [{ $eq: ['$stage', 'WON'] }, 1, 0] },
                  },
                },
              },
              { $sort: { '_id.year': 1, '_id.month': 1 } },
              { $limit: 12 },
            ],
          },
        },
      ]),
      Project.aggregate([
        { $match: { organizationId: orgObjectId, isArchived: false } },
        {
          $facet: {
            activeCount: [
              { $match: { status: { $in: ['ACTIVE', 'PLANNING'] } } },
              { $count: 'count' },
            ],
            projectsList: [
              { $sort: { createdAt: -1 } },
              { $limit: 8 },
              {
                $project: {
                  name: 1,
                  code: 1,
                  status: 1,
                  priority: 1,
                  progress: 1,
                  dueDate: 1,
                },
              },
            ],
          },
        },
      ]),
      Task.aggregate([
        { $match: { organizationId: orgObjectId, ...dateFilter } },
        {
          $facet: {
            byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
            overdueCount: [
              {
                $match: {
                  status: { $ne: 'DONE' },
                  dueDate: { $ne: null, $lt: now },
                },
              },
              { $count: 'count' },
            ],
            workloadByEmployee: [
              { $unwind: '$assignees' },
              {
                $group: {
                  _id: '$assignees',
                  total: { $sum: 1 },
                  completed: { $sum: { $cond: [{ $eq: ['$status', 'DONE'] }, 1, 0] } },
                  inProgress: {
                    $sum: {
                      $cond: [{ $in: ['$status', ['IN_PROGRESS', 'IN_REVIEW']] }, 1, 0],
                    },
                  },
                  pending: {
                    $sum: { $cond: [{ $in: ['$status', ['BACKLOG', 'TODO']] }, 1, 0] },
                  },
                },
              },
              {
                $lookup: {
                  from: 'users',
                  localField: '_id',
                  foreignField: '_id',
                  as: 'user',
                },
              },
              { $unwind: '$user' },
              {
                $project: {
                  userId: '$_id',
                  name: { $concat: ['$user.firstName', ' ', '$user.lastName'] },
                  total: 1,
                  completed: 1,
                  inProgress: 1,
                  pending: 1,
                },
              },
              { $sort: { total: -1 } },
              { $limit: 10 },
            ],
          },
        },
      ]),
      ActivityLog.find({ organizationId: orgObjectId })
        .populate('actorId', 'firstName lastName email avatarUrl')
        .sort({ createdAt: -1 })
        .limit(12)
        .lean(),
    ]);

    const leadData = leadFacet[0] || {};
    const customerData = customerFacet[0] || {};
    const dealData = dealFacet[0] || {};
    const projectData = projectFacet[0] || {};
    const taskData = taskFacet[0] || {};

    const taskStatusMap = new Map<string, number>(
      (taskData.byStatus || []).map((s: { _id: string; count: number }) => [s._id, s.count])
    );

    const completedTasks = taskStatusMap.get('DONE') || 0;
    const pendingTasks =
      (taskStatusMap.get('BACKLOG') || 0) +
      (taskStatusMap.get('TODO') || 0) +
      (taskStatusMap.get('IN_PROGRESS') || 0) +
      (taskStatusMap.get('IN_REVIEW') || 0);

    const kpis = {
      totalLeads: leadData.total?.[0]?.count || 0,
      activeCustomers: customerData.active?.[0]?.count || 0,
      openDeals: dealData.openStats?.[0]?.count || 0,
      totalPipelineValue: dealData.openStats?.[0]?.totalValue || 0,
      wonDealsValue: dealData.wonStats?.[0]?.totalValue || 0,
      wonDealsCount: dealData.wonStats?.[0]?.count || 0,
      activeProjects: projectData.activeCount?.[0]?.count || 0,
      pendingTasks,
      completedTasks,
      overdueTasks: taskData.overdueCount?.[0]?.count || 0,
    };

    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthlyDealPerformance = (dealData.monthly || []).map(
      (m: {
        _id: { year: number; month: number };
        totalDeals: number;
        pipelineValue: number;
        wonValue: number;
        wonCount: number;
      }) => ({
        month: `${monthNames[(m._id.month - 1) % 12]} ${m._id.year}`,
        pipelineValue: m.pipelineValue,
        wonValue: m.wonValue,
        totalDeals: m.totalDeals,
        wonCount: m.wonCount,
      })
    );

    const leadStatusMap = new Map<string, { count: number; value: number }>(
      (leadData.byStatus || []).map((s: { _id: string; count: number; value: number }) => [
        s._id,
        { count: s.count, value: s.value },
      ])
    );

    const leadConversionFunnel = LEAD_STATUSES.map((status) => ({
      stage: status,
      count: leadStatusMap.get(status)?.count || 0,
      value: leadStatusMap.get(status)?.value || 0,
    }));

    const dealStageMap = new Map<
      string,
      { count: number; totalValue: number; weightedValue: number }
    >(
      (dealData.byStage || []).map(
        (s: { _id: string; count: number; totalValue: number; weightedValue: number }) => [
          s._id,
          { count: s.count, totalValue: s.totalValue, weightedValue: Math.round(s.weightedValue) },
        ]
      )
    );

    const pipelineDistribution = DEAL_STAGES.map((stage) => ({
      stage,
      count: dealStageMap.get(stage)?.count || 0,
      totalValue: dealStageMap.get(stage)?.totalValue || 0,
      weightedValue: dealStageMap.get(stage)?.weightedValue || 0,
    }));

    const tasksByStatus = TASK_STATUSES.map((status) => ({
      status,
      count: taskStatusMap.get(status) || 0,
    }));

    const projectCompletionTrends = (projectData.projectsList || []).map(
      (p: {
        _id: Types.ObjectId;
        name: string;
        code: string;
        status: string;
        priority: string;
        progress: number;
      }) => ({
        id: String(p._id),
        name: p.name,
        code: p.code,
        status: p.status,
        priority: p.priority,
        progress: p.progress,
      })
    );

    return res.status(200).json({
      success: true,
      data: {
        kpis,
        charts: {
          monthlyDealPerformance,
          leadConversionFunnel,
          projectCompletionTrends,
          tasksByStatus,
          employeeWorkload: taskData.workloadByEmployee || [],
          pipelineDistribution,
          leadsBySource: leadData.bySource || [],
        },
        recentActivities,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getSalesAnalytics(req: Request, res: Response, next: NextFunction) {
  try {
    const { organizationId } = req.auth!;
    const orgObjectId = new Types.ObjectId(organizationId);

    const [byOwner, byStage] = await Promise.all([
      Deal.aggregate([
        { $match: { organizationId: orgObjectId, ownerId: { $ne: null } } },
        {
          $group: {
            _id: '$ownerId',
            totalDeals: { $sum: 1 },
            totalValue: { $sum: '$value' },
            wonValue: { $sum: { $cond: [{ $eq: ['$stage', 'WON'] }, '$value', 0] } },
            wonDeals: { $sum: { $cond: [{ $eq: ['$stage', 'WON'] }, 1, 0] } },
          },
        },
        {
          $lookup: {
            from: 'users',
            localField: '_id',
            foreignField: '_id',
            as: 'owner',
          },
        },
        { $unwind: '$owner' },
        {
          $project: {
            ownerId: '$_id',
            ownerName: { $concat: ['$owner.firstName', ' ', '$owner.lastName'] },
            totalDeals: 1,
            totalValue: 1,
            wonValue: 1,
            wonDeals: 1,
          },
        },
        { $sort: { wonValue: -1, totalValue: -1 } },
      ]),
      Deal.aggregate([
        { $match: { organizationId: orgObjectId } },
        {
          $group: {
            _id: '$stage',
            count: { $sum: 1 },
            totalValue: { $sum: '$value' },
          },
        },
      ]),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        byOwner,
        byStage,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getProjectAnalytics(req: Request, res: Response, next: NextFunction) {
  try {
    const { organizationId } = req.auth!;
    const orgObjectId = new Types.ObjectId(organizationId);

    const [tasksByPriority, projectsByStatus] = await Promise.all([
      Task.aggregate([
        { $match: { organizationId: orgObjectId } },
        {
          $group: {
            _id: '$priority',
            total: { $sum: 1 },
            completed: { $sum: { $cond: [{ $eq: ['$status', 'DONE'] }, 1, 0] } },
          },
        },
      ]),
      Project.aggregate([
        { $match: { organizationId: orgObjectId, isArchived: false } },
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
            avgProgress: { $avg: '$progress' },
          },
        },
      ]),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        tasksByPriority,
        projectsByStatus,
      },
    });
  } catch (error) {
    next(error);
  }
}
