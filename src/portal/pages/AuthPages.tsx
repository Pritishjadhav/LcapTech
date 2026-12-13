import React, { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  User,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { Logo } from '../../components/ui/Logo';
import { apiRequest } from '../api/client';
import { AuthLayout } from '../components/AuthLayout';
import { useAuth } from '../context/AuthContext';
import type { AuthUser } from '../types';
import './AuthLayout.css';

const passwordPolicy = z
  .string()
  .min(8, 'Password must be at least 8 characters.')
  .regex(/[A-Z]/, 'Must contain at least 1 uppercase letter.')
  .regex(/[a-z]/, 'Must contain at least 1 lowercase letter.')
  .regex(/[0-9]/, 'Must contain at least 1 number.')
  .regex(/[^A-Za-z0-9]/, 'Must contain at least 1 special character.');

const loginFormSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
  rememberMe: z.boolean().optional(),
  totpCode: z.string().trim().optional(),
});

const signupFormSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name is required (min 2 characters).').max(100),
    email: z.string().trim().email('Please enter a valid email address.'),
    password: passwordPolicy,
    confirmPassword: z.string().min(1, 'Please confirm your password.'),
  })
  .refine((v) => v.password === v.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

const forgotSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
});

const resetSchema = z
  .object({
    token: z.string().trim().min(10, 'Valid reset token is required.'),
    newPassword: passwordPolicy,
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

function AuthPortalSwitcher({
  active,
}: {
  active: 'employee' | 'manager' | 'admin';
}) {
  const shouldReduceMotion = useReducedMotion();
  const portals = [
    { id: 'employee' as const, label: 'Employee', to: '/employee/login', icon: UserCheck },
    { id: 'manager' as const, label: 'Manager', to: '/manager/login', icon: Briefcase },
    { id: 'admin' as const, label: 'Admin', to: '/admin/login', icon: ShieldCheck },
  ];

  return (
    <nav aria-label="Portal login switcher" className="lcap-auth-switcher">
      {portals.map((p) => {
        const Icon = p.icon;
        const isActive = active === p.id;
        return (
          <Link
            key={p.id}
            to={p.to}
            aria-current={isActive ? 'page' : undefined}
            className={`lcap-auth-switcher-tab ${
              isActive ? 'lcap-auth-switcher-tab--active' : ''
            }`}
          >
            {isActive ? (
              <motion.span
                layoutId={shouldReduceMotion ? undefined : 'lcap-auth-portal-pill'}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                className="lcap-auth-switcher-pill"
              />
            ) : null}
            <Icon className="w-3.5 h-3.5 shrink-0" />
            <span>{p.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

function dashboardPathForUser(user: AuthUser): string {
  if (user.role === 'ADMIN') return '/admin/dashboard';
  if (user.role === 'MANAGER') return '/manager/dashboard';
  return '/employee/dashboard';
}

function PasswordStrengthMeter({ value }: { value: string }) {
  const checks = [
    { label: '8+ characters', ok: value.length >= 8 },
    { label: 'Uppercase', ok: /[A-Z]/.test(value) },
    { label: 'Lowercase', ok: /[a-z]/.test(value) },
    { label: 'Number', ok: /[0-9]/.test(value) },
    { label: 'Special symbol', ok: /[^A-Za-z0-9]/.test(value) },
  ];
  const score = checks.filter((c) => c.ok).length;
  const barColor =
    score <= 2 ? '#ef4444' : score <= 4 ? '#f59e0b' : '#10b981';
  const label =
    value.length === 0
      ? ''
      : score <= 2
        ? 'Weak'
        : score <= 4
          ? 'Good'
          : 'Strong';

  return (
    <div style={{ marginTop: '10px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <div
          style={{
            flex: 1,
            display: 'grid',
            gridTemplateColumns: 'repeat(5, 1fr)',
            gap: '6px',
          }}
        >
          {[1, 2, 3, 4, 5].map((idx) => (
            <div
              key={idx}
              style={{
                height: '6px',
                borderRadius: '9999px',
                backgroundColor: idx <= score ? barColor : '#E2E8F0',
                transition: 'background-color 0.25s ease',
              }}
            />
          ))}
        </div>
        {label ? (
          <span
            style={{
              fontSize: '11px',
              fontWeight: 600,
              color: score <= 2 ? '#dc2626' : score <= 4 ? '#d97706' : '#059669',
            }}
          >
            {label}
          </span>
        ) : null}
      </div>
      <div
        style={{
          marginTop: '8px',
          display: 'flex',
          flexWrap: 'wrap',
          gap: '4px 12px',
        }}
      >
        {checks.map((c) => (
          <span
            key={c.label}
            style={{
              fontSize: '11px',
              fontWeight: 500,
              color: c.ok ? '#059669' : '#64748B',
            }}
          >
            {c.ok ? '✓' : '•'} {c.label}
          </span>
        ))}
      </div>
    </div>
  );
}

interface AuthInputProps {
  id: string;
  label: string;
  type?: string;
  placeholder: string;
  autoComplete?: string;
  icon: React.ComponentType<{ className?: string }>;
  error?: string;
  trailingAction?: React.ReactNode;
  registration: any;
}

function AuthInput({
  id,
  label,
  type = 'text',
  placeholder,
  autoComplete,
  icon: Icon,
  error,
  trailingAction,
  registration,
}: AuthInputProps) {
  return (
    <div className="lcap-auth-field">
      <label htmlFor={id} className="lcap-auth-label">
        {label}
      </label>
      <div className="lcap-auth-input-wrap">
        <Icon className="lcap-auth-input-icon-left" aria-hidden="true" />
        <input
          id={id}
          type={type}
          placeholder={placeholder}
          autoComplete={autoComplete}
          {...registration}
          className={[
            'lcap-auth-input',
            trailingAction ? 'lcap-auth-input--with-toggle' : '',
            error ? 'lcap-auth-input--error' : '',
          ]
            .filter(Boolean)
            .join(' ')}
        />
        {trailingAction ? trailingAction : null}
      </div>
      {error ? <p className="lcap-auth-field-error">{error}</p> : null}
    </div>
  );
}

export function EmployeeLoginPage() {
  const { user, setUser, refreshUser } = useAuth();
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof loginFormSchema>>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: { email: '', password: '', rememberMe: false },
  });

  if (user && user.role === 'EMPLOYEE') {
    return <Navigate to={dashboardPathForUser(user)} replace />;
  }

  const onSubmit = async (values: z.infer<typeof loginFormSchema>) => {
    setServerError('');
    try {
      const res = await apiRequest<{ user?: AuthUser }>('/api/auth/login', {
        method: 'POST',
        body: {
          email: values.email,
          password: values.password,
          rememberMe: Boolean(values.rememberMe),
          expectedRole: 'EMPLOYEE',
        },
      });
      if (res.user) {
        setUser(res.user);
        await refreshUser();
        navigate(dashboardPathForUser(res.user), { replace: true });
      }
    } catch (err: any) {
      setServerError(err.message || 'Sign in failed. Please check your email and password.');
    }
  };

  return (
    <AuthLayout variant="employee" formMaxWidth="login">
      <AuthPortalSwitcher active="employee" />
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="lcap-auth-role-badge">
          <UserCheck className="w-3.5 h-3.5" />
          <span>Employee Portal</span>
        </div>

        <h1 className="lcap-auth-heading">Welcome Back</h1>
        <p className="lcap-auth-subtitle">
          Sign in to record your daily hours, track approvals, and view salary receipts.
        </p>

        {serverError ? (
          <div role="alert" className="lcap-auth-alert lcap-auth-alert--error">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{serverError}</span>
          </div>
        ) : null}

        <form onSubmit={handleSubmit(onSubmit)} className="lcap-auth-form" noValidate>
          <AuthInput
            id="emp-login-email"
            label="Email Address"
            type="email"
            placeholder="name@company.com"
            autoComplete="email"
            icon={Mail}
            error={errors.email?.message}
            registration={register('email')}
          />

          <AuthInput
            id="emp-login-password"
            label="Password"
            type={showPassword ? 'text' : 'password'}
            placeholder="Enter your password"
            autoComplete="current-password"
            icon={Lock}
            error={errors.password?.message}
            registration={register('password')}
            trailingAction={
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="lcap-auth-input-toggle"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            }
          />

          <div className="lcap-auth-row-between">
            <label className="lcap-auth-checkbox-label">
              <input type="checkbox" {...register('rememberMe')} className="lcap-auth-checkbox" />
              <span>Remember Me</span>
            </label>
            <Link to="/forgot-password" className="lcap-auth-link">
              Forgot Password?
            </Link>
          </div>

          <button type="submit" disabled={isSubmitting} className="lcap-auth-submit">
            {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            <span>{isSubmitting ? 'Signing In...' : 'Sign In'}</span>
            {!isSubmitting ? <ArrowRight className="w-4 h-4" /> : null}
          </button>
        </form>

        <p className="lcap-auth-switch">
          New employee?{' '}
          <Link to="/employee/signup" className="lcap-auth-link">
            Sign Up
          </Link>
        </p>

        <div className="lcap-auth-role-links">
          <Link to="/manager/login">Manager Login</Link>
          <span aria-hidden="true" style={{ color: '#CBD5E1' }}>
            •
          </span>
          <Link to="/admin/login">Admin Login</Link>
        </div>
      </motion.div>
    </AuthLayout>
  );
}

export function EmployeeSignupPage() {
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [serverError, setServerError] = useState('');
  const [successInfo, setSuccessInfo] = useState<{
    message: string;
    devVerificationToken?: string;
  } | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof signupFormSchema>>({
    resolver: zodResolver(signupFormSchema),
    defaultValues: {
      fullName: '',
      email: '',
      password: '',
      confirmPassword: '',
    },
  });

  const passwordValue = watch('password') || '';

  const onSubmit = async (values: z.infer<typeof signupFormSchema>) => {
    setServerError('');
    try {
      const res = await apiRequest<{
        message: string;
        devVerificationToken?: string;
      }>('/api/auth/employee/signup', {
        method: 'POST',
        body: values,
      });
      setSuccessInfo(res);
      if (res.devVerificationToken) {
        setTimeout(() => {
          navigate(
            `/verify-email?token=${encodeURIComponent(res.devVerificationToken!)}`,
            { replace: true }
          );
        }, 900);
      }
    } catch (err: any) {
      setServerError(err.message || 'Registration failed. Please check your details.');
    }
  };

  return (
    <AuthLayout variant="employee" formMaxWidth="signup">
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="lcap-auth-role-badge">
          <UserPlus className="w-4 h-4" />
          <span>Employee Registration</span>
        </div>

        <h1 className="lcap-auth-heading">Create Your Employee Account</h1>
        <p className="lcap-auth-subtitle">
          Register with any valid email address to verify your identity and complete onboarding.
        </p>

        {successInfo ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div role="status" className="lcap-auth-alert lcap-auth-alert--success">
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <p style={{ margin: 0, fontWeight: 600 }}>Account Created Successfully</p>
                <p style={{ margin: '4px 0 0', fontSize: '12.5px' }}>
                  {successInfo.devVerificationToken
                    ? 'Verifying your email and redirecting to mandatory profile completion...'
                    : successInfo.message}
                </p>
              </div>
            </div>

            {successInfo.devVerificationToken ? (
              <Link
                to={`/verify-email?token=${encodeURIComponent(successInfo.devVerificationToken)}`}
                className="lcap-auth-submit"
              >
                <span>Proceed to Profile Completion</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : null}
          </div>
        ) : (
          <>
            {serverError ? (
              <div role="alert" className="lcap-auth-alert lcap-auth-alert--error">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{serverError}</span>
              </div>
            ) : null}

            <form onSubmit={handleSubmit(onSubmit)} className="lcap-auth-form" noValidate>
              <AuthInput
                id="emp-signup-fullname"
                label="Full Name"
                type="text"
                placeholder="Aarav Sharma"
                autoComplete="name"
                icon={User}
                error={errors.fullName?.message}
                registration={register('fullName')}
              />

              <AuthInput
                id="emp-signup-email"
                label="Email Address"
                type="email"
                placeholder="aarav.sharma@gmail.com"
                autoComplete="email"
                icon={Mail}
                error={errors.email?.message}
                registration={register('email')}
              />

              <div>
                <AuthInput
                  id="emp-signup-password"
                  label="Password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Create a strong password"
                  autoComplete="new-password"
                  icon={Lock}
                  error={errors.password?.message}
                  registration={register('password')}
                  trailingAction={
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="lcap-auth-input-toggle"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  }
                />
                <PasswordStrengthMeter value={passwordValue} />
              </div>

              <AuthInput
                id="emp-signup-confirm"
                label="Confirm Password"
                type={showConfirm ? 'text' : 'password'}
                placeholder="Re-enter your password"
                autoComplete="new-password"
                icon={Lock}
                error={errors.confirmPassword?.message}
                registration={register('confirmPassword')}
                trailingAction={
                  <button
                    type="button"
                    onClick={() => setShowConfirm((prev) => !prev)}
                    aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                    className="lcap-auth-input-toggle"
                  >
                    {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                }
              />

              <button type="submit" disabled={isSubmitting} className="lcap-auth-submit">
                {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                <span>{isSubmitting ? 'Creating Account...' : 'Create Account'}</span>
                {!isSubmitting ? <ArrowRight className="w-4 h-4" /> : null}
              </button>
            </form>

            <p className="lcap-auth-switch">
              Already have an account?{' '}
              <Link to="/employee/login" className="lcap-auth-link">
                Sign In
              </Link>
            </p>
          </>
        )}
      </motion.div>
    </AuthLayout>
  );
}

function RoleLoginView({
  role,
  badge,
  title,
  subtitle,
  icon: RoleIcon,
}: {
  role: 'MANAGER' | 'ADMIN';
  badge: string;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  const { user, setUser, refreshUser } = useAuth();
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
  const [showPassword, setShowPassword] = useState(false);
  const [requiresTwoFactor, setRequiresTwoFactor] = useState(false);
  const [managerForgotNotice, setManagerForgotNotice] = useState(false);
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof loginFormSchema>>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: { email: '', password: '', rememberMe: false, totpCode: '' },
  });

  if (user && user.role === role) {
    return <Navigate to={dashboardPathForUser(user)} replace />;
  }

  const onSubmit = async (values: z.infer<typeof loginFormSchema>) => {
    setServerError('');
    try {
      const res = await apiRequest<{ requiresTwoFactor?: boolean; user?: AuthUser }>(
        '/api/auth/login',
        {
          method: 'POST',
          body: {
            email: values.email,
            password: values.password,
            rememberMe: Boolean(values.rememberMe),
            totpCode: values.totpCode?.trim() || undefined,
            expectedRole: role,
          },
        }
      );

      if (res.requiresTwoFactor) {
        setRequiresTwoFactor(true);
        return;
      }

      if (res.user) {
        setUser(res.user);
        await refreshUser();
        navigate(dashboardPathForUser(res.user), { replace: true });
      }
    } catch (err: any) {
      setServerError(err.message || 'Sign in failed. Please check your credentials.');
    }
  };

  return (
    <AuthLayout variant={role === 'ADMIN' ? 'admin' : 'manager'} formMaxWidth="login">
      <AuthPortalSwitcher active={role === 'ADMIN' ? 'admin' : 'manager'} />
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="lcap-auth-role-badge">
          <RoleIcon className="w-3.5 h-3.5" />
          <span>{badge}</span>
        </div>

        <h1 className="lcap-auth-heading">{title}</h1>
        <p className="lcap-auth-subtitle">{subtitle}</p>

        {serverError ? (
          <div role="alert" className="lcap-auth-alert lcap-auth-alert--error">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{serverError}</span>
          </div>
        ) : null}

        <form onSubmit={handleSubmit(onSubmit)} className="lcap-auth-form" noValidate>
          <AuthInput
            id={`${role.toLowerCase()}-login-email`}
            label="Email Address"
            type="email"
            placeholder={role === 'ADMIN' ? 'admin@lcaptech.com' : 'manager@lcaptech.com'}
            autoComplete="email"
            icon={Mail}
            error={errors.email?.message}
            registration={register('email')}
          />

          <AuthInput
            id={`${role.toLowerCase()}-login-password`}
            label="Password"
            type={showPassword ? 'text' : 'password'}
            placeholder="Enter your password"
            autoComplete="current-password"
            icon={Lock}
            error={errors.password?.message}
            registration={register('password')}
            trailingAction={
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="lcap-auth-input-toggle"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            }
          />

          {requiresTwoFactor ? (
            <div
              style={{
                borderRadius: '10px',
                border: '1px solid #BFDBFE',
                backgroundColor: '#EFF5FF',
                padding: '14px',
              }}
            >
              <label htmlFor="totp-code" className="lcap-auth-label" style={{ color: '#2458DB' }}>
                2FA Authenticator Code
              </label>
              <input
                id="totp-code"
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="Enter 6-digit code"
                {...register('totpCode')}
                className="lcap-auth-input lcap-auth-input--plain"
                style={{ letterSpacing: '0.2em' }}
              />
            </div>
          ) : null}

          <div className="lcap-auth-row-between">
            <label className="lcap-auth-checkbox-label">
              <input type="checkbox" {...register('rememberMe')} className="lcap-auth-checkbox" />
              <span>Remember Me</span>
            </label>
            {role === 'MANAGER' ? (
              <button
                type="button"
                onClick={() => setManagerForgotNotice((prev) => !prev)}
                className="lcap-auth-link"
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', padding: 0 }}
              >
                Forgot Password?
              </button>
            ) : (
              <Link to="/forgot-password" className="lcap-auth-link">
                Forgot Password?
              </Link>
            )}
          </div>

          {role === 'MANAGER' && managerForgotNotice ? (
            <div
              role="status"
              style={{
                borderRadius: '10px',
                border: '1px solid #BFDBFE',
                backgroundColor: '#EFF6FF',
                padding: '10px 12px',
                fontSize: '12px',
                color: '#1E40AF',
                fontWeight: 500,
              }}
            >
              Please contact your administrator.
            </div>
          ) : null}

          <button type="submit" disabled={isSubmitting} className="lcap-auth-submit">
            {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            <span>
              {isSubmitting
                ? 'Signing In...'
                : `Sign In to ${role === 'ADMIN' ? 'Admin' : 'Manager'} Portal`}
            </span>
            {!isSubmitting ? <ArrowRight className="w-4 h-4" /> : null}
          </button>
        </form>

        <div className="lcap-auth-role-links">
          <Link to="/employee/login">Employee Login</Link>
          <span aria-hidden="true" style={{ color: '#CBD5E1' }}>
            •
          </span>
          {role === 'MANAGER' ? (
            <Link to="/admin/login">Admin Login</Link>
          ) : (
            <Link to="/manager/login">Manager Login</Link>
          )}
        </div>
      </motion.div>
    </AuthLayout>
  );
}

export function ManagerLoginPage() {
  return (
    <RoleLoginView
      role="MANAGER"
      badge="Manager Portal"
      title="Manager Sign In"
      subtitle="Restricted to managers created and authorised by the LCAPTECH administrator."
      icon={Briefcase}
    />
  );
}

export function AdminLoginPage() {
  return (
    <RoleLoginView
      role="ADMIN"
      badge="Admin Portal"
      title="Administrator Sign In"
      subtitle="Authorised access only for the configured LCAPTECH administrator account."
      icon={ShieldCheck}
    />
  );
}

function UtilityAuthShell({
  badge,
  title,
  subtitle,
  children,
}: {
  badge: string;
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="lcap-utility-page">
      <header className="lcap-utility-inner lcap-auth-header" style={{ justifyContent: 'space-between' }}>
        <Link to="/" style={{ display: 'inline-flex', alignItems: 'center' }}>
          <Logo />
        </Link>
        <Link to="/" className="lcap-auth-back-link">
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Website</span>
        </Link>
      </header>

      <main className="lcap-utility-card">
        <span className="lcap-auth-role-badge">{badge}</span>
        <h1 className="lcap-auth-heading" style={{ fontSize: '24px' }}>
          {title}
        </h1>
        <p className="lcap-auth-subtitle">{subtitle}</p>
        {children}
      </main>

      <footer className="lcap-utility-inner lcap-auth-footer" style={{ justifyContent: 'center' }}>
        <span>&copy; {new Date().getFullYear()} LCAPTECH. All rights reserved.</span>
      </footer>
    </div>
  );
}

export function ForceChangePasswordGate() {
  const { user, refreshUser, logout } = useAuth();
  const navigate = useNavigate();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  if (!user) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (newPassword !== confirmNewPassword) {
      setError('New password and confirmation do not match.');
      return;
    }
    const valid = passwordPolicy.safeParse(newPassword);
    if (!valid.success) {
      setError(valid.error.issues[0]?.message || 'Password does not meet requirements.');
      return;
    }
    setSaving(true);
    try {
      await apiRequest('/api/auth/change-password', {
        method: 'POST',
        body: { currentPassword, newPassword, confirmNewPassword },
      });
      await refreshUser();
    } catch (err: any) {
      setError(err.message || 'Unable to update password.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <UtilityAuthShell
      badge="Password Update Required"
      title="Change Temporary Password"
      subtitle={`Welcome, ${user.fullName}. Please replace your temporary password before continuing.`}
    >
      <form onSubmit={handleSubmit} className="lcap-auth-form">
        {error ? (
          <div role="alert" className="lcap-auth-alert lcap-auth-alert--error">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="lcap-auth-field">
          <label htmlFor="force-current-pw" className="lcap-auth-label">
            Temporary Password
          </label>
          <div className="lcap-auth-input-wrap">
            <Lock className="lcap-auth-input-icon-left" aria-hidden="true" />
            <input
              id="force-current-pw"
              type={showCurrent ? 'text' : 'password'}
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Enter temporary password"
              className="lcap-auth-input lcap-auth-input--with-toggle"
            />
            <button
              type="button"
              onClick={() => setShowCurrent((p) => !p)}
              aria-label={showCurrent ? 'Hide password' : 'Show password'}
              className="lcap-auth-input-toggle"
            >
              {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="lcap-auth-field">
          <label htmlFor="force-new-pw" className="lcap-auth-label">
            New Password
          </label>
          <div className="lcap-auth-input-wrap">
            <Lock className="lcap-auth-input-icon-left" aria-hidden="true" />
            <input
              id="force-new-pw"
              type={showNew ? 'text' : 'password'}
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Create a new password"
              className="lcap-auth-input lcap-auth-input--with-toggle"
            />
            <button
              type="button"
              onClick={() => setShowNew((p) => !p)}
              aria-label={showNew ? 'Hide password' : 'Show password'}
              className="lcap-auth-input-toggle"
            >
              {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          <PasswordStrengthMeter value={newPassword} />
        </div>

        <div className="lcap-auth-field">
          <label htmlFor="force-confirm-pw" className="lcap-auth-label">
            Confirm New Password
          </label>
          <div className="lcap-auth-input-wrap">
            <Lock className="lcap-auth-input-icon-left" aria-hidden="true" />
            <input
              id="force-confirm-pw"
              type="password"
              required
              value={confirmNewPassword}
              onChange={(e) => setConfirmNewPassword(e.target.value)}
              placeholder="Re-enter your new password"
              className="lcap-auth-input"
            />
          </div>
        </div>

        <button type="submit" disabled={saving} className="lcap-auth-submit">
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
          <span>Update Password &amp; Continue</span>
        </button>

        <button
          type="button"
          onClick={() => logout().then(() => navigate('/', { replace: true }))}
          style={{
            background: 'transparent',
            border: 'none',
            color: '#64748B',
            fontSize: '12px',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          Sign out instead
        </button>
      </form>
    </UtilityAuthShell>
  );
}

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { setUser, refreshUser } = useAuth();
  const initialToken = searchParams.get('token') || '';
  const [token, setToken] = useState(initialToken);
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const verify = async (t: string) => {
    setStatus('loading');
    try {
      const res = await apiRequest<{
        message: string;
        redirectTo?: string;
        user?: AuthUser;
      }>('/api/auth/verify-email', {
        method: 'POST',
        body: { token: t },
      });
      setStatus('success');
      setMessage(res.message);
      if (res.user) {
        setUser(res.user);
        await refreshUser();
      }
      setTimeout(() => {
        navigate(res.redirectTo || '/employee/dashboard?tab=profile', { replace: true });
      }, 900);
    } catch (err: any) {
      setStatus('error');
      setMessage(err.message || 'Verification failed.');
    }
  };

  useEffect(() => {
    if (initialToken) {
      verify(initialToken);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialToken]);

  return (
    <UtilityAuthShell
      badge="Email Verification"
      title="Verify Your Email Address"
      subtitle="Once verified, you will be redirected automatically to complete your mandatory profile."
    >
      {status === 'loading' ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '16px 0', color: '#64748B', fontSize: '14px' }}>
          <Loader2 className="w-5 h-5 animate-spin text-[#2458DB]" />
          <span>Verifying your email and opening profile setup...</span>
        </div>
      ) : null}

      {status === 'success' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="lcap-auth-alert lcap-auth-alert--success">
            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
            <span>{message}</span>
          </div>
          <Link to="/employee/dashboard?tab=profile" className="lcap-auth-submit">
            <span>Continue to Profile Completion</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      ) : null}

      {status === 'idle' || status === 'error' ? (
        <div className="lcap-auth-form">
          {status === 'error' ? (
            <div className="lcap-auth-alert lcap-auth-alert--error">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{message}</span>
            </div>
          ) : null}
          <div className="lcap-auth-field">
            <label htmlFor="verify-token" className="lcap-auth-label">
              Verification Token
            </label>
            <input
              id="verify-token"
              type="text"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Paste verification token"
              className="lcap-auth-input lcap-auth-input--plain"
            />
          </div>
          <button
            type="button"
            onClick={() => verify(token)}
            disabled={!token.trim()}
            className="lcap-auth-submit"
          >
            Verify Email
          </button>
        </div>
      ) : null}
    </UtilityAuthShell>
  );
}

export function ManagerActivatePage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const [tokenInput, setTokenInput] = useState(token);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [loading, setLoading] = useState(false);

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    const check = passwordPolicy.safeParse(newPassword);
    if (!check.success) {
      setError(check.error.issues[0]?.message || 'Password does not meet requirements.');
      return;
    }
    setLoading(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/manager/accept-invite', {
        method: 'POST',
        body: { token: tokenInput.trim(), newPassword },
      });
      setDone(res.message);
    } catch (err: any) {
      setError(err.message || 'Activation failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <UtilityAuthShell
      badge="Manager Invitation"
      title="Activate Manager Account"
      subtitle="Set your personal password to activate your LCAPTECH manager credentials."
    >
      {done ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="lcap-auth-alert lcap-auth-alert--success">
            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
            <span>{done}</span>
          </div>
          <Link to="/manager/login" className="lcap-auth-submit">
            <span>Sign In as Manager</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      ) : (
        <form onSubmit={handleActivate} className="lcap-auth-form">
          {error ? (
            <div className="lcap-auth-alert lcap-auth-alert--error">{error}</div>
          ) : null}
          <div className="lcap-auth-field">
            <label className="lcap-auth-label">Invitation Token</label>
            <input
              type="text"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="Invitation token"
              className="lcap-auth-input lcap-auth-input--plain"
            />
          </div>
          <div className="lcap-auth-field">
            <label className="lcap-auth-label">New Password</label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="lcap-auth-input lcap-auth-input--plain"
            />
            <PasswordStrengthMeter value={newPassword} />
          </div>
          <div className="lcap-auth-field">
            <label className="lcap-auth-label">Confirm Password</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="lcap-auth-input lcap-auth-input--plain"
            />
          </div>
          <button type="submit" disabled={loading} className="lcap-auth-submit">
            {loading ? 'Activating...' : 'Activate Manager Account'}
          </button>
        </form>
      )}
    </UtilityAuthShell>
  );
}

export function ForgotPasswordPage() {
  const [done, setDone] = useState<{ message: string; devResetToken?: string } | null>(null);
  const [error, setError] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof forgotSchema>>({
    resolver: zodResolver(forgotSchema),
  });

  const onSubmit = async (values: z.infer<typeof forgotSchema>) => {
    setError('');
    try {
      const res = await apiRequest<{ message: string; devResetToken?: string }>(
        '/api/auth/forgot-password',
        { method: 'POST', body: values }
      );
      setDone(res);
    } catch (err: any) {
      setError(err.message || 'Unable to process request.');
    }
  };

  return (
    <UtilityAuthShell
      badge="Password Recovery"
      title="Forgot Password"
      subtitle="Enter your registered email address to receive a single-use password reset link."
    >
      {done ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="lcap-auth-alert lcap-auth-alert--success">{done.message}</div>
          {done.devResetToken ? (
            <Link
              to={`/reset-password?token=${encodeURIComponent(done.devResetToken)}`}
              className="lcap-auth-submit"
            >
              <span>Open Reset Password Page</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          ) : null}
          <Link to="/employee/login" className="lcap-auth-link" style={{ textAlign: 'center' }}>
            Return to Sign In
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="lcap-auth-form">
          {error ? (
            <div className="lcap-auth-alert lcap-auth-alert--error">{error}</div>
          ) : null}
          <AuthInput
            id="forgot-email"
            label="Email Address"
            type="email"
            placeholder="you@example.com"
            autoComplete="email"
            icon={Mail}
            error={errors.email?.message}
            registration={register('email')}
          />
          <button type="submit" disabled={isSubmitting} className="lcap-auth-submit">
            <KeyRound className="w-4 h-4" />
            <span>{isSubmitting ? 'Sending...' : 'Send Reset Instructions'}</span>
          </button>
        </form>
      )}
    </UtilityAuthShell>
  );
}

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const [done, setDone] = useState('');
  const [error, setError] = useState('');
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof resetSchema>>({
    resolver: zodResolver(resetSchema),
    defaultValues: { token: searchParams.get('token') || '', newPassword: '', confirmPassword: '' },
  });

  const watched = watch('newPassword') || '';

  const onSubmit = async (values: z.infer<typeof resetSchema>) => {
    setError('');
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/reset-password', {
        method: 'POST',
        body: { token: values.token, newPassword: values.newPassword },
      });
      setDone(res.message);
    } catch (err: any) {
      setError(err.message || 'Password reset failed.');
    }
  };

  return (
    <UtilityAuthShell
      badge="Password Reset"
      title="Set New Password"
      subtitle="Update your account password to restore portal access."
    >
      {done ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="lcap-auth-alert lcap-auth-alert--success">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span>{done}</span>
          </div>
          <Link to="/employee/login" className="lcap-auth-submit">
            <span>Sign In Now</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="lcap-auth-form">
          {error ? (
            <div className="lcap-auth-alert lcap-auth-alert--error">{error}</div>
          ) : null}
          <div className="lcap-auth-field">
            <label className="lcap-auth-label">Reset Token</label>
            <input
              type="text"
              {...register('token')}
              className="lcap-auth-input lcap-auth-input--plain"
            />
            {errors.token ? <p className="lcap-auth-field-error">{errors.token.message}</p> : null}
          </div>
          <div className="lcap-auth-field">
            <label className="lcap-auth-label">New Password</label>
            <input
              type="password"
              {...register('newPassword')}
              className="lcap-auth-input lcap-auth-input--plain"
            />
            <PasswordStrengthMeter value={watched} />
            {errors.newPassword ? (
              <p className="lcap-auth-field-error">{errors.newPassword.message}</p>
            ) : null}
          </div>
          <div className="lcap-auth-field">
            <label className="lcap-auth-label">Confirm Password</label>
            <input
              type="password"
              {...register('confirmPassword')}
              className="lcap-auth-input lcap-auth-input--plain"
            />
            {errors.confirmPassword ? (
              <p className="lcap-auth-field-error">{errors.confirmPassword.message}</p>
            ) : null}
          </div>
          <button type="submit" disabled={isSubmitting} className="lcap-auth-submit">
            {isSubmitting ? 'Resetting...' : 'Reset Password'}
          </button>
        </form>
      )}
    </UtilityAuthShell>
  );
}
