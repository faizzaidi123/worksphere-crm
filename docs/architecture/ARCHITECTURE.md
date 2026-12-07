# WorkSphere — System Architecture & Database Design

## 1. High-Level Architecture

WorkSphere is a multi-tenant Business Operating System built as a TypeScript MERN monorepo (`@worksphere/shared`, `@worksphere/api`, `@worksphere/web`).

```mermaid
flowchart LR
    subgraph Client["Frontend (apps/web)"]
      UI["React 18 + Tailwind + shadcn UI"]
      RQ["TanStack Query + Redux Toolkit"]
      WSClient["Socket.IO Client"]
    end

    subgraph Shared["Shared Contracts (packages/shared)"]
      Zod["Zod Validation Schemas"]
      Types["TypeScript Domain Types & RBAC Matrix"]
    end

    subgraph Server["Backend API (apps/api)"]
      Router["Express REST API (/api/v1)"]
      AuthMW["JWT + RBAC + Tenant Scoping Middleware"]
      Services["Domain Services & Repositories"]
      WSServer["Socket.IO Real-Time Gateway"]
    end

    subgraph Storage["Persistence Layer"]
      Mongo[("MongoDB (Mongoose Models)")]
      Files[("Local / Multer Secure File Store")]
    end

    UI --> RQ
    RQ -->|REST + Bearer Access Token + HttpOnly Refresh Cookie| Router
    WSClient <-->|JWT Handshake + Org Room Isolation| WSServer
    Router --> AuthMW --> Services --> Mongo
    Services --> WSServer
    Services --> Files
    Shared -.-> Client
    Shared -.-> Server
```

---

## 2. Multi-Tenant Isolation Model

WorkSphere uses a **Shared Database, Shared Schema with Strict `organizationId` Discriminator** architecture:

1. **Tenant Resolution**: Every authenticated request resolves the caller's active `organizationId` from the verified JWT access token and validates an active `OrganizationMembership` record.
2. **Service/Repository Enforcement**: Every tenant-scoped model (`Lead`, `Customer`, `Deal`, `Project`, `Task`, `Team`, `Invitation`, `Comment`, `Attachment`, `Notification`, `ActivityLog`, `AuditLog`) carries a required, indexed `organizationId: ObjectId` field. All queries filter by `{ organizationId: req.auth.organizationId }` at the data-access layer—never trusting client-supplied organization IDs in request bodies.
3. **Socket.IO Room Isolation**: Upon socket handshake, the server verifies the user's JWT and membership, joining only `org:<organizationId>` and `user:<userId>`. Clients cannot join arbitrary rooms.

---

## 3. Role-Based Access Control (RBAC)

Four hierarchical roles exist:

| Role | Scope | Capabilities |
| :--- | :--- | :--- |
| `SUPER_ADMIN` | Platform + Org | Manage platform organizations, view platform health/metrics, plus full organization capabilities. |
| `ORG_ADMIN` | Organization | Full control over employees, invitations, roles, teams, organization settings, audit logs, CRM, sales pipeline, projects, tasks, and analytics. |
| `MANAGER` | Organization / Team | Create/edit/assign leads, customers, deals, projects, tasks, and teams; invite employees; view analytics and reports. Cannot delete organization or promote users to `ORG_ADMIN`. |
| `EMPLOYEE` | Assigned / Permitted | View organization directory, create/update assigned tasks and comments, collaborate on joined projects, update assigned leads/deals, manage own profile and notifications. |

---

## 4. Authentication & Refresh-Token Rotation

1. **Access Token**: Short-lived (15 minutes) signed JWT containing `{ sub: userId, orgId: organizationId, role, email }`, held in memory on the frontend and sent via `Authorization: Bearer <token>`.
2. **Refresh Token**: Cryptographically random token identifier + signed JWT stored in a `RefreshSession` MongoDB document with `tokenHash`, `familyId`, `expiresAt`, `revokedAt`, `replacedByTokenHash`, `ipAddress`, and `userAgent`. Delivered in an `HttpOnly`, `SameSite=Lax`, `Secure` (in production) cookie.
3. **Token Rotation & Reuse Detection**: Every call to `POST /api/v1/auth/refresh` atomically invalidates the current refresh session, issues a new refresh token in the same `familyId`, and sets the new cookie. If an already-rotated token is re-presented, the entire session `familyId` is revoked to mitigate token theft.

---

## 5. Database Models & Compound Indexes

All 16 Mongoose models enforce strict typing and tenant-first compound indexes:

1. **Organization**: `{ slug: 1 }` (unique), `{ status: 1 }`
2. **User**: `{ email: 1 }` (unique)
3. **OrganizationMembership**: `{ organizationId: 1, userId: 1 }` (unique), `{ organizationId: 1, role: 1, status: 1 }`
4. **Team**: `{ organizationId: 1, name: 1 }` (unique)
5. **Invitation**: `{ organizationId: 1, email: 1, status: 1 }`, `{ tokenHash: 1 }` (unique)
6. **RefreshSession**: `{ userId: 1, revokedAt: 1 }`, `{ familyId: 1 }`, `{ expiresAt: 1 }` (TTL index)
7. **Lead**: `{ organizationId: 1, status: 1, priority: 1 }`, `{ organizationId: 1, assignedTo: 1 }`, `{ organizationId: 1, isArchived: 1, createdAt: -1 }`
8. **Customer**: `{ organizationId: 1, status: 1 }`, `{ organizationId: 1, ownerId: 1 }`, `{ organizationId: 1, companyName: 1 }`
9. **Deal**: `{ organizationId: 1, stage: 1, order: 1 }`, `{ organizationId: 1, ownerId: 1 }`, `{ organizationId: 1, customerId: 1 }`
10. **Project**: `{ organizationId: 1, status: 1, isArchived: 1 }`, `{ organizationId: 1, ownerId: 1 }`, `{ organizationId: 1, members: 1 }`
11. **Task**: `{ organizationId: 1, projectId: 1, status: 1, order: 1 }`, `{ organizationId: 1, assignees: 1, status: 1 }`, `{ organizationId: 1, dueDate: 1 }`
12. **Comment**: `{ organizationId: 1, entityType: 1, entityId: 1, createdAt: 1 }`
13. **Attachment**: `{ organizationId: 1, entityType: 1, entityId: 1 }`
14. **Notification**: `{ organizationId: 1, recipientId: 1, isRead: 1, createdAt: -1 }`
15. **ActivityLog**: `{ organizationId: 1, entityType: 1, entityId: 1, createdAt: -1 }`
16. **AuditLog**: `{ organizationId: 1, action: 1, createdAt: -1 }`, `{ actorId: 1, createdAt: -1 }`
