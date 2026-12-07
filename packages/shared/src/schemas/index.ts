import { z } from 'zod';
import {
  CUSTOMER_STATUSES,
  DEAL_STAGES,
  LEAD_SOURCES,
  LEAD_STATUSES,
  PRIORITIES,
  PROJECT_STATUSES,
  TASK_STATUSES,
  USER_ROLES,
} from '../types/index.js';

export const registerOrgSchema = z.object({
  organizationName: z.string().trim().min(2, 'Organization name must be at least 2 characters').max(100),
  industry: z.string().trim().min(2).max(60).optional().default('Technology'),
  size: z.enum(['1-10', '11-50', '51-200', '201-500', '500+']).optional().default('11-50'),
  firstName: z.string().trim().min(1, 'First name is required').max(50),
  lastName: z.string().trim().min(1, 'Last name is required').max(50),
  email: z.string().trim().email('Valid email address is required').toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(100)
    .regex(/[A-Z]/, 'Password must contain an uppercase letter')
    .regex(/[a-z]/, 'Password must contain a lowercase letter')
    .regex(/[0-9]/, 'Password must contain a number'),
  jobTitle: z.string().trim().max(80).optional().default('Founder & CEO'),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email address is required').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
  organizationSlug: z.string().trim().optional(),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Valid email address is required').toLowerCase(),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10, 'Reset token is required'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain an uppercase letter')
    .regex(/[a-z]/, 'Password must contain a lowercase letter')
    .regex(/[0-9]/, 'Password must contain a number'),
});

export const createLeadSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required').max(60),
  lastName: z.string().trim().min(1, 'Last name is required').max(60),
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  phone: z.string().trim().max(30).optional().default(''),
  company: z.string().trim().min(1, 'Company name is required').max(120),
  jobTitle: z.string().trim().max(80).optional().default(''),
  source: z.enum(LEAD_SOURCES).default('WEBSITE'),
  status: z.enum(LEAD_STATUSES).default('NEW'),
  priority: z.enum(PRIORITIES).default('MEDIUM'),
  estimatedValue: z.coerce.number().min(0).default(0),
  assignedTo: z.string().optional().nullable(),
  followUpDate: z.string().optional().nullable(),
  tags: z.array(z.string().trim()).optional().default([]),
  notes: z.string().trim().max(2000).optional().default(''),
});

export const updateLeadSchema = createLeadSchema.partial().extend({
  isArchived: z.boolean().optional(),
});

export const convertLeadSchema = z.object({
  createDeal: z.boolean().default(true),
  dealTitle: z.string().trim().max(150).optional(),
  dealValue: z.coerce.number().min(0).optional(),
  dealStage: z.enum(DEAL_STAGES).optional().default('QUALIFIED'),
  expectedCloseDate: z.string().optional(),
});

export const createCustomerSchema = z.object({
  companyName: z.string().trim().min(1, 'Company name is required').max(120),
  contactName: z.string().trim().min(1, 'Primary contact name is required').max(100),
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  phone: z.string().trim().max(30).optional().default(''),
  website: z.string().trim().max(200).optional().default(''),
  industry: z.string().trim().max(80).optional().default('Technology'),
  status: z.enum(CUSTOMER_STATUSES).default('ACTIVE'),
  ownerId: z.string().optional().nullable(),
  annualRevenue: z.coerce.number().min(0).optional().default(0),
  address: z.string().trim().max(250).optional().default(''),
  tags: z.array(z.string().trim()).optional().default([]),
  notes: z.string().trim().max(2000).optional().default(''),
});

export const updateCustomerSchema = createCustomerSchema.partial();

export const createDealSchema = z.object({
  title: z.string().trim().min(2, 'Deal title is required').max(150),
  value: z.coerce.number().min(0, 'Deal value cannot be negative'),
  currency: z.string().trim().default('USD'),
  stage: z.enum(DEAL_STAGES).default('NEW'),
  probability: z.coerce.number().min(0).max(100).optional(),
  customerId: z.string().optional().nullable(),
  leadId: z.string().optional().nullable(),
  ownerId: z.string().optional().nullable(),
  expectedCloseDate: z.string().optional().nullable(),
  winLossReason: z.string().trim().max(500).optional().default(''),
  notes: z.string().trim().max(2000).optional().default(''),
  tags: z.array(z.string().trim()).optional().default([]),
});

export const updateDealSchema = createDealSchema.partial();

export const updateDealStageSchema = z.object({
  stage: z.enum(DEAL_STAGES),
  order: z.coerce.number().int().min(0).optional(),
  winLossReason: z.string().trim().max(500).optional(),
});

export const milestoneSchema = z.object({
  _id: z.string().optional(),
  title: z.string().trim().min(1, 'Milestone title is required').max(120),
  dueDate: z.string().optional().nullable(),
  completed: z.boolean().default(false),
});

export const createProjectSchema = z.object({
  name: z.string().trim().min(2, 'Project name is required').max(140),
  code: z.string().trim().min(2).max(16).optional(),
  description: z.string().trim().max(3000).optional().default(''),
  status: z.enum(PROJECT_STATUSES).default('ACTIVE'),
  priority: z.enum(PRIORITIES).default('MEDIUM'),
  ownerId: z.string().optional().nullable(),
  customerId: z.string().optional().nullable(),
  teamId: z.string().optional().nullable(),
  members: z.array(z.string()).optional().default([]),
  startDate: z.string().optional().nullable(),
  dueDate: z.string().optional().nullable(),
  budget: z.coerce.number().min(0).optional().default(0),
  milestones: z.array(milestoneSchema).optional().default([]),
  tags: z.array(z.string().trim()).optional().default([]),
});

export const updateProjectSchema = createProjectSchema.partial().extend({
  isArchived: z.boolean().optional(),
});

export const subtaskSchema = z.object({
  _id: z.string().optional(),
  title: z.string().trim().min(1, 'Subtask title is required').max(200),
  completed: z.boolean().default(false),
});

export const createTaskSchema = z.object({
  title: z.string().trim().min(2, 'Task title is required').max(200),
  description: z.string().trim().max(4000).optional().default(''),
  projectId: z.string().min(1, 'Project is required'),
  status: z.enum(TASK_STATUSES).default('TODO'),
  priority: z.enum(PRIORITIES).default('MEDIUM'),
  assignees: z.array(z.string()).optional().default([]),
  dueDate: z.string().optional().nullable(),
  estimatedHours: z.coerce.number().min(0).optional().default(0),
  labels: z.array(z.string().trim()).optional().default([]),
  subtasks: z.array(subtaskSchema).optional().default([]),
  dependencies: z.array(z.string()).optional().default([]),
});

export const updateTaskSchema = createTaskSchema.partial();

export const updateTaskStatusSchema = z.object({
  status: z.enum(TASK_STATUSES),
  order: z.coerce.number().int().min(0).optional(),
});

export const createCommentSchema = z.object({
  content: z.string().trim().min(1, 'Comment cannot be empty').max(3000),
});

export const inviteEmployeeSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  firstName: z.string().trim().max(60).optional().default(''),
  lastName: z.string().trim().max(60).optional().default(''),
  role: z.enum(USER_ROLES).default('EMPLOYEE'),
  department: z.string().trim().max(80).optional().default('Engineering'),
  jobTitle: z.string().trim().max(80).optional().default('Specialist'),
  teamId: z.string().optional().nullable(),
});

export const acceptInvitationSchema = z.object({
  token: z.string().min(10, 'Invitation token is required'),
  firstName: z.string().trim().min(1, 'First name is required').max(60),
  lastName: z.string().trim().min(1, 'Last name is required').max(60),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain an uppercase letter')
    .regex(/[a-z]/, 'Password must contain a lowercase letter')
    .regex(/[0-9]/, 'Password must contain a number'),
});

export const createTeamSchema = z.object({
  name: z.string().trim().min(2, 'Team name is required').max(80),
  description: z.string().trim().max(500).optional().default(''),
  department: z.string().trim().max(80).optional().default('Engineering'),
  leadId: z.string().optional().nullable(),
  members: z.array(z.string()).optional().default([]),
  color: z.string().trim().optional().default('#4F46E5'),
});

export const updateMemberSchema = z.object({
  role: z.enum(USER_ROLES).optional(),
  department: z.string().trim().max(80).optional(),
  jobTitle: z.string().trim().max(80).optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
});

export const updateOrgSettingsSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  industry: z.string().trim().max(80).optional(),
  size: z.string().trim().max(30).optional(),
  website: z.string().trim().max(200).optional(),
  timezone: z.string().trim().max(60).optional(),
  currency: z.string().trim().max(10).optional(),
  securityPolicy: z
    .object({
      mfaRequired: z.boolean().optional(),
      sessionTimeoutMinutes: z.coerce.number().min(15).max(10080).optional(),
      allowGuestInvites: z.boolean().optional(),
      ipAllowlist: z.array(z.string().trim()).optional(),
      passwordMinLength: z.coerce.number().min(8).max(64).optional(),
      requireEmailVerification: z.boolean().optional(),
      webhookUrl: z.string().trim().max(500).optional(),
      webhookSecret: z.string().trim().max(200).optional(),
    })
    .optional(),
});

export const updateNotificationPrefsSchema = z.object({
  emailNotifications: z.boolean().optional(),
  inAppNotifications: z.boolean().optional(),
  taskAssignments: z.boolean().optional(),
  dealUpdates: z.boolean().optional(),
  projectUpdates: z.boolean().optional(),
  dailyDigest: z.boolean().optional(),
});

export type RegisterOrgInput = z.infer<typeof registerOrgSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type CreateLeadInput = z.infer<typeof createLeadSchema>;
export type UpdateLeadInput = z.infer<typeof updateLeadSchema>;
export type ConvertLeadInput = z.infer<typeof convertLeadSchema>;
export type CreateCustomerInput = z.infer<typeof createCustomerSchema>;
export type UpdateCustomerInput = z.infer<typeof updateCustomerSchema>;
export type CreateDealInput = z.infer<typeof createDealSchema>;
export type UpdateDealInput = z.infer<typeof updateDealSchema>;
export type UpdateDealStageInput = z.infer<typeof updateDealStageSchema>;
export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type UpdateTaskStatusInput = z.infer<typeof updateTaskStatusSchema>;
export type InviteEmployeeInput = z.infer<typeof inviteEmployeeSchema>;
export type AcceptInvitationInput = z.infer<typeof acceptInvitationSchema>;
export type CreateTeamInput = z.infer<typeof createTeamSchema>;
export type UpdateMemberInput = z.infer<typeof updateMemberSchema>;
export type UpdateOrgSettingsInput = z.infer<typeof updateOrgSettingsSchema>;
export type UpdateNotificationPrefsInput = z.infer<typeof updateNotificationPrefsSchema>;
