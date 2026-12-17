import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Clock,
  Info,
  Loader2,
  Lock,
  Mail,
  RefreshCw,
  Search,
  Send,
  Shield,
  Sliders,
  Unlock,
  Users,
  X,
} from 'lucide-react';
import { apiRequest } from '../api/client';

interface AdminEmailOtpControlCentreProps {
  getVal: (key: string, fallback?: string) => string;
  getBool: (key: string, fallback?: boolean) => boolean;
  setVal: (key: string, value: string) => void;
  environment: any;
  onRefreshSettings: () => Promise<void>;
}

type AnalyticsPeriod =
  | 'today'
  | 'yesterday'
  | 'week'
  | 'month'
  | 'prev_month'
  | 'year'
  | 'all'
  | 'custom';

function MiniToggle({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  hint?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-[12.5px] font-semibold text-[#0F172A]">{label}</p>
        {hint && <p className="text-[11px] text-[#64748B]">{hint}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-5 w-9.5 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 ${
          checked ? 'bg-[#1D4ED8]' : 'bg-[#CBD5E1]'
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform duration-200 ${
            checked ? 'translate-x-5' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
}

export function AdminEmailOtpControlCentre({
  getVal,
  getBool,
  setVal,
  environment,
  onRefreshSettings,
}: AdminEmailOtpControlCentreProps) {
  // Analytics state
  const [period, setPeriod] = useState<AnalyticsPeriod>('month');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [empSearch, setEmpSearch] = useState('');
  const [analytics, setAnalytics] = useState<any>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(true);
  const [analyticsErr, setAnalyticsErr] = useState('');

  // Test email state
  const [testRecipient, setTestRecipient] = useState('');
  const [sendingTest, setSendingTest] = useState(false);
  const [testMsg, setTestMsg] = useState('');
  const [testErr, setTestErr] = useState('');

  // Employee policy edit modal
  const [editEmp, setEditEmp] = useState<any>(null);
  const [empPolicyForm, setEmpPolicyForm] = useState({
    customHourlyLimitEnabled: false,
    customHourlyLimit: '5',
    customDailyLimitEnabled: false,
    customDailyLimit: '15',
    customMonthlyLimitEnabled: false,
    customMonthlyLimit: '50',
  });
  const [savingEmpPolicy, setSavingEmpPolicy] = useState(false);
  const [empActionMsg, setEmpActionMsg] = useState('');

  const loadAnalytics = useCallback(async () => {
    if (period === 'custom' && (!customFrom || !customTo || customFrom > customTo)) {
      return;
    }
    setAnalyticsLoading(true);
    setAnalyticsErr('');
    try {
      const qs = new URLSearchParams();
      qs.set('period', period);
      if (period === 'custom') {
        qs.set('from', customFrom);
        qs.set('to', customTo);
      }
      if (empSearch.trim()) {
        qs.set('search', empSearch.trim());
      }
      const res = await apiRequest<any>(`/api/admin/settings/otp-analytics?${qs.toString()}`);
      setAnalytics(res);
    } catch (err: any) {
      setAnalyticsErr(err?.message || 'Failed to load OTP analytics.');
    } finally {
      setAnalyticsLoading(false);
    }
  }, [period, customFrom, customTo, empSearch]);

  useEffect(() => {
    if (period !== 'custom') {
      loadAnalytics();
    }
  }, [period, loadAnalytics]);

  const handleSendTestEmail = async () => {
    setSendingTest(true);
    setTestMsg('');
    setTestErr('');
    try {
      const res = await apiRequest<any>('/api/admin/settings/test-email', {
        method: 'POST',
        body: testRecipient.trim() ? { recipient: testRecipient.trim() } : {},
      });
      setTestMsg(res?.message || 'Test email accepted by provider.');
      await onRefreshSettings();
    } catch (err: any) {
      setTestErr(err?.message || 'Failed to send test email.');
      await onRefreshSettings();
    } finally {
      setSendingTest(false);
    }
  };

  const openEmpPolicyModal = (emp: any) => {
    setEditEmp(emp);
    setEmpPolicyForm({
      customHourlyLimitEnabled: Boolean(emp.policy?.customHourlyLimitEnabled),
      customHourlyLimit: String(emp.policy?.customHourlyLimit || 5),
      customDailyLimitEnabled: Boolean(emp.policy?.customDailyLimitEnabled),
      customDailyLimit: String(emp.policy?.customDailyLimit || 15),
      customMonthlyLimitEnabled: Boolean(emp.policy?.customMonthlyLimitEnabled),
      customMonthlyLimit: String(emp.policy?.customMonthlyLimit || 50),
    });
  };

  const handleSaveEmpPolicy = async () => {
    if (!editEmp) return;
    setSavingEmpPolicy(true);
    setEmpActionMsg('');
    try {
      const res = await apiRequest<{ message: string }>(
        `/api/admin/settings/otp-employee/${editEmp.employeeId}`,
        {
          method: 'PUT',
          body: {
            customHourlyLimitEnabled: empPolicyForm.customHourlyLimitEnabled,
            customHourlyLimit: empPolicyForm.customHourlyLimitEnabled
              ? Number(empPolicyForm.customHourlyLimit)
              : null,
            customDailyLimitEnabled: empPolicyForm.customDailyLimitEnabled,
            customDailyLimit: empPolicyForm.customDailyLimitEnabled
              ? Number(empPolicyForm.customDailyLimit)
              : null,
            customMonthlyLimitEnabled: empPolicyForm.customMonthlyLimitEnabled,
            customMonthlyLimit: empPolicyForm.customMonthlyLimitEnabled
              ? Number(empPolicyForm.customMonthlyLimit)
              : null,
          },
        }
      );
      setEmpActionMsg(res.message);
      setEditEmp(null);
      await loadAnalytics();
    } catch (err: any) {
      setAnalyticsErr(err?.message || 'Failed to update employee OTP policy.');
    } finally {
      setSavingEmpPolicy(false);
    }
  };

  const handleClearLockout = async (emp: any) => {
    if (!window.confirm(`Clear temporary OTP lockout for ${emp.fullName} (${emp.email})?`)) {
      return;
    }
    setEmpActionMsg('');
    try {
      const res = await apiRequest<{ message: string }>(
        `/api/admin/settings/otp-employee/${emp.employeeId}`,
        {
          method: 'PUT',
          body: { clearLockout: true },
        }
      );
      setEmpActionMsg(res.message);
      await loadAnalytics();
    } catch (err: any) {
      setAnalyticsErr(err?.message || 'Failed to clear lockout.');
    }
  };

  const stats = analytics?.stats;
  const authorizedDomains: string[] = environment?.authorizedSenderDomains || ['lcaptech.com', 'resend.dev'];

  return (
    <div className="space-y-6">
      {/* 1. Infrastructure Status & Editable Operational Config */}
      <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-[#1D4ED8]" />
            <span className="text-[13.5px] font-bold text-[#0F172A]">
              Email &amp; OTP Operational Configuration
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#1D4ED8]">
              Provider: {(environment?.emailProvider || 'resend').toUpperCase()}
            </span>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                environment?.emailConfigured
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-amber-200 bg-amber-50 text-amber-700'
              }`}
            >
              {environment?.emailConfigured ? 'Resend API Ready' : 'Resend Key Pending'}
            </span>
          </div>
        </div>

        <p className="text-[11.5px] text-[#64748B]">
          Operational OTP policies below take effect immediately on save without server restarts. Secrets (Resend API Key, OTP HMAC Secret, JWT Secret) remain strictly protected in Railway environment variables.
        </p>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5">
          <MiniToggle
            label="Enable Password Recovery (Email OTP)"
            hint="Controls whether Forgot Password OTP recovery is active across Employee, Manager & Admin portals."
            checked={getBool('EMAIL_PASSWORD_RESET_ENABLED', true)}
            onChange={(next) => setVal('EMAIL_PASSWORD_RESET_ENABLED', String(next))}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-[12px] font-semibold text-[#334155]">
              Verified Sender Email Address
            </label>
            <input
              type="text"
              value={getVal('EMAIL_SENDER_ADDRESS', environment?.emailFrom || '')}
              onChange={(e) => setVal('EMAIL_SENDER_ADDRESS', e.target.value)}
              placeholder="LCAPTECH Portal <no-reply@lcaptech.com>"
              className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-[13px]"
            />
            <p className="mt-1 text-[11px] text-[#64748B]">
              Authorized verified domains: <span className="font-semibold">{authorizedDomains.join(', ')}</span>
            </p>
          </div>

          <div>
            <label className="mb-1 block text-[12px] font-semibold text-[#334155]">
              OTP Expiration Duration
            </label>
            <div className="flex gap-2">
              <input
                type="number"
                min="1"
                max="3600"
                value={getVal('OTP_EXPIRY_VALUE', '5')}
                onChange={(e) => setVal('OTP_EXPIRY_VALUE', e.target.value)}
                className="w-28 rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-[13px]"
              />
              <select
                value={getVal('OTP_EXPIRY_UNIT', 'minutes')}
                onChange={(e) => setVal('OTP_EXPIRY_UNIT', e.target.value)}
                className="flex-1 rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-[13px]"
              >
                <option value="minutes">Minutes</option>
                <option value="seconds">Seconds</option>
              </select>
            </div>
            <p className="mt-1 text-[10.5px] text-[#64748B]">
              Applies to newly issued OTPs; already-issued OTPs keep their original expiration.
            </p>
          </div>

          <div>
            <label className="mb-1 block text-[12px] font-semibold text-[#334155]">
              OTP Resend Cooldown
            </label>
            <div className="flex gap-2">
              <input
                type="number"
                min="10"
                max="3600"
                value={getVal('OTP_RESEND_COOLDOWN_VALUE', '60')}
                onChange={(e) => setVal('OTP_RESEND_COOLDOWN_VALUE', e.target.value)}
                className="w-28 rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-[13px]"
              />
              <select
                value={getVal('OTP_RESEND_COOLDOWN_UNIT', 'seconds')}
                onChange={(e) => setVal('OTP_RESEND_COOLDOWN_UNIT', e.target.value)}
                className="flex-1 rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-[13px]"
              >
                <option value="seconds">Seconds</option>
                <option value="minutes">Minutes</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[12px] font-semibold text-[#334155]">
              Max Verification Attempts Per OTP (1–10)
            </label>
            <input
              type="number"
              min="1"
              max="10"
              value={getVal('OTP_MAX_ATTEMPTS_PER_CODE', '5')}
              onChange={(e) => setVal('OTP_MAX_ATTEMPTS_PER_CODE', e.target.value)}
              className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-[13px]"
            />
          </div>

          <div>
            <label className="mb-1 block text-[12px] font-semibold text-[#334155]">
              Temporary Verification Lockout Duration (Minutes)
            </label>
            <input
              type="number"
              min="1"
              max="1440"
              value={getVal('OTP_LOCKOUT_DURATION_MINUTES', '15')}
              onChange={(e) => setVal('OTP_LOCKOUT_DURATION_MINUTES', e.target.value)}
              className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-[13px]"
            />
          </div>
        </div>
      </div>

      {/* 2. Custom OTP Limits */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F5F9] pb-3">
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-[#1D4ED8]" />
            <h4 className="text-[13.5px] font-bold text-[#0F172A]">
              Custom OTP Request &amp; Failed Verification Limits
            </h4>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#1D4ED8]">
            <Lock className="h-3 w-3" /> Mandatory 15-min abuse guard always active
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {[
            { label: 'Max OTP Requests Per Hour', toggleKey: 'OTP_LIMIT_HOURLY_ENABLED', valKey: 'OTP_LIMIT_HOURLY', def: '10' },
            { label: 'Max OTP Requests Per Day', toggleKey: 'OTP_LIMIT_DAILY_ENABLED', valKey: 'OTP_LIMIT_DAILY', def: '25' },
            { label: 'Max OTP Requests Per Week', toggleKey: 'OTP_LIMIT_WEEKLY_ENABLED', valKey: 'OTP_LIMIT_WEEKLY', def: '50' },
            { label: 'Max OTP Requests Per Month', toggleKey: 'OTP_LIMIT_MONTHLY_ENABLED', valKey: 'OTP_LIMIT_MONTHLY', def: '100' },
            { label: 'Max OTP Requests Per Year', toggleKey: 'OTP_LIMIT_YEARLY_ENABLED', valKey: 'OTP_LIMIT_YEARLY', def: '500' },
            { label: 'Max OTP Requests (All Time)', toggleKey: 'OTP_LIMIT_ALL_TIME_ENABLED', valKey: 'OTP_LIMIT_ALL_TIME', def: '1000' },
            { label: 'Max Failed Attempts Per Day', toggleKey: 'OTP_FAIL_DAILY_ENABLED', valKey: 'OTP_FAIL_DAILY', def: '10' },
            { label: 'Max Failed Attempts Per Month', toggleKey: 'OTP_FAIL_MONTHLY_ENABLED', valKey: 'OTP_FAIL_MONTHLY', def: '50' },
            { label: 'Max Failed Attempts (All Time)', toggleKey: 'OTP_FAIL_ALL_TIME_ENABLED', valKey: 'OTP_FAIL_ALL_TIME', def: '200' },
          ].map((lim) => {
            const enabled = getBool(lim.toggleKey, false);
            return (
              <div
                key={lim.toggleKey}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/70 p-3 space-y-2"
              >
                <MiniToggle
                  label={lim.label}
                  checked={enabled}
                  onChange={(next) => setVal(lim.toggleKey, String(next))}
                />
                {enabled ? (
                  <input
                    type="number"
                    min="1"
                    max="1000000"
                    value={getVal(lim.valKey, lim.def)}
                    onChange={(e) => setVal(lim.valKey, e.target.value)}
                    className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs font-semibold"
                  />
                ) : (
                  <p className="text-[11px] font-medium text-[#64748B] italic">No additional limit</p>
                )}
              </div>
            );
          })}
        </div>

        {/* Custom Duration Limit */}
        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/70 p-3.5 space-y-2.5">
          <MiniToggle
            label="Custom Duration OTP Limit"
            hint="Enforce a rolling limit over a custom number of minutes, hours, days, weeks, or months."
            checked={getBool('OTP_LIMIT_CUSTOM_DURATION_ENABLED', false)}
            onChange={(next) => setVal('OTP_LIMIT_CUSTOM_DURATION_ENABLED', String(next))}
          />
          {getBool('OTP_LIMIT_CUSTOM_DURATION_ENABLED', false) ? (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 pt-1">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#64748B]">Max Requests</label>
                <input
                  type="number"
                  min="1"
                  value={getVal('OTP_LIMIT_CUSTOM_DURATION_MAX', '20')}
                  onChange={(e) => setVal('OTP_LIMIT_CUSTOM_DURATION_MAX', e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#64748B]">Window Value</label>
                <input
                  type="number"
                  min="1"
                  value={getVal('OTP_LIMIT_CUSTOM_DURATION_VALUE', '12')}
                  onChange={(e) => setVal('OTP_LIMIT_CUSTOM_DURATION_VALUE', e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#64748B]">Unit</label>
                <select
                  value={getVal('OTP_LIMIT_CUSTOM_DURATION_UNIT', 'hours')}
                  onChange={(e) => setVal('OTP_LIMIT_CUSTOM_DURATION_UNIT', e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="minutes">Minutes</option>
                  <option value="hours">Hours</option>
                  <option value="days">Days</option>
                  <option value="weeks">Weeks</option>
                  <option value="months">Months</option>
                </select>
              </div>
            </div>
          ) : (
            <p className="text-[11px] font-medium text-[#64748B] italic">No additional limit</p>
          )}
        </div>

        {/* Custom Date Range Limit */}
        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/70 p-3.5 space-y-2.5">
          <MiniToggle
            label="Custom Date Range OTP Limit"
            hint="Enforce a maximum OTP request cap within a specific Start Date and End Date."
            checked={getBool('OTP_LIMIT_CUSTOM_RANGE_ENABLED', false)}
            onChange={(next) => setVal('OTP_LIMIT_CUSTOM_RANGE_ENABLED', String(next))}
          />
          {getBool('OTP_LIMIT_CUSTOM_RANGE_ENABLED', false) ? (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 pt-1">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#64748B]">Max Requests</label>
                <input
                  type="number"
                  min="1"
                  value={getVal('OTP_LIMIT_CUSTOM_RANGE_MAX', '50')}
                  onChange={(e) => setVal('OTP_LIMIT_CUSTOM_RANGE_MAX', e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#64748B]">Start Date</label>
                <input
                  type="date"
                  value={getVal('OTP_LIMIT_CUSTOM_RANGE_START', '')}
                  onChange={(e) => setVal('OTP_LIMIT_CUSTOM_RANGE_START', e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#64748B]">End Date</label>
                <input
                  type="date"
                  value={getVal('OTP_LIMIT_CUSTOM_RANGE_END', '')}
                  onChange={(e) => setVal('OTP_LIMIT_CUSTOM_RANGE_END', e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>
          ) : (
            <p className="text-[11px] font-medium text-[#64748B] italic">No additional limit</p>
          )}
        </div>
      </div>

      {/* 3. OTP Usage & Analytics */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F5F9] pb-3">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-[#1D4ED8]" />
            <div>
              <h4 className="text-[13.5px] font-bold text-[#0F172A]">OTP Usage &amp; Analytics</h4>
              <p className="text-[11px] text-[#64748B]">
                Live PostgreSQL telemetry (Asia/Kolkata) · Period: {analytics?.period?.from || '—'} to{' '}
                {analytics?.period?.to || '—'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={loadAnalytics}
            disabled={analyticsLoading}
            className="inline-flex items-center gap-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#334155] hover:bg-[#EFF6FF]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${analyticsLoading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ['today', 'Today'],
              ['yesterday', 'Yesterday'],
              ['week', 'This Week'],
              ['month', 'This Month'],
              ['prev_month', 'Last Month'],
              ['year', 'This Year'],
              ['all', 'All Time'],
              ['custom', 'Custom Date Range'],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setPeriod(k)}
              className={`rounded-lg px-2.5 py-1 text-[11.5px] font-semibold transition-colors ${
                period === k
                  ? 'bg-[#1D4ED8] text-white'
                  : 'bg-[#F8FAFC] text-[#475569] hover:bg-[#EFF6FF]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {period === 'custom' && (
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={customFrom}
              onChange={(e) => setCustomFrom(e.target.value)}
              className="rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs"
            />
            <input
              type="date"
              value={customTo}
              onChange={(e) => setCustomTo(e.target.value)}
              className="rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={loadAnalytics}
              className="rounded-lg bg-[#1D4ED8] px-3 py-1.5 text-xs font-semibold text-white"
            >
              Apply
            </button>
          </div>
        )}

        {analyticsErr && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {analyticsErr}
          </div>
        )}

        {stats && (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
            {[
              { label: 'OTP Requests Today', val: stats.requestsToday },
              { label: 'OTP Requests This Week', val: stats.requestsThisWeek },
              { label: 'OTP Requests This Month', val: stats.requestsThisMonth },
              { label: 'Total OTP Requests (All Time)', val: stats.requestsAllTime },
              { label: 'Successfully Sent Emails', val: stats.sentEmails, tone: 'text-emerald-700' },
              { label: 'Successfully Verified OTPs', val: stats.verifiedOtps, tone: 'text-[#1D4ED8]' },
              { label: 'Failed Verification Attempts', val: stats.failedAttempts, tone: 'text-amber-700' },
              { label: 'Expired OTPs', val: stats.expiredOtps },
              { label: 'Blocked OTP Requests', val: stats.blockedRequests, tone: 'text-red-600' },
              { label: 'Failed Email Deliveries', val: stats.failedEmailDeliveries, tone: 'text-red-600' },
              { label: 'Remaining Allowance', val: stats.remainingAllowance },
              { label: 'Resend Account Quota', val: stats.resendQuota || 'Unavailable' },
            ].map((c) => (
              <div
                key={c.label}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/80 px-3 py-2.5"
              >
                <p className="text-[10.5px] font-medium text-[#64748B]">{c.label}</p>
                <p className={`mt-1 text-[16px] font-bold ${c.tone || 'text-[#0F172A]'}`}>{c.val}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 4. Employee-Specific OTP Management */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[#1D4ED8]" />
            <h4 className="text-[13.5px] font-bold text-[#0F172A]">Employee-Specific OTP Management</h4>
          </div>
          <div className="relative min-w-[200px]">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
            <input
              type="text"
              placeholder="Search employee or email..."
              value={empSearch}
              onChange={(e) => setEmpSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && loadAnalytics()}
              className="w-full rounded-xl border border-[#E2E8F0] pl-8 pr-3 py-1.5 text-xs"
            />
          </div>
        </div>

        {empActionMsg && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">
            {empActionMsg}
          </div>
        )}

        <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
          <table className="w-full text-left text-[11.5px]">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]">
              <tr>
                <th className="px-3 py-2">Employee</th>
                <th className="px-3 py-2">Email</th>
                <th className="px-3 py-2">Requests</th>
                <th className="px-3 py-2">Verified / Failed</th>
                <th className="px-3 py-2">Last Request</th>
                <th className="px-3 py-2">Status / Lockout</th>
                <th className="px-3 py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {(analytics?.employees || []).map((emp: any) => (
                <tr key={emp.employeeId} className="hover:bg-[#F8FAFC]">
                  <td className="px-3 py-2 font-semibold text-[#0F172A] whitespace-nowrap">
                    {emp.fullName}
                    <span className="ml-1.5 text-[10px] font-mono text-[#64748B]">{emp.employeeCode}</span>
                  </td>
                  <td className="px-3 py-2 text-[#475569]">{emp.email}</td>
                  <td className="px-3 py-2 tabular-nums font-semibold">{emp.totalOtpRequests}</td>
                  <td className="px-3 py-2 tabular-nums">
                    <span className="text-emerald-700 font-semibold">{emp.successfulVerifications}</span> /{' '}
                    <span className="text-red-600 font-semibold">{emp.failedVerificationAttempts}</span>
                  </td>
                  <td className="px-3 py-2 text-[#64748B] whitespace-nowrap">
                    {emp.lastOtpRequestAt ? new Date(emp.lastOtpRequestAt).toLocaleString('en-IN') : '—'}
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    {emp.lockedUntil ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-semibold text-red-700">
                        <Shield className="h-3 w-3" /> Locked
                      </span>
                    ) : (
                      <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                        {emp.verificationStatus.replace(/_/g, ' ')}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right whitespace-nowrap space-x-1.5">
                    <button
                      type="button"
                      onClick={() => openEmpPolicyModal(emp)}
                      className="rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-1 text-[11px] font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE]"
                    >
                      Limits
                    </button>
                    {emp.lockedUntil && (
                      <button
                        type="button"
                        onClick={() => handleClearLockout(emp)}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                      >
                        <Unlock className="h-3 w-3" /> Unlock
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {(!analytics?.employees || analytics.employees.length === 0) && (
                <tr>
                  <td colSpan={7} className="px-3 py-6 text-center text-[#64748B]">
                    No employee OTP records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 5. Email Delivery Testing */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-[13.5px] font-bold text-[#0F172A]">Email Delivery Testing</h4>
          <span className="inline-flex items-center gap-1 text-[11px] text-[#64748B]">
            <Info className="h-3.5 w-3.5 text-[#1D4ED8]" /> Rate limited (max 5 tests / 10 min)
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            type="email"
            placeholder="Recipient email (defaults to your Admin email)"
            value={testRecipient}
            onChange={(e) => setTestRecipient(e.target.value)}
            className="flex-1 min-w-[220px] rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
          />
          <button
            type="button"
            onClick={handleSendTestEmail}
            disabled={sendingTest}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-60"
          >
            {sendingTest ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
            {sendingTest ? 'Sending...' : 'Send Test Email'}
          </button>
        </div>

        {testMsg && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{testMsg}</span>
          </div>
        )}
        {testErr && (
          <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{testErr}</span>
          </div>
        )}

        {environment?.lastTestEmail && (
          <div
            className={`rounded-xl border px-3.5 py-2.5 text-xs space-y-1 ${
              environment.lastTestEmail.status === 'SUCCESS'
                ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
                : 'border-red-200 bg-red-50/70 text-red-800'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
              <span>
                Provider Status: {environment.lastTestEmail.providerStatus || environment.lastTestEmail.status}
              </span>
              <span className="inline-flex items-center gap-1 font-normal text-[11px]">
                <Clock className="h-3 w-3" />
                {new Date(environment.lastTestEmail.testedAt).toLocaleString('en-IN')}
              </span>
            </div>
            <p className="text-[11px]">
              To: {environment.lastTestEmail.recipient}
              {environment.lastTestEmail.messageId && ` · Message ID: ${environment.lastTestEmail.messageId}`}
            </p>
            {environment.lastTestEmail.deliveryNote && (
              <p className="text-[11px] opacity-90">{environment.lastTestEmail.deliveryNote}</p>
            )}
            {environment.lastTestEmail.error && (
              <p className="text-[11px] font-medium">{environment.lastTestEmail.error}</p>
            )}
          </div>
        )}
      </div>

      {/* Employee Custom OTP Limit Modal */}
      {editEmp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-3">
              <div>
                <h4 className="text-[14.5px] font-bold text-[#0F172A]">
                  Employee OTP Limits — {editEmp.fullName}
                </h4>
                <p className="text-[11.5px] text-[#64748B]">{editEmp.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditEmp(null)}
                className="rounded-lg p-1 text-[#64748B] hover:bg-[#F1F5F9]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2">
                <MiniToggle
                  label="Custom Hourly Limit"
                  checked={empPolicyForm.customHourlyLimitEnabled}
                  onChange={(next) =>
                    setEmpPolicyForm((p) => ({ ...p, customHourlyLimitEnabled: next }))
                  }
                />
                {empPolicyForm.customHourlyLimitEnabled && (
                  <input
                    type="number"
                    min="1"
                    max="1000"
                    value={empPolicyForm.customHourlyLimit}
                    onChange={(e) =>
                      setEmpPolicyForm((p) => ({ ...p, customHourlyLimit: e.target.value }))
                    }
                    className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs"
                  />
                )}
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2">
                <MiniToggle
                  label="Custom Daily Limit"
                  checked={empPolicyForm.customDailyLimitEnabled}
                  onChange={(next) =>
                    setEmpPolicyForm((p) => ({ ...p, customDailyLimitEnabled: next }))
                  }
                />
                {empPolicyForm.customDailyLimitEnabled && (
                  <input
                    type="number"
                    min="1"
                    max="1000"
                    value={empPolicyForm.customDailyLimit}
                    onChange={(e) =>
                      setEmpPolicyForm((p) => ({ ...p, customDailyLimit: e.target.value }))
                    }
                    className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs"
                  />
                )}
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2">
                <MiniToggle
                  label="Custom Monthly Limit"
                  checked={empPolicyForm.customMonthlyLimitEnabled}
                  onChange={(next) =>
                    setEmpPolicyForm((p) => ({ ...p, customMonthlyLimitEnabled: next }))
                  }
                />
                {empPolicyForm.customMonthlyLimitEnabled && (
                  <input
                    type="number"
                    min="1"
                    max="10000"
                    value={empPolicyForm.customMonthlyLimit}
                    onChange={(e) =>
                      setEmpPolicyForm((p) => ({ ...p, customMonthlyLimit: e.target.value }))
                    }
                    className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs"
                  />
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditEmp(null)}
                className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#475569]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingEmpPolicy}
                onClick={handleSaveEmpPolicy}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-60"
              >
                {savingEmpPolicy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Save Employee Limits
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
