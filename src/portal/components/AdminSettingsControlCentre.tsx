import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  Bell,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Database,
  History,
  Image as ImageIcon,
  IndianRupee,
  Loader2,
  Lock,
  Mail,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  Shield,
  ShieldAlert,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { apiRequest } from '../api/client';

type SettingsCategoryId =
  | 'organisation'
  | 'employees'
  | 'work'
  | 'leave'
  | 'payroll'
  | 'email_otp'
  | 'notifications'
  | 'security'
  | 'data_reports';

const CATEGORIES: Array<{
  id: SettingsCategoryId;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'organisation',
    label: 'General Organisation',
    description: 'Company identity, logo, timezone & fiscal year',
    icon: Building2,
  },
  {
    id: 'employees',
    label: 'Employee Management',
    description: 'Registration, approval, ID format & profile access',
    icon: Users,
  },
  {
    id: 'work',
    label: 'Work & Attendance',
    description: 'Working hours, weekly holidays & work-log rules',
    icon: Clock,
  },
  {
    id: 'leave',
    label: 'Leave Policy',
    description: 'Allowances, carry-forward & holiday calendar',
    icon: Calendar,
  },
  {
    id: 'payroll',
    label: 'Payroll & Billing',
    description: 'Salary defaults, payslip branding & receipt format',
    icon: IndianRupee,
  },
  {
    id: 'email_otp',
    label: 'Email & OTP',
    description: 'Resend delivery status, OTP rules & test email',
    icon: Mail,
  },
  {
    id: 'notifications',
    label: 'Notifications',
    description: 'In-app & email alerts across portal events',
    icon: Bell,
  },
  {
    id: 'security',
    label: 'Security & Sessions',
    description: 'Password policy, lockout, active sessions & audit',
    icon: Shield,
  },
  {
    id: 'data_reports',
    label: 'Data & Reports',
    description: 'Export defaults, formatting & change history',
    icon: Database,
  },
];

const SENSITIVE_SECURITY_KEYS = new Set([
  'SESSION_TTL_HOURS',
  'SECURITY_PASSWORD_MIN_LENGTH',
  'SECURITY_PASSWORD_COMPLEXITY',
  'SECURITY_MAX_FAILED_ATTEMPTS',
  'SECURITY_LOCKOUT_MINUTES',
]);

const CRITICAL_POLICY_KEYS = new Set([
  ...SENSITIVE_SECURITY_KEYS,
  'ALLOW_EMPLOYEE_REGISTRATION',
  'REQUIRE_ADMIN_EMPLOYEE_ACTIVATION',
  'PAYROLL_DEFAULT_SALARY_TYPE',
  'WORK_MAX_HOURS_PER_DAY',
]);

const DAYS_OF_WEEK = [
  { key: 'SUN', label: 'Sun' },
  { key: 'MON', label: 'Mon' },
  { key: 'TUE', label: 'Tue' },
  { key: 'WED', label: 'Wed' },
  { key: 'THU', label: 'Thu' },
  { key: 'FRI', label: 'Fri' },
  { key: 'SAT', label: 'Sat' },
];

function ToggleSwitch({
  checked,
  onChange,
  disabled = false,
  label,
  description,
  lockedNote,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  label: string;
  description?: string;
  lockedNote?: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/70 px-4 py-3">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="text-[13px] font-semibold text-[#0F172A]">{label}</p>
          {lockedNote && (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-2 py-0.5 text-[10px] font-semibold text-[#1D4ED8]">
              <Lock className="h-2.5 w-2.5" /> {lockedNote}
            </span>
          )}
        </div>
        {description && <p className="mt-0.5 text-[11.5px] text-[#64748B]">{description}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => !disabled && onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 ${
          checked ? 'bg-[#1D4ED8]' : 'bg-[#CBD5E1]'
        } ${disabled ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'}`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
}

function FieldLabel({ label, hint }: { label: string; hint?: string }) {
  return (
    <div className="mb-1.5">
      <label className="block text-[12.5px] font-semibold text-[#334155]">{label}</label>
      {hint && <p className="text-[11px] text-[#64748B]">{hint}</p>}
    </div>
  );
}

export function AdminSettingsControlCentre() {
  const shouldReduceMotion = Boolean(useReducedMotion());
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const [activeCategory, setActiveCategory] = useState<SettingsCategoryId>('organisation');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [savedValues, setSavedValues] = useState<Record<string, string>>({});
  const [draftValues, setDraftValues] = useState<Record<string, string>>({});
  const [meta, setMeta] = useState<{
    lastUpdatedAt: string | null;
    lastUpdatedBy: { id: string; fullName: string; email: string } | null;
  }>({ lastUpdatedAt: null, lastUpdatedBy: null });
  const [environment, setEnvironment] = useState<any>(null);
  const [sessions, setSessions] = useState<any[]>([]);
  const [recentSecurityActivity, setRecentSecurityActivity] = useState<any[]>([]);
  const [settingsHistory, setSettingsHistory] = useState<any[]>([]);

  const [bannerMsg, setBannerMsg] = useState('');
  const [bannerErr, setBannerErr] = useState('');

  // Holiday calendar add input
  const [newHolidayDate, setNewHolidayDate] = useState('');

  // Test email state
  const [testEmailRecipient, setTestEmailRecipient] = useState('');
  const [sendingTestEmail, setSendingTestEmail] = useState(false);
  const [revokingSessionId, setRevokingSessionId] = useState<string | null>(null);

  // Critical policy confirmation modal
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState('');
  const [needsPasswordConfirm, setNeedsPasswordConfirm] = useState(false);

  const applyPayload = useCallback((res: any) => {
    const vals = res?.values || {};
    setSavedValues(vals);
    setDraftValues(vals);
    setMeta(res?.meta || { lastUpdatedAt: null, lastUpdatedBy: null });
    setEnvironment(res?.environment || null);
    setSessions(res?.sessions || []);
    setRecentSecurityActivity(res?.recentSecurityActivity || []);
    setSettingsHistory(res?.settingsHistory || []);
  }, []);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setBannerErr('');
    try {
      const res = await apiRequest<any>('/api/admin/settings');
      applyPayload(res);
    } catch (err: any) {
      setBannerErr(err?.message || 'Failed to load organisation settings.');
    } finally {
      setLoading(false);
    }
  }, [applyPayload]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const changedKeys = useMemo(() => {
    const keys = new Set([...Object.keys(savedValues), ...Object.keys(draftValues)]);
    const changed: string[] = [];
    for (const k of keys) {
      if ((savedValues[k] ?? '') !== (draftValues[k] ?? '')) {
        changed.push(k);
      }
    }
    return changed;
  }, [savedValues, draftValues]);

  const hasUnsavedChanges = changedKeys.length > 0;

  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnsavedChanges]);

  const setVal = (key: string, value: string) => {
    setDraftValues((prev) => ({ ...prev, [key]: value }));
  };

  const getVal = (key: string, fallback = '') => draftValues[key] ?? fallback;
  const getBool = (key: string, fallback = true) =>
    (draftValues[key] ?? String(fallback)) === 'true';

  const weeklyHolidays: string[] = useMemo(() => {
    try {
      const parsed = JSON.parse(draftValues.WORK_WEEKLY_HOLIDAYS || '["SUN"]');
      return Array.isArray(parsed) ? parsed : ['SUN'];
    } catch {
      return ['SUN'];
    }
  }, [draftValues.WORK_WEEKLY_HOLIDAYS]);

  const leaveHolidays: string[] = useMemo(() => {
    try {
      const parsed = JSON.parse(draftValues.LEAVE_HOLIDAYS || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }, [draftValues.LEAVE_HOLIDAYS]);

  const handleLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setBannerErr('Please select a valid image file (PNG, JPG, SVG, or WebP).');
      return;
    }
    if (file.size > 1024 * 1024) {
      setBannerErr('Company logo file size must be 1 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setVal('ORG_LOGO_URL', reader.result);
        setBannerErr('');
      }
    };
    reader.readAsDataURL(file);
  };

  const executeSave = async (passwordForConfirm?: string) => {
    setSaving(true);
    setBannerErr('');
    setBannerMsg('');
    try {
      const settingsPayload = changedKeys.map((key) => ({
        key,
        value: draftValues[key] ?? '',
      }));
      const res = await apiRequest<any>('/api/admin/settings', {
        method: 'PUT',
        body: {
          settings: settingsPayload,
          ...(passwordForConfirm ? { confirmPassword: passwordForConfirm } : {}),
        },
      });
      applyPayload(res);
      setBannerMsg(res?.message || 'Organisation settings saved successfully.');
      setConfirmModalOpen(false);
      setConfirmPassword('');
      setNeedsPasswordConfirm(false);
    } catch (err: any) {
      setBannerErr(err?.message || 'Failed to save organisation settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveClick = () => {
    if (!hasUnsavedChanges || saving) return;
    const hasCritical = changedKeys.some((k) => CRITICAL_POLICY_KEYS.has(k));
    const hasSensitiveSecurity = changedKeys.some((k) => SENSITIVE_SECURITY_KEYS.has(k));
    if (hasCritical || hasSensitiveSecurity) {
      setNeedsPasswordConfirm(hasSensitiveSecurity);
      setConfirmPassword('');
      setConfirmModalOpen(true);
      return;
    }
    executeSave();
  };

  const handleDiscard = () => {
    setDraftValues({ ...savedValues });
    setBannerErr('');
    setBannerMsg('');
  };

  const handleSendTestEmail = async () => {
    setSendingTestEmail(true);
    setBannerErr('');
    setBannerMsg('');
    try {
      const res = await apiRequest<any>('/api/admin/settings/test-email', {
        method: 'POST',
        body: testEmailRecipient.trim() ? { recipient: testEmailRecipient.trim() } : {},
      });
      setBannerMsg(res?.message || 'Test email sent.');
      await loadSettings();
    } catch (err: any) {
      setBannerErr(err?.message || 'Failed to send test email.');
      await loadSettings();
    } finally {
      setSendingTestEmail(false);
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    setRevokingSessionId(sessionId);
    setBannerErr('');
    setBannerMsg('');
    try {
      const res = await apiRequest<{ message: string }>(`/api/admin/settings/sessions/${sessionId}`, {
        method: 'DELETE',
      });
      setBannerMsg(res?.message || 'Session revoked.');
      await loadSettings();
    } catch (err: any) {
      setBannerErr(err?.message || 'Failed to revoke session.');
    } finally {
      setRevokingSessionId(null);
    }
  };

  if (loading && Object.keys(draftValues).length === 0) {
    return (
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-8 flex items-center justify-center gap-2 text-xs text-[#64748B]">
        <Loader2 className="h-4 w-4 animate-spin text-[#1D4ED8]" />
        Loading Organisation Settings &amp; Control Centre...
      </div>
    );
  }

  const activeCategoryMeta = CATEGORIES.find((c) => c.id === activeCategory)!;

  return (
    <div className="space-y-4">
      {/* Top Control Bar */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-heading text-lg font-bold text-[#0F172A]">
                Organisation Settings &amp; Control Centre
              </h2>
              {hasUnsavedChanges && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
                  Unsaved changes ({changedKeys.length})
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-[#64748B]">
              {meta.lastUpdatedAt
                ? `Last updated ${new Date(meta.lastUpdatedAt).toLocaleString('en-IN')} by ${meta.lastUpdatedBy?.fullName || 'Administrator'}`
                : 'Configure organisation defaults, workflows, notifications, and security policies.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDiscard}
              disabled={!hasUnsavedChanges || saving}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#475569] hover:bg-[#F8FAFC] disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Discard Changes
            </button>
            <button
              type="button"
              onClick={handleSaveClick}
              disabled={!hasUnsavedChanges || saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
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

      {/* Mobile Category Selector */}
      <div className="lg:hidden rounded-2xl border border-[#E2E8F0] bg-white p-3 shadow-2xs">
        <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
          Settings Category
        </label>
        <select
          value={activeCategory}
          onChange={(e) => setActiveCategory(e.target.value as SettingsCategoryId)}
          className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#0F172A]"
        >
          {CATEGORIES.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.label}
            </option>
          ))}
        </select>
      </div>

      {/* Two-Column Desktop Layout */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
        {/* Left Category Rail */}
        <aside className="hidden lg:block lg:col-span-4 xl:col-span-3 rounded-2xl border border-[#E2E8F0] bg-white p-2.5 shadow-2xs sticky top-20">
          <nav className="space-y-1">
            {CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const isActive = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
                  className={`w-full flex items-start gap-3 rounded-xl px-3 py-2.5 text-left transition-all ${
                    isActive
                      ? 'bg-[#EFF6FF] text-[#1D4ED8] shadow-2xs'
                      : 'text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
                  }`}
                >
                  <Icon
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      isActive ? 'text-[#1D4ED8]' : 'text-[#64748B]'
                    }`}
                  />
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-semibold leading-tight">{cat.label}</p>
                    <p className="mt-0.5 text-[11px] text-[#64748B] line-clamp-1">{cat.description}</p>
                  </div>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Right Active Category Panel */}
        <motion.div
          key={activeCategory}
          initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18 }}
          className="lg:col-span-8 xl:col-span-9 rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-6 shadow-2xs space-y-5"
        >
          <div className="flex items-center gap-3 border-b border-[#F1F5F9] pb-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#1D4ED8]">
              <activeCategoryMeta.icon className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-[15.5px] font-bold text-[#0F172A]">{activeCategoryMeta.label}</h3>
              <p className="text-[12px] text-[#64748B]">{activeCategoryMeta.description}</p>
            </div>
          </div>

          {/* 1. GENERAL ORGANISATION */}
          {activeCategory === 'organisation' && (
            <div className="space-y-5">
              {/* Logo Upload & Preview */}
              <div className="flex flex-wrap items-center gap-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-xl border border-[#CBD5E1] bg-white">
                  {getVal('ORG_LOGO_URL') ? (
                    <img
                      src={getVal('ORG_LOGO_URL')}
                      alt="Company Logo"
                      className="h-full w-full object-contain p-1"
                    />
                  ) : (
                    <ImageIcon className="h-6 w-6 text-[#94A3B8]" />
                  )}
                </div>
                <div className="flex-1 min-w-[200px]">
                  <p className="text-[13px] font-semibold text-[#0F172A]">Company Logo</p>
                  <p className="text-[11.5px] text-[#64748B]">
                    Used across portal headers and PDF documents (PNG, JPG, SVG, max 1 MB).
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleLogoFileChange}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => logoInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-1.5 text-[11.5px] font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE]"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      {getVal('ORG_LOGO_URL') ? 'Replace Logo' : 'Upload Logo'}
                    </button>
                    {getVal('ORG_LOGO_URL') && (
                      <button
                        type="button"
                        onClick={() => setVal('ORG_LOGO_URL', '')}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-[11.5px] font-semibold text-[#64748B] hover:text-red-600"
                      >
                        <X className="h-3.5 w-3.5" /> Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <FieldLabel label="Company Name" />
                  <input
                    type="text"
                    value={getVal('COMPANY_NAME', 'LCAPTECH')}
                    onChange={(e) => setVal('COMPANY_NAME', e.target.value)}
                    className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
                  />
                </div>
                <div>
                  <FieldLabel label="Company Email" />
                  <input
                    type="email"
                    placeholder="contact@company.com"
                    value={getVal('ORG_EMAIL')}
                    onChange={(e) => setVal('ORG_EMAIL', e.target.value)}
                    className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
                  />
                </div>
                <div>
                  <FieldLabel label="Company Phone Number" />
                  <input
                    type="text"
                    placeholder="+91 ..."
                    value={getVal('ORG_PHONE')}
                    onChange={(e) => setVal('ORG_PHONE', e.target.value)}
                    className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
                  />
                </div>
                <div>
                  <FieldLabel label="Company Website" />
                  <input
                    type="url"
                    value={getVal('ORG_WEBSITE')}
                    onChange={(e) => setVal('ORG_WEBSITE', e.target.value)}
                    className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <FieldLabel label="Registered Office Address" />
                  <textarea
                    rows={2}
                    value={getVal('ORG_ADDRESS')}
                    onChange={(e) => setVal('ORG_ADDRESS', e.target.value)}
                    className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
                  />
                </div>
                <div>
                  <FieldLabel label="Company Time Zone" />
                  <select
                    value={getVal('COMPANY_TIMEZONE', 'Asia/Kolkata')}
                    onChange={(e) => setVal('COMPANY_TIMEZONE', e.target.value)}
                    className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-[13px]"
                  >
                    <option value="Asia/Kolkata">Asia/Kolkata (IST, UTC+05:30)</option>
                    <option value="UTC">UTC</option>
                    <option value="America/New_York">America/New_York (EST/EDT)</option>
                    <option value="Europe/London">Europe/London (GMT/BST)</option>
                    <option value="Asia/Singapore">Asia/Singapore (SGT)</option>
                  </select>
                </div>
                <div>
                  <FieldLabel label="Default Currency" />
                  <select
                    value={getVal('CURRENCY', 'INR')}
                    onChange={(e) => setVal('CURRENCY', e.target.value)}
                    className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-[13px]"
                  >
                    <option value="INR">INR (₹ Indian Rupee)</option>
                    <option value="USD">USD ($ US Dollar)</option>
                    <option value="EUR">EUR (€ Euro)</option>
                    <option value="GBP">GBP (£ British Pound)</option>
                  </select>
                </div>
                <div>
                  <FieldLabel label="Date Format" />
                  <select
                    value={getVal('DATE_FORMAT', 'YYYY-MM-DD')}
                    onChange={(e) => setVal('DATE_FORMAT', e.target.value)}
                    className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-[13px]"
                  >
                    <option value="YYYY-MM-DD">YYYY-MM-DD (2026-12-18)</option>
                    <option value="DD-MM-YYYY">DD-MM-YYYY (18-12-2026)</option>
                    <option value="DD/MM/YYYY">DD/MM/YYYY (18/12/2026)</option>
                    <option value="DD MMM YYYY">DD MMM YYYY (18 Dec 2026)</option>
                  </select>
                </div>
                <div>
                  <FieldLabel label="Financial Year Start Month" />
                  <select
                    value={getVal('FINANCIAL_YEAR_START_MONTH', '4')}
                    onChange={(e) => setVal('FINANCIAL_YEAR_START_MONTH', e.target.value)}
                    className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-[13px]"
                  >
                    <option value="4">April (Indian FY: Apr – Mar)</option>
                    <option value="1">January (Calendar Year: Jan – Dec)</option>
                    <option value="7">July (Jul – Jun)</option>
                    <option value="10">October (Oct – Sep)</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* 2. EMPLOYEE MANAGEMENT */}
          {activeCategory === 'employees' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/60 px-4 py-3 text-[12px] text-[#1E40AF]">
                Employees undergo a single Admin account approval during onboarding. Personal, KYC, and bank fields do not require separate re-verification once approved.
              </div>

              <div className="space-y-3">
                <ToggleSwitch
                  label="Allow New Employee Registration"
                  description="Enable or disable public employee self-registration on the signup page."
                  checked={getBool('ALLOW_EMPLOYEE_REGISTRATION', true)}
                  onChange={(next) => setVal('ALLOW_EMPLOYEE_REGISTRATION', String(next))}
                />
                <ToggleSwitch
                  label="Require Admin Approval for New Employee Accounts"
                  description="New employee accounts remain pending until reviewed and approved by an Administrator."
                  checked={getBool('REQUIRE_ADMIN_EMPLOYEE_ACTIVATION', true)}
                  onChange={(next) => setVal('REQUIRE_ADMIN_EMPLOYEE_ACTIVATION', String(next))}
                />
                <ToggleSwitch
                  label="Automatic Employee ID Generation"
                  description="Automatically assign sequential unique Employee IDs when accounts are created."
                  checked={getBool('AUTO_GENERATE_EMPLOYEE_ID', true)}
                  onChange={(next) => setVal('AUTO_GENERATE_EMPLOYEE_ID', String(next))}
                />
                <ToggleSwitch
                  label="Allow Employees to Update Their Profiles"
                  description="Approved employees can directly maintain their personal, KYC, and bank details."
                  checked={getBool('ALLOW_EMPLOYEE_PROFILE_EDIT', true)}
                  onChange={(next) => setVal('ALLOW_EMPLOYEE_PROFILE_EDIT', String(next))}
                />
                <ToggleSwitch
                  label="Allow Profile Photo Uploads"
                  description="Permit employees to upload and update their profile photograph."
                  checked={getBool('ALLOW_EMPLOYEE_PHOTO_UPLOAD', true)}
                  onChange={(next) => setVal('ALLOW_EMPLOYEE_PHOTO_UPLOAD', String(next))}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 pt-2">
                <div>
                  <FieldLabel label="Employee ID Prefix" hint="Applied to newly generated employee accounts" />
                  <input
                    type="text"
                    value={getVal('EMPLOYEE_ID_PREFIX', 'LCAP-EMP-')}
                    onChange={(e) => setVal('EMPLOYEE_ID_PREFIX', e.target.value)}
                    className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
                  />
                </div>
                <div>
                  <FieldLabel label="Employee ID Format" />
                  <select
                    value={getVal('EMPLOYEE_ID_FORMAT', '{PREFIX}{SEQ:4}')}
                    onChange={(e) => setVal('EMPLOYEE_ID_FORMAT', e.target.value)}
                    className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-[13px]"
                  >
                    <option value="{PREFIX}{SEQ:4}">PREFIX + 4-digit sequence (e.g. LCAP-EMP-0001)</option>
                    <option value="{PREFIX}{YYYY}-{SEQ:4}">PREFIX + Year + Sequence</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* 3. WORK & ATTENDANCE */}
          {activeCategory === 'work' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <FieldLabel label="Standard Working Hours / Day" />
                  <input
                    type="number"
                    step="0.5"
                    min="1"
                    max="16"
                    value={getVal('WORK_STANDARD_HOURS_PER_DAY', '8')}
                    onChange={(e) => setVal('WORK_STANDARD_HOURS_PER_DAY', e.target.value)}
                    className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
                  />
                </div>
                <div>
                  <FieldLabel label="Standard Working Days / Week" />
                  <input
                    type="number"
                    min="1"
                    max="7"
                    value={getVal('WORK_STANDARD_DAYS_PER_WEEK', '5')}
                    onChange={(e) => setVal('WORK_STANDARD_DAYS_PER_WEEK', e.target.value)}
                    className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
                  />
                </div>
                <div>
                  <FieldLabel label="Maximum Work-Log Hours / Day" />
                  <input
                    type="number"
                    min="1"
                    max="24"
                    value={getVal('WORK_MAX_HOURS_PER_DAY', '24')}
                    onChange={(e) => setVal('WORK_MAX_HOURS_PER_DAY', e.target.value)}
                    className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                <FieldLabel
                  label="Weekly Holiday Selection"
                  hint="Select non-working weekly off days across the organisation"
                />
                <div className="flex flex-wrap gap-2">
                  {DAYS_OF_WEEK.map((d) => {
                    const selected = weeklyHolidays.includes(d.key);
                    return (
                      <button
                        key={d.key}
                        type="button"
                        onClick={() => {
                          const next = selected
                            ? weeklyHolidays.filter((x) => x !== d.key)
                            : [...weeklyHolidays, d.key];
                          setVal('WORK_WEEKLY_HOLIDAYS', JSON.stringify(next));
                        }}
                        className={`rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                          selected
                            ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white'
                            : 'border-[#CBD5E1] bg-white text-[#475569] hover:bg-[#EFF6FF]'
                        }`}
                      >
                        {d.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-3">
                <ToggleSwitch
                  label="Allow Employees to Edit Previous Work Logs"
                  description="Preserves employee ability to add or edit work logs for previous dates up to and including today."
                  checked={getBool('WORK_ALLOW_EDIT_PREVIOUS_LOGS', true)}
                  onChange={(next) => setVal('WORK_ALLOW_EDIT_PREVIOUS_LOGS', String(next))}
                />
                <ToggleSwitch
                  label="Work-Log Submission Reminders"
                  description="Enable portal reminders for pending daily work-log submissions."
                  checked={getBool('WORK_SUBMISSION_REMINDERS', true)}
                  onChange={(next) => setVal('WORK_SUBMISSION_REMINDERS', String(next))}
                />
              </div>

              <div>
                <FieldLabel label="Work-Log Approval Workflow" />
                <select
                  value={getVal('WORK_APPROVAL_MODE', 'TWO_STAGE_MANAGER_ADMIN')}
                  onChange={(e) => setVal('WORK_APPROVAL_MODE', e.target.value)}
                  className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-[13px]"
                >
                  <option value="TWO_STAGE_MANAGER_ADMIN">Two-Stage Approval (Reporting Manager → Admin Final Approval)</option>
                  <option value="ADMIN_DIRECT">Direct Admin Approval</option>
                </select>
              </div>
            </div>
          )}

          {/* 4. LEAVE POLICY */}
          {activeCategory === 'leave' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/60 px-4 py-3 text-[12px] text-[#1E40AF]">
                All employee leave requests are submitted directly to Admin for approval (managers are excluded from leave approvals). Individual employee leave allowances configured in Employee Workspace take precedence over organisation defaults.
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <FieldLabel label="Default Monthly Leave Allowance" />
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="31"
                    value={getVal('LEAVE_DEFAULT_MONTHLY_ALLOWANCE', '2')}
                    onChange={(e) => setVal('LEAVE_DEFAULT_MONTHLY_ALLOWANCE', e.target.value)}
                    className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
                  />
                </div>
                <div>
                  <FieldLabel label="Annual Paid Leave Allowance" />
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="365"
                    value={getVal('LEAVE_ANNUAL_PAID_ALLOWANCE', '24')}
                    onChange={(e) => setVal('LEAVE_ANNUAL_PAID_ALLOWANCE', e.target.value)}
                    className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
                  />
                </div>
                <div>
                  <FieldLabel label="Sick Leave Allowance (Annual)" />
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="365"
                    value={getVal('LEAVE_SICK_ALLOWANCE', '6')}
                    onChange={(e) => setVal('LEAVE_SICK_ALLOWANCE', e.target.value)}
                    className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <ToggleSwitch
                  label="Enable Unpaid Leave Applications"
                  description="Allow employees to apply for unpaid leave when paid balance is exhausted."
                  checked={getBool('LEAVE_UNPAID_ENABLED', true)}
                  onChange={(next) => setVal('LEAVE_UNPAID_ENABLED', String(next))}
                />
                <ToggleSwitch
                  label="Enable Leave Carry-Forward"
                  description="Carry forward unused monthly paid leave into subsequent months."
                  checked={getBool('LEAVE_CARRY_FORWARD_ENABLED', false)}
                  onChange={(next) => setVal('LEAVE_CARRY_FORWARD_ENABLED', String(next))}
                />
                {getBool('LEAVE_CARRY_FORWARD_ENABLED', false) && (
                  <div className="max-w-xs">
                    <FieldLabel label="Maximum Carry-Forward Days" />
                    <input
                      type="number"
                      min="0"
                      max="90"
                      value={getVal('LEAVE_CARRY_FORWARD_MAX_DAYS', '6')}
                      onChange={(e) => setVal('LEAVE_CARRY_FORWARD_MAX_DAYS', e.target.value)}
                      className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
                    />
                  </div>
                )}
                <ToggleSwitch
                  label="Leave Application Reminders"
                  description="Notify admins and employees of pending leave decisions."
                  checked={getBool('LEAVE_APPLICATION_REMINDERS', true)}
                  onChange={(next) => setVal('LEAVE_APPLICATION_REMINDERS', String(next))}
                />
              </div>

              {/* Holiday Calendar Management */}
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
                <FieldLabel
                  label="Organisation Holiday Calendar"
                  hint="Public holidays excluded from leave day counts automatically"
                />
                <div className="flex flex-wrap gap-2">
                  <input
                    type="date"
                    value={newHolidayDate}
                    onChange={(e) => setNewHolidayDate(e.target.value)}
                    className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newHolidayDate) return;
                      if (!leaveHolidays.includes(newHolidayDate)) {
                        const next = [...leaveHolidays, newHolidayDate].sort();
                        setVal('LEAVE_HOLIDAYS', JSON.stringify(next));
                      }
                      setNewHolidayDate('');
                    }}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#1D4ED8] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1E40AF]"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Holiday
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {leaveHolidays.length === 0 ? (
                    <span className="text-xs text-[#64748B]">No public holidays configured.</span>
                  ) : (
                    leaveHolidays.map((dt) => (
                      <span
                        key={dt}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#CBD5E1] bg-white px-3 py-1 text-xs font-semibold text-[#0F172A]"
                      >
                        {dt}
                        <button
                          type="button"
                          onClick={() =>
                            setVal(
                              'LEAVE_HOLIDAYS',
                              JSON.stringify(leaveHolidays.filter((x) => x !== dt))
                            )
                          }
                          className="text-[#64748B] hover:text-red-600"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 5. PAYROLL & BILLING */}
          {activeCategory === 'payroll' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/60 px-4 py-3 text-[12px] text-[#1E40AF]">
                Updating organisation defaults does not overwrite existing employee salary configurations, client billing rates, or historical payments. Confidential billing &amp; profit data remains Admin-only.
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <FieldLabel label="Default Salary Calculation Type" />
                  <select
                    value={getVal('PAYROLL_DEFAULT_SALARY_TYPE', 'HOURLY')}
                    onChange={(e) => setVal('PAYROLL_DEFAULT_SALARY_TYPE', e.target.value)}
                    className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-[13px]"
                  >
                    <option value="HOURLY">Hourly Salary (Eligible Hours × Rate)</option>
                    <option value="FIXED_ANNUAL">Fixed Annual Salary (Annual ÷ 12)</option>
                  </select>
                </div>
                <div>
                  <FieldLabel label="Salary Payment Cycle" />
                  <select
                    value={getVal('PAYROLL_CYCLE', 'MONTHLY')}
                    onChange={(e) => setVal('PAYROLL_CYCLE', e.target.value)}
                    className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-[13px]"
                  >
                    <option value="MONTHLY">Monthly</option>
                    <option value="BIWEEKLY">Bi-Weekly</option>
                  </select>
                </div>
                <div>
                  <FieldLabel label="Preferred Monthly Salary Payment Day (1–28)" />
                  <input
                    type="number"
                    min="1"
                    max="28"
                    value={getVal('PAYROLL_PAYMENT_DAY', '5')}
                    onChange={(e) => setVal('PAYROLL_PAYMENT_DAY', e.target.value)}
                    className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
                  />
                </div>
                <div>
                  <FieldLabel label="Standard Monthly Working Days" />
                  <input
                    type="number"
                    min="20"
                    max="31"
                    value={getVal('PAYROLL_STANDARD_MONTHLY_DAYS', '30')}
                    onChange={(e) => setVal('PAYROLL_STANDARD_MONTHLY_DAYS', e.target.value)}
                    className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
                  />
                </div>
                <div>
                  <FieldLabel label="Salary Rounding Preference" />
                  <select
                    value={getVal('PAYROLL_ROUNDING_MODE', 'NEAREST_RUPEE')}
                    onChange={(e) => setVal('PAYROLL_ROUNDING_MODE', e.target.value)}
                    className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-[13px]"
                  >
                    <option value="NEAREST_RUPEE">Nearest Rupee</option>
                    <option value="EXACT_PAISE">Exact Paise (2 Decimals)</option>
                  </select>
                </div>
                <div>
                  <FieldLabel label="Default Client Billing Rate (₹/hr, Optional)" />
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="Leave blank if per-employee"
                    value={getVal('PAYROLL_DEFAULT_BILLING_RATE')}
                    onChange={(e) => setVal('PAYROLL_DEFAULT_BILLING_RATE', e.target.value)}
                    className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
                  />
                </div>
                <div>
                  <FieldLabel label="Salary Slip Company Branding" />
                  <input
                    type="text"
                    value={getVal('PAYSLIP_COMPANY_BRANDING', 'LCAPTECH Technologies')}
                    onChange={(e) => setVal('PAYSLIP_COMPANY_BRANDING', e.target.value)}
                    className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
                  />
                </div>
                <div>
                  <FieldLabel label="Payment Receipt Numbering Format" />
                  <input
                    type="text"
                    value={getVal('RECEIPT_NUMBER_FORMAT', 'LCAP-RCPT-{YYYY}-{SEQ}')}
                    onChange={(e) => setVal('RECEIPT_NUMBER_FORMAT', e.target.value)}
                    className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <FieldLabel label="Salary Slip Footer Message" />
                  <input
                    type="text"
                    value={getVal(
                      'PAYSLIP_FOOTER_MESSAGE',
                      'This is a computer-generated salary slip and does not require a physical signature.'
                    )}
                    onChange={(e) => setVal('PAYSLIP_FOOTER_MESSAGE', e.target.value)}
                    className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
                  />
                </div>
              </div>

              <ToggleSwitch
                label="Include Zero-Revenue Employees in Financial Reports"
                description="Show active employees with ₹0 client billing in consolidated P&L tables."
                checked={getBool('FINANCIAL_REPORT_INCLUDE_ZERO_REV', true)}
                onChange={(next) => setVal('FINANCIAL_REPORT_INCLUDE_ZERO_REV', String(next))}
              />
            </div>
          )}

          {/* 6. EMAIL & OTP */}
          {activeCategory === 'email_otp' && (
            <div className="space-y-5">
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[13px] font-bold text-[#0F172A]">
                    Read-Only Railway Environment Configuration
                  </span>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                      environment?.emailConfigured
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-amber-200 bg-amber-50 text-amber-700'
                    }`}
                  >
                    {environment?.emailConfigured ? 'Resend Configured' : 'Resend Key / Sender Missing'}
                  </span>
                </div>
                <p className="text-[11.5px] text-[#64748B]">
                  Infrastructure secrets (Resend API key, OTP HMAC secret, JWT secret) are managed securely via Railway environment variables and are never exposed.
                </p>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 pt-1">
                  {[
                    { label: 'Email Provider', value: (environment?.emailProvider || 'resend').toUpperCase() },
                    { label: 'Configured Sender Email', value: environment?.emailFrom || 'Not Set' },
                    {
                      label: 'Password Reset Status',
                      value: environment?.passwordResetEnabled ? 'Enabled' : 'Disabled',
                    },
                    {
                      label: 'OTP Expiration Duration',
                      value: `${environment?.otpExpiryMinutes ?? 5} minutes`,
                    },
                    {
                      label: 'OTP Resend Cooldown',
                      value: `${environment?.otpResendCooldownSeconds ?? 60} seconds`,
                    },
                    {
                      label: 'Max OTP Verification Attempts',
                      value: `${environment?.otpMaxAttempts ?? 5} attempts`,
                    },
                  ].map((item) => (
                    <div key={item.label} className="rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5">
                      <p className="text-[11px] text-[#64748B]">{item.label}</p>
                      <p className="mt-0.5 text-[13px] font-bold text-[#0F172A] break-all">{item.value}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Send Test Email */}
              <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3">
                <h4 className="text-[13.5px] font-bold text-[#0F172A]">Verify Live Email Delivery</h4>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="email"
                    placeholder="Recipient email (defaults to your Admin email)"
                    value={testEmailRecipient}
                    onChange={(e) => setTestEmailRecipient(e.target.value)}
                    className="flex-1 min-w-[220px] rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
                  />
                  <button
                    type="button"
                    onClick={handleSendTestEmail}
                    disabled={sendingTestEmail}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-60"
                  >
                    {sendingTestEmail ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                    {sendingTestEmail ? 'Sending...' : 'Send Test Email'}
                  </button>
                </div>

                {environment?.lastTestEmail && (
                  <div
                    className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                      environment.lastTestEmail.status === 'SUCCESS'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : 'border-red-200 bg-red-50 text-red-700'
                    }`}
                  >
                    <span className="font-bold">Last Test Result: {environment.lastTestEmail.status}</span>{' '}
                    · To: {environment.lastTestEmail.recipient} ·{' '}
                    {new Date(environment.lastTestEmail.testedAt).toLocaleString('en-IN')}
                    {environment.lastTestEmail.error && ` · ${environment.lastTestEmail.error}`}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 7. NOTIFICATIONS */}
          {activeCategory === 'notifications' && (
            <div className="space-y-3">
              {[
                {
                  title: 'New Employee Registration',
                  desc: 'Notify Admin when a new employee signs up.',
                  inAppKey: 'NOTIF_EMP_REGISTRATION_INAPP',
                  emailKey: 'NOTIF_EMP_REGISTRATION_EMAIL',
                },
                {
                  title: 'Employee Account Approval',
                  desc: 'Notify employee when their account is approved.',
                  inAppKey: 'NOTIF_EMP_APPROVAL_INAPP',
                  emailKey: 'NOTIF_EMP_APPROVAL_EMAIL',
                },
                {
                  title: 'Work-Log Submission',
                  desc: 'Notify reporting managers when work logs are submitted.',
                  inAppKey: 'NOTIF_WORKLOG_SUBMIT_INAPP',
                  emailKey: 'NOTIF_WORKLOG_SUBMIT_EMAIL',
                },
                {
                  title: 'Leave Application',
                  desc: 'Notify Admin when an employee submits a leave request.',
                  inAppKey: 'NOTIF_LEAVE_APPLIED_INAPP',
                  emailKey: 'NOTIF_LEAVE_APPLIED_EMAIL',
                },
                {
                  title: 'Leave Approval / Rejection',
                  desc: 'Notify employee when Admin approves or rejects leave.',
                  inAppKey: 'NOTIF_LEAVE_DECISION_INAPP',
                  emailKey: 'NOTIF_LEAVE_DECISION_EMAIL',
                },
                {
                  title: 'Salary Payment',
                  desc: 'Notify employee when salary payment is recorded.',
                  inAppKey: 'NOTIF_SALARY_PAYMENT_INAPP',
                  emailKey: 'NOTIF_SALARY_PAYMENT_EMAIL',
                },
                {
                  title: 'Payment Receipt Generation',
                  desc: 'Notify employee when a salary slip or receipt PDF is ready.',
                  inAppKey: 'NOTIF_RECEIPT_GENERATED_INAPP',
                  emailKey: 'NOTIF_RECEIPT_GENERATED_EMAIL',
                },
              ].map((n) => (
                <div
                  key={n.title}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/70 px-4 py-3"
                >
                  <div className="min-w-[200px] flex-1">
                    <p className="text-[13px] font-semibold text-[#0F172A]">{n.title}</p>
                    <p className="text-[11.5px] text-[#64748B]">{n.desc}</p>
                  </div>
                  <div className="flex items-center gap-4 text-xs">
                    <label className="inline-flex items-center gap-2 font-medium text-[#334155]">
                      <input
                        type="checkbox"
                        checked={getBool(n.inAppKey, true)}
                        onChange={(e) => setVal(n.inAppKey, String(e.target.checked))}
                        className="h-4 w-4 rounded border-[#CBD5E1] text-[#1D4ED8]"
                      />
                      In-App
                    </label>
                    <label className="inline-flex items-center gap-2 font-medium text-[#334155]">
                      <input
                        type="checkbox"
                        checked={getBool(n.emailKey, true)}
                        onChange={(e) => setVal(n.emailKey, String(e.target.checked))}
                        className="h-4 w-4 rounded border-[#CBD5E1] text-[#1D4ED8]"
                      />
                      Email
                    </label>
                  </div>
                </div>
              ))}

              <ToggleSwitch
                label="Password Reset & Mandatory Security Alerts"
                description="Critical account security notifications (password resets, lockouts, and session alerts)."
                checked={true}
                disabled={true}
                lockedNote="Mandatory"
                onChange={() => {}}
              />
            </div>
          )}

          {/* 8. SECURITY & SESSIONS */}
          {activeCategory === 'security' && (
            <div className="space-y-5">
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-[12px] text-amber-800">
                Modifying session or password security policies requires Administrator password confirmation before saving.
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <FieldLabel label="Session Expiration Duration (Hours)" />
                  <input
                    type="number"
                    min="1"
                    max="168"
                    value={getVal('SESSION_TTL_HOURS', '24')}
                    onChange={(e) => setVal('SESSION_TTL_HOURS', e.target.value)}
                    className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
                  />
                </div>
                <div>
                  <FieldLabel label="Password Minimum Length (8–64)" />
                  <input
                    type="number"
                    min="8"
                    max="64"
                    value={getVal('SECURITY_PASSWORD_MIN_LENGTH', '8')}
                    onChange={(e) => setVal('SECURITY_PASSWORD_MIN_LENGTH', e.target.value)}
                    className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
                  />
                </div>
                <div>
                  <FieldLabel label="Password Complexity Policy" />
                  <select
                    value={getVal('SECURITY_PASSWORD_COMPLEXITY', 'ALPHANUMERIC_SPECIAL')}
                    onChange={(e) => setVal('SECURITY_PASSWORD_COMPLEXITY', e.target.value)}
                    className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-[13px]"
                  >
                    <option value="ALPHANUMERIC_SPECIAL">Upper + Lower + Number + Special Character</option>
                    <option value="ALPHANUMERIC">Upper + Lower + Number</option>
                  </select>
                </div>
                <div>
                  <FieldLabel label="Max Failed Login Attempts (3–15)" />
                  <input
                    type="number"
                    min="3"
                    max="15"
                    value={getVal('SECURITY_MAX_FAILED_ATTEMPTS', '5')}
                    onChange={(e) => setVal('SECURITY_MAX_FAILED_ATTEMPTS', e.target.value)}
                    className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
                  />
                </div>
                <div>
                  <FieldLabel label="Account Lockout Duration (Minutes)" />
                  <input
                    type="number"
                    min="5"
                    max="1440"
                    value={getVal('SECURITY_LOCKOUT_MINUTES', '15')}
                    onChange={(e) => setVal('SECURITY_LOCKOUT_MINUTES', e.target.value)}
                    className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
                  />
                </div>
              </div>

              <ToggleSwitch
                label="Enforce Brute-Force Lockout & Security Protections"
                description="Essential authentication and encryption safeguards remain permanently active."
                checked={true}
                disabled={true}
                lockedNote="Protected"
                onChange={() => {}}
              />

              {/* Active Session Management */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-[13.5px] font-bold text-[#0F172A]">
                    Active Sessions ({sessions.length})
                  </h4>
                  <button
                    type="button"
                    onClick={loadSettings}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline"
                  >
                    <RefreshCw className="h-3 w-3" /> Refresh
                  </button>
                </div>
                <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
                  <table className="w-full text-left text-[11.5px]">
                    <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]">
                      <tr>
                        <th className="px-3 py-2">User</th>
                        <th className="px-3 py-2">Role</th>
                        <th className="px-3 py-2">IP Address</th>
                        <th className="px-3 py-2">Expires</th>
                        <th className="px-3 py-2 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F5F9]">
                      {sessions.map((s) => (
                        <tr key={s.id}>
                          <td className="px-3 py-2">
                            <p className="font-semibold text-[#0F172A]">{s.fullName}</p>
                            <p className="text-[10.5px] text-[#64748B]">{s.email}</p>
                          </td>
                          <td className="px-3 py-2 font-medium">{s.role}</td>
                          <td className="px-3 py-2 font-mono">{s.ipAddress}</td>
                          <td className="px-3 py-2">{new Date(s.expiresAt).toLocaleString('en-IN')}</td>
                          <td className="px-3 py-2 text-right">
                            {s.isCurrent ? (
                              <span className="rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#1D4ED8]">
                                Current Session
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={revokingSessionId === s.id}
                                onClick={() => handleRevokeSession(s.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100 disabled:opacity-60"
                              >
                                <Trash2 className="h-3 w-3" />
                                {revokingSessionId === s.id ? 'Revoking...' : 'Revoke'}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Recent Security Activity */}
              <div className="space-y-2">
                <h4 className="text-[13.5px] font-bold text-[#0F172A]">Recent Security Activity</h4>
                <div className="space-y-1.5">
                  {recentSecurityActivity.slice(0, 8).map((act) => (
                    <div
                      key={act.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] px-3 py-2 text-[11.5px]"
                    >
                      <span className="font-semibold text-[#0F172A]">
                        {act.action.replace(/_/g, ' ')} · <span className="text-[#475569]">{act.actorName}</span>
                      </span>
                      <span className="text-[#64748B]">
                        {new Date(act.createdAt).toLocaleString('en-IN')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 9. DATA & REPORTS */}
          {activeCategory === 'data_reports' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <FieldLabel label="Default Report Date Range" />
                  <select
                    value={getVal('REPORT_DEFAULT_DATE_RANGE', 'month')}
                    onChange={(e) => setVal('REPORT_DEFAULT_DATE_RANGE', e.target.value)}
                    className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-[13px]"
                  >
                    <option value="month">This Month (Default)</option>
                    <option value="prev_month">Last Month</option>
                    <option value="fy">This Financial Year</option>
                  </select>
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
                  <p className="text-[11px] font-semibold text-[#64748B]">Active Formatting</p>
                  <p className="mt-1 text-[13px] font-bold text-[#0F172A]">
                    {getVal('DATE_FORMAT', 'YYYY-MM-DD')} · {getVal('CURRENCY', 'INR')}
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <ToggleSwitch
                  label="Include Totals Summary Row in Excel Exports"
                  description="Append consolidated totals at the bottom of exported .xlsx workbooks."
                  checked={getBool('REPORT_EXCEL_INCLUDE_SUMMARY', true)}
                  onChange={(next) => setVal('REPORT_EXCEL_INCLUDE_SUMMARY', String(next))}
                />
                <ToggleSwitch
                  label="Include Column Headers in CSV Exports"
                  description="Always include descriptive column headers in exported .csv files."
                  checked={getBool('REPORT_CSV_INCLUDE_HEADERS', true)}
                  onChange={(next) => setVal('REPORT_CSV_INCLUDE_HEADERS', String(next))}
                />
                <ToggleSwitch
                  label="Authorized Employee Report Export (Admin Only)"
                  description="Allow authorized administrators to export employee analytics reports."
                  checked={getBool('REPORT_ALLOW_EMPLOYEE_EXPORT', true)}
                  onChange={(next) => setVal('REPORT_ALLOW_EMPLOYEE_EXPORT', String(next))}
                />
                <ToggleSwitch
                  label="Authorized Financial Report Export (Admin Only)"
                  description="Allow authorized administrators to export confidential billing & P&L reports."
                  checked={getBool('REPORT_ALLOW_FINANCIAL_EXPORT', true)}
                  onChange={(next) => setVal('REPORT_ALLOW_FINANCIAL_EXPORT', String(next))}
                />
              </div>

              {/* Settings Change History */}
              <div className="space-y-2.5 pt-2">
                <div className="flex items-center gap-2">
                  <History className="h-4 w-4 text-[#1D4ED8]" />
                  <h4 className="text-[13.5px] font-bold text-[#0F172A]">Settings Change History</h4>
                </div>
                <div className="space-y-2">
                  {settingsHistory.length === 0 ? (
                    <p className="text-xs text-[#64748B]">No settings changes recorded yet.</p>
                  ) : (
                    settingsHistory.slice(0, 10).map((h) => (
                      <div
                        key={h.id}
                        className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-[11.5px]"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-[#0F172A]">
                            {h.action.replace(/_/g, ' ')} · {h.actorName}
                          </span>
                          <span className="text-[#64748B]">
                            {new Date(h.createdAt).toLocaleString('en-IN')}
                          </span>
                        </div>
                        {h.newValue && (
                          <p className="mt-1 font-mono text-[10.5px] text-[#475569] break-all">
                            Updated: {Object.keys(h.newValue).join(', ') || 'Settings saved'}
                          </p>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </motion.div>
      </div>

      {/* Critical Policy / Password Confirmation Modal */}
      {confirmModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-[15px] font-bold text-[#0F172A]">
                  Confirm Critical Policy Change
                </h3>
                <p className="mt-1 text-xs text-[#64748B]">
                  You are updating critical organisation or security policies ({changedKeys.length}{' '}
                  changed). Please confirm before applying.
                </p>
              </div>
            </div>

            {needsPasswordConfirm && (
              <div>
                <FieldLabel label="Administrator Password Confirmation" />
                <input
                  type="password"
                  placeholder="Enter your Admin password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-xs"
                />
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setConfirmModalOpen(false);
                  setConfirmPassword('');
                }}
                className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#475569] hover:bg-[#F8FAFC]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving || (needsPasswordConfirm && !confirmPassword)}
                onClick={() => executeSave(needsPasswordConfirm ? confirmPassword : undefined)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-60"
              >
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Confirm &amp; Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
