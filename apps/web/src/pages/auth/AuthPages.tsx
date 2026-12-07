import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  acceptInvitationSchema,
  AcceptInvitationInput,
  loginSchema,
  LoginInput,
  registerOrgSchema,
  RegisterOrgInput,
} from '@worksphere/shared';
import {
  ShieldCheck,
  Building2,
  ArrowRight,
  Lock,
  Mail,
  Sparkles,
  CheckCircle2,
  KeyRound,
  Smartphone,
} from 'lucide-react';
import { api, getApiErrorMessage } from '../../services/api.js';
import { addToast, setSession, useAppDispatch } from '../../store/index.js';

const DEMO_ACCOUNTS = [
  {
    role: 'ORG_ADMIN',
    name: 'Alex Morgan',
    title: 'CEO (Org Admin & Platform Admin)',
    email: 'alex.morgan@novatech.demo',
    password: 'Password123!',
    badgeColor: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300',
  },
  {
    role: 'MANAGER',
    name: 'Sarah Chen',
    title: 'VP of Engineering (Manager)',
    email: 'sarah.chen@novatech.demo',
    password: 'Password123!',
    badgeColor: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  },
  {
    role: 'MANAGER',
    name: 'Marcus Vance',
    title: 'Director of Revenue (Manager)',
    email: 'marcus.vance@novatech.demo',
    password: 'Password123!',
    badgeColor: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  },
  {
    role: 'EMPLOYEE',
    name: 'Elena Rostova',
    title: 'Staff Full-Stack Engineer (Employee)',
    email: 'elena.rostova@novatech.demo',
    password: 'Password123!',
    badgeColor: 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300',
  },
];

export function LoginPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  // MFA 2FA Step-Up Challenge state
  const [mfaChallengeToken, setMfaChallengeToken] = useState('');
  const [mfaEmail, setMfaEmail] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [demoTotpHint, setDemoTotpHint] = useState('');

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: 'alex.morgan@novatech.demo',
      password: 'Password123!',
    },
  });

  const onSubmit = async (values: LoginInput) => {
    setErrorMsg('');
    setLoading(true);
    try {
      const res = await api.post('/auth/login', values);
      if (res.data.data?.mfaRequired) {
        setMfaChallengeToken(res.data.data.mfaChallengeToken);
        setMfaEmail(res.data.data.email);
        setDemoTotpHint(res.data.data.demoCurrentTotpCode || '');
        setMfaCode(res.data.data.demoCurrentTotpCode || '');
        return;
      }

      dispatch(setSession(res.data.data));
      dispatch(
        addToast({
          type: 'success',
          title: `Welcome back, ${res.data.data.user.firstName}`,
          message: `Signed in to ${res.data.data.organization.name}`,
        })
      );
      navigate('/dashboard');
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Invalid credentials'));
    } finally {
      setLoading(false);
    }
  };

  const handleMfaChallengeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const res = await api.post('/auth/mfa/challenge', {
        mfaChallengeToken,
        code: mfaCode,
      });
      dispatch(setSession(res.data.data));
      dispatch(
        addToast({
          type: 'success',
          title: '2FA Verification Successful',
          message: `Authenticated as ${res.data.data.user.fullName}`,
        })
      );
      navigate('/dashboard');
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Invalid 2FA verification code'));
    } finally {
      setLoading(false);
    }
  };

  const quickLogin = (email: string, password: string) => {
    setValue('email', email);
    setValue('password', password);
    onSubmit({ email, password });
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-slate-50 dark:bg-slate-950">
      {/* Left Enterprise Branding Column */}
      <div className="hidden lg:flex lg:col-span-5 bg-slate-900 text-white p-12 flex-col justify-between relative overflow-hidden">
        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-10">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center font-bold text-lg shadow-lg shadow-indigo-600/30">
              W
            </div>
            <div>
              <span className="font-bold text-xl tracking-tight">WorkSphere</span>
              <span className="block text-xs text-indigo-300">Business Operating System</span>
            </div>
          </div>

          <h1 className="text-3xl font-bold leading-tight mb-4">
            Unify CRM, Sales Pipeline, Projects & Zero-Trust Operations.
          </h1>
          <p className="text-slate-300 text-sm leading-relaxed mb-8">
            Secured with RFC 6238 TOTP Multi-Factor Authentication, Refresh-Token Rotation &
            Reuse Detection, Double-Submit CSRF Defense, SHA-256 Hash-Chained Audit Trails, and
            Granular Multi-Tenant RBAC.
          </p>

          <div className="space-y-4">
            {[
              'Multi-tenant organization isolation & 25-permission RBAC',
              'RFC 6238 TOTP 2FA, Email OTP verification & device session control',
              'Tamper-evident SHA-256 cryptographic audit log chain',
              'Scoped Enterprise API Keys & HMAC-SHA256 signed webhooks',
            ].map((feature) => (
              <div key={feature} className="flex items-center gap-3 text-sm text-slate-200">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{feature}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 pt-8 border-t border-slate-800 text-xs text-slate-400 flex items-center justify-between">
          <span>Demo Tenant: NovaTech Solutions</span>
          <a
            href="/api/v1/docs"
            target="_blank"
            rel="noreferrer"
            className="text-indigo-400 hover:underline"
          >
            OpenAPI 3.0 Docs →
          </a>
        </div>
      </div>

      {/* Right Login Form / 2FA Step-Up Challenge */}
      <div className="lg:col-span-7 flex items-center justify-center p-6 sm:p-12">
        <div className="max-w-md w-full space-y-6">
          {mfaChallengeToken ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-7 space-y-5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-600/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    Two-Factor Authentication (2FA)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Enter the 6-digit TOTP authenticator code or recovery code for{' '}
                    <strong>{mfaEmail}</strong>
                  </p>
                </div>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300"
                >
                  {errorMsg}
                </div>
              )}

              {demoTotpHint && (
                <div className="p-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-xs flex items-center justify-between">
                  <span>
                    Live TOTP Code: <strong className="font-mono">{demoTotpHint}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setMfaCode(demoTotpHint)}
                    className="text-indigo-600 dark:text-indigo-400 font-semibold underline"
                  >
                    Use Code
                  </button>
                </div>
              )}

              <form onSubmit={handleMfaChallengeSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    6-Digit Authenticator Code or Backup Recovery Code
                  </label>
                  <input
                    required
                    autoFocus
                    value={mfaCode}
                    onChange={(e) => setMfaCode(e.target.value)}
                    placeholder="123456 or XXXX-XXXX"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-mono tracking-widest text-center"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm"
                >
                  {loading ? 'Verifying 2FA...' : 'Verify & Complete Sign In'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMfaChallengeToken('');
                    setMfaCode('');
                    setErrorMsg('');
                  }}
                  className="w-full py-2 text-xs text-slate-500 hover:text-slate-700"
                >
                  ← Back to password login
                </button>
              </form>
            </div>
          ) : (
            <>
              <div>
                <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
                  Sign in to WorkSphere
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                  Enter your workspace credentials or select a demo role below.
                </p>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-xs font-medium text-rose-700 dark:text-rose-300"
                >
                  {errorMsg}
                </div>
              )}

              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                <div>
                  <label
                    htmlFor="email"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Work Email
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                    <input
                      id="email"
                      type="email"
                      autoComplete="email"
                      {...register('email')}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                    />
                  </div>
                  {errors.email && (
                    <p className="text-xs text-rose-600 mt-1">{errors.email.message}</p>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="password"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      Password
                    </label>
                    <Link
                      to="/forgot-password"
                      className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                    >
                      Forgot password?
                    </Link>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                    <input
                      id="password"
                      type="password"
                      autoComplete="current-password"
                      {...register('password')}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                    />
                  </div>
                  {errors.password && (
                    <p className="text-xs text-rose-600 mt-1">{errors.password.message}</p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm shadow-sm shadow-indigo-500/25 disabled:opacity-50 transition-colors"
                >
                  <span>{loading ? 'Authenticating...' : 'Sign In to Workspace'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              {/* One-Click Demo Accounts Panel */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                    NovaTech Solutions — Instant Demo Login
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {DEMO_ACCOUNTS.map((acct) => (
                    <button
                      key={acct.email}
                      type="button"
                      onClick={() => quickLogin(acct.email, acct.password)}
                      className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-indigo-500 dark:hover:border-indigo-500 text-left transition-all group"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-indigo-600">
                          {acct.name}
                        </span>
                        <span
                          className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${acct.badgeColor}`}
                        >
                          {acct.role}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">{acct.title}</p>
                    </button>
                  ))}
                </div>
              </div>

              <p className="text-center text-xs text-slate-600 dark:text-slate-400">
                Deploying for a new company?{' '}
                <Link
                  to="/register"
                  className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  Register an Organization
                </Link>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export function RegisterPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterOrgInput>({
    resolver: zodResolver(registerOrgSchema),
    defaultValues: {
      organizationName: '',
      industry: 'Technology',
      size: '11-50',
      firstName: '',
      lastName: '',
      email: '',
      password: '',
      jobTitle: 'Founder & CEO',
    },
  });

  const onSubmit = async (values: RegisterOrgInput) => {
    setErrorMsg('');
    setLoading(true);
    try {
      const res = await api.post('/auth/register', values);
      dispatch(setSession(res.data.data));
      dispatch(
        addToast({
          type: 'success',
          title: 'Organization Registered',
          message: `Welcome to ${res.data.data.organization.name}!`,
        })
      );
      navigate('/dashboard');
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Registration failed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6">
      <div className="max-w-lg w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-8 space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              Register Your Organization
            </h1>
            <p className="text-xs text-slate-500">
              Create an isolated multi-tenant workspace on WorkSphere
            </p>
          </div>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300"
          >
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label
              htmlFor="organizationName"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
            >
              Organization Name *
            </label>
            <input
              id="organizationName"
              placeholder="e.g. Stellar Cloud Systems"
              {...register('organizationName')}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
            {errors.organizationName && (
              <p className="text-xs text-rose-600 mt-1">{errors.organizationName.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="industry"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                Industry
              </label>
              <input
                id="industry"
                {...register('industry')}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="size"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                Company Size
              </label>
              <select
                id="size"
                {...register('size')}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              >
                <option value="1-10">1-10 employees</option>
                <option value="11-50">11-50 employees</option>
                <option value="51-200">51-200 employees</option>
                <option value="201-500">201-500 employees</option>
                <option value="500+">500+ employees</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="firstName"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                Admin First Name *
              </label>
              <input
                id="firstName"
                {...register('firstName')}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
              {errors.firstName && (
                <p className="text-xs text-rose-600 mt-1">{errors.firstName.message}</p>
              )}
            </div>
            <div>
              <label
                htmlFor="lastName"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                Admin Last Name *
              </label>
              <input
                id="lastName"
                {...register('lastName')}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
              {errors.lastName && (
                <p className="text-xs text-rose-600 mt-1">{errors.lastName.message}</p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="regEmail"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
            >
              Work Email *
            </label>
            <input
              id="regEmail"
              type="email"
              {...register('email')}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
            {errors.email && <p className="text-xs text-rose-600 mt-1">{errors.email.message}</p>}
          </div>

          <div>
            <label
              htmlFor="regPassword"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
            >
              Password * (min 8 chars, uppercase, lowercase & number)
            </label>
            <input
              id="regPassword"
              type="password"
              {...register('password')}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
            {errors.password && (
              <p className="text-xs text-rose-600 mt-1">{errors.password.message}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm shadow-sm disabled:opacity-50"
          >
            {loading ? 'Provisioning Workspace...' : 'Create Organization Workspace'}
          </button>
        </form>

        <p className="text-center text-xs text-slate-600 dark:text-slate-400">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-indigo-600 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [devToken, setDevToken] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    try {
      const res = await api.post('/auth/forgot-password', { email });
      setSubmitted(true);
      if (res.data.data?.resetTokenPreview) {
        setDevToken(res.data.data.resetTokenPreview);
      }
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err));
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6">
      <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-8 space-y-5">
        <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center">
          <KeyRound className="w-5 h-5" />
        </div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Reset Your Password</h1>
        <p className="text-xs text-slate-500">
          Enter your work email address and we'll generate a secure password reset token.
        </p>

        {errorMsg && <div className="p-3 rounded-xl bg-rose-50 text-xs text-rose-600">{errorMsg}</div>}

        {submitted ? (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200">
              Password reset instructions have been processed for <strong>{email}</strong>.
            </div>
            {devToken && (
              <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs space-y-2">
                <p className="font-semibold text-slate-700 dark:text-slate-300">
                  Local Dev Outbox Reset Link:
                </p>
                <Link
                  to={`/reset-password?token=${devToken}`}
                  className="inline-block text-indigo-600 dark:text-indigo-400 font-medium underline break-all"
                >
                  Continue to Reset Password →
                </Link>
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Work Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold"
            >
              Send Reset Instructions
            </button>
          </form>
        )}

        <Link to="/login" className="block text-center text-xs text-indigo-600 hover:underline">
          ← Back to Sign In
        </Link>
      </div>
    </div>
  );
}

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const [token, setToken] = useState(searchParams.get('token') || '');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    try {
      await api.post('/auth/reset-password', { token, password });
      dispatch(
        addToast({
          type: 'success',
          title: 'Password Updated',
          message: 'You can now sign in with your new password.',
        })
      );
      navigate('/login');
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err));
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6">
      <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-8 space-y-5">
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Set New Password</h1>
        {errorMsg && <div className="p-3 rounded-xl bg-rose-50 text-xs text-rose-600">{errorMsg}</div>}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Reset Token</label>
            <input
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">
              New Password (min 8 chars, upper, lower, number)
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold"
          >
            Update Password
          </button>
        </form>
      </div>
    </div>
  );
}

export function AcceptInvitationPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const [errorMsg, setErrorMsg] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<AcceptInvitationInput>({
    resolver: zodResolver(acceptInvitationSchema),
    defaultValues: {
      token: searchParams.get('token') || '',
      firstName: '',
      lastName: '',
      password: '',
    },
  });

  const onSubmit = async (values: AcceptInvitationInput) => {
    setErrorMsg('');
    try {
      const res = await api.post('/auth/accept-invitation', values);
      dispatch(setSession(res.data.data));
      dispatch(
        addToast({
          type: 'success',
          title: 'Invitation Accepted',
          message: `Welcome to ${res.data.data.organization.name}!`,
        })
      );
      navigate('/dashboard');
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err));
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6">
      <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-8 space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">
              Accept Workspace Invitation
            </h1>
            <p className="text-xs text-slate-500">
              Complete your profile to join your team on WorkSphere
            </p>
          </div>
        </div>

        {errorMsg && <div className="p-3 rounded-xl bg-rose-50 text-xs text-rose-600">{errorMsg}</div>}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Invitation Token *</label>
            <input
              {...register('token')}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono"
            />
            {errors.token && <p className="text-xs text-rose-600 mt-1">{errors.token.message}</p>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">First Name *</label>
              <input
                {...register('firstName')}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
              {errors.firstName && (
                <p className="text-xs text-rose-600 mt-1">{errors.firstName.message}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Last Name *</label>
              <input
                {...register('lastName')}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
              {errors.lastName && (
                <p className="text-xs text-rose-600 mt-1">{errors.lastName.message}</p>
              )}
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Set Account Password *</label>
            <input
              type="password"
              {...register('password')}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
            {errors.password && (
              <p className="text-xs text-rose-600 mt-1">{errors.password.message}</p>
            )}
          </div>
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold disabled:opacity-50"
          >
            {isSubmitting ? 'Joining Workspace...' : 'Accept & Join Organization'}
          </button>
        </form>
      </div>
    </div>
  );
}
