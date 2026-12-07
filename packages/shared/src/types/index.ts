export const USER_ROLES = ['SUPER_ADMIN', 'ORG_ADMIN', 'MANAGER', 'EMPLOYEE'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const ROLE_HIERARCHY: Record<UserRole, number> = {
  SUPER_ADMIN: 40,
  ORG_ADMIN: 30,
  MANAGER: 20,
  EMPLOYEE: 10,
};

export const PERMISSIONS = [
  'platform:manage',
  'org:settings:read',
  'org:settings:write',
  'org:audit:read',
  'team:read',
  'team:write',
  'team:invite',
  'member:role:write',
  'lead:read',
  'lead:write',
  'lead:delete',
  'lead:convert',
  'customer:read',
  'customer:write',
  'customer:delete',
  'deal:read',
  'deal:write',
  'deal:delete',
  'project:read',
  'project:write',
  'project:delete',
  'task:read',
  'task:write',
  'task:delete',
  'analytics:read',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const ROLE_PERMISSIONS: Record<UserRole, readonly Permission[]> = {
  SUPER_ADMIN: PERMISSIONS,
  ORG_ADMIN: PERMISSIONS.filter((p) => p !== 'platform:manage'),
  MANAGER: [
    'org:settings:read',
    'team:read',
    'team:write',
    'team:invite',
    'lead:read',
    'lead:write',
    'lead:convert',
    'customer:read',
    'customer:write',
    'deal:read',
    'deal:write',
    'project:read',
    'project:write',
    'task:read',
    'task:write',
    'task:delete',
    'analytics:read',
  ],
  EMPLOYEE: [
    'org:settings:read',
    'team:read',
    'lead:read',
    'lead:write',
    'customer:read',
    'deal:read',
    'deal:write',
    'project:read',
    'task:read',
    'task:write',
    'analytics:read',
  ],
};

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function hasMinimumRole(role: UserRole, minimumRole: UserRole): boolean {
  return (ROLE_HIERARCHY[role] ?? 0) >= (ROLE_HIERARCHY[minimumRole] ?? 0);
}

export const LEAD_STATUSES = ['NEW', 'CONTACTED', 'QUALIFIED', 'NURTURING', 'CONVERTED', 'UNQUALIFIED'] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const LEAD_SOURCES = ['WEBSITE', 'REFERRAL', 'LINKEDIN', 'COLD_OUTREACH', 'CONFERENCE', 'PARTNER', 'ADVERTISEMENT'] as const;
export type LeadSource = (typeof LEAD_SOURCES)[number];

export const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] as const;
export type Priority = (typeof PRIORITIES)[number];

export const CUSTOMER_STATUSES = ['ACTIVE', 'ONBOARDING', 'AT_RISK', 'CHURNED', 'INACTIVE'] as const;
export type CustomerStatus = (typeof CUSTOMER_STATUSES)[number];

export const DEAL_STAGES = ['NEW', 'QUALIFIED', 'PROPOSAL', 'NEGOTIATION', 'WON', 'LOST'] as const;
export type DealStage = (typeof DEAL_STAGES)[number];

export const PROJECT_STATUSES = ['PLANNING', 'ACTIVE', 'ON_HOLD', 'COMPLETED', 'CANCELLED'] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const TASK_STATUSES = ['BACKLOG', 'TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const NOTIFICATION_TYPES = [
  'TASK_ASSIGNED',
  'TASK_STATUS_CHANGED',
  'TASK_COMMENTED',
  'PROJECT_UPDATED',
  'DEAL_STAGE_CHANGED',
  'LEAD_ASSIGNED',
  'ORG_INVITATION',
  'SYSTEM_ALERT',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  meta?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}
