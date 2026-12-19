import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  Edit3,
  FileSpreadsheet,
  History,
  IndianRupee,
  LayoutDashboard,
  Loader2,
  Lock,
  LogOut,
  PlusCircle,
  Receipt,
  Send,
  Shield,
  User,
} from 'lucide-react';
import { apiRequest, getReceiptPdfUrl } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { PortalLayout, type SidebarNavItem } from '../components/PortalLayout';
import { ChangePasswordPanel } from '../components/ChangePasswordPanel';
import { NotificationsPanel } from '../components/NotificationsPanel';
import { ReceiptViewerModal } from '../components/ReceiptViewerModal';
import { SignaturePearlOverview } from '../components/SignaturePearlOverview';
import { EmployeeLeavePanel } from '../components/EmployeeLeavePanel';
import { EmployeeSalarySlipsSection } from '../components/EmployeeSalarySlipsSection';
import {
  WorkCalendar,
  WorkCalendarSummary,
  type CalendarApprovedLeave,
  type CalendarWorkLog,
} from '../components/WorkCalendar';
import { useRealtimeSync } from '../hooks/useRealtimeSync';
import { exportRowsToCsv, exportRowsToExcel } from '../utils/exportReports';
import type { WorkLogItem } from '../types';

function getTodayKolkataDate(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value;
  const m = parts.find((p) => p.type === 'month')?.value;
  const d = parts.find((p) => p.type === 'day')?.value;
  return `${y}-${m}-${d}`;
}

function getCurrentMonthKolkata(): string {
  return getTodayKolkataDate().slice(0, 7);
}

function formatInr(amount: string | number | null | undefined): string {
  const num = Number(amount || 0);
  return `₹${num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    VERIFIED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    ADMIN_APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    MANAGER_APPROVED: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
    PENDING_ADMIN_APPROVAL: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
    PAID: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    SALARY_CALCULATED: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
    PAYMENT_PENDING: 'bg-amber-50 text-amber-800 border-amber-200',
    PENDING_ADMIN_ACTIVATION: 'bg-amber-50 text-amber-800 border-amber-200',
    PENDING_VERIFICATION: 'bg-amber-50 text-amber-800 border-amber-200',
    PENDING_APPROVAL: 'bg-amber-50 text-amber-800 border-amber-200',
    PENDING_MANAGER_APPROVAL: 'bg-amber-50 text-amber-800 border-amber-200',
    RETURNED_FOR_CORRECTION: 'bg-amber-50 text-amber-800 border-amber-200',
    PAYMENT_RECORDED: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
    DRAFT: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]',
    INCOMPLETE: 'bg-amber-50 text-amber-800 border-amber-200',
    REJECTED: 'bg-red-50 text-red-700 border-red-200',
    MANAGER_REJECTED: 'bg-red-50 text-red-700 border-red-200',
    ADMIN_REJECTED: 'bg-red-50 text-red-700 border-red-200',
    UNPAID: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
        styles[status] || 'bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]'
      }`}
    >
      {status.replace(/_/g, ' ')}
    </span>
  );
}

export function EmployeeDashboard() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, refreshUser } = useAuth();
  const activeTab = searchParams.get('tab') || 'overview';
  const setTab = (tab: string) => {
    if (profileEditing && profileDirty && tab !== 'profile') {
      const ok = window.confirm(
        'You have unsaved changes on your profile. Discard changes and switch sections?'
      );
      if (!ok) return;
      setProfileEditing(false);
      setProfileDirty(false);
    }
    setSearchParams({ tab });
  };

  // Global Date Filter & Overview state (default: This Month in Asia/Kolkata)
  const [globalPeriod, setGlobalPeriod] = useState<'this_month' | 'all' | 'month' | 'custom'>(
    'this_month'
  );
  const [globalMonth, setGlobalMonth] = useState(getCurrentMonthKolkata());
  const [globalFrom, setGlobalFrom] = useState('');
  const [globalTo, setGlobalTo] = useState('');
  const [globalFilterErr, setGlobalFilterErr] = useState('');
  const [overview, setOverview] = useState<any>(null);
  const [loadingOverview, setLoadingOverview] = useState(true);
  const overviewSeqRef = useRef(0);
  const logsSeqRef = useRef(0);
  const paymentsSeqRef = useRef(0);

  // Profile state
  const [profileData, setProfileData] = useState<any>(null);
  const [activeManagers, setActiveManagers] = useState<any[]>([]);
  const [profileEditing, setProfileEditing] = useState(false);
  const [profileDirty, setProfileDirty] = useState(false);
  const [profileForm, setProfileForm] = useState({
    fullName: '',
    gender: 'Prefer Not to Say',
    aadhaarNumber: '',
    panNumber: '',
    phoneNumber: '',
    uanNumber: '',
    uanNotApplicable: false,
    pfNumber: '',
    pfNotApplicable: false,
    esicNumber: '',
    esicNotApplicable: false,
    dateOfJoining: '',
    dateOfBirth: '',
    residentialAddress: '',
    designation: '',
    department: '',
    reportingManagerId: '',
    accountHolderName: '',
    bankName: '',
    branchName: '',
    accountType: '',
    accountNumber: '',
    confirmAccountNumber: '',
    ifscCode: '',
  });
  const [uploadingDoc, setUploadingDoc] = useState<'photo' | 'aadhaar' | 'pan' | null>(null);
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Work logs state
  const shouldReduceMotion = useReducedMotion();
  const [workLogs, setWorkLogs] = useState<WorkLogItem[]>([]);
  const [calendarMonth, setCalendarMonth] = useState(getCurrentMonthKolkata());
  const [calendarLogs, setCalendarLogs] = useState<CalendarWorkLog[]>([]);
  const [calendarLeaves, setCalendarLeaves] = useState<CalendarApprovedLeave[]>([]);
  const [historyViewMode, setHistoryViewMode] = useState<'calendar' | 'list'>('calendar');
  const [selectedHistoryDate, setSelectedHistoryDate] = useState<string | null>(getTodayKolkataDate());
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [filterPeriod, setFilterPeriod] = useState<
    'all' | 'month' | 'today' | 'yesterday' | 'week' | 'prev_month' | 'custom'
  >('all');
  const [filterMonth, setFilterMonth] = useState(getCurrentMonthKolkata());
  const [filterStatus, setFilterStatus] = useState('');
  const [filterFrom, setFilterFrom] = useState('');
  const [filterTo, setFilterTo] = useState('');

  const todayISO = useMemo(() => getTodayKolkataDate(), []);

  // Work log entry/edit form
  const [editingLogId, setEditingLogId] = useState<string | null>(null);
  const [logDate, setLogDate] = useState(todayISO);
  const [logHours, setLogHours] = useState('');
  const [logProject, setLogProject] = useState('');
  const [logDescription, setLogDescription] = useState('');
  const [logRemarks, setLogRemarks] = useState('');
  const [logErr, setLogErr] = useState('');
  const [logMsg, setLogMsg] = useState('');
  const [submittingLog, setSubmittingLog] = useState(false);
  const [correctionModalLog, setCorrectionModalLog] = useState<WorkLogItem | null>(null);
  const [correctionReason, setCorrectionReason] = useState('');

  // Payments & receipts
  const [paymentsData, setPaymentsData] = useState<{
    currentHourlyRate: string | null;
    summary?: {
      totalApprovedHours: string;
      unpaidApprovedHours: string;
      totalSalaryEarned: string;
      totalSalaryPaid: string;
      pendingSalaryBalance: string;
    };
    pendingPayrolls?: any[];
    payments: any[];
  }>({ currentHourlyRate: null, payments: [] });
  const [loadingPayments, setLoadingPayments] = useState(false);
  const [selectedReceipt, setSelectedReceipt] = useState<any>(null);

  const buildGlobalDateQuery = useCallback((): { qs: URLSearchParams; valid: boolean } => {
    const qs = new URLSearchParams();
    if (globalPeriod === 'this_month') {
      qs.set('period', 'month');
      return { qs, valid: true };
    }
    if (globalPeriod === 'all') {
      qs.set('period', 'all');
      return { qs, valid: true };
    }
    if (globalPeriod === 'month') {
      if (!globalMonth) return { qs, valid: false };
      qs.set('month', globalMonth);
      return { qs, valid: true };
    }
    if (!globalFrom || !globalTo) {
      return { qs, valid: false };
    }
    if (globalFrom > globalTo || globalFrom > todayISO || globalTo > todayISO) {
      return { qs, valid: false };
    }
    qs.set('from', globalFrom);
    qs.set('to', globalTo);
    return { qs, valid: true };
  }, [globalPeriod, globalMonth, globalFrom, globalTo, todayISO]);

  const loadOverview = useCallback(
    async (silent = false) => {
      const { qs, valid } = buildGlobalDateQuery();
      if (!valid) {
        if (!silent && globalPeriod === 'custom' && globalFrom && globalTo) {
          setGlobalFilterErr(
            globalFrom > globalTo
              ? 'From Date cannot be after To Date.'
              : 'Future dates cannot be selected.'
          );
        }
        return;
      }
      if (!silent) setGlobalFilterErr('');
      const seq = ++overviewSeqRef.current;
      if (!silent) setLoadingOverview(true);
      try {
        const data = await apiRequest<any>(`/api/employee/overview?${qs.toString()}`, {
          skipCache: !silent,
        });
        if (seq === overviewSeqRef.current) {
          setOverview((prev: any) =>
            JSON.stringify(prev) === JSON.stringify(data) ? prev : data
          );
        }
      } catch (err: any) {
        if (!silent && seq === overviewSeqRef.current) {
          setGlobalFilterErr(err?.message || 'Unable to load filtered overview.');
        }
      } finally {
        if (!silent && seq === overviewSeqRef.current) {
          setLoadingOverview(false);
        }
      }
    },
    [buildGlobalDateQuery, globalPeriod, globalFrom, globalTo]
  );

  const profileDirtyRef = useRef(false);
  profileDirtyRef.current = profileDirty;

  const loadProfile = useCallback(async (silent = false) => {
    try {
      const res = await apiRequest<any>('/api/employee/profile');
      setProfileData((prev: any) =>
        JSON.stringify(prev) === JSON.stringify(res.profile) ? prev : res.profile
      );
      setActiveManagers((prev: any[]) =>
        JSON.stringify(prev) === JSON.stringify(res.activeManagers || [])
          ? prev
          : res.activeManagers || []
      );
      if (silent && profileDirtyRef.current) {
        return;
      }
      setProfileForm({
        fullName: res.profile.fullName || '',
        gender: res.profile.gender || 'Prefer Not to Say',
        aadhaarNumber: '',
        panNumber: '',
        phoneNumber: res.profile.phoneNumber || '',
        uanNumber: '',
        uanNotApplicable: Boolean(res.profile.uanNotApplicable),
        pfNumber: '',
        pfNotApplicable: Boolean(res.profile.pfNotApplicable),
        esicNumber: '',
        esicNotApplicable: Boolean(res.profile.esicNotApplicable),
        dateOfJoining: res.profile.dateOfJoining || '',
        dateOfBirth: res.profile.dateOfBirth || '',
        residentialAddress: res.profile.residentialAddress || '',
        designation: res.profile.designation || '',
        department: res.profile.department || '',
        reportingManagerId: res.profile.reportingManagerId || '',
        accountHolderName: res.profile.bankDetails?.accountHolderName || res.profile.fullName || '',
        bankName: res.profile.bankDetails?.bankName || '',
        branchName: res.profile.bankDetails?.branchName || '',
        accountType: res.profile.bankDetails?.accountType || '',
        accountNumber: '',
        confirmAccountNumber: '',
        ifscCode: res.profile.bankDetails?.ifscCode || '',
      });
      setProfileDirty(false);
      // Enter edit mode automatically if profile isn't complete yet
      if (!silent && res.profile.profileCompletionPercent < 100 && !res.profile.hasAadhaar) {
        setProfileEditing(true);
      }
    } catch (err: any) {
      if (!silent) setProfileErr(err.message || 'Unable to load profile.');
    }
  }, []);

  const loadWorkLogs = useCallback(
    async (silent = false) => {
      const seq = ++logsSeqRef.current;
      if (!silent) setLoadingLogs(true);
      try {
        const qs = new URLSearchParams();
        if (filterStatus) qs.set('status', filterStatus);
        if (filterPeriod !== 'all') {
          if (filterPeriod === 'custom' && filterFrom && filterTo) {
            qs.set('from', filterFrom);
            qs.set('to', filterTo);
          } else if (filterPeriod === 'month' && filterMonth) {
            qs.set('month', filterMonth);
          } else if (filterPeriod !== 'custom') {
            qs.set('period', filterPeriod);
          }
        } else {
          const global = buildGlobalDateQuery();
          if (global.valid) {
            global.qs.forEach((v, k) => qs.set(k, v));
          } else {
            qs.set('period', 'all');
          }
        }
        const res = await apiRequest<{ workLogs: WorkLogItem[] }>(
          `/api/employee/work-logs?${qs.toString()}`
        );
        if (seq === logsSeqRef.current) {
          const nextLogs = res.workLogs || [];
          setWorkLogs((prev) =>
            JSON.stringify(prev) === JSON.stringify(nextLogs) ? prev : nextLogs
          );
        }
      } catch {
        if (!silent && seq === logsSeqRef.current) setWorkLogs([]);
      } finally {
        if (!silent && seq === logsSeqRef.current) setLoadingLogs(false);
      }
    },
    [filterPeriod, filterMonth, filterStatus, filterFrom, filterTo, buildGlobalDateQuery]
  );

  const loadPayments = useCallback(
    async (silent = false) => {
      const { qs, valid } = buildGlobalDateQuery();
      if (!valid) return;
      const seq = ++paymentsSeqRef.current;
      if (!silent) setLoadingPayments(true);
      try {
        const res = await apiRequest<any>(`/api/employee/payments?${qs.toString()}`);
        if (seq === paymentsSeqRef.current) {
          setPaymentsData((prev: any) =>
            JSON.stringify(prev) === JSON.stringify(res) ? prev : res
          );
        }
      } catch {
        if (!silent && seq === paymentsSeqRef.current) {
          setPaymentsData({ currentHourlyRate: null, payments: [] });
        }
      } finally {
        if (!silent && seq === paymentsSeqRef.current) setLoadingPayments(false);
      }
    },
    [buildGlobalDateQuery]
  );

  useEffect(() => {
    loadOverview();
    loadProfile();
  }, [loadOverview, loadProfile]);

  const loadCalendarMonth = useCallback(async (mKey: string) => {
    try {
      const res = await apiRequest<{
        workLogs: CalendarWorkLog[];
        approvedLeaves: CalendarApprovedLeave[];
      }>(`/api/employee/work-logs?month=${mKey}`);
      const nextLogs = res.workLogs || [];
      const nextLeaves = res.approvedLeaves || [];
      setCalendarLogs((prev) =>
        JSON.stringify(prev) === JSON.stringify(nextLogs) ? prev : nextLogs
      );
      setCalendarLeaves((prev) =>
        JSON.stringify(prev) === JSON.stringify(nextLeaves) ? prev : nextLeaves
      );
    } catch {
      // Non-blocking on background sync
    }
  }, []);

  useEffect(() => {
    if (user?.accountStatus === 'ACTIVE') {
      loadWorkLogs();
      loadPayments();
    }
  }, [user?.accountStatus, loadWorkLogs, loadPayments]);

  useEffect(() => {
    if (user?.accountStatus === 'ACTIVE') {
      loadCalendarMonth(calendarMonth);
    }
  }, [user?.accountStatus, calendarMonth, loadCalendarMonth]);

  useRealtimeSync(Boolean(user), (evt) => {
    if (evt.type === 'session.updated') return;
    if (evt.type === 'notification.created') {
      refreshUser();
      return;
    }
    if (evt.type === 'profile.updated' || evt.type === 'account.updated') {
      loadOverview(true);
      loadProfile(true);
      refreshUser();
      return;
    }
    if (evt.type === 'worklog.updated') {
      loadOverview(true);
      if (user?.accountStatus === 'ACTIVE') {
        loadWorkLogs(true);
        loadCalendarMonth(calendarMonth);
      }
      return;
    }
    if (evt.type === 'payment.recorded' || evt.type === 'rates.updated') {
      loadOverview(true);
      if (user?.accountStatus === 'ACTIVE') {
        loadPayments(true);
      }
      return;
    }
    if (evt.type === 'leave.updated' && user?.accountStatus === 'ACTIVE') {
      loadCalendarMonth(calendarMonth);
    }
  });

  // Fallback portal synchronization across roles (60s silent polling when visible + debounced tab focus refresh)
  useEffect(() => {
    let lastSyncMs = 0;
    const syncPortal = () => {
      if (document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - lastSyncMs < 15000) return;
      lastSyncMs = now;
      loadOverview(true);
      refreshUser();
      if (user?.accountStatus === 'ACTIVE') {
        loadWorkLogs(true);
        loadCalendarMonth(calendarMonth);
        loadPayments(true);
      }
    };
    const timer = window.setInterval(syncPortal, 60000);
    window.addEventListener('focus', syncPortal);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', syncPortal);
    };
  }, [user?.accountStatus, calendarMonth, loadOverview, loadWorkLogs, loadCalendarMonth, loadPayments, refreshUser]);

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (profileEditing && profileDirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [profileEditing, profileDirty]);

  const handleUploadEmployeeDoc = async (docType: 'photo' | 'aadhaar' | 'pan', file: File) => {
    setProfileErr('');
    setProfileMsg('');
    setUploadingDoc(docType);
    try {
      const fd = new FormData();
      fd.append('docType', docType);
      fd.append('file', file);
      const res = await apiRequest<{ message: string }>('/api/employee/documents/upload', {
        method: 'POST',
        body: fd,
        isFormData: true,
      });
      setProfileMsg(res.message);
      await loadProfile();
    } catch (err: any) {
      setProfileErr(err.message || 'Document upload failed.');
    } finally {
      setUploadingDoc(null);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileErr('');
    setProfileMsg('');
    if (profileForm.accountNumber && profileForm.accountNumber !== profileForm.confirmAccountNumber) {
      setProfileErr('Bank account number and confirmation do not match.');
      return;
    }
    setSavingProfile(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/employee/profile', {
        method: 'PUT',
        body: {
          ...profileForm,
          panNumber: profileForm.panNumber.toUpperCase(),
          ifscCode: profileForm.ifscCode.toUpperCase(),
        },
      });
      setProfileMsg(res.message);
      setProfileEditing(false);
      setProfileDirty(false);
      await loadProfile();
      await loadOverview();
      await refreshUser();
    } catch (err: any) {
      setProfileErr(err.message || 'Unable to save profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleWorkLogSave = async (action: 'DRAFT' | 'SUBMIT') => {
    setLogErr('');
    setLogMsg('');
    const hrs = Number(logHours);
    if (!logDate || logDate > todayISO) {
      setLogErr('Future dates are not allowed (Asia/Kolkata time).');
      return;
    }
    if (!logHours.trim() || !Number.isFinite(hrs) || hrs < 0.25 || hrs > 24) {
      setLogErr('Total Working Hours must be between 0.25 and 24 hours.');
      return;
    }
    if (logDescription.trim().length < 10) {
      setLogErr('Please enter a detailed work description (at least 10 characters).');
      return;
    }
    setSubmittingLog(true);
    try {
      const payload = {
        workDate: logDate,
        hoursWorked: hrs,
        projectName: logProject.trim(),
        workDescription: logDescription.trim(),
        remarks: logRemarks.trim(),
        action,
      };

      if (editingLogId) {
        await apiRequest(`/api/employee/work-logs/${editingLogId}`, {
          method: 'PUT',
          body: payload,
        });
        setLogMsg(
          action === 'SUBMIT'
            ? 'Work log updated & submitted to your Reporting Manager.'
            : 'Work log draft updated.'
        );
      } else {
        await apiRequest('/api/employee/work-logs', {
          method: 'POST',
          body: payload,
        });
        setLogMsg(
          action === 'SUBMIT'
            ? 'Work log submitted to your Reporting Manager (Pending Manager Approval).'
            : 'Work log saved as Draft.'
        );
      }
      const targetMonth = logDate.slice(0, 7);
      setEditingLogId(null);
      setLogDate(todayISO);
      setLogHours('');
      setLogProject('');
      setLogDescription('');
      setLogRemarks('');
      await Promise.all([
        loadWorkLogs(),
        loadCalendarMonth(targetMonth),
        targetMonth !== calendarMonth ? loadCalendarMonth(calendarMonth) : Promise.resolve(),
        loadOverview(),
      ]);
    } catch (err: any) {
      setLogErr(err.message || 'Unable to save work log.');
    } finally {
      setSubmittingLog(false);
    }
  };

  const handleSubmitExisting = async (id: string) => {
    setLogErr('');
    setLogMsg('');
    try {
      await apiRequest(`/api/employee/work-logs/${id}/submit`, { method: 'POST' });
      setLogMsg('Work log submitted to Reporting Manager.');
      await Promise.all([loadWorkLogs(), loadCalendarMonth(calendarMonth), loadOverview()]);
    } catch (err: any) {
      setLogErr(err.message || 'Submission failed.');
    }
  };

  const handleRequestCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!correctionModalLog) return;
    setLogErr('');
    try {
      await apiRequest(`/api/employee/work-logs/${correctionModalLog.id}/correction-request`, {
        method: 'POST',
        body: { reason: correctionReason },
      });
      setLogMsg('Correction request sent to your Reporting Manager.');
      setCorrectionModalLog(null);
      setCorrectionReason('');
      await loadWorkLogs();
    } catch (err: any) {
      setLogErr(err.message || 'Unable to send correction request.');
    }
  };

  const handleSelectCalendarDateForLog = (dateISO: string) => {
    setLogErr('');
    setLogMsg('');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) return;
    if (dateISO > todayISO) {
      setLogErr('Future dates cannot be selected (Asia/Kolkata time).');
      return;
    }
    setCalendarMonth(dateISO.slice(0, 7));

    const existing =
      calendarLogs.find((l) => l.workDate === dateISO) ||
      workLogs.find((l) => l.workDate === dateISO);
    if (existing) {
      setEditingLogId(existing.id);
      setLogDate(existing.workDate);
      setLogHours(String(Number(existing.hoursWorked)));
      setLogProject(existing.projectName || '');
      setLogDescription(existing.workDescription);
      setLogRemarks(existing.remarks || '');
      return;
    }
    setEditingLogId(null);
    setLogDate(dateISO);
    setLogHours('');
    setLogProject('');
    setLogDescription('');
    setLogRemarks('');
  };

  const startEditLog = (log: WorkLogItem) => {
    setEditingLogId(log.id);
    setLogDate(log.workDate);
    setLogHours(String(Number(log.hoursWorked)));
    setLogProject(log.projectName || '');
    setLogDescription(log.workDescription);
    setLogRemarks(log.remarks || '');
    setTab('worklogs');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navItems: SidebarNavItem[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'profile', label: 'My Profile', icon: User },
    { id: 'worklogs', label: 'Daily Work Logs', icon: Clock },
    { id: 'leaves', label: 'Leave Management', icon: Calendar },
    { id: 'history', label: 'Work History', icon: History },
    { id: 'salary', label: 'Salary & Payments', icon: IndianRupee },
    { id: 'receipts', label: 'Payment Receipts', icon: Receipt },
    {
      id: 'notifications',
      label: 'Notifications',
      icon: Bell,
      badge: user?.unreadNotifications || 0,
    },
    { id: 'security', label: 'Security', icon: Shield },
    { id: 'logout', label: 'Logout', icon: LogOut },
  ];

  const isActivated = user?.accountStatus === 'ACTIVE';

  return (
    <PortalLayout
      title="Employee Workspace"
      subtitle={
        profileData
          ? `${profileData.employeeCode} · ${profileData.designation || 'Team Member'}`
          : 'LCAPTECH Employee Portal'
      }
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setTab}
      unreadNotifications={user?.unreadNotifications || 0}
      hideHeaderActions
    >
      {!isActivated && (
        <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-sm text-amber-900">
            <p className="font-semibold">Account Pending Administrator Activation</p>
            <p className="mt-1 text-xs text-amber-800">
              Your email is verified, and you can complete your KYC &amp; Bank Account details inside{' '}
              <button
                type="button"
                onClick={() => setTab('profile')}
                className="font-bold underline text-[#1D4ED8]"
              >
                My Profile
              </button>
              . Work log submissions and salary payments will unlock once Admin activates your
              employment account.
            </p>
          </div>
        </div>
      )}

      {/* OVERVIEW (Signature Pearl UI) */}
      {activeTab === 'overview' && (
        <SignaturePearlOverview
          employeeName={overview?.profileSummary?.fullName || user?.fullName || 'Team Member'}
          todayISO={todayISO}
          overview={overview}
          loadingOverview={loadingOverview}
          globalPeriod={globalPeriod}
          globalMonth={globalMonth}
          globalFrom={globalFrom}
          globalTo={globalTo}
          globalFilterErr={globalFilterErr}
          onSelectPeriod={(mode) => {
            setGlobalFilterErr('');
            setGlobalPeriod(mode);
            setFilterPeriod(
              mode === 'this_month'
                ? 'month'
                : mode === 'all'
                  ? 'all'
                  : mode === 'month'
                    ? 'month'
                    : 'custom'
            );
          }}
          onChangeMonth={(m) => {
            setGlobalMonth(m);
            setFilterMonth(m);
          }}
          onChangeFrom={(f) => {
            setGlobalFrom(f);
            setFilterFrom(f);
          }}
          onChangeTo={(t) => {
            setGlobalTo(t);
            setFilterTo(t);
          }}
          onResetFilter={() => {
            setGlobalFilterErr('');
            setGlobalPeriod('this_month');
            setGlobalMonth(getCurrentMonthKolkata());
            setGlobalFrom('');
            setGlobalTo('');
            setFilterPeriod('month');
          }}
          onRefresh={loadOverview}
          onOpenProfile={() => setTab('profile')}
        />
      )}

      {/* MY PROFILE */}
      {activeTab === 'profile' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-heading text-xl font-bold text-[#0F172A]">
                Employee Profile &amp; Bank KYC
              </h2>
              <p className="text-xs text-[#64748B]">
                Sensitive government IDs and bank numbers are encrypted with AES-256-GCM and masked on
                display.
              </p>
            </div>
            {!profileEditing ? (
              <button
                type="button"
                onClick={() => {
                  setProfileEditing(true);
                  setProfileMsg('');
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] px-4 py-2 text-xs font-semibold text-white"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Profile</span>
              </button>
            ) : null}
          </div>

          {profileMsg && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{profileMsg}</span>
            </div>
          )}
          {profileErr && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{profileErr}</span>
            </div>
          )}

          <form onSubmit={handleSaveProfile} className="space-y-6">
            {/* Personal & Statutory IDs */}
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-3">
                <h3 className="font-heading text-sm font-bold text-[#0F172A]">
                  1. Personal &amp; Statutory Information
                </h3>
                <StatusBadge status={profileData?.profileCompletionStatus || 'INCOMPLETE'} />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    disabled={!profileEditing}
                    value={profileForm.fullName}
                    onChange={(e) => {
                      setProfileDirty(true);
                      setProfileForm({ ...profileForm, fullName: e.target.value });
                    }}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2 text-sm disabled:bg-[#F8FAFC]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">Gender</label>
                  <select
                    disabled={!profileEditing}
                    value={profileForm.gender}
                    onChange={(e) => {
                      setProfileDirty(true);
                      setProfileForm({ ...profileForm, gender: e.target.value });
                    }}
                    className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-sm disabled:bg-[#F8FAFC]"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Non-Binary">Non-Binary</option>
                    <option value="Prefer Not to Say">Prefer Not to Say</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    Phone Number
                  </label>
                  <input
                    type="text"
                    required
                    disabled={!profileEditing}
                    placeholder="+91 9876543210"
                    value={profileForm.phoneNumber}
                    onChange={(e) => {
                      setProfileDirty(true);
                      setProfileForm({ ...profileForm, phoneNumber: e.target.value });
                    }}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2 text-sm disabled:bg-[#F8FAFC]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    Date of Joining
                  </label>
                  <input
                    type="date"
                    disabled={!profileEditing}
                    value={profileForm.dateOfJoining}
                    onChange={(e) => {
                      setProfileDirty(true);
                      setProfileForm({ ...profileForm, dateOfJoining: e.target.value });
                    }}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2 text-sm disabled:bg-[#F8FAFC]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    Aadhaar Number (12 digits)
                  </label>
                  <input
                    type="text"
                    disabled={!profileEditing}
                    maxLength={12}
                    placeholder={
                      profileData?.aadhaarMasked
                        ? `Saved: ${profileData.aadhaarMasked} (leave blank to keep)`
                        : '123456789012'
                    }
                    value={profileForm.aadhaarNumber}
                    onChange={(e) => {
                      setProfileDirty(true);
                      setProfileForm({
                        ...profileForm,
                        aadhaarNumber: e.target.value.replace(/\D/g, ''),
                      });
                    }}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2 text-sm disabled:bg-[#F8FAFC]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    PAN Number (ABCDE1234F)
                  </label>
                  <input
                    type="text"
                    disabled={!profileEditing}
                    maxLength={10}
                    placeholder={
                      profileData?.panMasked
                        ? `Saved: ${profileData.panMasked} (leave blank to keep)`
                        : 'ABCDE1234F'
                    }
                    value={profileForm.panNumber}
                    onChange={(e) => {
                      setProfileDirty(true);
                      setProfileForm({ ...profileForm, panNumber: e.target.value.toUpperCase() });
                    }}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2 text-sm uppercase disabled:bg-[#F8FAFC]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-[#0F172A]">
                      UAN Number (12 digits)
                    </label>
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-[#475569]">
                      <input
                        type="checkbox"
                        disabled={!profileEditing}
                        checked={profileForm.uanNotApplicable}
                        onChange={(e) => {
                          setProfileDirty(true);
                          setProfileForm({
                            ...profileForm,
                            uanNotApplicable: e.target.checked,
                            uanNumber: e.target.checked ? '' : profileForm.uanNumber,
                          });
                        }}
                      />
                      <span>N/A</span>
                    </label>
                  </div>
                  <input
                    type="text"
                    maxLength={12}
                    disabled={!profileEditing || profileForm.uanNotApplicable}
                    placeholder={
                      profileForm.uanNotApplicable
                        ? 'Marked as Not Applicable'
                        : profileData?.uanMasked
                          ? `Saved: ${profileData.uanMasked}`
                          : '12-digit UAN'
                    }
                    value={profileForm.uanNumber}
                    onChange={(e) => {
                      setProfileDirty(true);
                      setProfileForm({
                        ...profileForm,
                        uanNumber: e.target.value.replace(/\D/g, ''),
                      });
                    }}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2 text-sm disabled:bg-[#F8FAFC]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-[#0F172A]">PF Account Number</label>
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-[#475569]">
                      <input
                        type="checkbox"
                        disabled={!profileEditing}
                        checked={profileForm.pfNotApplicable}
                        onChange={(e) => {
                          setProfileDirty(true);
                          setProfileForm({
                            ...profileForm,
                            pfNotApplicable: e.target.checked,
                            pfNumber: e.target.checked ? '' : profileForm.pfNumber,
                          });
                        }}
                      />
                      <span>N/A</span>
                    </label>
                  </div>
                  <input
                    type="text"
                    disabled={!profileEditing || profileForm.pfNotApplicable}
                    placeholder={
                      profileForm.pfNotApplicable
                        ? 'Marked as Not Applicable'
                        : profileData?.pfMasked
                          ? `Saved: ${profileData.pfMasked}`
                          : 'MH/PUN/1234567'
                    }
                    value={profileForm.pfNumber}
                    onChange={(e) => {
                      setProfileDirty(true);
                      setProfileForm({ ...profileForm, pfNumber: e.target.value });
                    }}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2 text-sm disabled:bg-[#F8FAFC]"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-[#0F172A]">ESIC Number</label>
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-[#475569]">
                      <input
                        type="checkbox"
                        disabled={!profileEditing}
                        checked={profileForm.esicNotApplicable}
                        onChange={(e) => {
                          setProfileDirty(true);
                          setProfileForm({
                            ...profileForm,
                            esicNotApplicable: e.target.checked,
                            esicNumber: e.target.checked ? '' : profileForm.esicNumber,
                          });
                        }}
                      />
                      <span>N/A</span>
                    </label>
                  </div>
                  <input
                    type="text"
                    disabled={!profileEditing || profileForm.esicNotApplicable}
                    placeholder={
                      profileForm.esicNotApplicable
                        ? 'Marked as Not Applicable'
                        : profileData?.esicMasked
                          ? `Saved: ${profileData.esicMasked}`
                          : '10-17 digit ESIC number'
                    }
                    value={profileForm.esicNumber}
                    onChange={(e) => {
                      setProfileDirty(true);
                      setProfileForm({ ...profileForm, esicNumber: e.target.value });
                    }}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2 text-sm disabled:bg-[#F8FAFC]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    Date of Birth
                  </label>
                  <input
                    type="date"
                    disabled={!profileEditing}
                    value={profileForm.dateOfBirth}
                    onChange={(e) => {
                      setProfileDirty(true);
                      setProfileForm({ ...profileForm, dateOfBirth: e.target.value });
                    }}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2 text-sm disabled:bg-[#F8FAFC]"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    Residential Address
                  </label>
                  <input
                    type="text"
                    disabled={!profileEditing}
                    placeholder="Street, City, State, PIN"
                    value={profileForm.residentialAddress}
                    onChange={(e) => {
                      setProfileDirty(true);
                      setProfileForm({ ...profileForm, residentialAddress: e.target.value });
                    }}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2 text-sm disabled:bg-[#F8FAFC]"
                  />
                </div>
              </div>

              {/* Persistent Document & Photo Uploads */}
              <div className="mt-4 pt-4 border-t border-[#F1F5F9] grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                  <p className="text-xs font-semibold text-[#0F172A]">Profile Photograph</p>
                  <p className="text-[11px] text-[#64748B] mb-2">
                    {profileData?.profilePhotoUrl ? 'Photo uploaded & saved' : 'PNG/JPG/WebP up to 2MB'}
                  </p>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    disabled={uploadingDoc === 'photo'}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadEmployeeDoc('photo', f);
                    }}
                    className="block w-full text-[11px] text-[#475569]"
                  />
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                  <p className="text-xs font-semibold text-[#0F172A]">Aadhaar Document</p>
                  <p className="text-[11px] text-[#64748B] mb-2 truncate">
                    {profileData?.aadhaarDocName || 'PNG/JPG/PDF up to 2MB'}
                  </p>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,application/pdf"
                    disabled={uploadingDoc === 'aadhaar'}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadEmployeeDoc('aadhaar', f);
                    }}
                    className="block w-full text-[11px] text-[#475569]"
                  />
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                  <p className="text-xs font-semibold text-[#0F172A]">PAN Document</p>
                  <p className="text-[11px] text-[#64748B] mb-2 truncate">
                    {profileData?.panDocName || 'PNG/JPG/PDF up to 2MB'}
                  </p>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,application/pdf"
                    disabled={uploadingDoc === 'pan'}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadEmployeeDoc('pan', f);
                    }}
                    className="block w-full text-[11px] text-[#475569]"
                  />
                </div>
              </div>
            </div>

            {/* Employment Details */}
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-4">
              <h3 className="font-heading text-sm font-bold text-[#0F172A] border-b border-[#F1F5F9] pb-3">
                2. Employment Details
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    Employee ID
                  </label>
                  <input
                    type="text"
                    disabled
                    value={profileData?.employeeCode || ''}
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-sm text-[#475569]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">Email</label>
                  <input
                    type="text"
                    disabled
                    value={profileData?.email || ''}
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-sm text-[#475569]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    Reporting Manager
                  </label>
                  <select
                    disabled={!profileEditing || !isActivated}
                    value={profileForm.reportingManagerId}
                    onChange={(e) => {
                      setProfileDirty(true);
                      setProfileForm({ ...profileForm, reportingManagerId: e.target.value });
                    }}
                    className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-sm disabled:bg-[#F8FAFC]"
                  >
                    <option value="">
                      {isActivated
                        ? 'Select active reporting manager'
                        : 'Locked pending Admin approval'}
                    </option>
                    {activeManagers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.fullName} {m.department ? `(${m.department})` : ''}
                      </option>
                    ))}
                  </select>
                  {!isActivated && (
                    <p className="mt-1 text-[11px] text-amber-700">
                      Reporting manager assignment unlocks after Admin approves your account.
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    Designation
                  </label>
                  <input
                    type="text"
                    disabled={!profileEditing}
                    value={profileForm.designation}
                    onChange={(e) => {
                      setProfileDirty(true);
                      setProfileForm({ ...profileForm, designation: e.target.value });
                    }}
                    placeholder="Power Platform Consultant"
                    className="w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2 text-sm disabled:bg-[#F8FAFC]"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-[#0F172A]">ESIC Number</label>
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-[#475569]">
                      <input
                        type="checkbox"
                        disabled={!profileEditing}
                        checked={profileForm.esicNotApplicable}
                        onChange={(e) => {
                          setProfileDirty(true);
                          setProfileForm({
                            ...profileForm,
                            esicNotApplicable: e.target.checked,
                            esicNumber: e.target.checked ? '' : profileForm.esicNumber,
                          });
                        }}
                      />
                      <span>N/A</span>
                    </label>
                  </div>
                  <input
                    type="text"
                    disabled={!profileEditing || profileForm.esicNotApplicable}
                    placeholder={
                      profileForm.esicNotApplicable
                        ? 'Marked as Not Applicable'
                        : profileData?.esicMasked
                          ? `Saved: ${profileData.esicMasked}`
                          : '10-17 digit ESIC number'
                    }
                    value={profileForm.esicNumber}
                    onChange={(e) => {
                      setProfileDirty(true);
                      setProfileForm({ ...profileForm, esicNumber: e.target.value });
                    }}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2 text-sm disabled:bg-[#F8FAFC]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    Department
                  </label>
                  <input
                    type="text"
                    disabled={!profileEditing}
                    value={profileForm.department}
                    onChange={(e) => {
                      setProfileDirty(true);
                      setProfileForm({ ...profileForm, department: e.target.value });
                    }}
                    placeholder="Microsoft Practice"
                    className="w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2 text-sm disabled:bg-[#F8FAFC]"
                  />
                </div>
              </div>
            </div>

            {/* Bank Details */}
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-3">
                <h3 className="font-heading text-sm font-bold text-[#0F172A]">
                  3. Bank Account Details (Salary Remittance)
                </h3>
                {profileData?.bankDetails ? (
                  <StatusBadge status={profileData.bankDetails.verificationStatus} />
                ) : null}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    Account Holder Name
                  </label>
                  <input
                    type="text"
                    required
                    disabled={!profileEditing}
                    value={profileForm.accountHolderName}
                    onChange={(e) => {
                      setProfileDirty(true);
                      setProfileForm({ ...profileForm, accountHolderName: e.target.value });
                    }}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2 text-sm disabled:bg-[#F8FAFC]"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-[#0F172A]">ESIC Number</label>
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-[#475569]">
                      <input
                        type="checkbox"
                        disabled={!profileEditing}
                        checked={profileForm.esicNotApplicable}
                        onChange={(e) => {
                          setProfileDirty(true);
                          setProfileForm({
                            ...profileForm,
                            esicNotApplicable: e.target.checked,
                            esicNumber: e.target.checked ? '' : profileForm.esicNumber,
                          });
                        }}
                      />
                      <span>N/A</span>
                    </label>
                  </div>
                  <input
                    type="text"
                    disabled={!profileEditing || profileForm.esicNotApplicable}
                    placeholder={
                      profileForm.esicNotApplicable
                        ? 'Marked as Not Applicable'
                        : profileData?.esicMasked
                          ? `Saved: ${profileData.esicMasked}`
                          : '10-17 digit ESIC number'
                    }
                    value={profileForm.esicNumber}
                    onChange={(e) => {
                      setProfileDirty(true);
                      setProfileForm({ ...profileForm, esicNumber: e.target.value });
                    }}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2 text-sm disabled:bg-[#F8FAFC]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">Bank Name</label>
                  <input
                    type="text"
                    required
                    disabled={!profileEditing}
                    value={profileForm.bankName}
                    onChange={(e) => {
                      setProfileDirty(true);
                      setProfileForm({ ...profileForm, bankName: e.target.value });
                    }}
                    placeholder="HDFC Bank"
                    className="w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2 text-sm disabled:bg-[#F8FAFC]"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-[#0F172A]">ESIC Number</label>
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-[#475569]">
                      <input
                        type="checkbox"
                        disabled={!profileEditing}
                        checked={profileForm.esicNotApplicable}
                        onChange={(e) => {
                          setProfileDirty(true);
                          setProfileForm({
                            ...profileForm,
                            esicNotApplicable: e.target.checked,
                            esicNumber: e.target.checked ? '' : profileForm.esicNumber,
                          });
                        }}
                      />
                      <span>N/A</span>
                    </label>
                  </div>
                  <input
                    type="text"
                    disabled={!profileEditing || profileForm.esicNotApplicable}
                    placeholder={
                      profileForm.esicNotApplicable
                        ? 'Marked as Not Applicable'
                        : profileData?.esicMasked
                          ? `Saved: ${profileData.esicMasked}`
                          : '10-17 digit ESIC number'
                    }
                    value={profileForm.esicNumber}
                    onChange={(e) => {
                      setProfileDirty(true);
                      setProfileForm({ ...profileForm, esicNumber: e.target.value });
                    }}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2 text-sm disabled:bg-[#F8FAFC]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    Bank Account Number
                  </label>
                  <input
                    type="password"
                    disabled={!profileEditing}
                    placeholder={
                      profileData?.bankDetails?.accountNumberMasked
                        ? `Saved: ${profileData.bankDetails.accountNumberMasked} (leave blank to keep)`
                        : '9 to 18 digits'
                    }
                    value={profileForm.accountNumber}
                    onChange={(e) => {
                      setProfileDirty(true);
                      setProfileForm({
                        ...profileForm,
                        accountNumber: e.target.value.replace(/\D/g, ''),
                      });
                    }}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2 text-sm disabled:bg-[#F8FAFC]"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-[#0F172A]">ESIC Number</label>
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-[#475569]">
                      <input
                        type="checkbox"
                        disabled={!profileEditing}
                        checked={profileForm.esicNotApplicable}
                        onChange={(e) => {
                          setProfileDirty(true);
                          setProfileForm({
                            ...profileForm,
                            esicNotApplicable: e.target.checked,
                            esicNumber: e.target.checked ? '' : profileForm.esicNumber,
                          });
                        }}
                      />
                      <span>N/A</span>
                    </label>
                  </div>
                  <input
                    type="text"
                    disabled={!profileEditing || profileForm.esicNotApplicable}
                    placeholder={
                      profileForm.esicNotApplicable
                        ? 'Marked as Not Applicable'
                        : profileData?.esicMasked
                          ? `Saved: ${profileData.esicMasked}`
                          : '10-17 digit ESIC number'
                    }
                    value={profileForm.esicNumber}
                    onChange={(e) => {
                      setProfileDirty(true);
                      setProfileForm({ ...profileForm, esicNumber: e.target.value });
                    }}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2 text-sm disabled:bg-[#F8FAFC]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    Confirm Account Number
                  </label>
                  <input
                    type="password"
                    disabled={!profileEditing}
                    placeholder="Re-enter account number"
                    value={profileForm.confirmAccountNumber}
                    onChange={(e) => {
                      setProfileDirty(true);
                      setProfileForm({
                        ...profileForm,
                        confirmAccountNumber: e.target.value.replace(/\D/g, ''),
                      });
                    }}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2 text-sm disabled:bg-[#F8FAFC]"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-[#0F172A]">ESIC Number</label>
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-[#475569]">
                      <input
                        type="checkbox"
                        disabled={!profileEditing}
                        checked={profileForm.esicNotApplicable}
                        onChange={(e) => {
                          setProfileDirty(true);
                          setProfileForm({
                            ...profileForm,
                            esicNotApplicable: e.target.checked,
                            esicNumber: e.target.checked ? '' : profileForm.esicNumber,
                          });
                        }}
                      />
                      <span>N/A</span>
                    </label>
                  </div>
                  <input
                    type="text"
                    disabled={!profileEditing || profileForm.esicNotApplicable}
                    placeholder={
                      profileForm.esicNotApplicable
                        ? 'Marked as Not Applicable'
                        : profileData?.esicMasked
                          ? `Saved: ${profileData.esicMasked}`
                          : '10-17 digit ESIC number'
                    }
                    value={profileForm.esicNumber}
                    onChange={(e) => {
                      setProfileDirty(true);
                      setProfileForm({ ...profileForm, esicNumber: e.target.value });
                    }}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2 text-sm disabled:bg-[#F8FAFC]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    IFSC Code (11 chars)
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={11}
                    disabled={!profileEditing}
                    placeholder="HDFC0001234"
                    value={profileForm.ifscCode}
                    onChange={(e) => {
                      setProfileDirty(true);
                      setProfileForm({ ...profileForm, ifscCode: e.target.value.toUpperCase() });
                    }}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2 text-sm uppercase disabled:bg-[#F8FAFC]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    Branch Name
                  </label>
                  <input
                    type="text"
                    disabled={!profileEditing}
                    placeholder="e.g. Baner Branch"
                    value={profileForm.branchName}
                    onChange={(e) => {
                      setProfileDirty(true);
                      setProfileForm({ ...profileForm, branchName: e.target.value });
                    }}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2 text-sm disabled:bg-[#F8FAFC]"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-[#0F172A]">ESIC Number</label>
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-[#475569]">
                      <input
                        type="checkbox"
                        disabled={!profileEditing}
                        checked={profileForm.esicNotApplicable}
                        onChange={(e) => {
                          setProfileDirty(true);
                          setProfileForm({
                            ...profileForm,
                            esicNotApplicable: e.target.checked,
                            esicNumber: e.target.checked ? '' : profileForm.esicNumber,
                          });
                        }}
                      />
                      <span>N/A</span>
                    </label>
                  </div>
                  <input
                    type="text"
                    disabled={!profileEditing || profileForm.esicNotApplicable}
                    placeholder={
                      profileForm.esicNotApplicable
                        ? 'Marked as Not Applicable'
                        : profileData?.esicMasked
                          ? `Saved: ${profileData.esicMasked}`
                          : '10-17 digit ESIC number'
                    }
                    value={profileForm.esicNumber}
                    onChange={(e) => {
                      setProfileDirty(true);
                      setProfileForm({ ...profileForm, esicNumber: e.target.value });
                    }}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2 text-sm disabled:bg-[#F8FAFC]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    Account Type
                  </label>
                  <input
                    type="text"
                    disabled={!profileEditing}
                    placeholder="Savings / Current"
                    value={profileForm.accountType}
                    onChange={(e) => {
                      setProfileDirty(true);
                      setProfileForm({ ...profileForm, accountType: e.target.value });
                    }}
                    className="w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2 text-sm disabled:bg-[#F8FAFC]"
                  />
                </div>
              </div>
            </div>

            {profileEditing && (
              <div className="flex flex-wrap items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setProfileEditing(false);
                    setProfileDirty(false);
                    loadProfile();
                  }}
                  className="rounded-xl border border-[#E2E8F0] bg-white px-5 py-2.5 text-xs font-semibold text-[#475569] hover:text-[#0F172A]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] px-6 py-2.5 text-xs font-semibold text-white disabled:opacity-60"
                >
                  {savingProfile ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                  <span>Save Profile</span>
                </button>
              </div>
            )}
          </form>
        </div>
      )}

      {!isActivated && ['worklogs', 'history', 'salary', 'receipts'].includes(activeTab) ? (
        <div className="rounded-2xl border border-amber-200 bg-white p-8 text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
            <Lock className="w-6 h-6" />
          </div>
          <h3 className="font-heading text-lg font-bold text-[#0F172A]">
            Admin Account Approval Required
          </h3>
          <p className="max-w-md mx-auto text-xs text-[#64748B] leading-relaxed">
            Work logs, reporting manager access, and salary/payroll modules unlock once your LCAPTECH
            Administrator approves your account. Please ensure your mandatory KYC &amp; bank details are
            complete.
          </p>
          <button
            type="button"
            onClick={() => setTab('profile')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] px-4 py-2 text-xs font-semibold text-white"
          >
            Go to Mandatory Profile Setup →
          </button>
        </div>
      ) : (
        <>
          {/* DAILY WORK LOGS */}
          {activeTab === 'worklogs' && (
        <div className="space-y-5">
          <WorkCalendarSummary
            monthKey={calendarMonth}
            workLogs={calendarLogs}
            approvedLeaves={calendarLeaves}
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7 space-y-4">
          {(() => {
            const existingOnSelected = calendarLogs.find((l) => l.workDate === logDate);
            if (!existingOnSelected) return null;
            const isLocked =
              existingOnSelected.approvalStatus === 'MANAGER_APPROVED' ||
              existingOnSelected.approvalStatus === 'PENDING_ADMIN_APPROVAL' ||
              existingOnSelected.approvalStatus === 'ADMIN_APPROVED' ||
              existingOnSelected.paymentStatus !== 'UNPAID';
            return (
              <div className="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF]/70 px-5 py-3.5 text-xs flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-[#0F172A]">
                    Existing entry on {existingOnSelected.workDate}:{' '}
                    {Number(existingOnSelected.hoursWorked)}h
                  </span>
                  {existingOnSelected.projectName && (
                    <span className="ml-2 text-[#475569]">({existingOnSelected.projectName})</span>
                  )}
                  <p className="mt-0.5 text-[#475569]">
                    {isLocked
                      ? 'This entry is already approved/locked and cannot be duplicated.'
                      : 'Loaded into the form below for editing.'}
                  </p>
                </div>
                <StatusBadge status={existingOnSelected.approvalStatus} />
              </div>
            );
          })()}

          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-heading text-lg font-bold text-[#0F172A]">
                  {editingLogId ? 'Edit Work Log Entry' : 'Submit Daily Work Log'}
                </h2>
                <p className="text-xs text-[#64748B]">
                  Today (Asia/Kolkata): <span className="font-semibold text-[#0F172A]">{todayISO}</span>{' '}
                  · Future dates are blocked automatically.
                </p>
              </div>
              {editingLogId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingLogId(null);
                    setLogDate(todayISO);
                    setLogHours('');
                    setLogProject('');
                    setLogDescription('');
                    setLogRemarks('');
                  }}
                  className="text-xs font-semibold text-[#64748B] hover:text-[#0F172A]"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            {/* Auto-fetched Employee & Reporting Manager Identity Strip */}
            <div className="mb-5 grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl border border-[#DBEAFE] bg-[#EFF6FF]/60 p-3.5 text-xs">
              <div>
                <p className="text-[11px] font-semibold text-[#64748B]">Employee ID</p>
                <p className="font-bold text-[#0F172A]">{profileData?.employeeCode || '—'}</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold text-[#64748B]">Employee Name</p>
                <p className="font-bold text-[#0F172A]">{profileData?.fullName || user?.fullName || '—'}</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold text-[#64748B]">Reporting Manager</p>
                <p className="font-bold text-[#1D4ED8]">
                  {profileData?.reportingManager?.fullName || 'Not Assigned Yet'}
                </p>
              </div>
            </div>

            {logErr && (
              <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
                {logErr}
              </div>
            )}
            {logMsg && (
              <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
                {logMsg}
              </div>
            )}

            {(() => {
              const selectedExisting =
                calendarLogs.find((l) => l.workDate === logDate) ||
                workLogs.find((l) => l.workDate === logDate);
              const isSelectedApprovedOrPaid =
                selectedExisting &&
                (selectedExisting.approvalStatus === 'MANAGER_APPROVED' ||
                  selectedExisting.approvalStatus === 'PENDING_ADMIN_APPROVAL' ||
                  selectedExisting.approvalStatus === 'ADMIN_APPROVED' ||
                  selectedExisting.paymentStatus !== 'UNPAID');
              if (!isSelectedApprovedOrPaid || !selectedExisting) return null;
              return (
                <div className="mb-4 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/70 p-4 text-xs space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-[#0F172A]">
                      Existing Work Log for {selectedExisting.workDate} —{' '}
                      {Number(selectedExisting.hoursWorked)}h
                    </span>
                    <StatusBadge status={selectedExisting.approvalStatus} />
                  </div>
                  <p className="text-[11px] text-[#1E40AF]">
                    {selectedExisting.paymentStatus !== 'UNPAID'
                      ? 'Editing a paid work log submits the updated hours for Manager & Admin re-approval and payroll adjustment without altering historical payment records.'
                      : 'Editing an approved work log resets its approval status and resubmits it to your Manager and Admin.'}
                  </p>
                  {editingLogId !== selectedExisting.id ? (
                    <div className="pt-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() => startEditLog(selectedExisting as any)}
                        className="rounded-lg bg-[#1D4ED8] px-3 py-1.5 text-[11.5px] font-semibold text-white hover:bg-[#1E40AF]"
                      >
                        Edit Work Log
                      </button>
                    </div>
                  ) : null}
                </div>
              );
            })()}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#0F172A] mb-1">Work Date</label>
                <input
                  type="date"
                  max={todayISO}
                  disabled={!isActivated}
                  value={logDate}
                  onChange={(e) => {
                    if (e.target.value) handleSelectCalendarDateForLog(e.target.value);
                  }}
                  className="w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2 text-sm disabled:bg-[#F8FAFC]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                  Total Working Hours
                </label>
                <input
                  type="number"
                  min="0.25"
                  max="24"
                  step="0.25"
                  disabled={!isActivated}
                  placeholder="Enter total working hours"
                  value={logHours}
                  onChange={(e) => setLogHours(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2 text-sm disabled:bg-[#F8FAFC]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                  Project or Task Name
                </label>
                <input
                  type="text"
                  disabled={!isActivated}
                  placeholder="e.g. Microsoft Fabric Lakehouse / Power BI Dashboard"
                  value={logProject}
                  onChange={(e) => setLogProject(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2 text-sm disabled:bg-[#F8FAFC]"
                />
              </div>
            </div>

            <div className="mt-4">
              <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                Detailed Description of Work Completed
              </label>
              <textarea
                rows={3}
                disabled={!isActivated}
                placeholder="Describe tasks implemented, deliverables completed, blockers resolved..."
                value={logDescription}
                onChange={(e) => setLogDescription(e.target.value)}
                className="w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2.5 text-sm disabled:bg-[#F8FAFC]"
              />
            </div>

            <div className="mt-4">
              <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                Additional Remarks (Optional)
              </label>
              <input
                type="text"
                disabled={!isActivated}
                placeholder="Any handoff notes, sprint blockers, or context..."
                value={logRemarks}
                onChange={(e) => setLogRemarks(e.target.value)}
                className="w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2 text-sm disabled:bg-[#F8FAFC]"
              />
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                disabled={!isActivated || submittingLog}
                onClick={() => handleWorkLogSave('DRAFT')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] px-4 py-2 text-xs font-semibold text-[#0F172A] disabled:opacity-50"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>{editingLogId ? 'Save Draft Changes' : 'Save as Draft'}</span>
              </button>
              <button
                type="button"
                disabled={!isActivated || submittingLog}
                onClick={() => handleWorkLogSave('SUBMIT')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] px-5 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{editingLogId ? 'Update & Submit to Manager' : 'Submit to Manager'}</span>
              </button>
            </div>
          </div>
            </div>

            <div className="lg:col-span-5 flex lg:justify-end">
              <WorkCalendar
                monthKey={calendarMonth}
                selectedDate={logDate}
                todayISO={todayISO}
                workLogs={calendarLogs}
                approvedLeaves={calendarLeaves}
                disableIneligibleDates={true}
                onMonthChange={setCalendarMonth}
                onSelectDate={handleSelectCalendarDateForLog}
              />
            </div>
          </div>

          {/* Recent Logs Table */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
              <h3 className="font-heading text-sm font-bold text-[#0F172A]">
                Recent Work Logs ({filterMonth})
              </h3>
              <input
                type="month"
                value={filterMonth}
                onChange={(e) => setFilterMonth(e.target.value)}
                className="rounded-lg border border-[#E2E8F0] px-2.5 py-1 text-xs"
              />
            </div>

            {loadingLogs ? (
              <div className="p-8 text-center">
                <Loader2 className="w-5 h-5 animate-spin text-[#1D4ED8] mx-auto" />
              </div>
            ) : workLogs.length === 0 ? (
              <p className="p-8 text-center text-xs text-[#64748B]">
                No work logs recorded for this period.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                    <tr>
                      <th className="py-3 px-4 font-semibold">Date</th>
                      <th className="py-3 px-4 font-semibold">Hours</th>
                      <th className="py-3 px-4 font-semibold">Project &amp; Work Summary</th>
                      <th className="py-3 px-4 font-semibold">Approval</th>
                      <th className="py-3 px-4 font-semibold">Payment</th>
                      <th className="py-3 px-4 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {workLogs.map((w) => {
                      const isLockedApproval =
                        w.approvalStatus === 'MANAGER_APPROVED' ||
                        w.approvalStatus === 'PENDING_ADMIN_APPROVAL' ||
                        w.approvalStatus === 'ADMIN_APPROVED';
                      const canEdit = w.paymentStatus === 'UNPAID' && !isLockedApproval;
                      const canRequestCorrection =
                        w.paymentStatus === 'UNPAID' && isLockedApproval;
                      const canSubmit =
                        w.approvalStatus === 'DRAFT' ||
                        w.approvalStatus === 'RETURNED_FOR_CORRECTION' ||
                        w.approvalStatus === 'MANAGER_REJECTED' ||
                        w.approvalStatus === 'ADMIN_REJECTED';
                      return (
                        <tr key={w.id} className="hover:bg-[#F8FAFC]/60">
                          <td className="py-3 px-4 whitespace-nowrap">
                            <p className="font-semibold text-[#0F172A]">{w.workDate}</p>
                            {w.startTime && w.endTime && (
                              <p className="text-[11px] text-[#64748B]">
                                {w.startTime}–{w.endTime} ({w.breakMinutes ?? 0}m break)
                              </p>
                            )}
                          </td>
                          <td className="py-3 px-4 font-semibold text-[#1D4ED8] whitespace-nowrap">
                            {w.hoursWorked} hrs
                          </td>
                          <td className="py-3 px-4 max-w-md">
                            {w.projectName && (
                              <span className="inline-block rounded bg-[#EFF6FF] px-2 py-0.5 text-[10px] font-bold text-[#1D4ED8] mb-1">
                                {w.projectName}
                              </span>
                            )}
                            <p className="text-[#0F172A]">{w.workDescription}</p>
                            {w.remarks && (
                              <p className="mt-1 text-[11px] text-[#64748B]">
                                Remarks: {w.remarks}
                              </p>
                            )}
                            {w.hasAttachment && (
                              <a
                                href={`/api/employee/work-logs/${w.id}/attachment`}
                                className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D4ED8] hover:underline"
                              >
                                <Download className="w-3 h-3" /> {w.attachmentName || 'Attachment'}
                              </a>
                            )}
                            {w.rejectionReason && (
                              <p className="mt-1 text-[11px] text-red-700 bg-red-50 rounded px-2 py-1">
                                Feedback: {w.rejectionReason}
                              </p>
                            )}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <StatusBadge status={w.approvalStatus} />
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <StatusBadge status={w.paymentStatus} />
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                            <button
                              type="button"
                              onClick={() => startEditLog(w)}
                              className="rounded-lg border border-[#E2E8F0] px-2.5 py-1 font-semibold text-[#0F172A] hover:border-[#1D4ED8]"
                            >
                              Edit Work Log
                            </button>
                            {canEdit && canSubmit && (
                              <button
                                type="button"
                                onClick={() => handleSubmitExisting(w.id)}
                                className="rounded-lg bg-[#1D4ED8] px-2.5 py-1 font-semibold text-white hover:bg-[#1E40AF]"
                              >
                                {w.approvalStatus === 'DRAFT' ? 'Submit to Manager' : 'Resubmit'}
                              </button>
                            )}
                            {w.paymentStatus !== 'UNPAID' && (
                              <span className="inline-flex items-center gap-1 text-[11px] text-[#64748B]">
                                <Lock className="w-3 h-3" /> Paid
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* WORK HISTORY */}
      {activeTab === 'history' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-5 flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1">
                <button
                  type="button"
                  onClick={() => setHistoryViewMode('calendar')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    historyViewMode === 'calendar'
                      ? 'bg-white text-[#1D4ED8] shadow-2xs'
                      : 'text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5" />
                  Calendar View
                </button>
                <button
                  type="button"
                  onClick={() => setHistoryViewMode('list')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    historyViewMode === 'list'
                      ? 'bg-white text-[#1D4ED8] shadow-2xs'
                      : 'text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  <History className="w-3.5 h-3.5" />
                  List View
                </button>
              </div>
            </div>

            {historyViewMode === 'list' && (
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#64748B] mb-1">Period</label>
                <select
                  value={filterPeriod}
                  onChange={(e) => setFilterPeriod(e.target.value as any)}
                  className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
                >
                  <option value="all">All Time</option>
                  <option value="today">Today</option>
                  <option value="yesterday">Yesterday</option>
                  <option value="week">This Week</option>
                  <option value="month">This Month</option>
                  <option value="prev_month">Previous Month</option>
                  <option value="custom">Custom Range</option>
                </select>
              </div>
              {filterPeriod === 'month' && (
                <div>
                  <label className="block text-[11px] font-semibold text-[#64748B] mb-1">Month</label>
                  <input
                    type="month"
                    value={filterMonth}
                    onChange={(e) => {
                      setFilterFrom('');
                      setFilterTo('');
                      setFilterMonth(e.target.value);
                    }}
                    className="rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                  />
                </div>
              )}
              <div>
                <label className="block text-[11px] font-semibold text-[#64748B] mb-1">Status</label>
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
                >
                  <option value="">All Statuses</option>
                  <option value="DRAFT">Draft</option>
                  <option value="PENDING_MANAGER_APPROVAL">Pending Manager Approval</option>
                  <option value="MANAGER_APPROVED">Manager Approved</option>
                  <option value="RETURNED_FOR_CORRECTION">Returned for Correction</option>
                  <option value="MANAGER_REJECTED">Manager Rejected</option>
                  <option value="ADMIN_APPROVED">Admin Approved</option>
                  <option value="ADMIN_REJECTED">Admin Rejected</option>
                </select>
              </div>
              {filterPeriod === 'custom' && (
                <>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#64748B] mb-1">From</label>
                    <input
                      type="date"
                      value={filterFrom}
                      onChange={(e) => setFilterFrom(e.target.value)}
                      className="rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#64748B] mb-1">To</label>
                    <input
                      type="date"
                      value={filterTo}
                      onChange={(e) => setFilterTo(e.target.value)}
                      className="rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                    />
                  </div>
                </>
              )}
            </div>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  exportRowsToCsv(
                    `lcaptech-work-history-${filterMonth || 'custom'}.csv`,
                    workLogs.map((w) => ({
                      Date: w.workDate,
                      Hours: w.hoursWorked,
                      Project: w.projectName || '',
                      Description: w.workDescription,
                      ApprovalStatus: w.approvalStatus,
                      PaymentStatus: w.paymentStatus,
                    }))
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#0F172A]"
              >
                <Download className="w-3.5 h-3.5" /> CSV
              </button>
              <button
                type="button"
                onClick={() =>
                  exportRowsToExcel(
                    `lcaptech-work-history-${filterMonth || 'custom'}.xlsx`,
                    'Work History',
                    workLogs.map((w) => ({
                      Date: w.workDate,
                      Hours: w.hoursWorked,
                      Project: w.projectName || '',
                      Description: w.workDescription,
                      ApprovalStatus: w.approvalStatus,
                      PaymentStatus: w.paymentStatus,
                    }))
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D4ED8] px-3 py-2 text-xs font-semibold text-white"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" /> Excel
              </button>
            </div>
          </div>

          {historyViewMode === 'calendar' ? (
            <div className="space-y-5">
              <WorkCalendarSummary
                monthKey={calendarMonth}
                workLogs={calendarLogs}
                approvedLeaves={calendarLeaves}
              />

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <div className="lg:col-span-7">
                  <AnimatePresence mode="wait">
                    {selectedHistoryDate ? (
                      <motion.div
                        key={selectedHistoryDate}
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={shouldReduceMotion ? undefined : { opacity: 0, y: -6 }}
                    transition={{
                      duration: shouldReduceMotion ? 0 : 0.2,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-6 shadow-2xs space-y-4"
                  >
                    {(() => {
                      const dayLogs = calendarLogs.filter(
                        (w) => w.workDate === selectedHistoryDate
                      );
                      const dayLeaves = calendarLeaves.filter(
                        (lv) =>
                          selectedHistoryDate >= lv.fromDate && selectedHistoryDate <= lv.toDate
                      );
                      const combinedHours = dayLogs.reduce(
                        (acc, w) => acc + Number(w.hoursWorked || 0),
                        0
                      );
                      const [yy, mm, dd] = selectedHistoryDate.split('-').map(Number);
                      const formattedDate = new Intl.DateTimeFormat('en-IN', {
                        weekday: 'long',
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                        timeZone: 'UTC',
                      }).format(new Date(Date.UTC(yy, mm - 1, dd)));

                      return (
                        <>
                          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F5F9] pb-3.5">
                            <div>
                              <h3 className="text-[15px] font-bold text-[#0F172A]">
                                {formattedDate}
                              </h3>
                              <p className="text-xs text-[#64748B]">
                                {profileData?.fullName || user?.fullName} ({profileData?.employeeCode || '—'})
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              {dayLogs.length > 0 && (
                                <span className="rounded-full bg-[#EFF6FF] border border-[#BFDBFE] px-3 py-1 text-xs font-bold text-[#1D4ED8]">
                                  Combined Hours: {Number(combinedHours.toFixed(2))} hrs
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => setSelectedHistoryDate(null)}
                                className="rounded-lg border border-[#E2E8F0] px-2.5 py-1 text-xs font-semibold text-[#64748B] hover:text-[#0F172A]"
                              >
                                Close
                              </button>
                            </div>
                          </div>

                          {dayLeaves.length > 0 && (
                            <div className="rounded-xl border border-teal-200 bg-teal-50/80 px-4 py-3 text-xs text-teal-900">
                              <span className="font-bold">Approved Leave:</span>{' '}
                              {dayLeaves
                                .map(
                                  (lv) =>
                                    `${lv.leaveType} (${lv.durationType.replace(/_/g, ' ')}) — ${lv.reason || 'Approved'}`
                                )
                                .join(' | ')}
                            </div>
                          )}

                          {dayLogs.length === 0 ? (
                            <div className="rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] py-8 text-center">
                              <p className="text-xs font-medium text-[#64748B]">
                                No work recorded for this date.
                              </p>
                            </div>
                          ) : (
                            <div className="space-y-4">
                              {dayLogs.map((w) => {
                                const mgrStage =
                                  w.approvalStatus === 'DRAFT'
                                    ? 'DRAFT'
                                    : w.approvalStatus === 'PENDING_MANAGER_APPROVAL'
                                      ? 'PENDING_MANAGER_APPROVAL'
                                      : w.approvalStatus === 'RETURNED_FOR_CORRECTION'
                                        ? 'RETURNED_FOR_CORRECTION'
                                        : w.approvalStatus === 'MANAGER_REJECTED'
                                          ? 'MANAGER_REJECTED'
                                          : 'MANAGER_APPROVED';
                                const adminStage =
                                  w.approvalStatus === 'ADMIN_APPROVED'
                                    ? 'ADMIN_APPROVED'
                                    : w.approvalStatus === 'ADMIN_REJECTED'
                                      ? 'ADMIN_REJECTED'
                                      : w.approvalStatus === 'MANAGER_APPROVED' ||
                                          w.approvalStatus === 'PENDING_ADMIN_APPROVAL'
                                        ? 'PENDING_ADMIN_APPROVAL'
                                        : 'WAITING_MANAGER';

                                return (
                                  <div
                                    key={w.id}
                                    className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/60 p-4 space-y-3 text-xs"
                                  >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <div>
                                        <p className="text-sm font-bold text-[#0F172A]">
                                          {w.projectName || 'General Project Work'}
                                        </p>
                                        <p className="text-[11px] text-[#64748B]">
                                          Submitted:{' '}
                                          {w.submittedAt
                                            ? new Date(w.submittedAt).toLocaleString()
                                            : w.createdAt
                                              ? new Date(w.createdAt).toLocaleString()
                                              : 'Draft'}
                                        </p>
                                      </div>
                                      <span className="rounded-lg bg-white border border-[#E2E8F0] px-2.5 py-1 font-bold text-[#1D4ED8]">
                                        {Number(w.hoursWorked)} hrs
                                      </span>
                                    </div>

                                    <div>
                                      <p className="text-[11px] font-semibold text-[#64748B]">
                                        Work Description
                                      </p>
                                      <p className="mt-0.5 text-[#0F172A] whitespace-pre-wrap">
                                        {w.workDescription}
                                      </p>
                                    </div>

                                    {w.remarks && (
                                      <div>
                                        <p className="text-[11px] font-semibold text-[#64748B]">
                                          Additional Remarks
                                        </p>
                                        <p className="mt-0.5 text-[#334155]">{w.remarks}</p>
                                      </div>
                                    )}

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#E2E8F0]">
                                      <div>
                                        <p className="text-[11px] font-semibold text-[#64748B] mb-1">
                                          Manager Approval
                                        </p>
                                        <StatusBadge status={mgrStage} />
                                        {w.managerDecisionAt && (
                                          <p className="mt-1 text-[11px] text-[#64748B]">
                                            {new Date(w.managerDecisionAt).toLocaleString()}
                                          </p>
                                        )}
                                        {w.managerRemarks && (
                                          <p className="mt-0.5 text-[11px] text-[#334155]">
                                            Remarks: {w.managerRemarks}
                                          </p>
                                        )}
                                      </div>
                                      <div>
                                        <p className="text-[11px] font-semibold text-[#64748B] mb-1">
                                          Admin Approval
                                        </p>
                                        {adminStage === 'WAITING_MANAGER' ? (
                                          <span className="text-[11px] text-[#94A3B8]">
                                            Awaiting Manager
                                          </span>
                                        ) : (
                                          <StatusBadge status={adminStage} />
                                        )}
                                        {w.adminDecisionAt && (
                                          <p className="mt-1 text-[11px] text-[#64748B]">
                                            {new Date(w.adminDecisionAt).toLocaleString()}
                                          </p>
                                        )}
                                        {w.adminRemarks && (
                                          <p className="mt-0.5 text-[11px] text-[#334155]">
                                            Remarks: {w.adminRemarks}
                                          </p>
                                        )}
                                      </div>
                                    </div>

                                    {w.rejectionReason && (
                                      <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-700">
                                        <span className="font-bold">Rejection Reason:</span>{' '}
                                        {w.rejectionReason}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </>
                      );
                    })()}
                  </motion.div>
                    ) : (
                      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center text-xs text-[#64748B]">
                        Select any date on the calendar to view work logs and approval details.
                      </div>
                    )}
                  </AnimatePresence>
                </div>

                <div className="lg:col-span-5 flex lg:justify-end">
                  <WorkCalendar
                    monthKey={calendarMonth}
                    selectedDate={selectedHistoryDate}
                    todayISO={todayISO}
                    workLogs={calendarLogs}
                    approvedLeaves={calendarLeaves}
                    disableIneligibleDates={false}
                    onMonthChange={setCalendarMonth}
                    onSelectDate={(d) => setSelectedHistoryDate(d)}
                  />
                </div>
              </div>
            </div>
          ) : (
            <>
          <div className="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF]/70 px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[#0F172A]">
              Showing {workLogs.length} work {workLogs.length === 1 ? 'entry' : 'entries'} for
              selected period
            </span>
            <span className="font-bold text-[#1D4ED8]">
              Total Working Hours:{' '}
              {workLogs.reduce((sum, w) => sum + Number(w.hoursWorked || 0), 0).toFixed(2)} hrs
            </span>
          </div>

          <div className="rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden">
            {workLogs.length === 0 ? (
              <p className="p-8 text-center text-xs text-[#64748B]">
                No work entries found for the selected filter.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                    <tr>
                      <th className="py-3 px-4 font-semibold">Work Date</th>
                      <th className="py-3 px-4 font-semibold">Working Hours</th>
                      <th className="py-3 px-4 font-semibold">Work Description</th>
                      <th className="py-3 px-4 font-semibold">Manager Approval</th>
                      <th className="py-3 px-4 font-semibold">Admin Approval</th>
                      <th className="py-3 px-4 font-semibold">Payment Status</th>
                      <th className="py-3 px-4 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {workLogs.map((w) => {
                      const mgrStage =
                        w.approvalStatus === 'DRAFT'
                          ? 'DRAFT'
                          : w.approvalStatus === 'PENDING_MANAGER_APPROVAL'
                            ? 'PENDING_MANAGER_APPROVAL'
                            : w.approvalStatus === 'RETURNED_FOR_CORRECTION'
                              ? 'RETURNED_FOR_CORRECTION'
                              : w.approvalStatus === 'MANAGER_REJECTED'
                                ? 'MANAGER_REJECTED'
                                : 'MANAGER_APPROVED';
                      const adminStage =
                        w.approvalStatus === 'ADMIN_APPROVED'
                          ? 'ADMIN_APPROVED'
                          : w.approvalStatus === 'ADMIN_REJECTED'
                            ? 'ADMIN_REJECTED'
                            : w.approvalStatus === 'MANAGER_APPROVED' ||
                                w.approvalStatus === 'PENDING_ADMIN_APPROVAL'
                              ? 'PENDING_ADMIN_APPROVAL'
                              : 'WAITING_MANAGER';
                      const isLockedApproval =
                        w.approvalStatus === 'MANAGER_APPROVED' ||
                        w.approvalStatus === 'PENDING_ADMIN_APPROVAL' ||
                        w.approvalStatus === 'ADMIN_APPROVED';
                      const canEdit = w.paymentStatus === 'UNPAID' && !isLockedApproval;
                      const canRequestCorrection =
                        w.paymentStatus === 'UNPAID' && isLockedApproval;
                      return (
                        <tr key={w.id} className="hover:bg-[#F8FAFC]/60">
                          <td className="py-3 px-4 font-semibold text-[#0F172A] whitespace-nowrap">
                            {w.workDate}
                          </td>
                          <td className="py-3 px-4 font-bold text-[#1D4ED8] whitespace-nowrap">
                            {w.hoursWorked} hrs
                          </td>
                          <td className="py-3 px-4 max-w-md">
                            <p className="text-[#0F172A]">{w.workDescription}</p>
                            {w.rejectionReason && (
                              <p className="mt-1 text-[11px] text-red-700 bg-red-50 rounded px-2 py-1">
                                Feedback: {w.rejectionReason}
                              </p>
                            )}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <StatusBadge status={mgrStage} />
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            {adminStage === 'WAITING_MANAGER' ? (
                              <span className="text-[11px] text-[#94A3B8]">Awaiting Manager</span>
                            ) : (
                              <StatusBadge status={adminStage} />
                            )}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <StatusBadge status={w.paymentStatus} />
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => startEditLog(w)}
                                className="rounded-lg border border-[#E2E8F0] px-2.5 py-1 font-semibold text-[#0F172A] hover:border-[#1D4ED8]"
                              >
                                Edit
                              </button>
                            )}
                            {canRequestCorrection && (
                              <button
                                type="button"
                                onClick={() => setCorrectionModalLog(w)}
                                className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 font-semibold text-amber-800"
                              >
                                Correction
                              </button>
                            )}
                            {w.paymentStatus !== 'UNPAID' && (
                              <span className="inline-flex items-center gap-1 text-[11px] text-[#64748B]">
                                <Lock className="w-3 h-3" /> Locked
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
            </>
          )}
        </div>
      )}

      {/* SALARY & PAYMENTS */}
      {activeTab === 'salary' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
              <p className="text-xs text-[#64748B]">Total Approved Hours</p>
              <p className="mt-1 font-heading text-2xl font-bold text-[#0F172A]">
                {paymentsData.summary?.totalApprovedHours || '0.00'} hrs
              </p>
            </div>
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
              <p className="text-xs text-[#64748B]">Total Salary Earned</p>
              <p className="mt-1 font-heading text-2xl font-bold text-[#1D4ED8]">
                {formatInr(paymentsData.summary?.totalSalaryEarned)}
              </p>
            </div>
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
              <p className="text-xs text-[#64748B]">Total Salary Paid</p>
              <p className="mt-1 font-heading text-2xl font-bold text-emerald-700">
                {formatInr(paymentsData.summary?.totalSalaryPaid)}
              </p>
            </div>
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
              <p className="text-xs text-[#64748B]">Pending Salary Balance</p>
              <p className="mt-1 font-heading text-2xl font-bold text-amber-700">
                {formatInr(paymentsData.summary?.pendingSalaryBalance)}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
                Approved Compensation Rate
              </p>
              <p className="mt-1 font-heading text-2xl font-bold text-[#0F172A]">
                {paymentsData.currentHourlyRate
                  ? `${formatInr(paymentsData.currentHourlyRate)} / hour`
                  : 'Pending Admin Rate Assignment'}
              </p>
              <p className="mt-1 text-xs text-[#64748B]">
                Salaries are processed externally by LCAPTECH Finance and credited to your verified
                bank account.
              </p>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EFF6FF] text-[#1D4ED8]">
              <CreditCard className="w-6 h-6" />
            </div>
          </div>

          <div className="rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E2E8F0]">
              <h3 className="font-heading text-sm font-bold text-[#0F172A]">
                Salary Remittance History
              </h3>
            </div>
            {loadingPayments ? (
              <div className="p-8 text-center">
                <Loader2 className="w-5 h-5 animate-spin text-[#1D4ED8] mx-auto" />
              </div>
            ) : paymentsData.payments.length === 0 ? (
              <p className="p-8 text-center text-xs text-[#64748B]">
                No salary payments recorded yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                    <tr>
                      <th className="py-3 px-4 font-semibold">Payment Date</th>
                      <th className="py-3 px-4 font-semibold">Payroll Period</th>
                      <th className="py-3 px-4 font-semibold">Approved Hrs</th>
                      <th className="py-3 px-4 font-semibold">Net Paid</th>
                      <th className="py-3 px-4 font-semibold">Method &amp; Reference</th>
                      <th className="py-3 px-4 font-semibold text-right">Receipt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {paymentsData.payments.map((p) => (
                      <tr key={p.id}>
                        <td className="py-3 px-4 font-semibold text-[#0F172A]">{p.paymentDate}</td>
                        <td className="py-3 px-4 text-[#475569]">
                          {p.payroll.periodStart} to {p.payroll.periodEnd}
                        </td>
                        <td className="py-3 px-4">{p.payroll.totalApprovedHours} hrs</td>
                        <td className="py-3 px-4 font-bold text-emerald-700">
                          {formatInr(p.amount)}
                        </td>
                        <td className="py-3 px-4 text-[#475569]">
                          {p.paymentMethod} · <span className="font-mono">{p.transactionReference}</span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          {p.receipt ? (
                            <button
                              type="button"
                              onClick={() => setSelectedReceipt(p.receipt)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE] px-3 py-1.5 font-semibold text-[#1D4ED8]"
                            >
                              <Receipt className="w-3.5 h-3.5" />
                              <span>{p.receipt.receiptNumber}</span>
                            </button>
                          ) : (
                            '—'
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* PAYMENT RECEIPTS & SALARY SLIPS */}
      {activeTab === 'receipts' && (
        <div className="space-y-6">
          <EmployeeSalarySlipsSection />

          <div>
            <h2 className="font-heading text-xl font-bold text-[#0F172A]">
              Official Salary Payment Receipts
            </h2>
            <p className="text-xs text-[#64748B]">
              Tamper-proof A4 PDF receipts with masked bank details and QR verification ID.
            </p>
          </div>
          {paymentsData.payments.filter((p) => p.receipt).length === 0 ? (
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center text-xs text-[#64748B]">
              No salary payment receipts generated yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {paymentsData.payments
                .filter((p) => p.receipt)
                .map((p) => (
                  <div
                    key={p.id}
                    className="rounded-2xl border border-[#E2E8F0] bg-white p-5 flex items-center justify-between gap-4"
                  >
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8]">
                        {p.receipt.receiptNumber}
                      </p>
                      <p className="mt-1 font-heading text-lg font-bold text-[#0F172A]">
                        {formatInr(p.amount)}
                      </p>
                      <p className="text-xs text-[#64748B]">
                        Paid {p.paymentDate} · {p.paymentMethod}
                      </p>
                    </div>
                    <div className="flex flex-col gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedReceipt(p.receipt)}
                        className="rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] px-3.5 py-2 text-xs font-semibold text-white"
                      >
                        View Receipt
                      </button>
                      <a
                        href={getReceiptPdfUrl('employee', p.receipt.id, false)}
                        className="rounded-xl border border-[#E2E8F0] px-3.5 py-1.5 text-center text-xs font-semibold text-[#0F172A]"
                      >
                        Download PDF
                      </a>
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}
        </>
      )}

      {/* NOTIFICATIONS */}
      {activeTab === 'leaves' && (
        <EmployeeLeavePanel
          todayISO={todayISO}
          onLeaveChanged={() => {
            loadOverview();
            loadWorkLogs();
          }}
        />
      )}

      {activeTab === 'notifications' && <NotificationsPanel onNavigateTab={setTab} />}

      {/* SECURITY */}
      {activeTab === 'security' && <ChangePasswordPanel />}

      {/* Correction Request Modal */}
      {correctionModalLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setCorrectionModalLog(null)}
            className="fixed inset-0 bg-[#0F172A]/45 backdrop-blur-[2px]"
          />
          <form
            onSubmit={handleRequestCorrection}
            className="relative z-10 w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl space-y-4"
          >
            <h3 className="font-heading text-lg font-bold text-[#0F172A]">
              Request Approved Log Correction
            </h3>
            <p className="text-xs text-[#64748B]">
              Work Date: <strong>{correctionModalLog.workDate}</strong> ({correctionModalLog.hoursWorked}{' '}
              hrs). Your Reporting Manager will be notified immediately.
            </p>
            <textarea
              required
              rows={3}
              minLength={5}
              placeholder="Explain the exact adjustment needed..."
              value={correctionReason}
              onChange={(e) => setCorrectionReason(e.target.value)}
              className="w-full rounded-xl border border-[#E2E8F0] p-3 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCorrectionModalLog(null)}
                className="rounded-xl border border-[#E2E8F0] px-4 py-2 text-xs font-semibold text-[#475569]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white"
              >
                Send Request
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Receipt Modal */}
      {selectedReceipt && (
        <ReceiptViewerModal
          receipt={selectedReceipt}
          role="employee"
          onClose={() => setSelectedReceipt(null)}
        />
      )}
    </PortalLayout>
  );
}
