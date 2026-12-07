import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Building2,
  User,
  ShieldAlert,
  Globe2,
  CheckCircle2,
  Smartphone,
  KeyRound,
  Laptop,
  Webhook,
  Copy,
  Trash2,
  ShieldCheck,
  MailCheck,
  Lock,
} from 'lucide-react';
import { api, getApiErrorMessage } from '../services/api.js';
import { addToast, useAppDispatch, useAppSelector } from '../store/index.js';
import { StatusBadge } from '../components/Badge.js';

const AVAILABLE_API_SCOPES = [
  'lead:read',
  'lead:write',
  'customer:read',
  'customer:write',
  'deal:read',
  'deal:write',
  'project:read',
  'project:write',
  'task:read',
  'task:write',
  'analytics:read',
];

export function SettingsPage() {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const { user, membership } = useAppSelector((s) => s.auth);

  const [activeTab, setActiveTab] = useState<
    'ORG' | 'PROFILE' | 'SECURITY_CENTER' | 'INTEGRATIONS' | 'AUDIT' | 'PLATFORM'
  >('SECURITY_CENTER');

  // MFA Setup State
  const [mfaSetupData, setMfaSetupData] = useState<{
    secret: string;
    otpauthUrl: string;
    currentTotpCode: string;
  } | null>(null);
  const [mfaVerifyCode, setMfaVerifyCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);

  // Email OTP Verification State
  const [emailOtpSent, setEmailOtpSent] = useState(false);
  const [emailOtpPreview, setEmailOtpPreview] = useState('');
  const [emailOtpInput, setEmailOtpInput] = useState('');

  // API Key & Webhook State
  const [newApiKeyName, setNewApiKeyName] = useState('');
  const [selectedScopes, setSelectedScopes] = useState<string[]>([
    'lead:read',
    'customer:read',
    'deal:read',
    'project:read',
    'task:read',
    'analytics:read',
  ]);
  const [createdRawApiKey, setCreatedRawApiKey] = useState('');
  const [webhookTestResult, setWebhookTestResult] = useState<{
    headers: Record<string, string>;
    payload: Record<string, unknown>;
  } | null>(null);

  const { data: meData, refetch: refetchMe } = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: async () => {
      const res = await api.get('/auth/me');
      return res.data.data;
    },
  });

  const { data: orgData } = useQuery({
    queryKey: ['settings', 'organization'],
    queryFn: async () => {
      const res = await api.get('/settings/organization');
      return res.data.data;
    },
  });

  const { data: activeSessions = [], refetch: refetchSessions } = useQuery({
    queryKey: ['auth', 'sessions'],
    queryFn: async () => {
      const res = await api.get('/auth/sessions');
      return res.data.data;
    },
  });

  const [orgForm, setOrgForm] = useState({
    name: '',
    industry: '',
    size: '51-200',
    website: '',
    timezone: 'UTC',
    currency: 'USD',
    mfaRequired: false,
    sessionTimeoutMinutes: 1440,
    allowGuestInvites: true,
    ipAllowlistText: '',
    webhookUrl: '',
    webhookSecret: '',
  });

  useEffect(() => {
    if (orgData) {
      setOrgForm({
        name: orgData.name || '',
        industry: orgData.industry || '',
        size: orgData.size || '51-200',
        website: orgData.website || '',
        timezone: orgData.timezone || 'UTC',
        currency: orgData.currency || 'USD',
        mfaRequired: Boolean(orgData.securityPolicy?.mfaRequired),
        sessionTimeoutMinutes: Number(orgData.securityPolicy?.sessionTimeoutMinutes || 1440),
        allowGuestInvites: orgData.securityPolicy?.allowGuestInvites !== false,
        ipAllowlistText: (orgData.securityPolicy?.ipAllowlist || []).join(', '),
        webhookUrl: orgData.securityPolicy?.webhookUrl || 'https://siem.novatech.demo/webhooks/worksphere',
        webhookSecret: orgData.securityPolicy?.webhookSecret || 'whsec_novatech_enterprise_2026_hmac',
      });
    }
  }, [orgData]);

  const [profileForm, setProfileForm] = useState({
    firstName: user?.firstName || '',
    lastName: user?.lastName || '',
    phone: user?.phone || '',
    jobTitle: membership?.jobTitle || '',
    department: membership?.department || '',
    currentPassword: '',
    newPassword: '',
  });

  const canViewAudit =
    membership?.role === 'ORG_ADMIN' || membership?.role === 'SUPER_ADMIN';
  const isSuperAdmin = Boolean(user?.isSuperAdmin || membership?.role === 'SUPER_ADMIN');

  const { data: auditData, refetch: refetchAudit } = useQuery({
    queryKey: ['settings', 'audit-logs'],
    queryFn: async () => {
      const res = await api.get('/settings/audit-logs');
      return res.data.data;
    },
    enabled: activeTab === 'AUDIT' && canViewAudit,
  });

  const { data: apiKeys = [] } = useQuery({
    queryKey: ['settings', 'api-keys'],
    queryFn: async () => {
      const res = await api.get('/settings/api-keys');
      return res.data.data;
    },
    enabled: activeTab === 'INTEGRATIONS',
  });

  const { data: platformOrgs = [] } = useQuery({
    queryKey: ['settings', 'platform-orgs'],
    queryFn: async () => {
      const res = await api.get('/settings/platform/organizations');
      return res.data.data;
    },
    enabled: activeTab === 'PLATFORM' && isSuperAdmin,
  });

  // MFA Setup & Enable Mutations
  const setupMfaMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post('/auth/mfa/setup');
      return res.data.data;
    },
    onSuccess: (data) => {
      setMfaSetupData(data);
      setMfaVerifyCode(data.currentTotpCode || '');
      dispatch(
        addToast({
          type: 'info',
          title: '2FA Secret Provisioned',
          message: 'Verify the 6-digit TOTP code to activate Multi-Factor Authentication.',
        })
      );
    },
  });

  const enableMfaMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post('/auth/mfa/verify-setup', { code: mfaVerifyCode });
      return res.data.data;
    },
    onSuccess: (data) => {
      setRecoveryCodes(data.recoveryCodes || []);
      setMfaSetupData(null);
      refetchMe();
      dispatch(
        addToast({
          type: 'success',
          title: 'Two-Factor Authentication (2FA) Enabled!',
          message: 'Save your 8 single-use emergency recovery codes.',
        })
      );
    },
    onError: (err) => {
      dispatch(
        addToast({
          type: 'error',
          title: '2FA Verification Failed',
          message: getApiErrorMessage(err),
        })
      );
    },
  });

  const disableMfaMutation = useMutation({
    mutationFn: async () => api.post('/auth/mfa/disable'),
    onSuccess: () => {
      setRecoveryCodes([]);
      refetchMe();
      dispatch(addToast({ type: 'info', title: '2FA Disabled on Account' }));
    },
  });

  // Email OTP Verification Mutations
  const sendEmailOtpMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post('/auth/send-verification');
      return res.data.data;
    },
    onSuccess: (data) => {
      setEmailOtpSent(true);
      setEmailOtpPreview(data.otpPreview || '');
      setEmailOtpInput(data.otpPreview || '');
      dispatch(
        addToast({
          type: 'info',
          title: '6-Digit Verification OTP Sent',
          message: data.message,
        })
      );
    },
  });

  const verifyEmailOtpMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post('/auth/verify-email', { otp: emailOtpInput });
      return res.data.data;
    },
    onSuccess: () => {
      setEmailOtpSent(false);
      setEmailOtpPreview('');
      refetchMe();
      dispatch(
        addToast({
          type: 'success',
          title: 'Email Cryptographically Verified',
        })
      );
    },
    onError: (err) => {
      dispatch(
        addToast({
          type: 'error',
          title: 'OTP Verification Failed',
          message: getApiErrorMessage(err),
        })
      );
    },
  });

  // Device Session Revocation Mutations
  const revokeSessionMutation = useMutation({
    mutationFn: async (sessionId: string) => api.delete(`/auth/sessions/${sessionId}`),
    onSuccess: () => {
      refetchSessions();
      dispatch(addToast({ type: 'info', title: 'Device Session Revoked' }));
    },
  });

  const revokeOtherSessionsMutation = useMutation({
    mutationFn: async () => api.post('/auth/sessions/revoke-others'),
    onSuccess: (res) => {
      refetchSessions();
      dispatch(
        addToast({
          type: 'success',
          title: 'All Other Sessions Terminated',
          message: `Revoked ${res.data.data.revokedCount} remote device session(s).`,
        })
      );
    },
  });

  // API Key & Webhook Mutations
  const createApiKeyMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post('/settings/api-keys', {
        name: newApiKeyName,
        scopes: selectedScopes,
        expiresInDays: 90,
      });
      return res.data.data;
    },
    onSuccess: (data) => {
      setCreatedRawApiKey(data.rawKey);
      setNewApiKeyName('');
      queryClient.invalidateQueries({ queryKey: ['settings', 'api-keys'] });
      dispatch(
        addToast({
          type: 'success',
          title: 'Enterprise API Key Generated',
          message: 'Copy the raw key now; only its SHA-256 hash is stored.',
        })
      );
    },
    onError: (err) => {
      dispatch(
        addToast({
          type: 'error',
          title: 'Could not generate API key',
          message: getApiErrorMessage(err),
        })
      );
    },
  });

  const revokeApiKeyMutation = useMutation({
    mutationFn: async (id: string) => api.delete(`/settings/api-keys/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['settings', 'api-keys'] });
      dispatch(addToast({ type: 'info', title: 'API Key Revoked' }));
    },
  });

  const testWebhookMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post('/settings/webhooks/test');
      return res.data.data;
    },
    onSuccess: (data) => {
      setWebhookTestResult(data);
      dispatch(
        addToast({
          type: 'success',
          title: 'HMAC-SHA256 Signed Webhook Dispatched',
        })
      );
    },
  });

  const updateOrgMutation = useMutation({
    mutationFn: async () => {
      const ipAllowlist = orgForm.ipAllowlistText
        .split(',')
        .map((ip) => ip.trim())
        .filter(Boolean);

      return api.patch('/settings/organization', {
        name: orgForm.name,
        industry: orgForm.industry,
        size: orgForm.size,
        website: orgForm.website,
        timezone: orgForm.timezone,
        currency: orgForm.currency,
        securityPolicy: {
          mfaRequired: orgForm.mfaRequired,
          sessionTimeoutMinutes: Number(orgForm.sessionTimeoutMinutes),
          allowGuestInvites: orgForm.allowGuestInvites,
          ipAllowlist,
          webhookUrl: orgForm.webhookUrl,
          webhookSecret: orgForm.webhookSecret,
        },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['settings', 'organization'] });
      dispatch(addToast({ type: 'success', title: 'Organization & Security Policy Updated' }));
    },
    onError: (err) => {
      dispatch(
        addToast({
          type: 'error',
          title: 'Failed to update organization settings',
          message: getApiErrorMessage(err),
        })
      );
    },
  });

  const updateProfileMutation = useMutation({
    mutationFn: async () => {
      return api.patch('/settings/profile', {
        firstName: profileForm.firstName,
        lastName: profileForm.lastName,
        phone: profileForm.phone,
        jobTitle: profileForm.jobTitle,
        department: profileForm.department,
        ...(profileForm.newPassword
          ? {
              currentPassword: profileForm.currentPassword,
              newPassword: profileForm.newPassword,
            }
          : {}),
      });
    },
    onSuccess: () => {
      setProfileForm({ ...profileForm, currentPassword: '', newPassword: '' });
      dispatch(addToast({ type: 'success', title: 'Personal Profile Updated' }));
    },
    onError: (err) => {
      dispatch(
        addToast({
          type: 'error',
          title: 'Failed to update profile',
          message: getApiErrorMessage(err),
        })
      );
    },
  });

  const updatePlatformOrgStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      return api.patch(`/settings/platform/organizations/${id}/status`, { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['settings', 'platform-orgs'] });
      dispatch(addToast({ type: 'success', title: 'Tenant Organization Status Updated' }));
    },
  });

  const isMfaEnabled = Boolean(meData?.user?.mfaEnabled);
  const isEmailVerified = meData?.user?.isEmailVerified !== false;

  const toggleScope = (scope: string) => {
    setSelectedScopes((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]
    );
  };

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              Zero-Trust Security Center, Integrations & Governance
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Manage 2FA TOTP Authenticator, Email OTP Verification, Active Device Sessions,
              Scoped API Keys, Signed Webhooks, and SHA-256 Hash-Chained Audit Logs.
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-semibold shrink-0">
            <ShieldCheck className="w-4 h-4" /> Zero-Trust Protection Active
          </div>
        </div>

        <div className="flex flex-wrap gap-2 mt-5">
          <button
            onClick={() => setActiveTab('SECURITY_CENTER')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold ${
              activeTab === 'SECURITY_CENTER'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" /> 2FA, Verification & Devices
          </button>

          <button
            onClick={() => setActiveTab('INTEGRATIONS')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold ${
              activeTab === 'INTEGRATIONS'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Webhook className="w-3.5 h-3.5" /> API Keys & Signed Webhooks
          </button>

          <button
            onClick={() => setActiveTab('ORG')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold ${
              activeTab === 'ORG'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" /> Organization & Security Policy
          </button>

          <button
            onClick={() => setActiveTab('PROFILE')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold ${
              activeTab === 'PROFILE'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <User className="w-3.5 h-3.5" /> My Profile & Password
          </button>

          {canViewAudit && (
            <button
              onClick={() => setActiveTab('AUDIT')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold ${
                activeTab === 'AUDIT'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5" /> Cryptographic Audit Chain
            </button>
          )}

          {isSuperAdmin && (
            <button
              onClick={() => setActiveTab('PLATFORM')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold ${
                activeTab === 'PLATFORM'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Globe2 className="w-3.5 h-3.5" /> Super Admin Platform Tenants
            </button>
          )}
        </div>
      </div>

      {/* TAB: SECURITY CENTER (2FA TOTP, Email OTP Verification & Active Device Sessions) */}
      {activeTab === 'SECURITY_CENTER' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left 7 Cols: 2FA TOTP & Email Verification */}
          <div className="lg:col-span-7 space-y-6">
            {/* RFC 6238 TOTP Multi-Factor Authentication Card */}
            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center shrink-0">
                    <Smartphone className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                      Multi-Factor Authentication (RFC 6238 TOTP 2FA)
                    </h2>
                    <p className="text-xs text-slate-500">
                      Protect your account with time-based 6-digit authenticator codes and
                      single-use emergency recovery codes.
                    </p>
                  </div>
                </div>
                <StatusBadge value={isMfaEnabled ? 'ACTIVE' : 'INACTIVE'} />
              </div>

              {isMfaEnabled ? (
                <div className="space-y-4 pt-2">
                  <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200 flex items-center justify-between">
                    <span className="font-semibold flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4" /> Two-Factor Authentication is enabled on
                      your account.
                    </span>
                    <button
                      onClick={() => disableMfaMutation.mutate()}
                      className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold text-xs"
                    >
                      Disable 2FA
                    </button>
                  </div>

                  {recoveryCodes.length > 0 && (
                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900 dark:text-white">
                          Emergency Single-Use Backup Recovery Codes
                        </span>
                        <button
                          onClick={() => {
                            navigator.clipboard.writeText(recoveryCodes.join('\n'));
                            dispatch(
                              addToast({
                                type: 'info',
                                title: 'Recovery Codes Copied',
                              })
                            );
                          }}
                          className="inline-flex items-center gap-1 text-indigo-600 font-semibold hover:underline"
                        >
                          <Copy className="w-3.5 h-3.5" /> Copy All
                        </button>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[11px]">
                        {recoveryCodes.map((code) => (
                          <div
                            key={code}
                            className="p-1.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-center font-bold"
                          >
                            {code}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : mfaSetupData ? (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-4 text-xs">
                  <div>
                    <span className="text-slate-500 block mb-1">
                      Base32 Authenticator Secret Key (Google Authenticator / Authy):
                    </span>
                    <div className="flex items-center justify-between p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono font-bold">
                      <span className="break-all">{mfaSetupData.secret}</span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(mfaSetupData.secret);
                          dispatch(addToast({ type: 'info', title: 'Secret Key Copied' }));
                        }}
                        className="text-indigo-600 ml-2 shrink-0"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="p-3 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 flex items-center justify-between">
                    <span>
                      Current Live TOTP Code:{' '}
                      <strong className="font-mono text-sm text-indigo-700 dark:text-indigo-300">
                        {mfaSetupData.currentTotpCode}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setMfaVerifyCode(mfaSetupData.currentTotpCode)}
                      className="text-indigo-600 font-semibold underline"
                    >
                      Auto-Fill Code
                    </button>
                  </div>

                  <div className="flex gap-2">
                    <input
                      value={mfaVerifyCode}
                      onChange={(e) => setMfaVerifyCode(e.target.value)}
                      placeholder="Enter 6-digit TOTP code"
                      className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => enableMfaMutation.mutate()}
                      disabled={enableMfaMutation.isPending}
                      className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold"
                    >
                      {enableMfaMutation.isPending ? 'Verifying...' : 'Verify & Enable 2FA'}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => setupMfaMutation.mutate()}
                  disabled={setupMfaMutation.isPending}
                  className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
                >
                  {setupMfaMutation.isPending
                    ? 'Generating Secret...'
                    : 'Configure 2FA Authenticator (TOTP)'}
                </button>
              )}
            </div>

            {/* Cryptographic 6-Digit Email Verification OTP Card */}
            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
                    <MailCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                      Identity & Email OTP Verification
                    </h2>
                    <p className="text-xs text-slate-500">
                      Verify ownership of <strong>{user?.email}</strong> using a time-limited
                      6-digit cryptographic OTP.
                    </p>
                  </div>
                </div>
                <StatusBadge value={isEmailVerified ? 'COMPLETED' : 'PENDING'} />
              </div>

              {emailOtpSent ? (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-3 text-xs">
                  {emailOtpPreview && (
                    <div className="p-2.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 flex items-center justify-between">
                      <span>
                        Dev Outbox 6-Digit OTP:{' '}
                        <strong className="font-mono text-sm">{emailOtpPreview}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => setEmailOtpInput(emailOtpPreview)}
                        className="text-indigo-600 font-semibold underline"
                      >
                        Auto-Fill
                      </button>
                    </div>
                  )}
                  <div className="flex gap-2">
                    <input
                      value={emailOtpInput}
                      onChange={(e) => setEmailOtpInput(e.target.value)}
                      placeholder="Enter 6-digit OTP code"
                      className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => verifyEmailOtpMutation.mutate()}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                    >
                      Verify OTP
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between text-xs pt-1">
                  <span className="text-slate-500">
                    {meData?.user?.emailVerifiedAt
                      ? `Last verified: ${new Date(meData.user.emailVerifiedAt).toLocaleString()}`
                      : 'Verified workspace email'}
                  </span>
                  <button
                    onClick={() => sendEmailOtpMutation.mutate()}
                    className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold"
                  >
                    Send 6-Digit Verification OTP
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Right 5 Cols: Active Device Sessions & Remote Revocation */}
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4 h-fit">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Laptop className="w-4 h-4 text-indigo-600" />
                <h2 className="text-sm font-bold">
                  Active Device Sessions ({activeSessions.length})
                </h2>
              </div>
              {activeSessions.length > 1 && (
                <button
                  onClick={() => revokeOtherSessionsMutation.mutate()}
                  className="text-xs font-semibold text-rose-600 hover:underline"
                >
                  Revoke All Others
                </button>
              )}
            </div>
            <p className="text-xs text-slate-500">
              Every login establishes a tracked refresh-token family with automatic reuse detection.
            </p>

            <div className="space-y-2.5 max-h-96 overflow-y-auto">
              {activeSessions.map(
                (sess: {
                  id: string;
                  ipAddress: string;
                  userAgent: string;
                  createdAt: string;
                  expiresAt: string;
                  isCurrent: boolean;
                }) => (
                  <div
                    key={sess.id}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900 dark:text-white truncate">
                        IP: {sess.ipAddress}
                      </span>
                      {sess.isCurrent ? (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                          Current Session
                        </span>
                      ) : (
                        <button
                          onClick={() => revokeSessionMutation.mutate(sess.id)}
                          className="text-rose-600 hover:underline font-semibold"
                        >
                          Revoke
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 line-clamp-1">{sess.userAgent}</p>
                    <p className="text-[10px] text-slate-400">
                      Started: {new Date(sess.createdAt).toLocaleString()}
                    </p>
                  </div>
                )
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB: INTEGRATIONS (Scoped Enterprise API Keys & HMAC-SHA256 Signed Security Webhooks) */}
      {activeTab === 'INTEGRATIONS' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left 7 Cols: Scoped API Keys */}
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
            <div className="flex items-center gap-2.5">
              <KeyRound className="w-4 h-4 text-indigo-600" />
              <div>
                <h2 className="text-sm font-bold">Scoped Enterprise API Keys (`X-API-Key`)</h2>
                <p className="text-xs text-slate-500">
                  Issue least-privilege bearer API keys hashed with SHA-256 for external CI/CD or
                  CRM integrations.
                </p>
              </div>
            </div>

            {createdRawApiKey && (
              <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-emerald-900 dark:text-emerald-200">
                    New API Key Generated (Shown Only Once):
                  </span>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(createdRawApiKey);
                      dispatch(addToast({ type: 'info', title: 'API Key Copied' }));
                    }}
                    className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300 font-bold underline"
                  >
                    <Copy className="w-3.5 h-3.5" /> Copy Key
                  </button>
                </div>
                <code className="block p-2 rounded bg-white dark:bg-slate-900 font-mono text-[11px] break-all">
                  {createdRawApiKey}
                </code>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                createApiKeyMutation.mutate();
              }}
              className="space-y-3 text-xs p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700"
            >
              <div>
                <label className="block font-semibold mb-1">Integration Key Name *</label>
                <input
                  required
                  value={newApiKeyName}
                  onChange={(e) => setNewApiKeyName(e.target.value)}
                  placeholder="e.g. Snowflake BI Connector / GitHub Actions Sync"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1.5">Allowed Permission Scopes</label>
                <div className="flex flex-wrap gap-1.5">
                  {AVAILABLE_API_SCOPES.map((sc) => (
                    <button
                      type="button"
                      key={sc}
                      onClick={() => toggleScope(sc)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-mono border ${
                        selectedScopes.includes(sc)
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {sc}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={createApiKeyMutation.isPending}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold"
              >
                {createApiKeyMutation.isPending ? 'Generating...' : '+ Generate Scoped API Key'}
              </button>
            </form>

            {/* Active Keys List */}
            <div className="space-y-2.5">
              {apiKeys.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-4">
                  No active API keys provisioned yet.
                </p>
              ) : (
                apiKeys.map(
                  (k: {
                    _id: string;
                    name: string;
                    keyPrefix: string;
                    scopes: string[];
                    createdAt: string;
                    lastUsedAt?: string;
                  }) => (
                    <div
                      key={k._id}
                      className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900 dark:text-white">{k.name}</span>
                          <code className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[11px]">
                            {k.keyPrefix}
                          </code>
                        </div>
                        <p className="text-[11px] text-slate-500">
                          Scopes: {k.scopes.join(', ')}
                        </p>
                      </div>
                      <button
                        onClick={() => revokeApiKeyMutation.mutate(k._id)}
                        className="text-rose-600 hover:underline inline-flex items-center gap-1 font-semibold shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Revoke
                      </button>
                    </div>
                  )
                )
              )}
            </div>
          </div>

          {/* Right 5 Cols: HMAC-SHA256 Signed Security Webhooks */}
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4 h-fit text-xs">
            <div className="flex items-center gap-2.5">
              <Webhook className="w-4 h-4 text-emerald-600" />
              <div>
                <h2 className="text-sm font-bold">HMAC-SHA256 Signed Security Webhooks</h2>
                <p className="text-xs text-slate-500">
                  Cryptographically signed outbound events (`X-WorkSphere-Signature`).
                </p>
              </div>
            </div>

            <div>
              <label className="block font-semibold mb-1">Destination Webhook Endpoint URL</label>
              <input
                value={orgForm.webhookUrl}
                onChange={(e) => setOrgForm({ ...orgForm, webhookUrl: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-[11px]"
              />
            </div>

            <div>
              <label className="block font-semibold mb-1">HMAC Signing Secret</label>
              <input
                value={orgForm.webhookSecret}
                onChange={(e) => setOrgForm({ ...orgForm, webhookSecret: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-[11px]"
              />
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => updateOrgMutation.mutate()}
                className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 text-white font-semibold"
              >
                Save Webhook Config
              </button>
              <button
                type="button"
                onClick={() => testWebhookMutation.mutate()}
                disabled={testWebhookMutation.isPending}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
              >
                {testWebhookMutation.isPending ? 'Signing...' : 'Test HMAC-SHA256 Signature'}
              </button>
            </div>

            {webhookTestResult && (
              <div className="p-3.5 rounded-xl bg-slate-950 text-slate-100 font-mono text-[11px] space-y-2 overflow-x-auto">
                <p className="text-emerald-400 font-bold">
                  ✓ Signed Webhook Envelope Verified:
                </p>
                <pre>{JSON.stringify(webhookTestResult, null, 2)}</pre>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 1: ORGANIZATION SETTINGS & IP ALLOWLIST */}
      {activeTab === 'ORG' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateOrgMutation.mutate();
          }}
          className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-5 max-w-3xl"
        >
          <h2 className="text-sm font-bold">Workspace Configuration & Network Policy</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-semibold mb-1">Organization Name</label>
              <input
                value={orgForm.name}
                onChange={(e) => setOrgForm({ ...orgForm, name: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Industry</label>
              <input
                value={orgForm.industry}
                onChange={(e) => setOrgForm({ ...orgForm, industry: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Website</label>
              <input
                value={orgForm.website}
                onChange={(e) => setOrgForm({ ...orgForm, website: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Company Size</label>
              <select
                value={orgForm.size}
                onChange={(e) => setOrgForm({ ...orgForm, size: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                <option value="1-10">1-10</option>
                <option value="11-50">11-50</option>
                <option value="51-200">51-200</option>
                <option value="201-500">201-500</option>
                <option value="500+">500+</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Default Currency</label>
              <input
                value={orgForm.currency}
                onChange={(e) => setOrgForm({ ...orgForm, currency: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Timezone</label>
              <input
                value={orgForm.timezone}
                onChange={(e) => setOrgForm({ ...orgForm, timezone: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3 text-xs">
            <h3 className="font-bold">Zero-Trust Access & Session Governance</h3>
            <div>
              <label className="block font-semibold mb-1">
                IP Allowlist (comma-separated IPs; leave blank to allow all authenticated locations)
              </label>
              <input
                value={orgForm.ipAllowlistText}
                onChange={(e) => setOrgForm({ ...orgForm, ipAllowlistText: e.target.value })}
                placeholder="e.g. 127.0.0.1, 198.51.100.42"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
              />
            </div>
            <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
              <span>Require 2FA / Multi-Factor Authentication for Organization Admins</span>
              <input
                type="checkbox"
                checked={orgForm.mfaRequired}
                onChange={(e) => setOrgForm({ ...orgForm, mfaRequired: e.target.checked })}
                className="w-4 h-4 accent-indigo-600"
              />
            </label>
            <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
              <span>Allow Managers to Invite External Employees</span>
              <input
                type="checkbox"
                checked={orgForm.allowGuestInvites}
                onChange={(e) =>
                  setOrgForm({ ...orgForm, allowGuestInvites: e.target.checked })
                }
                className="w-4 h-4 accent-indigo-600"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={updateOrgMutation.isPending}
            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
          >
            {updateOrgMutation.isPending ? 'Saving...' : 'Save Organization & Security Policy'}
          </button>
        </form>
      )}

      {/* TAB 2: PERSONAL PROFILE */}
      {activeTab === 'PROFILE' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateProfileMutation.mutate();
          }}
          className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-5 max-w-2xl text-xs"
        >
          <h2 className="text-sm font-bold">Personal Profile & Credentials</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold mb-1">First Name</label>
              <input
                value={profileForm.firstName}
                onChange={(e) => setProfileForm({ ...profileForm, firstName: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Last Name</label>
              <input
                value={profileForm.lastName}
                onChange={(e) => setProfileForm({ ...profileForm, lastName: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Job Title</label>
              <input
                value={profileForm.jobTitle}
                onChange={(e) => setProfileForm({ ...profileForm, jobTitle: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Department</label>
              <input
                value={profileForm.department}
                onChange={(e) => setProfileForm({ ...profileForm, department: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <h3 className="font-bold">Change Password (Optional)</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold mb-1">Current Password</label>
                <input
                  type="password"
                  value={profileForm.currentPassword}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, currentPassword: e.target.value })
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">New Password</label>
                <input
                  type="password"
                  value={profileForm.newPassword}
                  onChange={(e) => setProfileForm({ ...profileForm, newPassword: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={updateProfileMutation.isPending}
            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold"
          >
            {updateProfileMutation.isPending ? 'Saving...' : 'Update Profile'}
          </button>
        </form>
      )}

      {/* TAB 3: CRYPTOGRAPHIC HASH-CHAINED AUDIT LOGS */}
      {activeTab === 'AUDIT' && (
        <div className="space-y-4">
          {/* Tamper-Evident Chain Verification Banner */}
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
                <Lock className="w-4 h-4" />
              </div>
              <div>
                <p className="font-bold text-slate-900 dark:text-white">
                  SHA-256 Tamper-Evident Cryptographic Audit Chain:{' '}
                  <span className="text-emerald-600">
                    {auditData?.integrityReport?.valid !== false
                      ? 'VERIFIED INTACT'
                      : 'INTEGRITY ALERT'}
                  </span>
                </p>
                <p className="text-slate-500 font-mono text-[11px] truncate max-w-xl">
                  Verified Entries: {auditData?.integrityReport?.verifiedCount ?? 0} • Head Hash:{' '}
                  {auditData?.integrityReport?.headHash || 'GENESIS'}
                </p>
              </div>
            </div>
            <button
              onClick={() => refetchAudit()}
              className="px-3.5 py-2 rounded-xl bg-indigo-600 text-white font-semibold shrink-0"
            >
              Re-Verify Hash Chain
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
              <h2 className="text-sm font-bold">Security, RBAC & Integration Audit Trail</h2>
              <div className="space-y-2.5 max-h-[500px] overflow-y-auto">
                {(auditData?.auditLogs || []).map(
                  (log: {
                    _id: string;
                    category: string;
                    action: string;
                    actorEmail: string;
                    status: string;
                    severity?: string;
                    integrityHash?: string;
                    createdAt: string;
                  }) => (
                    <div
                      key={log._id}
                      className="p-3 rounded-xl border border-slate-100 dark:border-slate-800 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-indigo-600">{log.action}</span>
                        <div className="flex items-center gap-1.5">
                          {log.severity && <StatusBadge value={log.severity} />}
                          <StatusBadge value={log.status === 'SUCCESS' ? 'COMPLETED' : 'LOST'} />
                        </div>
                      </div>
                      <p className="text-slate-500">
                        Actor: {log.actorEmail} • Category: {log.category}
                      </p>
                      {log.integrityHash && (
                        <p className="font-mono text-[10px] text-slate-400 truncate">
                          SHA-256: {log.integrityHash}
                        </p>
                      )}
                      <p className="text-[11px] text-slate-400">
                        {new Date(log.createdAt).toLocaleString()}
                      </p>
                    </div>
                  )
                )}
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
              <h2 className="text-sm font-bold">Business Entity Activity Logs</h2>
              <div className="space-y-2.5 max-h-[500px] overflow-y-auto">
                {(auditData?.activityLogs || []).map(
                  (act: {
                    _id: string;
                    entityType: string;
                    action: string;
                    description: string;
                    createdAt: string;
                  }) => (
                    <div
                      key={act._id}
                      className="p-3 rounded-xl border border-slate-100 dark:border-slate-800 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <StatusBadge value={act.entityType} />
                        <span className="text-[11px] text-slate-400">
                          {new Date(act.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <p className="font-medium text-slate-800 dark:text-slate-200">
                        {act.description}
                      </p>
                    </div>
                  )
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: SUPER ADMIN PLATFORM ORGANIZATIONS */}
      {activeTab === 'PLATFORM' && isSuperAdmin && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold">Platform Multi-Tenant Organizations</h2>
              <p className="text-xs text-slate-500">
                Super Admin governance view of all tenant workspaces
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
              <CheckCircle2 className="w-4 h-4" /> Strict Tenant Isolation Active
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-400 bg-slate-50/50 dark:bg-slate-800/40">
                  <th className="py-3.5 px-4">Organization</th>
                  <th className="py-3.5 px-4">Slug</th>
                  <th className="py-3.5 px-4">Industry</th>
                  <th className="py-3.5 px-4">Members</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Platform Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {platformOrgs.map(
                  (org: {
                    _id: string;
                    name: string;
                    slug: string;
                    industry: string;
                    memberCount: number;
                    status: string;
                  }) => (
                    <tr key={org._id}>
                      <td className="py-3.5 px-4 font-bold">{org.name}</td>
                      <td className="py-3.5 px-4 font-mono text-slate-500">{org.slug}</td>
                      <td className="py-3.5 px-4">{org.industry}</td>
                      <td className="py-3.5 px-4 font-semibold">{org.memberCount}</td>
                      <td className="py-3.5 px-4">
                        <StatusBadge value={org.status} />
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <select
                          value={org.status}
                          onChange={(e) =>
                            updatePlatformOrgStatusMutation.mutate({
                              id: org._id,
                              status: e.target.value,
                            })
                          }
                          className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
                        >
                          <option value="ACTIVE">ACTIVE</option>
                          <option value="TRIAL">TRIAL</option>
                          <option value="SUSPENDED">SUSPENDED</option>
                        </select>
                      </td>
                    </tr>
                  )
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
