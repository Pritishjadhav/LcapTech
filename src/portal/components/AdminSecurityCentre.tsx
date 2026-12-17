import React, { useCallback, useEffect, useState } from 'react';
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

type LoginPeriod = 'today' | '7d' | 'month' | 'all' | 'custom';

function formatRelativeActivity(
  lastActiveISO: string,
  status: string,
  adjustedNowMs: number
): { label: string; isActiveNow: boolean; isInactive: boolean; isTerminated: boolean } {
  if (status === 'REVOKED') {
    return { label: 'Revoked', isActiveNow: false, isInactive: true, isTerminated: true };
  }
  if (status === 'EXPIRED') {
    return { label: 'Expired', isActiveNow: false, isInactive: true, isTerminated: true };
  }

  const lastMs = Date.parse(lastActiveISO);
  if (!Number.isFinite(lastMs)) {
    return { label: 'Unknown', isActiveNow: false, isInactive: true, isTerminated: false };
  }

  const diffSec = Math.max(0, Math.floor((adjustedNowMs - lastMs) / 1000));
  if (diffSec < 20) {
    return { label: 'Active now', isActiveNow: true, isInactive: false, isTerminated: false };
  }
  if (diffSec < 60) {
    return {
      label: `${diffSec} second${diffSec === 1 ? '' : 's'} ago`,
      isActiveNow: false,
      isInactive: false,
      isTerminated: false,
    };
  }
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) {
    return {
      label: `${mins} minute${mins === 1 ? '' : 's'} ago`,
      isActiveNow: false,
      isInactive: mins >= 5,
      isTerminated: false,
    };
  }
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) {
    return {
      label: `${hrs} hour${hrs === 1 ? '' : 's'} ago`,
      isActiveNow: false,
      isInactive: true,
      isTerminated: false,
    };
  }
  const days = Math.floor(hrs / 24);
  return {
    label: `${days} day${days === 1 ? '' : 's'} ago`,
    isActiveNow: false,
    isInactive: true,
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

  // Login Activity filters
  const [loginPeriod, setLoginPeriod] = useState<LoginPeriod>('month');
  const [loginFrom, setLoginFrom] = useState('');
  const [loginTo, setLoginTo] = useState('');
  const [loginStatus, setLoginStatus] = useState('all');
  const [loginPage, setLoginPage] = useState(1);

  // Security Alerts
  const [alertPrefs, setAlertPrefs] = useState<Record<string, boolean>>({});
  const [savingAlerts, setSavingAlerts] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [ov, sess] = await Promise.all([
        apiRequest<any>('/api/admin/security/overview'),
        apiRequest<{ sessions: any[]; serverTime?: string }>('/api/admin/security/sessions'),
      ]);
      setOverview(ov);
      setAlertPrefs(ov.alerts || {});
      setSessions(sess.sessions || []);
      if (sess.serverTime) {
        const srv = Date.parse(sess.serverTime);
        if (Number.isFinite(srv)) setServerOffsetMs(srv - Date.now());
      }
    } catch (err: any) {
      setBannerErr(err?.message || 'Failed to load security overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshSessionsQuietly = useCallback(async () => {
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
    try {
      const sess = await apiRequest<{ sessions: any[]; serverTime?: string }>(
        '/api/admin/security/sessions'
      );
      setSessions(sess.sessions || []);
      if (sess.serverTime) {
        const srv = Date.parse(sess.serverTime);
        if (Number.isFinite(srv)) setServerOffsetMs(srv - Date.now());
      }
    } catch {
      // Non-blocking
    }
  }, []);

  useRealtimeSync(true, (evt) => {
    if (evt.type === 'session.updated') {
      refreshSessionsQuietly();
    }
  });

  // Update relative time strings every second in-memory (zero API calls)
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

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

  const loadLoginActivity = useCallback(async () => {
    if (loginPeriod === 'custom' && (!loginFrom || !loginTo || loginFrom > loginTo)) return;
    try {
      const qs = new URLSearchParams();
      qs.set('period', loginPeriod);
      qs.set('status', loginStatus);
      qs.set('page', String(loginPage));
      qs.set('pageSize', '8');
      if (loginPeriod === 'custom') {
        qs.set('from', loginFrom);
        qs.set('to', loginTo);
      }
      const res = await apiRequest<any>(`/api/admin/security/login-activity?${qs.toString()}`);
      setLoginActivity(res);
    } catch {
      // Non-blocking
    }
  }, [loginPeriod, loginFrom, loginTo, loginStatus, loginPage]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (loginPeriod !== 'custom') {
      loadLoginActivity();
    }
  }, [loginPeriod, loginStatus, loginPage, loadLoginActivity]);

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
          <p className="mt-1 text-[14px] font-bold text-[#0F172A]">
            {overview?.lastSuccessfulLogin?.createdAt
              ? new Date(overview.lastSuccessfulLogin.createdAt).toLocaleString('en-IN')
              : 'Current Session'}
          </p>
          <p className="mt-0.5 text-[11px] text-[#64748B]">
            {overview?.lastSuccessfulLogin
              ? `${overview.lastSuccessfulLogin.deviceName} · ${overview.lastSuccessfulLogin.ipAddress}`
              : '—'}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
          <p className="text-[11px] font-semibold text-[#64748B]">Active Sessions</p>
          <p className="mt-1 text-[16px] font-bold text-[#1D4ED8]">
            {overview?.activeSessionsCount ?? sessions.length} Active
          </p>
          <p className="mt-0.5 text-[11px] text-[#64748B]">Across signed-in browsers &amp; devices</p>
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
          <p className="text-[11px] font-semibold text-[#64748B]">Last Password Change</p>
          <p className="mt-1 text-[14px] font-bold text-[#0F172A]">
            {overview?.lastPasswordChangedAt
              ? new Date(overview.lastPasswordChangedAt).toLocaleString('en-IN')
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
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F5F9] pb-3">
          <div className="flex items-center gap-2.5">
            <MonitorSmartphone className="h-4 w-4 text-[#1D4ED8]" />
            <div>
              <h3 className="text-[14.5px] font-bold text-[#0F172A]">
                Active Sessions &amp; Devices (
                {sessions.filter((s) => s.status !== 'REVOKED' && s.status !== 'EXPIRED').length})
              </h3>
              <p className="text-[11.5px] text-[#64748B]">
                Live activity updates every second · Revoked sessions lose API access immediately.
              </p>
            </div>
          </div>
          {sessions.filter((s) => s.status !== 'REVOKED' && s.status !== 'EXPIRED').length > 1 && (
            <button
              type="button"
              onClick={() =>
                setSessionConfirm({
                  mode: 'others',
                  label: 'Sign out from all other active devices?',
                })
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out All Other Devices
            </button>
          )}
        </div>

        <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
          <table className="w-full text-left text-[11.5px]">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]">
              <tr>
                <th className="px-3 py-2.5">Device &amp; OS</th>
                <th className="px-3 py-2.5">Browser</th>
                <th className="px-3 py-2.5">IP Address</th>
                <th className="px-3 py-2.5">Login Time</th>
                <th className="px-3 py-2.5">Last Active</th>
                <th className="px-3 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {sessions.map((s) => {
                const rel = formatRelativeActivity(s.lastActiveAt, s.status, nowMs + serverOffsetMs);
                const exactTooltip = `Exact last active: ${new Date(s.lastActiveAt).toLocaleString('en-IN')}`;
                const isTerminated = s.status === 'REVOKED' || s.status === 'EXPIRED';
                return (
                  <tr
                    key={s.id}
                    className={isTerminated ? 'bg-[#F8FAFC]/60 opacity-75' : 'hover:bg-[#F8FAFC]'}
                  >
                    <td className="px-3 py-2.5 font-semibold text-[#0F172A]">
                      <span className="inline-flex items-center gap-1.5">
                        <Laptop className="h-3.5 w-3.5 text-[#1D4ED8]" />
                        {s.deviceName} ({s.os})
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-[#475569]">{s.browser}</td>
                    <td className="px-3 py-2.5 font-mono">{s.ipAddress}</td>
                    <td className="px-3 py-2.5 text-[#64748B] whitespace-nowrap">
                      {new Date(s.createdAt).toLocaleString('en-IN')}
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
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10.5px] font-semibold ${
                              s.status === 'REVOKED'
                                ? 'border-red-200 bg-red-50 text-red-700'
                                : 'border-slate-200 bg-slate-100 text-slate-600'
                            }`}
                          >
                            {rel.label}
                          </span>
                        ) : (
                          <>
                            <span
                              className={`h-2 w-2 rounded-full ${
                                rel.isInactive ? 'bg-slate-400' : 'bg-amber-400'
                              }`}
                            />
                            <span className="font-medium text-[#334155] tabular-nums">
                              {rel.label}
                            </span>
                            {rel.isInactive && (
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                                Inactive
                              </span>
                            )}
                          </>
                        )}
                      </span>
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
                              label: `Revoke session on ${s.deviceName} (${s.ipAddress})?`,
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
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. Login Activity */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F5F9] pb-3">
          <div className="flex items-center gap-2.5">
            <Activity className="h-4 w-4 text-[#1D4ED8]" />
            <h3 className="text-[14.5px] font-bold text-[#0F172A]">Login Activity</h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ['today', 'Today'],
                ['7d', 'Last 7 Days'],
                ['month', 'This Month'],
                ['all', 'All Time'],
                ['custom', 'Custom Range'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setLoginPeriod(k);
                  setLoginPage(1);
                }}
                className={`rounded-lg px-2.5 py-1 text-[11.5px] font-semibold ${
                  loginPeriod === k
                    ? 'bg-[#1D4ED8] text-white'
                    : 'bg-[#F8FAFC] text-[#475569] hover:bg-[#EFF6FF]'
                }`}
              >
                {label}
              </button>
            ))}
            <select
              value={loginStatus}
              onChange={(e) => {
                setLoginStatus(e.target.value);
                setLoginPage(1);
              }}
              className="rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1 text-[11.5px]"
            >
              <option value="all">All Status</option>
              <option value="SUCCESS">Success</option>
              <option value="FAILED">Failed</option>
              <option value="LOCKED">Locked</option>
            </select>
          </div>
        </div>

        {loginPeriod === 'custom' && (
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={loginFrom}
              onChange={(e) => setLoginFrom(e.target.value)}
              className="rounded-lg border border-[#CBD5E1] px-2.5 py-1 text-xs"
            />
            <input
              type="date"
              value={loginTo}
              onChange={(e) => setLoginTo(e.target.value)}
              className="rounded-lg border border-[#CBD5E1] px-2.5 py-1 text-xs"
            />
            <button
              type="button"
              onClick={loadLoginActivity}
              className="rounded-lg bg-[#1D4ED8] px-3 py-1 text-xs font-semibold text-white"
            >
              Apply
            </button>
          </div>
        )}

        <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
          <table className="w-full text-left text-[11.5px]">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]">
              <tr>
                <th className="px-3 py-2">Date &amp; Time</th>
                <th className="px-3 py-2">Device &amp; Browser</th>
                <th className="px-3 py-2">IP Address</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {(loginActivity?.items || []).map((item: any) => (
                <tr key={item.id}>
                  <td className="px-3 py-2 whitespace-nowrap text-[#0F172A] font-medium">
                    {new Date(item.createdAt).toLocaleString('en-IN')}
                  </td>
                  <td className="px-3 py-2 text-[#475569]">
                    {item.deviceName} · {item.browser} ({item.os})
                  </td>
                  <td className="px-3 py-2 font-mono">{item.ipAddress}</td>
                  <td className="px-3 py-2">
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                        item.status === 'SUCCESS'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : 'border-red-200 bg-red-50 text-red-700'
                      }`}
                    >
                      {item.status}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-[#64748B]">
                    {item.failureReason || (item.isSuspicious ? 'New IP / Device' : 'Verified')}
                  </td>
                </tr>
              ))}
              {(!loginActivity?.items || loginActivity.items.length === 0) && (
                <tr>
                  <td colSpan={5} className="px-3 py-6 text-center text-[#64748B]">
                    No login activity recorded for this period.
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
