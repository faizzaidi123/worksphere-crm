import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/db.js';

const app = createApp();

describe('WorkSphere Enterprise API — Integration & Security Test Suite', () => {
  let orgAAdminToken = '';
  let orgARefreshCookie = '';
  let orgAEmployeeToken = '';
  let orgAEmployeeId = '';
  let orgBAdminToken = '';

  let createdLeadId = '';
  let createdDealId = '';
  let createdProjectId = '';
  let createdTaskId = '';

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    await connectDatabase();
  });

  afterAll(async () => {
    await disconnectDatabase();
  });

  it('GET /api/v1/health returns healthy service and database status', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.database.status).toBe('connected');
  });

  describe('1. Authentication & Refresh-Token Rotation', () => {
    it('registers Tenant Organization A (Alpha Cloud Corp) and sets HttpOnly refresh cookie', async () => {
      const res = await request(app).post('/api/v1/auth/register').send({
        organizationName: 'Alpha Cloud Corp',
        industry: 'Cloud Computing',
        size: '51-200',
        firstName: 'Alice',
        lastName: 'Admin',
        email: 'alice@alphacloud.test',
        password: 'Password123!',
      });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.accessToken).toBeDefined();
      expect(res.body.data.organization.name).toBe('Alpha Cloud Corp');
      expect(res.body.data.membership.role).toBe('ORG_ADMIN');

      orgAAdminToken = res.body.data.accessToken;
      const cookies = res.headers['set-cookie'];
      expect(cookies).toBeDefined();
      const cookieList = Array.isArray(cookies) ? cookies : [String(cookies)];
      orgARefreshCookie =
        cookieList.find((c) => c.includes('ws_refresh_token=')) || cookieList[0];
      expect(orgARefreshCookie).toContain('ws_refresh_token=');
      expect(orgARefreshCookie).toContain('HttpOnly');
    });

    it('rotates refresh token on POST /api/v1/auth/refresh and rejects reuse of old token', async () => {
      const firstRefresh = await request(app)
        .post('/api/v1/auth/refresh')
        .set('Cookie', [orgARefreshCookie]);

      expect(firstRefresh.status).toBe(200);
      expect(firstRefresh.body.data.accessToken).toBeDefined();
      orgAAdminToken = firstRefresh.body.data.accessToken;

      const newCookies = firstRefresh.headers['set-cookie'];
      const newCookieList = Array.isArray(newCookies) ? newCookies : [String(newCookies)];
      const rotatedCookie =
        newCookieList.find((c) => c.includes('ws_refresh_token=')) || newCookieList[0];
      expect(rotatedCookie).not.toBe(orgARefreshCookie);

      // Re-presenting the old refresh cookie must trigger token-reuse detection and 401
      const reusedAttempt = await request(app)
        .post('/api/v1/auth/refresh')
        .set('Cookie', [orgARefreshCookie]);

      expect(reusedAttempt.status).toBe(401);
      expect(reusedAttempt.body.error.code).toBe('REFRESH_TOKEN_REUSED');

      // Re-login to establish a fresh session after reuse revocation test
      const loginRes = await request(app).post('/api/v1/auth/login').send({
        email: 'alice@alphacloud.test',
        password: 'Password123!',
      });
      expect(loginRes.status).toBe(200);
      orgAAdminToken = loginRes.body.data.accessToken;
    });

    it('registers Tenant Organization B (Beta Robotics) for strict tenant isolation testing', async () => {
      const res = await request(app).post('/api/v1/auth/register').send({
        organizationName: 'Beta Robotics',
        industry: 'Robotics',
        size: '11-50',
        firstName: 'Bob',
        lastName: 'Director',
        email: 'bob@betarobotics.test',
        password: 'Password123!',
      });

      expect(res.status).toBe(201);
      orgBAdminToken = res.body.data.accessToken;
    });
  });

  describe('2. Employee Invitations & RBAC Permission Checks', () => {
    it('allows Org Admin to invite an EMPLOYEE and accept the invitation', async () => {
      const inviteRes = await request(app)
        .post('/api/v1/team/invitations')
        .set('Authorization', `Bearer ${orgAAdminToken}`)
        .send({
          email: 'evan.employee@alphacloud.test',
          firstName: 'Evan',
          lastName: 'Engineer',
          role: 'EMPLOYEE',
          department: 'Engineering',
          jobTitle: 'Product Engineer',
        });

      expect(inviteRes.status).toBe(201);
      const rawToken = inviteRes.body.data.rawTokenPreview;
      expect(rawToken).toBeDefined();

      const acceptRes = await request(app).post('/api/v1/auth/accept-invitation').send({
        token: rawToken,
        firstName: 'Evan',
        lastName: 'Engineer',
        password: 'Password123!',
      });

      expect(acceptRes.status).toBe(200);
      expect(acceptRes.body.data.membership.role).toBe('EMPLOYEE');
      orgAEmployeeToken = acceptRes.body.data.accessToken;
      orgAEmployeeId = acceptRes.body.data.user.id;
    });

    it('enforces backend RBAC: blocks EMPLOYEE from updating organization settings or inviting admins', async () => {
      const settingsAttempt = await request(app)
        .patch('/api/v1/settings/organization')
        .set('Authorization', `Bearer ${orgAEmployeeToken}`)
        .send({ name: 'Unauthorized Rename' });

      expect(settingsAttempt.status).toBe(403);
      expect(settingsAttempt.body.error.code).toBe('INSUFFICIENT_PERMISSIONS');

      const inviteAttempt = await request(app)
        .post('/api/v1/team/invitations')
        .set('Authorization', `Bearer ${orgAEmployeeToken}`)
        .send({
          email: 'hacker@alphacloud.test',
          role: 'ORG_ADMIN',
        });

      expect(inviteAttempt.status).toBe(403);
    });
  });

  describe('3. CRM Lead CRUD, Conversion & Multi-Tenant Organization Isolation', () => {
    it('creates a lead in Organization A and validates payload', async () => {
      const invalidRes = await request(app)
        .post('/api/v1/leads')
        .set('Authorization', `Bearer ${orgAAdminToken}`)
        .send({ firstName: '' });

      expect(invalidRes.status).toBe(422);
      expect(invalidRes.body.error.code).toBe('VALIDATION_ERROR');

      const res = await request(app)
        .post('/api/v1/leads')
        .set('Authorization', `Bearer ${orgAAdminToken}`)
        .send({
          firstName: 'Diana',
          lastName: 'Prince',
          email: 'diana@themyscira.test',
          company: 'Themyscira Global',
          source: 'REFERRAL',
          status: 'QUALIFIED',
          priority: 'HIGH',
          estimatedValue: 75000,
          assignedTo: orgAEmployeeId,
        });

      expect(res.status).toBe(201);
      expect(res.body.data.company).toBe('Themyscira Global');
      createdLeadId = res.body.data._id;
    });

    it('strictly isolates Organization A leads from Organization B', async () => {
      const orgBList = await request(app)
        .get('/api/v1/leads')
        .set('Authorization', `Bearer ${orgBAdminToken}`);

      expect(orgBList.status).toBe(200);
      expect(orgBList.body.data).toHaveLength(0);

      const orgBDirectAccess = await request(app)
        .get(`/api/v1/leads/${createdLeadId}`)
        .set('Authorization', `Bearer ${orgBAdminToken}`);

      expect(orgBDirectAccess.status).toBe(404);
    });

    it('converts Lead to Customer and creates a Sales Pipeline Deal', async () => {
      const res = await request(app)
        .post(`/api/v1/leads/${createdLeadId}/convert`)
        .set('Authorization', `Bearer ${orgAAdminToken}`)
        .send({
          createDeal: true,
          dealTitle: 'Themyscira Enterprise License',
          dealValue: 75000,
          dealStage: 'QUALIFIED',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.lead.status).toBe('CONVERTED');
      expect(res.body.data.customer.companyName).toBe('Themyscira Global');
      expect(res.body.data.deal.title).toBe('Themyscira Enterprise License');
      createdDealId = res.body.data.deal._id;
    });
  });

  describe('4. Sales Pipeline Deal Stage Transitions', () => {
    it('transitions deal across pipeline stages and records stage history', async () => {
      const res = await request(app)
        .patch(`/api/v1/deals/${createdDealId}/stage`)
        .set('Authorization', `Bearer ${orgAAdminToken}`)
        .send({
          stage: 'WON',
          winLossReason: 'Signed multi-year enterprise agreement',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.stage).toBe('WON');
      expect(res.body.data.probability).toBe(100);
      expect(res.body.data.stageHistory.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe('5. Project Creation, Task Assignment, Status Updates & Notifications', () => {
    it('creates a project and assigns a task to an employee', async () => {
      const projRes = await request(app)
        .post('/api/v1/projects')
        .set('Authorization', `Bearer ${orgAAdminToken}`)
        .send({
          name: 'Alpha Zero-Trust Rollout',
          code: 'AZTR-01',
          priority: 'URGENT',
          members: [orgAEmployeeId],
        });

      expect(projRes.status).toBe(201);
      createdProjectId = projRes.body.data._id;

      const taskRes = await request(app)
        .post('/api/v1/tasks')
        .set('Authorization', `Bearer ${orgAAdminToken}`)
        .send({
          title: 'Deploy mTLS gateway certificates',
          projectId: createdProjectId,
          status: 'TODO',
          priority: 'HIGH',
          assignees: [orgAEmployeeId],
        });

      expect(taskRes.status).toBe(201);
      expect(taskRes.body.data.taskKey).toBe('AZTR-1');
      createdTaskId = taskRes.body.data._id;

      // Verify employee received a persistent notification for task assignment
      const notifRes = await request(app)
        .get('/api/v1/notifications')
        .set('Authorization', `Bearer ${orgAEmployeeToken}`);

      expect(notifRes.status).toBe(200);
      expect(notifRes.body.data.unreadCount).toBeGreaterThanOrEqual(1);
    });

    it('updates task status to DONE and automatically recalculates project progress to 100%', async () => {
      const statusRes = await request(app)
        .patch(`/api/v1/tasks/${createdTaskId}/status`)
        .set('Authorization', `Bearer ${orgAEmployeeToken}`)
        .send({ status: 'DONE' });

      expect(statusRes.status).toBe(200);
      expect(statusRes.body.data.status).toBe('DONE');

      const projCheck = await request(app)
        .get(`/api/v1/projects/${createdProjectId}`)
        .set('Authorization', `Bearer ${orgAAdminToken}`);

      expect(projCheck.status).toBe(200);
      expect(projCheck.body.data.progress).toBe(100);
    });
  });

  describe('6. Analytics Aggregations & Global Search', () => {
    it('computes live MongoDB analytics KPIs and search results for Organization A only', async () => {
      const analyticsRes = await request(app)
        .get('/api/v1/analytics/overview')
        .set('Authorization', `Bearer ${orgAAdminToken}`);

      expect(analyticsRes.status).toBe(200);
      expect(analyticsRes.body.data.kpis.totalLeads).toBe(1);
      expect(analyticsRes.body.data.kpis.activeCustomers).toBe(1);
      expect(analyticsRes.body.data.kpis.wonDealsValue).toBe(75000);
      expect(analyticsRes.body.data.kpis.completedTasks).toBe(1);

      const searchRes = await request(app)
        .get('/api/v1/search?q=Themyscira')
        .set('Authorization', `Bearer ${orgAAdminToken}`);

      expect(searchRes.status).toBe(200);
      expect(searchRes.body.data.customers).toHaveLength(1);
      expect(searchRes.body.data.deals).toHaveLength(1);
    });
  });

  describe('7. Advanced Zero-Trust Security: 2FA TOTP, Email OTP, CSRF, API Keys, Webhooks & Hash-Chained Audit Logs', () => {
    it('enforces OWASP security headers and blocks double-submit CSRF token mismatch', async () => {
      const healthRes = await request(app).get('/api/v1/health');
      expect(healthRes.headers['x-frame-options']).toBe('DENY');
      expect(healthRes.headers['x-content-type-options']).toBe('nosniff');
      expect(healthRes.headers['x-request-id']).toBeDefined();
      expect(healthRes.headers['x-csrf-token']).toBeDefined();

      const csrfCookies = healthRes.headers['set-cookie'];
      const csrfCookie = Array.isArray(csrfCookies) ? csrfCookies[0] : String(csrfCookies);

      const forgedRes = await request(app)
        .post('/api/v1/leads')
        .set('Authorization', `Bearer ${orgAAdminToken}`)
        .set('Cookie', [csrfCookie])
        .set('X-CSRF-Token', 'forged-invalid-csrf-token')
        .send({
          firstName: 'Forged',
          lastName: 'Request',
          email: 'forged@alphacloud.test',
          company: 'Forged Corp',
        });

      expect(forgedRes.status).toBe(403);
      expect(forgedRes.body.error.code).toBe('CSRF_TOKEN_MISMATCH');
    });

    it('sends and verifies a 6-digit cryptographic Email Verification OTP', async () => {
      const sendRes = await request(app)
        .post('/api/v1/auth/send-verification')
        .set('Authorization', `Bearer ${orgAAdminToken}`);

      expect(sendRes.status).toBe(200);
      const otp = sendRes.body.data.otpPreview;
      expect(otp).toMatch(/^\d{6}$/);

      const verifyRes = await request(app)
        .post('/api/v1/auth/verify-email')
        .set('Authorization', `Bearer ${orgAAdminToken}`)
        .send({ otp });

      expect(verifyRes.status).toBe(200);
      expect(verifyRes.body.data.isEmailVerified).toBe(true);
    });

    it('provisions Scoped Enterprise API Keys, authenticates via X-API-Key, and enforces scope limits', async () => {
      const createKeyRes = await request(app)
        .post('/api/v1/settings/api-keys')
        .set('Authorization', `Bearer ${orgAAdminToken}`)
        .send({
          name: 'Read-Only Analytics Key',
          scopes: ['analytics:read'],
          expiresInDays: 30,
        });

      expect(createKeyRes.status).toBe(201);
      const rawKey = createKeyRes.body.data.rawKey;
      expect(rawKey).toMatch(/^ws_live_/);

      // Allowed scope (analytics:read) succeeds with X-API-Key
      const allowedRes = await request(app)
        .get('/api/v1/analytics/overview')
        .set('X-API-Key', rawKey);
      expect(allowedRes.status).toBe(200);

      // Disallowed scope (lead:read) is blocked with 403 INSUFFICIENT_API_KEY_SCOPE
      const blockedRes = await request(app)
        .get('/api/v1/leads')
        .set('X-API-Key', rawKey);
      expect(blockedRes.status).toBe(403);
      expect(blockedRes.body.error.code).toBe('INSUFFICIENT_API_KEY_SCOPE');
    });

    it('verifies HMAC-SHA256 signed security webhook envelope and SHA-256 tamper-evident audit log chain', async () => {
      const webhookRes = await request(app)
        .post('/api/v1/settings/webhooks/test')
        .set('Authorization', `Bearer ${orgAAdminToken}`);

      expect(webhookRes.status).toBe(200);
      expect(webhookRes.body.data.headers['X-WorkSphere-Signature']).toMatch(/^sha256=[a-f0-9]{64}$/);

      const chainRes = await request(app)
        .get('/api/v1/settings/audit-logs/verify-integrity')
        .set('Authorization', `Bearer ${orgAAdminToken}`);

      expect(chainRes.status).toBe(200);
      expect(chainRes.body.data.valid).toBe(true);
      expect(chainRes.body.data.verifiedCount).toBeGreaterThanOrEqual(4);
    });

    it('enables RFC 6238 TOTP 2FA, requires step-up MFA challenge on login, and verifies 6-digit TOTP code', async () => {
      const setupRes = await request(app)
        .post('/api/v1/auth/mfa/setup')
        .set('Authorization', `Bearer ${orgAAdminToken}`);

      expect(setupRes.status).toBe(200);
      const { currentTotpCode } = setupRes.body.data;
      expect(currentTotpCode).toMatch(/^\d{6}$/);

      const enableRes = await request(app)
        .post('/api/v1/auth/mfa/verify-setup')
        .set('Authorization', `Bearer ${orgAAdminToken}`)
        .send({ code: currentTotpCode });

      expect(enableRes.status).toBe(200);
      expect(enableRes.body.data.mfaEnabled).toBe(true);
      expect(enableRes.body.data.recoveryCodes).toHaveLength(8);

      // Now login must return mfaRequired: true instead of an immediate accessToken
      const loginStep1 = await request(app).post('/api/v1/auth/login').send({
        email: 'alice@alphacloud.test',
        password: 'Password123!',
      });

      expect(loginStep1.status).toBe(200);
      expect(loginStep1.body.data.mfaRequired).toBe(true);
      expect(loginStep1.body.data.mfaChallengeToken).toBeDefined();

      // Complete 2FA Step-Up Challenge
      const loginStep2 = await request(app).post('/api/v1/auth/mfa/challenge').send({
        mfaChallengeToken: loginStep1.body.data.mfaChallengeToken,
        code: loginStep1.body.data.demoCurrentTotpCode,
      });

      expect(loginStep2.status).toBe(200);
      expect(loginStep2.body.data.accessToken).toBeDefined();
      expect(loginStep2.body.data.user.mfaEnabled).toBe(true);
    });
  });
});
