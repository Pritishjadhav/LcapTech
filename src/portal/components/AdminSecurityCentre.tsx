import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Activity,
  AlertCircle,
  Bell,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Laptop,
  Loader2,
  Lock,
  LogOut,
  MonitorSmartphone,
  RefreshCw,
  Save,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useRealtimeSync } from '../hooks/useRealtimeSync';
import { formatDateTimeIST24 } from '../utils/dateTime';

type RoleFilter = 'ALL' | 'EMPLOYEE' | 'MANAGER' | 'ADMIN';
const TWELVE_HOURS_MS = 12 * 3600 * 1000;

function getRoleBadgeClass(role: string): string {
  switch (role) {
    case 'ADMIN':
      return 'border-indigo-200 bg-indigo-50 text-indigo-700';
    case 'MANAGER':
      return 'border-sky-200 bg-sky-50 text-sky-700';
    default:
      return 'border-emerald-200 bg-emerald-50 text-emerald-700';
  }
}

function getRoleLabel(role: string): string {
  switch (role) {
    case 'ADMIN':
      return 'Admin';
    case 'MANAGER':
      return 'Manager';
    default:
      return 'Employee';
  }
}

function getLoginStatusDisplay(status: string): { label: string; cls: string } {
  switch (status) {
    case 'SUCCESS':
      return {
        label: 'Login Successful',
        cls: 'border-emerald-200 bg-emerald-50 text-emerald-700',
      };
    case 'LOGGED_OUT':
      return {
        label: 'Logged Out',
        cls: 'border-slate-200 bg-slate-100 text-slate-700',
      };
    case 'SESSION_EXPIRED':
      return {
        label: 'Session Expired',
        cls: 'border-amber-200 bg-amber-50 text-amber-700',
      };
    case 'SESSION_REVOKED':
      return {
        label: 'Session Revoked',
        cls: 'border-rose-200 bg-rose-50 text-rose-700',
      };
    case 'LOCKED':
      return {
        label: 'Account Locked',
        cls: 'border-red-200 bg-red-50 text-red-700',
      };
    default:
      return {
        label: 'Login Failed',
        cls: 'border-red-200 bg-red-50 text-red-700',
      };
  }
}

function formatRelativeActivity(
  lastActiveISO: string,
  status: string,
  adjustedNowMs: number
): {
  label: string;
  liveStatusLabel: string;
  isActiveNow: boolean;
  isInactive: boolean;
  isOffline: boolean;
  isTerminated: boolean;
} {
  if (status === 'REVOKED') {
    return {
      label: 'Revoked',
      liveStatusLabel: 'Revoked',
      isActiveNow: false,
      isInactive: true,
      isOffline: true,
      isTerminated: true,
    };
  }
  if (status === 'EXPIRED') {
    return {
      label: 'Expired',
      liveStatusLabel: 'Expired',
      isActiveNow: false,
      isInactive: true,
      isOffline: true,
      isTerminated: true,
    };
  }

  const lastMs = Date.parse(lastActiveISO);
  if (!Number.isFinite(lastMs)) {
    return {
      label: 'Offline',
      liveStatusLabel: 'Offline',
      isActiveNow: false,
      isInactive: true,
      isOffline: true,
      isTerminated: false,
    };
  }

  const diffSec = Math.max(0, Math.floor((adjustedNowMs - lastMs) / 1000));
  if (diffSec < 20) {
    return {
      label: 'Active now',
      liveStatusLabel: 'Online',
      isActiveNow: true,
      isInactive: false,
      isOffline: false,
      isTerminated: false,
    };
  }
  if (diffSec < 60) {
    return {
      label: `${diffSec} second${diffSec === 1 ? '' : 's'} ago`,
      liveStatusLabel: 'Online',
      isActiveNow: false,
      isInactive: false,
      isOffline: false,
      isTerminated: false,
    };
  }
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) {
    const isOffline = mins >= 15;
    const isInactive = mins >= 5;
    return {
      label: `${mins} minute${mins === 1 ? '' : 's'} ago`,
      liveStatusLabel: isOffline ? 'Offline' : isInactive ? 'Inactive' : 'Online',
      isActiveNow: false,
      isInactive,
      isOffline,
      isTerminated: false,
    };
  }
  const hrs = Math.floor(mins / 60);
  return {
    label: `${hrs} hour${hrs === 1 ? '' : 's'} ago`,
    liveStatusLabel: 'Offline',
    isActiveNow: false,
    isInactive: true,
    isOffline: true,
    isTerminated: false,
  };
}

export function AdminSecurityCentre() {
  const { refreshUser } = useAuth();
  const shouldReduceMotion = Boolean(useReducedMotion());

  const [overview, setOverview] = useState<any>(null);
  const [sessions, setSessions] = useState<any[]>([]);
  const [serverOffsetMs, setServerOffsetMs] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [loginActivity, setLoginActivity] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const [bannerMsg, setBannerMsg] = useState('');
  const [bannerErr, setBannerErr] = useState('');

  // Change Password
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [changingPw, setChangingPw] = useState(false);

  // 2FA
  const [twoFactorSetup, setTwoFactorSetup] = useState<{
    secret: string;
    otpauthUrl: string;
    qrCodeDataUrl: string;
  } | null>(null);
  const [totpVerifyCode, setTotpVerifyCode] = useState('');
  const [twoFactorBusy, setTwoFactorBusy] = useState(false);
  const [recoveryCodesModal, setRecoveryCodesModal] = useState<string[] | null>(null);
  const [copiedRecovery, setCopiedRecovery] = useState(false);
  const [pwConfirmModal, setPwConfirmModal] = useState<{
    mode: 'disable_2fa' | 'regen_recovery';
    title: string;
    desc: string;
  } | null>(null);
  const [confirmPwInput, setConfirmPwInput] = useState('');

  // Sessions confirmation
  const [sessionConfirm, setSessionConfirm] = useState<{
    mode: 'single' | 'others';
    sessionId?: string;
    label: string;
  } | null>(null);
  const [sessionBusy, setSessionBusy] = useState(false);

  // Sessions filter & pagination
  const [sessionRoleFilter, setSessionRoleFilter] = useState<RoleFilter>('ALL');
  const [sessionPage, setSessionPage] = useState(1);
  const [sessionMeta, setSessionMeta] = useState<{
    activeTotalCount: number;
    roleCounts: Record<RoleFilter, number>;
    total: number;
    page: number;
    totalPages: number;
  }>({
    activeTotalCount: 0,
    roleCounts: { ALL: 0, EMPLOYEE: 0, MANAGER: 0, ADMIN: 0 },
    total: 0,
    page: 1,
    totalPages: 1,
  });

  // Login Activity filters (rolling 12-hour window)
  const [loginRoleFilter, setLoginRoleFilter] = useState<RoleFilter>('ALL');
  const [loginStatus, setLoginStatus] = useState('ALL');
  const [loginPage, setLoginPage] = useState(1);

  // Security Alerts
  const [alertPrefs, setAlertPrefs] = useState<Record<string, boolean>>({});
  const [savingAlerts, setSavingAlerts] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      qs.set('role', sessionRoleFilter);
      qs.set('page', String(sessionPage));
      qs.set('pageSize', '10');
      const [ov, sess] = await Promise.all([
        apiRequest<any>('/api/admin/security/overview'),
        apiRequest<{
          sessions: any[];
          serverTime?: string;
          activeTotalCount?: number;
          roleCounts?: Record<RoleFilter, number>;
          total?: number;
          page?: number;
          totalPages?: number;
        }>(`/api/admin/security/sessions?${qs.toString()}`),
      ]);
      setOverview(ov);
      setAlertPrefs(ov.alerts || {});
      setSessions(sess.sessions || []);
      setSessionMeta({
        activeTotalCount: sess.activeTotalCount ?? 0,
        roleCounts: sess.roleCounts || { ALL: 0, EMPLOYEE: 0, MANAGER: 0, ADMIN: 0 },
        total: sess.total ?? (sess.sessions || []).length,
        page: sess.page ?? 1,
        totalPages: sess.totalPages ?? 1,
      });
      if (sess.serverTime) {
        const srv = Date.parse(sess.serverTime);
        if (Number.isFinite(srv)) setServerOffsetMs(srv - Date.now());
      }
    } catch (err: any) {
      setBannerErr(err?.message || 'Failed to load security overview.');
    } finally {
      setLoading(false);
    }
  }, [sessionRoleFilter, sessionPage]);

  const refreshSessionsQuietly = useCallback(async () => {
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
    try {
      const qs = new URLSearchParams();
      qs.set('role', sessionRoleFilter);
      qs.set('page', String(sessionPage));
      qs.set('pageSize', '10');
      const sess = await apiRequest<{
        sessions: any[];
        serverTime?: string;
        activeTotalCount?: number;
        roleCounts?: Record<RoleFilter, number>;
        total?: number;
        page?: number;
        totalPages?: number;
      }>(`/api/admin/security/sessions?${qs.toString()}`, { skipCache: true });
      setSessions(sess.sessions || []);
      setSessionMeta({
        activeTotalCount: sess.activeTotalCount ?? 0,
        roleCounts: sess.roleCounts || { ALL: 0, EMPLOYEE: 0, MANAGER: 0, ADMIN: 0 },
        total: sess.total ?? (sess.sessions || []).length,
        page: sess.page ?? 1,
        totalPages: sess.totalPages ?? 1,
      });
      if (sess.serverTime) {
        const srv = Date.parse(sess.serverTime);
        if (Number.isFinite(srv)) setServerOffsetMs(srv - Date.now());
      }
    } catch {
      // Non-blocking
    }
  }, [sessionRoleFilter, sessionPage]);

  const loadLoginActivity = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      qs.set('role', loginRoleFilter);
      qs.set('status', loginStatus);
      qs.set('page', String(loginPage));
      qs.set('pageSize', '10');
      const res = await apiRequest<any>(`/api/admin/security/login-activity?${qs.toString()}`, {
        skipCache: true,
      });
      setLoginActivity(res);
      if (res?.serverTime) {
        const srv = Date.parse(res.serverTime);
        if (Number.isFinite(srv)) setServerOffsetMs(srv - Date.now());
      }
    } catch {
      // Non-blocking
    }
  }, [loginRoleFilter, loginStatus, loginPage]);

  const { connected: realtimeConnected } = useRealtimeSync(true, (evt) => {
    if (evt.type === 'session.updated') {
      refreshSessionsQuietly();
      loadLoginActivity();
    }
  });

  // Update relative time strings & prune expired 12h records every second in-memory (zero API calls)
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const adjustedNowMs = nowMs + serverOffsetMs;
  const twelveHourCutoffMs = adjustedNowMs - TWELVE_HOURS_MS;

  const { visibleSessions, effectiveRoleCounts, effectiveActiveTotalCount } = useMemo(() => {
    const prunedByRole: Record<RoleFilter, number> = { ALL: 0, EMPLOYEE: 0, MANAGER: 0, ADMIN: 0 };
    const kept = sessions.filter((s) => {
      const lastActiveMs = Date.parse(s.lastActiveAt);
      const expiresMs = Date.parse(s.expiresAt);
      const isValid =
        !s.revokedAt &&
        s.status !== 'REVOKED' &&
        s.status !== 'EXPIRED' &&
        Number.isFinite(lastActiveMs) &&
        lastActiveMs >= twelveHourCutoffMs &&
        (!Number.isFinite(expiresMs) || expiresMs > adjustedNowMs);
      if (!isValid) {
        prunedByRole.ALL += 1;
        if (s.role === 'EMPLOYEE' || s.role === 'MANAGER' || s.role === 'ADMIN') {
          prunedByRole[s.role as RoleFilter] += 1;
        }
      }
      return isValid;
    });

    const roleCounts: Record<RoleFilter, number> = {
      ALL: Math.max(kept.length, (sessionMeta.roleCounts.ALL || 0) - prunedByRole.ALL),
      EMPLOYEE: Math.max(0, (sessionMeta.roleCounts.EMPLOYEE || 0) - prunedByRole.EMPLOYEE),
      MANAGER: Math.max(0, (sessionMeta.roleCounts.MANAGER || 0) - prunedByRole.MANAGER),
      ADMIN: Math.max(0, (sessionMeta.roleCounts.ADMIN || 0) - prunedByRole.ADMIN),
    };
    const activeTotal =
      sessionRoleFilter === 'ALL'
        ? roleCounts.ALL
        : Math.max(kept.length, (sessionMeta.activeTotalCount || 0) - prunedByRole[sessionRoleFilter]);

    return {
      visibleSessions: kept,
      effectiveRoleCounts: roleCounts,
      effectiveActiveTotalCount: activeTotal,
    };
  }, [sessions, sessionMeta, sessionRoleFilter, twelveHourCutoffMs, adjustedNowMs]);

  const visibleLoginItems = useMemo(() => {
    const items: any[] = loginActivity?.items || [];
    return items.filter((item) => {
      const createdMs = Date.parse(item.createdAt);
      return Number.isFinite(createdMs) && createdMs >= twelveHourCutoffMs;
    });
  }, [loginActivity, twelveHourCutoffMs]);

  // Poll sessions every 15s while tab is visible to keep cross-device activity in sync
  useEffect(() => {
    let timerId: number | null = null;
    const syncVisibility = () => {
      if (document.visibilityState === 'visible') {
        if (timerId === null) {
          timerId = window.setInterval(refreshSessionsQuietly, 15000);
        }
      } else if (timerId !== null) {
        window.clearInterval(timerId);
        timerId = null;
      }
    };
    syncVisibility();
    document.addEventListener('visibilitychange', syncVisibility);
    return () => {
      if (timerId !== null) window.clearInterval(timerId);
      document.removeEventListener('visibilitychange', syncVisibility);
    };
  }, [refreshSessionsQuietly]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    loadLoginActivity();
  }, [loadLoginActivity]);

  const pwChecks = [
    { label: 'At least 8 characters', ok: newPassword.length >= 8 },
    { label: 'At least one uppercase letter (A-Z)', ok: /[A-Z]/.test(newPassword) },
    { label: 'At least one lowercase letter (a-z)', ok: /[a-z]/.test(newPassword) },
    { label: 'At least one number (0-9)', ok: /[0-9]/.test(newPassword) },
    { label: 'At least one special character', ok: /[^A-Za-z0-9]/.test(newPassword) },
  ];
  const strengthCount = pwChecks.filter((c) => c.ok).length;
  const strengthLabel = strengthCount <= 2 ? 'Weak' : strengthCount <= 4 ? 'Moderate' : 'Strong';
  const strengthColor =
    strengthCount <= 2 ? 'bg-red-500' : strengthCount <= 4 ? 'bg-amber-500' : 'bg-emerald-500';

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setBannerErr('');
    setBannerMsg('');
    if (newPassword !== confirmNewPassword) {
      setBannerErr('New password and confirmation do not match.');
      return;
    }
    if (newPassword === currentPassword) {
      setBannerErr('New password must differ from your current password.');
      return;
    }
    setChangingPw(true);
    try {
      await apiRequest('/api/auth/change-password', {
        method: 'POST',
        body: { currentPassword, newPassword, confirmNewPassword },
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setShowCurrent(false);
      setShowNew(false);
      setShowConfirm(false);
      setBannerMsg('Password changed successfully. All other active sessions have been signed out.');
      await loadAll();
    } catch (err: any) {
      setBannerErr(err?.message || 'Unable to change password.');
    } finally {
      setChangingPw(false);
    }
  };

  const handleStart2FA = async () => {
    setBannerErr('');
    setBannerMsg('');
    setTwoFactorBusy(true);
    try {
      const data = await apiRequest<{ secret: string; otpauthUrl: string; qrCodeDataUrl: string }>(
        '/api/auth/admin/2fa/setup',
        { method: 'POST' }
      );
      setTwoFactorSetup(data);
    } catch (err: any) {
      setBannerErr(err?.message || 'Failed to initialize 2FA setup.');
    } finally {
      setTwoFactorBusy(false);
    }
  };

  const handleEnable2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    setBannerErr('');
    setBannerMsg('');
    setTwoFactorBusy(true);
    try {
      const res = await apiRequest<{ message: string; recoveryCodes: string[] }>(
        '/api/auth/admin/2fa/enable',
        {
          method: 'POST',
          body: { code: totpVerifyCode },
        }
      );
      setTwoFactorSetup(null);
      setTotpVerifyCode('');
      setRecoveryCodesModal(res.recoveryCodes || []);
      setBannerMsg(res.message);
      await Promise.all([refreshUser(), loadAll()]);
    } catch (err: any) {
      setBannerErr(err?.message || 'Invalid verification code.');
    } finally {
      setTwoFactorBusy(false);
    }
  };

  const handleConfirm2FAAction = async () => {
    if (!pwConfirmModal || !confirmPwInput) return;
    setTwoFactorBusy(true);
    setBannerErr('');
    setBannerMsg('');
    try {
      if (pwConfirmModal.mode === 'disable_2fa') {
        const res = await apiRequest<{ message: string }>('/api/auth/admin/2fa/disable', {
          method: 'POST',
          body: { password: confirmPwInput },
        });
        setBannerMsg(res.message);
        await Promise.all([refreshUser(), loadAll()]);
      } else {
        const res = await apiRequest<{ message: string; recoveryCodes: string[] }>(
          '/api/auth/admin/2fa/recovery-codes/regenerate',
          {
            method: 'POST',
            body: { password: confirmPwInput },
          }
        );
        setRecoveryCodesModal(res.recoveryCodes || []);
        setBannerMsg(res.message);
        await loadAll();
      }
      setPwConfirmModal(null);
      setConfirmPwInput('');
    } catch (err: any) {
      setBannerErr(err?.message || 'Password verification failed.');
    } finally {
      setTwoFactorBusy(false);
    }
  };

  const handleConfirmSessionRevoke = async () => {
    if (!sessionConfirm) return;
    setSessionBusy(true);
    setBannerErr('');
    setBannerMsg('');
    try {
      if (sessionConfirm.mode === 'single' && sessionConfirm.sessionId) {
        const res = await apiRequest<{ message: string }>(
          `/api/admin/security/sessions/${sessionConfirm.sessionId}`,
          { method: 'DELETE' }
        );
        setBannerMsg(res.message);
      } else {
        const res = await apiRequest<{ message: string }>(
          '/api/admin/security/sessions/revoke-others',
          { method: 'POST' }
        );
        setBannerMsg(res.message);
      }
      setSessionConfirm(null);
      await loadAll();
    } catch (err: any) {
      setBannerErr(err?.message || 'Failed to revoke session.');
    } finally {
      setSessionBusy(false);
    }
  };

  const handleSaveAlerts = async () => {
    setSavingAlerts(true);
    setBannerErr('');
    setBannerMsg('');
    try {
      const res = await apiRequest<{ message: string; alerts: Record<string, boolean> }>(
        '/api/admin/security/alerts',
        {
          method: 'PUT',
          body: { alerts: alertPrefs },
        }
      );
      setAlertPrefs(res.alerts);
      setBannerMsg(res.message);
      await loadAll();
    } catch (err: any) {
      setBannerErr(err?.message || 'Failed to save security alert preferences.');
    } finally {
      setSavingAlerts(false);
    }
  };

  return (
    <motion.div
      initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-5"
    >
      {/* Header & Banners */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#1D4ED8]">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-heading text-lg font-bold text-[#0F172A]">
                Security &amp; Account Protection Centre
              </h2>
              <p className="text-xs text-[#64748B]">
                Manage password strength, TOTP two-factor authentication, active devices, login activity, and security alerts.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              loadAll();
              loadLoginActivity();
            }}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#334155] hover:bg-[#EFF6FF]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {bannerMsg && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-700">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{bannerMsg}</span>
          </div>
        )}
        {bannerErr && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{bannerErr}</span>
          </div>
        )}
      </div>

      {/* 1. Security Overview (6 Real-Data Cards) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF]/60 p-4">
          <p className="text-[11px] font-semibold text-[#1E40AF]">Account Protection Status</p>
          <p className="mt-1 text-[16px] font-bold text-[#0F172A]">
            {overview?.twoFactorEnabled ? 'Enhanced (2FA Active)' : 'Standard (Password + Lockout)'}
          </p>
          <p className="mt-0.5 text-[11px] text-[#475569]">
            HTTP-only JWT session + CSRF + Brute-force lockout
          </p>
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
          <p className="text-[11px] font-semibold text-[#64748B]">Two-Factor Authentication</p>
          <p
            className={`mt-1 text-[16px] font-bold ${
              overview?.twoFactorEnabled ? 'text-emerald-700' : 'text-amber-700'
            }`}
          >
            {overview?.twoFactorEnabled ? 'Enabled' : 'Disabled'}
          </p>
          <p className="mt-0.5 text-[11px] text-[#64748B]">
            {overview?.twoFactorEnabled
              ? `${overview?.unusedRecoveryCodesCount ?? 0} unused recovery codes`
              : 'Configure authenticator app below'}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
          <p className="text-[11px] font-semibold text-[#64748B]">Last Successful Login</p>
          <p className="mt-1 text-[13.5px] font-bold text-[#0F172A] tabular-nums">
            {overview?.lastSuccessfulLogin?.createdAt
              ? formatDateTimeIST24(overview.lastSuccessfulLogin.createdAt)
              : 'Current Session'}
          </p>
          <p className="mt-0.5 text-[11px] text-[#64748B]">
            {overview?.lastSuccessfulLogin
              ? `${overview.lastSuccessfulLogin.deviceName} · ${overview.lastSuccessfulLogin.ipAddress}`
              : '—'}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
          <p className="text-[11px] font-semibold text-[#64748B]">Active Org Sessions (12h)</p>
          <p className="mt-1 text-[16px] font-bold text-[#1D4ED8]">
            {effectiveRoleCounts.ALL} Active
          </p>
          <p className="mt-0.5 text-[11px] text-[#64748B]">
            Emp {effectiveRoleCounts.EMPLOYEE} · Mgr {effectiveRoleCounts.MANAGER} · Admin {effectiveRoleCounts.ADMIN}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
          <p className="text-[11px] font-semibold text-[#64748B]">Last Password Change</p>
          <p className="mt-1 text-[13.5px] font-bold text-[#0F172A] tabular-nums">
            {overview?.lastPasswordChangedAt
              ? formatDateTimeIST24(overview.lastPasswordChangedAt)
              : 'Initial / Not Changed'}
          </p>
          <p className="mt-0.5 text-[11px] text-[#64748B]">8+ characters with complexity</p>
        </div>

        <div
          className={`rounded-2xl border p-4 ${
            (overview?.recentSuspiciousCount ?? 0) > 0
              ? 'border-amber-200 bg-amber-50/70'
              : 'border-[#E2E8F0] bg-white'
          }`}
        >
          <p className="text-[11px] font-semibold text-[#64748B]">Recent Suspicious Activity (7d)</p>
          <p
            className={`mt-1 text-[16px] font-bold ${
              (overview?.recentSuspiciousCount ?? 0) > 0 ? 'text-amber-800' : 'text-emerald-700'
            }`}
          >
            {overview?.recentSuspiciousCount ?? 0} Events
          </p>
          <p className="mt-0.5 text-[11px] text-[#64748B]">New IP logins &amp; repeated failed attempts</p>
        </div>
      </div>

      {/* 2. Change Password + 2FA Side-by-Side on Desktop */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 items-start">
        {/* Change Password */}
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs space-y-4">
          <div className="flex items-center gap-2.5 border-b border-[#F1F5F9] pb-3">
            <Lock className="h-4 w-4 text-[#1D4ED8]" />
            <div>
              <h3 className="text-[14.5px] font-bold text-[#0F172A]">Change Password</h3>
              <p className="text-[11.5px] text-[#64748B]">
                Signs out all other active devices immediately upon update.
              </p>
            </div>
          </div>

          <form onSubmit={handleChangePassword} autoComplete="off" className="space-y-3.5">
            {[
              {
                label: 'Current Password',
                name: 'admin_current_password_manual',
                placeholder: 'Enter current password',
                autoComplete: 'new-password',
                val: currentPassword,
                setVal: setCurrentPassword,
                show: showCurrent,
                setShow: setShowCurrent,
              },
              {
                label: 'New Password',
                name: 'admin_new_password',
                placeholder: 'Enter new password (min 8 characters)',
                autoComplete: 'new-password',
                val: newPassword,
                setVal: setNewPassword,
                show: showNew,
                setShow: setShowNew,
              },
              {
                label: 'Confirm New Password',
                name: 'admin_confirm_new_password',
                placeholder: 'Confirm new password',
                autoComplete: 'new-password',
                val: confirmNewPassword,
                setVal: setConfirmNewPassword,
                show: showConfirm,
                setShow: setShowConfirm,
              },
            ].map((f) => (
              <div key={f.label}>
                <label className="mb-1 block text-[12px] font-semibold text-[#334155]">
                  {f.label}
                </label>
                <div className="relative">
                  <input
                    type={f.show ? 'text' : 'password'}
                    name={f.name}
                    placeholder={f.placeholder}
                    autoComplete={f.autoComplete}
                    data-lpignore="true"
                    data-1p-ignore="true"
                    required
                    value={f.val}
                    onChange={(e) => f.setVal(e.target.value)}
                    className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 pr-9 text-xs placeholder:text-[#94A3B8]"
                  />
                  <button
                    type="button"
                    onClick={() => f.setShow(!f.show)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A]"
                  >
                    {f.show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            ))}

            {newPassword && (
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2">
                <div className="flex items-center justify-between text-[11px] font-semibold">
                  <span className="text-[#475569]">Password Strength</span>
                  <span className="text-[#0F172A]">{strengthLabel}</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                  <div
                    className={`h-full transition-all duration-300 ${strengthColor}`}
                    style={{ width: `${(strengthCount / 5) * 100}%` }}
                  />
                </div>
                <ul className="space-y-1 pt-1">
                  {pwChecks.map((c) => (
                    <li
                      key={c.label}
                      className={`flex items-center gap-1.5 text-[11px] ${
                        c.ok ? 'text-emerald-700 font-medium' : 'text-[#64748B]'
                      }`}
                    >
                      <Check className={`h-3 w-3 ${c.ok ? 'opacity-100' : 'opacity-30'}`} />
                      {c.label}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <button
              type="submit"
              disabled={changingPw}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#1D4ED8] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-60"
            >
              {changingPw && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {changingPw ? 'Updating Password...' : 'Change Password'}
            </button>
          </form>
        </div>

        {/* Two-Factor Authentication (2FA) */}
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-[#F1F5F9] pb-3">
            <div className="flex items-center gap-2.5">
              <Smartphone className="h-4 w-4 text-[#1D4ED8]" />
              <div>
                <h3 className="text-[14.5px] font-bold text-[#0F172A]">
                  Two-Factor Authentication (TOTP)
                </h3>
                <p className="text-[11.5px] text-[#64748B]">
                  Google Authenticator &amp; Microsoft Authenticator compatible.
                </p>
              </div>
            </div>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                overview?.twoFactorEnabled
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-slate-200 bg-slate-50 text-slate-600'
              }`}
            >
              {overview?.twoFactorEnabled ? 'Enabled' : 'Disabled'}
            </span>
          </div>

          {overview?.twoFactorEnabled ? (
            <div className="space-y-3">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-emerald-900">
                Your Admin account is protected with TOTP two-factor authentication. Unused recovery codes remaining:{' '}
                <span className="font-bold">{overview?.unusedRecoveryCodesCount ?? 0}</span>.
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setPwConfirmModal({
                      mode: 'regen_recovery',
                      title: 'Regenerate Recovery Codes',
                      desc: 'This invalidates all previous unused recovery codes and issues 8 new single-use codes.',
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 py-2 text-xs font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE]"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  Regenerate Recovery Codes
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPwConfirmModal({
                      mode: 'disable_2fa',
                      title: 'Disable Two-Factor Authentication',
                      desc: 'Enter your Administrator password to disable TOTP 2FA.',
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
                >
                  Disable 2FA
                </button>
              </div>
            </div>
          ) : twoFactorSetup ? (
            <form onSubmit={handleEnable2FA} className="space-y-3.5">
              <div className="flex flex-col sm:flex-row items-center gap-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                <img
                  src={twoFactorSetup.qrCodeDataUrl}
                  alt="2FA QR Code"
                  className="h-36 w-36 rounded-xl border border-[#CBD5E1] bg-white p-1"
                />
                <div className="space-y-1.5 text-xs">
                  <p className="font-semibold text-[#0F172A]">
                    1. Scan QR Code with Authenticator App
                  </p>
                  <p className="text-[#64748B]">Or enter this manual secret key:</p>
                  <p className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 font-mono text-[11px] font-bold text-[#0F172A] break-all">
                    {twoFactorSetup.secret}
                  </p>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-semibold text-[#334155]">
                  2. Enter 6-Digit Verification Code
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  placeholder="000000"
                  value={totpVerifyCode}
                  onChange={(e) => setTotpVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-center font-mono text-sm tracking-widest"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setTwoFactorSetup(null)}
                  className="rounded-xl border border-[#E2E8F0] px-4 py-2 text-xs font-semibold text-[#475569]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={twoFactorBusy || totpVerifyCode.length !== 6}
                  className="flex-1 rounded-xl bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-60"
                >
                  {twoFactorBusy ? 'Verifying...' : 'Verify & Activate 2FA'}
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-[#64748B]">
                Add an extra layer of protection to your Admin portal login using time-based one-time passwords (TOTP) and single-use recovery codes.
              </p>
              <button
                type="button"
                onClick={handleStart2FA}
                disabled={twoFactorBusy}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D4ED8] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-60"
              >
                <Shield className="h-3.5 w-3.5" />
                {twoFactorBusy ? 'Generating...' : 'Enable Two-Factor Authentication'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 3. Active Sessions & Devices */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F5F9] pb-3">
          <div className="flex items-center gap-2.5">
            <MonitorSmartphone className="h-4 w-4 text-[#1D4ED8]" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-[14.5px] font-bold text-[#0F172A]">
                  Active Sessions &amp; Devices ({effectiveActiveTotalCount})
                </h3>
                <span className="rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-2 py-0.5 text-[10.5px] font-semibold text-[#1D4ED8]">
                  Last 12 Hours
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-semibold ${
                    realtimeConnected
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-slate-200 bg-slate-50 text-slate-600'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      realtimeConnected ? 'bg-emerald-500' : 'bg-slate-400'
                    }`}
                  />
                  {realtimeConnected ? 'Live Sync' : 'Polling Sync'}
                </span>
              </div>
              <p className="text-[11.5px] text-[#64748B]">
                Organisation-wide Employee, Manager &amp; Admin sessions · 24h IST clock · Revoked sessions lose API access immediately.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1">
              {(
                [
                  ['ALL', `All Users (${effectiveRoleCounts.ALL})`],
                  ['EMPLOYEE', `Employee (${effectiveRoleCounts.EMPLOYEE})`],
                  ['MANAGER', `Manager (${effectiveRoleCounts.MANAGER})`],
                  ['ADMIN', `Admin (${effectiveRoleCounts.ADMIN})`],
                ] as const
              ).map(([roleKey, label]) => (
                <button
                  key={roleKey}
                  type="button"
                  onClick={() => {
                    setSessionRoleFilter(roleKey);
                    setSessionPage(1);
                  }}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    sessionRoleFilter === roleKey
                      ? 'bg-[#1D4ED8] text-white shadow-2xs'
                      : 'text-[#475569] hover:bg-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {visibleSessions.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setSessionConfirm({
                    mode: 'others',
                    label: 'Sign out from all your other active admin devices?',
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out My Other Devices
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
          <table className="w-full text-left text-[11.5px]">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]">
              <tr>
                <th className="px-3 py-2.5">User Name</th>
                <th className="px-3 py-2.5">Employee ID</th>
                <th className="px-3 py-2.5">Email Address</th>
                <th className="px-3 py-2.5">Role</th>
                <th className="px-3 py-2.5">Device &amp; OS</th>
                <th className="px-3 py-2.5">Browser</th>
                <th className="px-3 py-2.5">IP Address</th>
                <th className="px-3 py-2.5">Login Time</th>
                <th className="px-3 py-2.5">Last Active</th>
                <th className="px-3 py-2.5">Live Status</th>
                <th className="px-3 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {visibleSessions.map((s) => {
                const rel = formatRelativeActivity(s.lastActiveAt, s.status, adjustedNowMs);
                const exactLastActive = formatDateTimeIST24(s.lastActiveAt);
                const exactExpires = formatDateTimeIST24(s.expiresAt);
                const exactRevoked = s.revokedAt ? formatDateTimeIST24(s.revokedAt) : null;
                const exactTooltip = `Last Active: ${exactLastActive}\nExpires: ${exactExpires}${exactRevoked ? `\nRevoked: ${exactRevoked}` : ''}`;
                const isTerminated = s.status === 'REVOKED' || s.status === 'EXPIRED';
                return (
                  <tr
                    key={s.id}
                    className={isTerminated ? 'bg-[#F8FAFC]/60 opacity-75' : 'hover:bg-[#F8FAFC]'}
                  >
                    <td className="px-3 py-2.5 font-semibold text-[#0F172A] whitespace-nowrap">
                      {s.userName || '—'}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11px] text-[#475569] whitespace-nowrap">
                      {s.employeeId || '—'}
                    </td>
                    <td className="px-3 py-2.5 text-[#475569] whitespace-nowrap">
                      {s.email || '—'}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${getRoleBadgeClass(
                          s.role
                        )}`}
                      >
                        {getRoleLabel(s.role)}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 font-medium text-[#0F172A] whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        <Laptop className="h-3.5 w-3.5 text-[#1D4ED8]" />
                        {s.deviceName} ({s.os})
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-[#475569] whitespace-nowrap">{s.browser}</td>
                    <td className="px-3 py-2.5 font-mono whitespace-nowrap">{s.ipAddress}</td>
                    <td className="px-3 py-2.5 text-[#64748B] whitespace-nowrap tabular-nums">
                      {formatDateTimeIST24(s.createdAt)}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <span
                        title={exactTooltip}
                        className="inline-flex items-center gap-1.5 cursor-help"
                      >
                        {rel.isActiveNow ? (
                          <>
                            <span className="relative flex h-2.5 w-2.5">
                              {!shouldReduceMotion && (
                                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                              )}
                              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
                            </span>
                            <span className="font-semibold text-emerald-700">Active now</span>
                          </>
                        ) : rel.isTerminated ? (
                          <span className="text-[#64748B] tabular-nums">{exactLastActive}</span>
                        ) : (
                          <span className="font-medium text-[#334155] tabular-nums">{rel.label}</span>
                        )}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      {rel.isTerminated ? (
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                            s.status === 'REVOKED'
                              ? 'border-red-200 bg-red-50 text-red-700'
                              : 'border-slate-200 bg-slate-100 text-slate-600'
                          }`}
                        >
                          {rel.liveStatusLabel}
                        </span>
                      ) : rel.isOffline ? (
                        <span className="rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                          Offline
                        </span>
                      ) : rel.isInactive ? (
                        <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                          Inactive
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                          Online
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      {s.isCurrent ? (
                        <span className="rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#1D4ED8]">
                          Current Session
                        </span>
                      ) : isTerminated ? (
                        <span className="text-[11px] text-[#94A3B8]">—</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            setSessionConfirm({
                              mode: 'single',
                              sessionId: s.id,
                              label: `Revoke ${getRoleLabel(s.role)} session for ${s.userName} (${s.deviceName} · ${s.ipAddress})?`,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100"
                        >
                          <Trash2 className="h-3 w-3" /> Revoke
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {visibleSessions.length === 0 && (
                <tr>
                  <td colSpan={11} className="px-3 py-6 text-center text-[#64748B]">
                    No active sessions found in the last 12 hours for the selected filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {sessionMeta.totalPages > 1 && (
          <div className="flex items-center justify-between text-xs text-[#64748B]">
            <span>
              Page {sessionMeta.page} of {sessionMeta.totalPages} ({sessionMeta.total} sessions)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={sessionPage <= 1}
                onClick={() => setSessionPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-[#E2E8F0] px-2.5 py-1 disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={sessionPage >= sessionMeta.totalPages}
                onClick={() => setSessionPage((p) => p + 1)}
                className="rounded-lg border border-[#E2E8F0] px-2.5 py-1 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 4. Login Activity */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F5F9] pb-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <Activity className="h-4 w-4 text-[#1D4ED8]" />
            <h3 className="text-[14.5px] font-bold text-[#0F172A]">Login Activity</h3>
            <span className="rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-2 py-0.5 text-[10.5px] font-semibold text-[#1D4ED8]">
              Last 12 Hours
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1">
              {(
                [
                  ['ALL', 'All Users'],
                  ['EMPLOYEE', 'Employee'],
                  ['MANAGER', 'Manager'],
                  ['ADMIN', 'Admin'],
                ] as const
              ).map(([roleKey, label]) => (
                <button
                  key={roleKey}
                  type="button"
                  onClick={() => {
                    setLoginRoleFilter(roleKey);
                    setLoginPage(1);
                  }}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    loginRoleFilter === roleKey
                      ? 'bg-[#1D4ED8] text-white shadow-2xs'
                      : 'text-[#475569] hover:bg-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <select
              value={loginStatus}
              onChange={(e) => {
                setLoginStatus(e.target.value);
                setLoginPage(1);
              }}
              className="rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1 text-[11.5px]"
            >
              <option value="ALL">All Status</option>
              <option value="SUCCESS">Login Successful</option>
              <option value="FAILED">Login Failed</option>
              <option value="LOGGED_OUT">Logged Out</option>
              <option value="SESSION_EXPIRED">Session Expired</option>
              <option value="SESSION_REVOKED">Session Revoked</option>
              <option value="LOCKED">Account Locked</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
          <table className="w-full text-left text-[11.5px]">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]">
              <tr>
                <th className="px-3 py-2">User Name</th>
                <th className="px-3 py-2">Email Address</th>
                <th className="px-3 py-2">Role</th>
                <th className="px-3 py-2">Date &amp; Time</th>
                <th className="px-3 py-2">Device &amp; OS</th>
                <th className="px-3 py-2">Browser</th>
                <th className="px-3 py-2">IP Address</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {visibleLoginItems.map((item: any) => {
                const statusBadge = getLoginStatusDisplay(item.status);
                return (
                  <tr key={item.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-3 py-2 font-semibold text-[#0F172A] whitespace-nowrap">
                      {item.userName || '—'}
                    </td>
                    <td className="px-3 py-2 text-[#475569] whitespace-nowrap">
                      {item.email || '—'}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${getRoleBadgeClass(
                          item.role
                        )}`}
                      >
                        {getRoleLabel(item.role)}
                      </span>
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap text-[#0F172A] font-medium tabular-nums">
                      {formatDateTimeIST24(item.createdAt)}
                    </td>
                    <td className="px-3 py-2 text-[#475569] whitespace-nowrap">
                      {item.deviceName} ({item.os})
                    </td>
                    <td className="px-3 py-2 text-[#475569] whitespace-nowrap">{item.browser}</td>
                    <td className="px-3 py-2 font-mono whitespace-nowrap">{item.ipAddress}</td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusBadge.cls}`}
                      >
                        {statusBadge.label}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-[#64748B]">
                      {item.failureReason || (item.isSuspicious ? 'New IP / Device' : 'Verified')}
                    </td>
                  </tr>
                );
              })}
              {visibleLoginItems.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-3 py-6 text-center text-[#64748B]">
                    No login activity recorded in the last 12 hours.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {loginActivity && loginActivity.totalPages > 1 && (
          <div className="flex items-center justify-between text-xs text-[#64748B]">
            <span>
              Page {loginActivity.page} of {loginActivity.totalPages} ({loginActivity.total} events)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={loginPage <= 1}
                onClick={() => setLoginPage((p) => p - 1)}
                className="rounded-lg border border-[#E2E8F0] px-2.5 py-1 disabled:opacity-50"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={loginPage >= loginActivity.totalPages}
                onClick={() => setLoginPage((p) => p + 1)}
                className="rounded-lg border border-[#E2E8F0] px-2.5 py-1 disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 5. Security Alerts (Full Width) */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F5F9] pb-3">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-[#1D4ED8]" />
            <div>
              <h3 className="text-[14.5px] font-bold text-[#0F172A]">Security Alerts</h3>
              <p className="text-[11.5px] text-[#64748B]">
                Configure in-app and email notifications for critical security events.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={savingAlerts}
            onClick={handleSaveAlerts}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D4ED8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-60"
          >
            {savingAlerts ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            Save Alerts
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {[
            { title: 'New Device Login', inApp: 'SEC_ALERT_NEW_DEVICE_INAPP', email: 'SEC_ALERT_NEW_DEVICE_EMAIL' },
            { title: 'Failed Login Attempts', inApp: 'SEC_ALERT_FAILED_LOGIN_INAPP', email: 'SEC_ALERT_FAILED_LOGIN_EMAIL' },
            { title: 'Password Changed', inApp: 'SEC_ALERT_PASSWORD_CHANGED_INAPP', email: 'SEC_ALERT_PASSWORD_CHANGED_EMAIL' },
            { title: '2FA Enabled / Disabled', inApp: 'SEC_ALERT_2FA_CHANGE_INAPP', email: 'SEC_ALERT_2FA_CHANGE_EMAIL' },
            { title: 'Suspicious Login Activity', inApp: 'SEC_ALERT_SUSPICIOUS_INAPP', email: 'SEC_ALERT_SUSPICIOUS_EMAIL' },
            { title: 'Session Revoked', inApp: 'SEC_ALERT_SESSION_REVOKED_INAPP', email: 'SEC_ALERT_SESSION_REVOKED_EMAIL' },
          ].map((row) => (
            <div
              key={row.title}
              className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/70 px-4 py-3 text-xs"
            >
              <span className="font-semibold text-[#0F172A]">{row.title}</span>
              <div className="flex items-center gap-3.5">
                <label className="inline-flex items-center gap-1.5 text-[#475569]">
                  <input
                    type="checkbox"
                    checked={Boolean(alertPrefs[row.inApp])}
                    onChange={(e) =>
                      setAlertPrefs((p) => ({ ...p, [row.inApp]: e.target.checked }))
                    }
                    className="h-3.5 w-3.5 rounded text-[#1D4ED8]"
                  />
                  In-App
                </label>
                <label className="inline-flex items-center gap-1.5 text-[#475569]">
                  <input
                    type="checkbox"
                    checked={Boolean(alertPrefs[row.email])}
                    onChange={(e) =>
                      setAlertPrefs((p) => ({ ...p, [row.email]: e.target.checked }))
                    }
                    className="h-3.5 w-3.5 rounded text-[#1D4ED8]"
                  />
                  Email
                </label>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Password Confirmation Modal (2FA Disable / Regenerate Recovery) */}
      {pwConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-[15px] font-bold text-[#0F172A]">{pwConfirmModal.title}</h3>
                <p className="mt-1 text-xs text-[#64748B]">{pwConfirmModal.desc}</p>
              </div>
            </div>
            <input
              type="password"
              placeholder="Enter Administrator password"
              value={confirmPwInput}
              onChange={(e) => setConfirmPwInput(e.target.value)}
              className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setPwConfirmModal(null);
                  setConfirmPwInput('');
                }}
                className="rounded-xl border border-[#E2E8F0] px-4 py-2 text-xs font-semibold text-[#475569]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={twoFactorBusy || !confirmPwInput}
                onClick={handleConfirm2FAAction}
                className="rounded-xl bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-60"
              >
                {twoFactorBusy ? 'Verifying...' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Session Revocation Confirmation Modal */}
      {sessionConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xl space-y-4">
            <h3 className="text-[15px] font-bold text-[#0F172A]">Confirm Session Revocation</h3>
            <p className="text-xs text-[#64748B]">{sessionConfirm.label}</p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSessionConfirm(null)}
                className="rounded-xl border border-[#E2E8F0] px-4 py-2 text-xs font-semibold text-[#475569]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={sessionBusy}
                onClick={handleConfirmSessionRevoke}
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {sessionBusy ? 'Revoking...' : 'Revoke Session'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* One-Time 2FA Recovery Codes Modal */}
      {recoveryCodesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xl space-y-4">
            <h3 className="text-[15px] font-bold text-[#0F172A]">
              Save Your Single-Use 2FA Recovery Codes
            </h3>
            <p className="text-xs text-[#64748B]">
              Store these codes securely. Each code can only be used once if you lose access to your authenticator app.
            </p>
            <div className="grid grid-cols-2 gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 font-mono text-xs font-bold text-[#0F172A]">
              {recoveryCodesModal.map((code) => (
                <div key={code} className="rounded-lg bg-white px-2.5 py-1.5 text-center border border-[#E2E8F0]">
                  {code}
                </div>
              ))}
            </div>
            <div className="flex justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(recoveryCodesModal.join('\n'));
                  setCopiedRecovery(true);
                  setTimeout(() => setCopiedRecovery(false), 2000);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 py-2 text-xs font-semibold text-[#1D4ED8]"
              >
                <Copy className="h-3.5 w-3.5" />
                {copiedRecovery ? 'Copied!' : 'Copy Codes'}
              </button>
              <button
                type="button"
                onClick={() => setRecoveryCodesModal(null)}
                className="rounded-xl bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white"
              >
                I Have Saved These Codes
              </button>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}
