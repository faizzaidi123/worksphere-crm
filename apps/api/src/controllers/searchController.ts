import { Request, Response, NextFunction } from 'express';
import {
  Customer,
  Deal,
  Lead,
  OrganizationMembership,
  Project,
  Task,
} from '../models/index.js';

export async function globalSearch(req: Request, res: Response, next: NextFunction) {
  try {
    const { organizationId } = req.auth!;
    const q = String(req.query.q || '').trim();
    const limit = Math.min(15, Math.max(1, Number(req.query.limit) || 6));

    if (!q) {
      return res.status(200).json({
        success: true,
        data: {
          leads: [],
          customers: [],
          deals: [],
          projects: [],
          tasks: [],
          members: [],
        },
      });
    }

    const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

    const [leads, customers, deals, projects, tasks, memberships] = await Promise.all([
      Lead.find({
        organizationId,
        isArchived: false,
        $or: [{ firstName: regex }, { lastName: regex }, { company: regex }, { email: regex }],
      })
        .select('firstName lastName company email status priority')
        .limit(limit)
        .lean(),
      Customer.find({
        organizationId,
        $or: [{ companyName: regex }, { contactName: regex }, { email: regex }],
      })
        .select('companyName contactName email status industry')
        .limit(limit)
        .lean(),
      Deal.find({
        organizationId,
        $or: [{ title: regex }, { notes: regex }],
      })
        .select('title value stage probability')
        .limit(limit)
        .lean(),
      Project.find({
        organizationId,
        isArchived: false,
        $or: [{ name: regex }, { code: regex }, { description: regex }],
      })
        .select('name code status priority progress')
        .limit(limit)
        .lean(),
      Task.find({
        organizationId,
        $or: [{ title: regex }, { taskKey: regex }, { description: regex }],
      })
        .select('taskKey title status priority projectId dueDate')
        .limit(limit)
        .lean(),
      OrganizationMembership.find({
        organizationId,
        status: 'ACTIVE',
      })
        .populate('userId', 'firstName lastName email avatarUrl')
        .lean(),
    ]);

    const qLower = q.toLowerCase();
    const members = memberships
      .filter((m) => m.userId)
      .map((m) => {
        const u = m.userId as unknown as {
          _id: string;
          firstName: string;
          lastName: string;
          email: string;
        };
        return {
          id: String(u._id),
          fullName: `${u.firstName} ${u.lastName}`,
          email: u.email,
          role: m.role,
          department: m.department,
          jobTitle: m.jobTitle,
        };
      })
      .filter(
        (m) =>
          m.fullName.toLowerCase().includes(qLower) ||
          m.email.toLowerCase().includes(qLower) ||
          m.department.toLowerCase().includes(qLower)
      )
      .slice(0, limit);

    return res.status(200).json({
      success: true,
      data: {
        leads,
        customers,
        deals,
        projects,
        tasks,
        members,
      },
    });
  } catch (error) {
    next(error);
  }
}
