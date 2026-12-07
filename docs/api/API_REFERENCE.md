# WorkSphere — REST API Reference (`/api/v1`)

Interactive OpenAPI 3.0 / Swagger documentation is available at:
- **Swagger UI**: `http://localhost:4000/api/v1/docs`
- **OpenAPI JSON Spec**: `http://localhost:4000/api/v1/openapi.json`

---

## Response Envelope

### Success Response
```json
{
  "success": true,
  "data": { ... },
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 42,
    "totalPages": 3
  }
}
```

### Error Response
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Organization name must be at least 2 characters",
    "details": [{ "field": "organizationName", "message": "..." }]
  }
}
```

---

## Endpoint Summary

### System & Health
- `GET /api/v1/health` — Liveness check and MongoDB connection status
- `GET /api/v1/ready` — Readiness probe (`200` when connected, `503` otherwise)
- `GET /api/v1/demo-accounts` — List demo roles for NovaTech Solutions
- `POST /api/v1/demo-reset` — Reset NovaTech Solutions demo data to initial state

### Authentication (`/api/v1/auth`)
- `POST /api/v1/auth/register` — Register organization + Org Admin account
- `POST /api/v1/auth/login` — Authenticate and set HttpOnly `ws_refresh_token` cookie
- `POST /api/v1/auth/refresh` — Rotate refresh token and issue new access token
- `POST /api/v1/auth/logout` — Revoke refresh session and clear cookie
- `POST /api/v1/auth/forgot-password` — Generate password reset token
- `POST /api/v1/auth/reset-password` — Reset password using valid token
- `POST /api/v1/auth/accept-invitation` — Accept organization employee invitation
- `GET /api/v1/auth/me` — Fetch current authenticated session & organization context
- `POST /api/v1/auth/switch-organization` — Switch active organization context

### CRM Leads (`/api/v1/leads`)
- `GET /api/v1/leads` — Paginated, filterable, sortable lead directory
- `POST /api/v1/leads` — Create lead
- `GET /api/v1/leads/export` — Export leads as CSV or JSON
- `POST /api/v1/leads/import` — Bulk import leads with Zod row validation
- `GET /api/v1/leads/:id` — Lead detail with comments and activity history
- `PATCH /api/v1/leads/:id` — Update or archive lead
- `POST /api/v1/leads/:id/convert` — Convert lead to Customer and optional Deal
- `DELETE /api/v1/leads/:id` — Delete lead (`lead:delete` permission)

### CRM Customers (`/api/v1/customers`)
- `GET /api/v1/customers` — Paginated customer accounts
- `POST /api/v1/customers` — Create customer profile
- `GET /api/v1/customers/:id` — Customer 360 profile (interactions, deals, projects, attachments)
- `PATCH /api/v1/customers/:id` — Update customer profile
- `POST /api/v1/customers/:id/interactions` — Log customer interaction (`CALL`, `EMAIL`, `MEETING`, `NOTE`)
- `DELETE /api/v1/customers/:id` — Delete customer (`customer:delete` permission)

### Sales Pipeline Deals (`/api/v1/deals`)
- `GET /api/v1/deals` — List deals across Kanban stages
- `POST /api/v1/deals` — Create deal
- `GET /api/v1/deals/:id` — Deal detail with stage transition history
- `PATCH /api/v1/deals/:id` — Update deal
- `PATCH /api/v1/deals/:id/stage` — Move deal across Kanban stages (`NEW`, `QUALIFIED`, `PROPOSAL`, `NEGOTIATION`, `WON`, `LOST`)
- `DELETE /api/v1/deals/:id` — Delete deal

### Projects (`/api/v1/projects`)
- `GET /api/v1/projects` — List projects with task completion counts
- `POST /api/v1/projects` — Create project with milestones and members
- `GET /api/v1/projects/:id` — Project overview with tasks, milestones, comments, activity
- `PATCH /api/v1/projects/:id` — Update project or milestones and recalculate progress
- `DELETE /api/v1/projects/:id` — Delete project

### Tasks (`/api/v1/tasks`)
- `GET /api/v1/tasks` — List tasks for Kanban, List, and Calendar views
- `POST /api/v1/tasks` — Create task, notify assignees, and recalculate project progress
- `GET /api/v1/tasks/:id` — Task detail with subtasks, dependencies, comments, attachments
- `PATCH /api/v1/tasks/:id` — Update task or subtasks
- `PATCH /api/v1/tasks/:id/status` — Update task workflow status
- `POST /api/v1/tasks/:id/comments` — Add task comment
- `POST /api/v1/tasks/:id/attachments` — Upload task attachment (`multipart/form-data`)
- `DELETE /api/v1/tasks/:id` — Delete task

### Team & Invitations (`/api/v1/team`)
- `GET /api/v1/team/members` — List organization members with live workload metrics
- `PATCH /api/v1/team/members/:membershipId` — Update member role, department, title, or active status
- `GET /api/v1/team/teams` — List teams
- `POST /api/v1/team/teams` — Create team
- `GET /api/v1/team/invitations` — List organization invitations
- `POST /api/v1/team/invitations` — Invite employee by email
- `DELETE /api/v1/team/invitations/:id` — Revoke pending invitation

### Notifications, Analytics, Search & Settings
- `GET /api/v1/notifications` — List notifications and unread count
- `PATCH /api/v1/notifications/:id/read` — Mark notification as read
- `POST /api/v1/notifications/read-all` — Mark all notifications as read
- `PATCH /api/v1/notifications/preferences` — Update notification preferences
- `GET /api/v1/analytics/overview` — Dashboard KPIs and 6 MongoDB aggregation charts
- `GET /api/v1/analytics/sales` — Sales revenue attribution by owner and stage
- `GET /api/v1/analytics/projects` — Project & task delivery aggregations
- `GET /api/v1/search?q=...` — Multi-entity global search
- `GET /api/v1/settings/organization` & `PATCH /api/v1/settings/organization` — Organization settings
- `PATCH /api/v1/settings/profile` — Personal profile & password update
- `GET /api/v1/settings/audit-logs` — Security & activity audit trail
- `GET /api/v1/settings/platform/organizations` — Super Admin platform tenants overview
