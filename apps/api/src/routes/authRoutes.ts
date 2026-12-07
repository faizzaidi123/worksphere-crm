import { Router } from 'express';
import {
  acceptInvitationSchema,
  forgotPasswordSchema,
  loginSchema,
  registerOrgSchema,
  resetPasswordSchema,
} from '@worksphere/shared';
import {
  acceptInvitation,
  disableMfaTotp,
  forgotPassword,
  getCurrentSession,
  listActiveSessions,
  login,
  logout,
  refreshAccessToken,
  registerOrganization,
  resetPassword,
  revokeAllOtherSessions,
  revokeSessionById,
  sendEmailVerificationOtp,
  setupMfaTotp,
  switchOrganization,
  verifyAndEnableMfaTotp,
  verifyEmailOtp,
  verifyMfaLoginChallenge,
} from '../controllers/authController.js';
import { authenticate } from '../middleware/auth.js';
import { authRateLimiter } from '../middleware/rateLimiter.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.post('/register', authRateLimiter, validateBody(registerOrgSchema), registerOrganization);
router.post('/login', authRateLimiter, validateBody(loginSchema), login);
router.post('/mfa/challenge', authRateLimiter, verifyMfaLoginChallenge);
router.post('/refresh', refreshAccessToken);
router.post('/logout', logout);
router.post('/forgot-password', authRateLimiter, validateBody(forgotPasswordSchema), forgotPassword);
router.post('/reset-password', authRateLimiter, validateBody(resetPasswordSchema), resetPassword);
router.post(
  '/accept-invitation',
  authRateLimiter,
  validateBody(acceptInvitationSchema),
  acceptInvitation
);

// Authenticated session, MFA, Email OTP verification & Device Session Management
router.get('/me', authenticate, getCurrentSession);
router.post('/switch-organization', authenticate, switchOrganization);

router.post('/mfa/setup', authenticate, setupMfaTotp);
router.post('/mfa/verify-setup', authenticate, verifyAndEnableMfaTotp);
router.post('/mfa/disable', authenticate, disableMfaTotp);

router.post('/send-verification', authenticate, sendEmailVerificationOtp);
router.post('/verify-email', authenticate, verifyEmailOtp);

router.get('/sessions', authenticate, listActiveSessions);
router.post('/sessions/revoke-others', authenticate, revokeAllOtherSessions);
router.delete('/sessions/:sessionId', authenticate, revokeSessionById);

export default router;
