import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  AlertCircle,
  BarChart3,
  Bell,
  Briefcase,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Copy,
  CreditCard,
  Download,
  Eye,
  EyeOff,
  IndianRupee,
  LayoutDashboard,
  Loader2,
  LogOut,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  Settings,
  Shield,
  Sliders,
  Trash2,
  TrendingUp,
  User,
  Users,
} from 'lucide-react';
import { apiRequest, getReceiptPdfUrl } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { PortalLayout, type SidebarNavItem } from '../components/PortalLayout';
import { ChangePasswordPanel } from '../components/ChangePasswordPanel';
import { NotificationsPanel } from '../components/NotificationsPanel';
import { ReceiptViewerModal } from '../components/ReceiptViewerModal';
import { AdminSalaryStudio } from '../components/AdminSalaryStudio';
import { AdminReportsAnalytics } from '../components/AdminReportsAnalytics';
import { AdminLeaveConfigPanel } from '../components/AdminLeaveConfigPanel';
import { AdminLeaveManagementPanel } from '../components/AdminLeaveManagementPanel';
import { AdminProfitLossPanel } from '../components/AdminProfitLossPanel';
import { AdminEmployeeFinanceTab } from '../components/AdminEmployeeFinanceTab';

function formatInr(amount: string | number | null | undefined): string {
  const num = Number(amount || 0);
  return `₹${num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function getTodayKolkataISO(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  return `${parts.find((p) => p.type === 'year')?.value}-${parts.find((p) => p.type === 'month')?.value}-${parts.find((p) => p.type === 'day')?.value}`;
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    VERIFIED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    ADMIN_APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    MANAGER_APPROVED: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
    PENDING_ADMIN_APPROVAL: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
    PAID: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    CALCULATED: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
    SALARY_CALCULATED: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
    PAYMENT_PENDING: 'bg-amber-50 text-amber-800 border-amber-200',
    PENDING_ADMIN_ACTIVATION: 'bg-amber-50 text-amber-800 border-amber-200',
    PENDING_VERIFICATION: 'bg-amber-50 text-amber-800 border-amber-200',
    PENDING_APPROVAL: 'bg-amber-50 text-amber-800 border-amber-200',
    PENDING_MANAGER_APPROVAL: 'bg-amber-50 text-amber-800 border-amber-200',
    RETURNED_FOR_CORRECTION: 'bg-amber-50 text-amber-800 border-amber-200',
    SUSPENDED: 'bg-red-50 text-red-700 border-red-200',
    REJECTED: 'bg-red-50 text-red-700 border-red-200',
    MANAGER_REJECTED: 'bg-red-50 text-red-700 border-red-200',
    ADMIN_REJECTED: 'bg-red-50 text-red-700 border-red-200',
    INACTIVE: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]',
    ARCHIVED: 'bg-[#F1F5F9] text-[#64748B] border-[#CBD5E1]',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
        map[status] || 'bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]'
      }`}
    >
      {status.replace(/_/g, ' ')}
    </span>
  );
}

export function AdminDashboard() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, refreshUser } = useAuth();
  const activeTab = searchParams.get('tab') || 'overview';
  const setTab = (tab: string) => setSearchParams({ tab });

  const [bannerMsg, setBannerMsg] = useState('');
  const [bannerErr, setBannerErr] = useState('');

  // Overview
  const [overview, setOverview] = useState<any>(null);
  const [financeOverview, setFinanceOverview] = useState<any>(null);
  const [ovLoading, setOvLoading] = useState(false);
  const [ovPeriod, setOvPeriod] = useState<'month' | 'prev_month' | 'all' | 'month_wise' | 'custom'>('month');
  const [ovMonth, setOvMonth] = useState(() => getTodayKolkataISO().slice(0, 7));
  const [ovFrom, setOvFrom] = useState(() => `${getTodayKolkataISO().slice(0, 7)}-01`);
  const [ovTo, setOvTo] = useState(() => getTodayKolkataISO());

  // Employees & Managers
  const [employees, setEmployees] = useState<any[]>([]);
  const [managers, setManagers] = useState<any[]>([]);
  const [empSearch, setEmpSearch] = useState('');
  const [empStatusFilter, setEmpStatusFilter] = useState('');
  const [selectedEmployeeDetail, setSelectedEmployeeDetail] = useState<any>(null);
  const [empProfileTab, setEmpProfileTab] = useState<
    | 'personal'
    | 'employment'
    | 'kyc'
    | 'bank'
    | 'salary_config'
    | 'financial_perf'
    | 'work_history'
    | 'approval_history'
    | 'salary_payments'
    | 'receipts'
    | 'leave_config'
    | 'security'
  >('personal');
  const [deleteEmpTarget, setDeleteEmpTarget] = useState<{
    id: string;
    fullName: string;
    employeeCode: string;
  } | null>(null);
  const [deletingEmp, setDeletingEmp] = useState(false);
  const [empEditMode, setEmpEditMode] = useState(false);
  const [empEditForm, setEmpEditForm] = useState({
    fullName: '',
    phoneNumber: '',
    dateOfBirth: '',
    residentialAddress: '',
    profilePhotoUrl: '',
    gender: '',
    designation: '',
    department: '',
    dateOfJoining: '',
    reportingManagerId: '',
    accountStatus: 'ACTIVE',
    aadhaarNumber: '',
    panNumber: '',
    uanNumber: '',
    pfNumber: '',
    accountHolderName: '',
    bankName: '',
    bankAccountNumber: '',
    ifscCode: '',
    branchName: '',
    accountType: '',
  });
  const [savingEmpEdit, setSavingEmpEdit] = useState(false);
  const [revealedPii, setRevealedPii] = useState<any>(null);
  const [revealPwInput, setRevealPwInput] = useState('');
  const [revealingPii, setRevealingPii] = useState(false);
  const [payModalRevealedBank, setPayModalRevealedBank] = useState<any>(null);
  const [payModalRevealPw, setPayModalRevealPw] = useState('');
  const [payModalRevealing, setPayModalRevealing] = useState(false);
  const [empCalcPeriod, setEmpCalcPeriod] = useState<
    'today' | 'yesterday' | 'week' | 'month' | 'prev_month' | 'month_year' | 'custom' | 'all'
  >('month');
  const [empCalcMonth, setEmpCalcMonth] = useState(() => getTodayKolkataISO().slice(0, 7));
  const [empCalcFrom, setEmpCalcFrom] = useState('');
  const [empCalcTo, setEmpCalcTo] = useState('');
  const [empSalarySummary, setEmpSalarySummary] = useState<any>(null);
  const [empSalaryPeriodMeta, setEmpSalaryPeriodMeta] = useState<{ from: string; to: string } | null>(null);
  const [calculatingEmpSalary, setCalculatingEmpSalary] = useState(false);
  const [editingEmp, setEditingEmp] = useState<any>(null);
  const [editingMgr, setEditingMgr] = useState<any>(null);

  // Create Employee Modal
  const [showCreateEmp, setShowCreateEmp] = useState(false);
  const [newEmp, setNewEmp] = useState({
    fullName: '',
    email: '',
    phoneNumber: '+91 ',
    designation: 'Power Platform Developer',
    department: 'Microsoft Practice',
    dateOfJoining: getTodayKolkataISO(),
    reportingManagerId: '',
    hourlyRate: '750',
    accountStatus: 'ACTIVE',
  });

  // Create Manager Modal & One-time Credentials Modal & Manager Profile Modal
  const [showCreateMgr, setShowCreateMgr] = useState(false);
  const [newMgr, setNewMgr] = useState({
    fullName: '',
    email: '',
    phoneNumber: '+91 ',
    department: 'Microsoft Practice',
    designation: 'Delivery Manager',
    dateOfJoining: getTodayKolkataISO(),
    accountStatus: 'ACTIVE',
    initialPassword: '',
  });
  const [createdManagerCreds, setCreatedManagerCreds] = useState<{
    managerCode: string;
    fullName: string;
    email: string;
    temporaryPassword: string;
  } | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [selectedManagerDetail, setSelectedManagerDetail] = useState<any>(null);
  const [mgrDetailForm, setMgrDetailForm] = useState({
    fullName: '',
    email: '',
    phoneNumber: '',
    department: '',
    designation: '',
  });
  const [mgrPwNew, setMgrPwNew] = useState('');
  const [mgrPwConfirm, setMgrPwConfirm] = useState('');
  const [showMgrPw, setShowMgrPw] = useState(false);
  const [mgrPwBusy, setMgrPwBusy] = useState(false);
  const [assignEmpToMgrId, setAssignEmpToMgrId] = useState('');

  // Transfer Manager Modal
  const [transferSourceMgr, setTransferSourceMgr] = useState<any>(null);
  const [transferTargetMgrId, setTransferTargetMgrId] = useState('');

  // Reset Credential Modal
  const [resetCredTarget, setResetCredTarget] = useState<{
    kind: 'employees' | 'managers';
    id: string;
    name: string;
  } | null>(null);
  const [resetNewPassword, setResetNewPassword] = useState('');

  // Global Work Logs & Admin Approval Monitoring
  const [globalLogs, setGlobalLogs] = useState<any[]>([]);
  const [logStatusFilter, setLogStatusFilter] = useState('');
  const [logEmpFilter, setLogEmpFilter] = useState('');
  const [logMgrFilter, setLogMgrFilter] = useState('');
  const [selectedAdminLogIds, setSelectedAdminLogIds] = useState<string[]>([]);
  const [adminReviewModal, setAdminReviewModal] = useState<{
    log: any;
    mode: 'reject' | 'return';
  } | null>(null);
  const [adminReviewText, setAdminReviewText] = useState('');
  const [adminBusy, setAdminBusy] = useState(false);

  // Salary Rates & Payroll
  const [detailRateValue, setDetailRateValue] = useState('800');
  const [detailBillingRateValue, setDetailBillingRateValue] = useState('');
  const [detailRateEffectiveFrom, setDetailRateEffectiveFrom] = useState(getTodayKolkataISO());
  const [savingDetailRate, setSavingDetailRate] = useState(false);
  const [salaryInitialEmpId, setSalaryInitialEmpId] = useState('');
  const [payrolls, setPayrolls] = useState<any[]>([]);

  // Record External Payment Modal + Step 5 Confirmation Popup
  const [payModalPayroll, setPayModalPayroll] = useState<any>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('NEFT');
  const [payDate, setPayDate] = useState(getTodayKolkataISO());
  const [payUtr, setPayUtr] = useState('');
  const [payRemarks, setPayRemarks] = useState('');
  const [payProofFile, setPayProofFile] = useState<File | null>(null);
  const [payConfirmed, setPayConfirmed] = useState(false);
  const [showPayConfirmPopup, setShowPayConfirmPopup] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState('');
  const [recordingPayment, setRecordingPayment] = useState(false);

  // Receipts, Reports, Audit, Settings
  const [receipts, setReceipts] = useState<any[]>([]);
  const [receiptEmpFilter, setReceiptEmpFilter] = useState('');
  const [receiptMgrFilter, setReceiptMgrFilter] = useState('');
  const [receiptPeriodFilter, setReceiptPeriodFilter] = useState<
    'all' | 'month' | 'prev_month' | 'month_year' | 'custom'
  >('all');
  const [receiptMonthFilter, setReceiptMonthFilter] = useState(() => getTodayKolkataISO().slice(0, 7));
  const [receiptFromFilter, setReceiptFromFilter] = useState('');
  const [receiptToFilter, setReceiptToFilter] = useState('');
  const [activeReceipt, setActiveReceipt] = useState<any>(null);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [settings, setSettings] = useState<Array<{ key: string; value: string }>>([]);

  const loadCore = useCallback(async () => {
    setOvLoading(true);
    try {
      const ovQs = new URLSearchParams();
      if (ovPeriod === 'custom' && ovFrom && ovTo) {
        if (ovFrom > ovTo) {
          setBannerErr('From Date cannot be after To Date.');
          setOvLoading(false);
          return;
        }
        ovQs.set('period', 'custom');
        ovQs.set('from', ovFrom);
        ovQs.set('to', ovTo);
      } else if (ovPeriod === 'month_wise' && ovMonth) {
        ovQs.set('month', ovMonth);
      } else {
        ovQs.set('period', ovPeriod);
      }

      const [ov, finOv, empRes, mgrRes] = await Promise.all([
        apiRequest<any>(`/api/admin/overview?${ovQs.toString()}`),
        apiRequest<any>(`/api/admin/finance/overview?${ovQs.toString()}`),
        apiRequest<{ employees: any[] }>(
          `/api/admin/employees?search=${encodeURIComponent(empSearch)}&status=${encodeURIComponent(empStatusFilter)}`
        ),
        apiRequest<{ managers: any[] }>('/api/admin/managers'),
      ]);
      setOverview(ov);
      setFinanceOverview(finOv);
      setEmployees(empRes.employees || []);
      setManagers(mgrRes.managers || []);
    } catch (err: any) {
      setBannerErr(err.message || 'Unable to load admin overview.');
    } finally {
      setOvLoading(false);
    }
  }, [empSearch, empStatusFilter, ovPeriod, ovMonth, ovFrom, ovTo]);

  const loadWorkLogs = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      const effectiveStatus =
        logStatusFilter || (activeTab === 'approvals' ? 'AWAITING_ADMIN' : '');
      if (effectiveStatus) qs.set('status', effectiveStatus);
      if (logEmpFilter) qs.set('employeeId', logEmpFilter);
      if (logMgrFilter) qs.set('managerId', logMgrFilter);
      const res = await apiRequest<{ workLogs: any[] }>(`/api/admin/work-logs?${qs.toString()}`);
      setGlobalLogs(res.workLogs || []);
      setSelectedAdminLogIds([]);
    } catch {
      setGlobalLogs([]);
    }
  }, [activeTab, logStatusFilter, logEmpFilter, logMgrFilter]);

  const loadPayrollsAndReceipts = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (receiptEmpFilter) qs.set('employeeId', receiptEmpFilter);
      if (receiptMgrFilter) qs.set('managerId', receiptMgrFilter);
      if (receiptPeriodFilter === 'custom' && receiptFromFilter && receiptToFilter) {
        qs.set('from', receiptFromFilter);
        qs.set('to', receiptToFilter);
      } else if (receiptPeriodFilter === 'month_year' && receiptMonthFilter) {
        qs.set('month', receiptMonthFilter);
      } else if (receiptPeriodFilter !== 'all') {
        qs.set('period', receiptPeriodFilter);
      }
      const [pr, rc] = await Promise.all([
        apiRequest<{ payrolls: any[] }>('/api/admin/payroll'),
        apiRequest<{ receipts: any[] }>(
          `/api/admin/receipts${qs.toString() ? `?${qs.toString()}` : ''}`
        ),
      ]);
      setPayrolls(pr.payrolls || []);
      setReceipts(rc.receipts || []);
    } catch {
      setPayrolls([]);
    }
  }, [
    receiptEmpFilter,
    receiptMgrFilter,
    receiptPeriodFilter,
    receiptMonthFilter,
    receiptFromFilter,
    receiptToFilter,
  ]);

  const loadAuditLogs = useCallback(async () => {
    try {
      const res = await apiRequest<{ auditLogs: any[] }>('/api/admin/audit-logs');
      setAuditLogs(res.auditLogs || []);
    } catch {
      setAuditLogs([]);
    }
  }, []);

  const loadSettings = useCallback(async () => {
    try {
      const res = await apiRequest<{ settings: Array<{ key: string; value: string }> }>(
        '/api/admin/settings'
      );
      setSettings(res.settings || []);
    } catch {
      setSettings([]);
    }
  }, []);

  useEffect(() => {
    loadCore();
  }, [loadCore]);

  useEffect(() => {
    if (activeTab === 'worklogs' || activeTab === 'approvals') loadWorkLogs();
    if (['salary', 'payments', 'receipts'].includes(activeTab)) {
      loadPayrollsAndReceipts();
    }
    if (activeTab === 'audit') loadAuditLogs();
    if (activeTab === 'settings') loadSettings();
  }, [
    activeTab,
    loadWorkLogs,
    loadPayrollsAndReceipts,
    loadAuditLogs,
    loadSettings,
  ]);

  // Real-time 20s polling + focus sync across Admin tabs
  useEffect(() => {
    const syncAdmin = () => {
      loadCore();
      refreshUser();
      if (activeTab === 'worklogs' || activeTab === 'approvals') loadWorkLogs();
      if (['salary', 'payments', 'receipts'].includes(activeTab)) {
        loadPayrollsAndReceipts();
      }
    };
    const timer = window.setInterval(syncAdmin, 20000);
    window.addEventListener('focus', syncAdmin);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', syncAdmin);
    };
  }, [activeTab, loadCore, loadWorkLogs, loadPayrollsAndReceipts, refreshUser]);

  const handleCreateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setBannerErr('');
    setBannerMsg('');
    try {
      const res = await apiRequest<{ employee: any; temporaryPassword: string }>(
        '/api/admin/employees',
        { method: 'POST', body: newEmp }
      );
      setShowCreateEmp(false);
      setBannerMsg(
        `Employee ${res.employee.employeeCode} created. Temporary Password (share securely once): ${res.temporaryPassword}`
      );
      await loadCore();
    } catch (err: any) {
      setBannerErr(err.message || 'Failed to create employee.');
    }
  };

  const handleQuickEmployeeAction = async (
    id: string,
    payload: Record<string, unknown>,
    successText: string
  ) => {
    setBannerErr('');
    setBannerMsg('');
    try {
      await apiRequest(`/api/admin/employees/${id}`, { method: 'PUT', body: payload });
      setBannerMsg(successText);
      await loadCore();
      if (selectedEmployeeDetail?.id === id) {
        const det = await apiRequest<{ employee: any }>(`/api/admin/employees/${id}`);
        setSelectedEmployeeDetail(det.employee);
      }
    } catch (err: any) {
      setBannerErr(err.message || 'Action failed.');
    }
  };

  const fetchEmployeeSalaryForProfile = async (
    employeeId: string,
    periodOverride?: string,
    monthOverride?: string,
    fromOverride?: string,
    toOverride?: string
  ) => {
    setCalculatingEmpSalary(true);
    try {
      const p = periodOverride ?? empCalcPeriod;
      const m = monthOverride ?? empCalcMonth;
      const f = fromOverride ?? empCalcFrom;
      const t = toOverride ?? empCalcTo;
      const qs = new URLSearchParams({ employeeId });
      if (p === 'custom' && f && t) {
        qs.set('from', f);
        qs.set('to', t);
      } else if (p === 'month_year' && m) {
        qs.set('month', m);
      } else {
        qs.set('period', p);
      }
      const res = await apiRequest<{
        period: { from: string; to: string };
        employees: any[];
      }>(`/api/admin/salary-summary?${qs.toString()}`);
      setEmpSalaryPeriodMeta(res.period || null);
      setEmpSalarySummary(res.employees?.[0] || null);
    } catch {
      setEmpSalarySummary(null);
    } finally {
      setCalculatingEmpSalary(false);
    }
  };

  const handleOpenEmployeeDetail = async (id: string) => {
    try {
      const res = await apiRequest<{ employee: any }>(`/api/admin/employees/${id}`);
      const emp = res.employee;
      setSelectedEmployeeDetail(emp);
      setEmpProfileTab('personal');
      setEmpEditMode(false);
      setRevealedPii(null);
      setRevealPwInput('');
      setEmpEditForm({
        fullName: emp.fullName || '',
        phoneNumber: emp.phoneNumber || '',
        dateOfBirth: emp.dateOfBirth || '',
        residentialAddress: emp.residentialAddress || '',
        profilePhotoUrl: emp.profilePhotoUrl || '',
        gender: emp.gender || '',
        designation: emp.designation || '',
        department: emp.department || '',
        dateOfJoining: emp.dateOfJoining || '',
        reportingManagerId: emp.reportingManagerId || '',
        accountStatus: emp.user?.accountStatus || 'ACTIVE',
        aadhaarNumber: emp.aadhaarNumber || '',
        panNumber: emp.panNumber || '',
        uanNumber: emp.uanNumber || '',
        pfNumber: emp.pfNumber || '',
        accountHolderName: emp.bankDetails?.accountHolderName || '',
        bankName: emp.bankDetails?.bankName || '',
        bankAccountNumber: emp.bankDetails?.accountNumber || '',
        ifscCode: emp.bankDetails?.ifscCode || '',
        branchName: emp.bankDetails?.branchName || '',
        accountType: emp.bankDetails?.accountType || '',
      });
      const latestRate = emp?.salaryRates?.[0]?.hourlyRate;
      setDetailRateValue(latestRate ? String(latestRate) : '800');
      setDetailRateEffectiveFrom(getTodayKolkataISO());
      await fetchEmployeeSalaryForProfile(id, empCalcPeriod, empCalcMonth, empCalcFrom, empCalcTo);
    } catch (err: any) {
      setBannerErr(err.message || 'Could not load employee details.');
    }
  };

  const handleSaveEmployeeProfileEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmployeeDetail) return;
    setBannerErr('');
    setBannerMsg('');
    setSavingEmpEdit(true);
    try {
      const payload: Record<string, any> = {
        fullName: empEditForm.fullName,
        phoneNumber: empEditForm.phoneNumber,
        dateOfBirth: empEditForm.dateOfBirth,
        residentialAddress: empEditForm.residentialAddress,
        profilePhotoUrl: empEditForm.profilePhotoUrl,
        gender: empEditForm.gender,
        designation: empEditForm.designation,
        department: empEditForm.department,
        dateOfJoining: empEditForm.dateOfJoining,
        reportingManagerId: empEditForm.reportingManagerId,
        accountStatus: empEditForm.accountStatus,
        accountHolderName: empEditForm.accountHolderName,
        bankName: empEditForm.bankName,
        ifscCode: empEditForm.ifscCode,
        branchName: empEditForm.branchName,
        accountType: empEditForm.accountType,
      };
      if (empEditForm.aadhaarNumber.trim()) payload.aadhaarNumber = empEditForm.aadhaarNumber.trim();
      if (empEditForm.panNumber.trim()) payload.panNumber = empEditForm.panNumber.trim();
      if (empEditForm.uanNumber.trim()) payload.uanNumber = empEditForm.uanNumber.trim();
      if (empEditForm.pfNumber.trim()) payload.pfNumber = empEditForm.pfNumber.trim();
      if (empEditForm.bankAccountNumber.trim()) {
        payload.bankAccountNumber = empEditForm.bankAccountNumber.trim();
      }
      await apiRequest(`/api/admin/employees/${selectedEmployeeDetail.id}`, {
        method: 'PUT',
        body: payload,
      });
      setBannerMsg('Employee profile updated successfully.');
      setEmpEditMode(false);
      const det = await apiRequest<{ employee: any }>(
        `/api/admin/employees/${selectedEmployeeDetail.id}`
      );
      setSelectedEmployeeDetail(det.employee);
      await loadCore();
    } catch (err: any) {
      setBannerErr(err.message || 'Unable to update employee profile.');
    } finally {
      setSavingEmpEdit(false);
    }
  };

  const handleVerifySensitiveSession = async (passwordToVerify: string, reloadPayroll = false) => {
    if (!passwordToVerify) return;
    setBannerErr('');
    setRevealingPii(true);
    setPayModalRevealing(true);
    try {
      await apiRequest('/api/admin/verify-sensitive-session', {
        method: 'POST',
        body: { password: passwordToVerify },
      });
      setRevealPwInput('');
      setPayModalRevealPw('');
      if (selectedEmployeeDetail) {
        const det = await apiRequest<{ employee: any }>(
          `/api/admin/employees/${selectedEmployeeDetail.id}`
        );
        setSelectedEmployeeDetail(det.employee);
      }
      if (reloadPayroll && payModalPayroll) {
        const pr = await apiRequest<{ payrolls: any[] }>('/api/admin/payroll');
        setPayrolls(pr.payrolls || []);
        const updated = (pr.payrolls || []).find((p: any) => p.id === payModalPayroll.id);
        if (updated) setPayModalPayroll(updated);
      }
      setBannerMsg('Sensitive access verified for this administrator session.');
    } catch (err: any) {
      setBannerErr(err.message || 'Administrator password verification failed.');
    } finally {
      setRevealingPii(false);
      setPayModalRevealing(false);
    }
  };

  const downloadSalaryReportCsv = (summaryItem: any, periodLabel: string) => {
    if (!summaryItem) return;
    const rows = [
      ['Employee Name', summaryItem.fullName, 'Employee ID', summaryItem.employeeCode],
      ['Reporting Manager', summaryItem.reportingManagerName, 'Period', periodLabel],
      ['Total Submitted Hours', summaryItem.totalSubmittedHours, 'Admin Approved Hours', summaryItem.adminApprovedHours],
      ['Previously Paid Salary', summaryItem.previouslyPaidSalary, 'Outstanding Payable', summaryItem.outstandingBalance],
      [],
      ['Work Date', 'Hours', 'Applicable Rate (INR)', 'Calculated Salary (INR)', 'Approval Status', 'Payment Status', 'Work Description'],
      ...(summaryItem.workLogsBreakdown || []).map((w: any) => [
        w.workDate,
        w.hoursWorked,
        w.hourlyRate || 'Unset',
        w.calculatedAmount,
        w.approvalStatus,
        w.paymentStatus,
        String(w.workDescription || '').replace(/[\r\n,]+/g, ' '),
      ]),
    ];
    const csv = rows.map((r) => r.map((c: any) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `salary-report-${summaryItem.employeeCode}-${periodLabel.replace(/\s+/g, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveEmployeeDetailRate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmployeeDetail) return;
    setBannerErr('');
    setBannerMsg('');
    setSavingDetailRate(true);
    try {
      await apiRequest(`/api/admin/finance/rates/${selectedEmployeeDetail.id}`, {
        method: 'POST',
        body: {
          salaryHourlyRate: detailRateValue ? Number(detailRateValue) : undefined,
          billingHourlyRate: detailBillingRateValue !== '' ? Number(detailBillingRateValue) : undefined,
          effectiveFrom: detailRateEffectiveFrom,
        },
      });
      setBannerMsg(
        `Financial rates saved cleanly for ${selectedEmployeeDetail.fullName}.`
      );
      const det = await apiRequest<{ employee: any }>(
        `/api/admin/employees/${selectedEmployeeDetail.id}`
      );
      setSelectedEmployeeDetail(det.employee);
      await loadCore();
    } catch (err: any) {
      setBannerErr(err.message || 'Unable to save hourly salary rate.');
    } finally {
      setSavingDetailRate(false);
    }
  };

  const handleDeleteEmployee = async () => {
    if (!deleteEmpTarget) return;
    setDeletingEmp(true);
    try {
      const res = await apiRequest<{ message: string }>(
        `/api/admin/employees/${deleteEmpTarget.id}`,
        { method: 'DELETE' }
      );
      setBannerMsg(res.message);
      if (selectedEmployeeDetail?.id === deleteEmpTarget.id) {
        setSelectedEmployeeDetail(null);
      }
      setDeleteEmpTarget(null);
      await loadCore();
    } catch (err: any) {
      setBannerErr(err.message || 'Unable to remove employee.');
    } finally {
      setDeletingEmp(false);
    }
  };

  const copyTextToClipboard = async (value: string, field: string) => {
    if (!value || value === 'Not Provided') return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      setBannerMsg('Copied successfully');
      window.setTimeout(() => setCopiedField((cur) => (cur === field ? null : cur)), 2000);
    } catch {
      setBannerErr('Clipboard copy failed. Please copy the value manually.');
    }
  };

  const renderCopyBtn = (value: string | null | undefined, key: string, label?: string) => {
    if (!value || value === 'Not Provided') return null;
    const isCopied = copiedField === key;
    return (
      <button
        type="button"
        onClick={() => copyTextToClipboard(value, key)}
        title={label ? `Copy ${label}` : 'Copy'}
        aria-label={label ? `Copy ${label}` : 'Copy'}
        className="inline-flex items-center gap-1 rounded border border-[#CBD5E1] bg-white hover:bg-[#EFF6FF] px-1.5 py-0.5 text-[10px] font-semibold text-[#1D4ED8] transition-colors shrink-0"
      >
        {isCopied ? (
          <Check className="w-3 h-3 text-emerald-600" />
        ) : (
          <Copy className="w-3 h-3" />
        )}
      </button>
    );
  };

  const generateSecurePasswordClient = () => {
    const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const lower = 'abcdefghijkmnopqrstuvwxyz';
    const digits = '23456789';
    const special = '!@#$%^&*';
    const all = upper + lower + digits + special;
    const pick = (s: string) => s[Math.floor(Math.random() * s.length)];
    const arr = [
      pick(upper),
      pick(lower),
      pick(digits),
      pick(special),
      ...Array.from({ length: 10 }, () => pick(all)),
    ];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    const generated = arr.join('');
    setMgrPwNew(generated);
    setMgrPwConfirm(generated);
    setShowMgrPw(true);
  };

  const handleOpenManagerDetail = async (id: string) => {
    setBannerErr('');
    try {
      const res = await apiRequest<{ manager: any }>(`/api/admin/managers/${id}`);
      setSelectedManagerDetail(res.manager);
      setMgrDetailForm({
        fullName: res.manager.fullName || '',
        email: res.manager.email || '',
        phoneNumber: res.manager.phoneNumber || '',
        department: res.manager.department || '',
        designation: res.manager.designation || '',
      });
      setMgrPwNew('');
      setMgrPwConfirm('');
      setShowMgrPw(false);
      setAssignEmpToMgrId('');
    } catch (err: any) {
      setBannerErr(err.message || 'Unable to load manager profile.');
    }
  };

  const handleUpdateManagerProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedManagerDetail) return;
    setBannerErr('');
    setBannerMsg('');
    try {
      await apiRequest(`/api/admin/managers/${selectedManagerDetail.id}`, {
        method: 'PUT',
        body: mgrDetailForm,
      });
      setBannerMsg('Manager profile and login email updated successfully.');
      await Promise.all([handleOpenManagerDetail(selectedManagerDetail.id), loadCore()]);
    } catch (err: any) {
      setBannerErr(err.message || 'Unable to update manager profile.');
    }
  };

  const handleUpdateManagerPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedManagerDetail) return;
    setBannerErr('');
    setBannerMsg('');
    if (mgrPwNew.length < 8) {
      setBannerErr('New password must be at least 8 characters long.');
      return;
    }
    if (mgrPwNew !== mgrPwConfirm) {
      setBannerErr('New password and confirmation do not match.');
      return;
    }
    setMgrPwBusy(true);
    try {
      const res = await apiRequest<{ message: string }>(
        `/api/admin/managers/${selectedManagerDetail.id}/password`,
        {
          method: 'POST',
          body: { newPassword: mgrPwNew, confirmNewPassword: mgrPwConfirm },
        }
      );
      setBannerMsg(res.message);
      setMgrPwNew('');
      setMgrPwConfirm('');
    } catch (err: any) {
      setBannerErr(err.message || 'Unable to update manager password.');
    } finally {
      setMgrPwBusy(false);
    }
  };

  const handleResetManagerPasswordInProfile = async () => {
    if (!selectedManagerDetail) return;
    setBannerErr('');
    setBannerMsg('');
    setMgrPwBusy(true);
    try {
      const res = await apiRequest<{ message: string; resetToEmail?: boolean }>(
        `/api/admin/managers/${selectedManagerDetail.id}/reset-password`,
        { method: 'POST', body: {} }
      );
      setMgrPwNew('');
      setMgrPwConfirm('');
      setBannerMsg(res.message);
      await handleOpenManagerDetail(selectedManagerDetail.id);
    } catch (err: any) {
      setBannerErr(err.message || 'Unable to reset manager password.');
    } finally {
      setMgrPwBusy(false);
    }
  };

  const handleUnlockManagerAccount = async () => {
    if (!selectedManagerDetail) return;
    setBannerErr('');
    setBannerMsg('');
    setMgrPwBusy(true);
    try {
      const res = await apiRequest<{ message: string }>(
        `/api/admin/managers/${selectedManagerDetail.id}/unlock`,
        { method: 'POST', body: {} }
      );
      setBannerMsg(res.message);
      await Promise.all([handleOpenManagerDetail(selectedManagerDetail.id), loadCore()]);
    } catch (err: any) {
      setBannerErr(err.message || 'Unable to unlock manager account.');
    } finally {
      setMgrPwBusy(false);
    }
  };

  const handleAssignEmployeeToManager = async (
    employeeId: string,
    managerId: string | null
  ) => {
    if (!selectedManagerDetail || !employeeId) return;
    setBannerErr('');
    setBannerMsg('');
    try {
      await apiRequest('/api/admin/assign-manager', {
        method: 'POST',
        body: { employeeId, managerId, transferPendingApprovals: true },
      });
      setBannerMsg(
        managerId
          ? 'Employee assigned to reporting manager.'
          : 'Employee assignment removed from manager.'
      );
      setAssignEmpToMgrId('');
      await Promise.all([handleOpenManagerDetail(selectedManagerDetail.id), loadCore()]);
    } catch (err: any) {
      setBannerErr(err.message || 'Unable to update employee assignment.');
    }
  };

  const handleCreateManager = async (e: React.FormEvent) => {
    e.preventDefault();
    setBannerErr('');
    setBannerMsg('');
    try {
      const payload: Record<string, any> = {
        fullName: newMgr.fullName,
        email: newMgr.email,
        phoneNumber: newMgr.phoneNumber,
        department: newMgr.department,
        designation: newMgr.designation,
        dateOfJoining: newMgr.dateOfJoining,
        accountStatus: newMgr.accountStatus,
      };
      if (import.meta.env.PROD && newMgr.initialPassword.trim()) {
        payload.initialPassword = newMgr.initialPassword.trim();
      }
      const res = await apiRequest<{
        manager: any;
        initialPassword?: string;
        temporaryPassword?: string;
      }>('/api/admin/managers', {
        method: 'POST',
        body: payload,
      });
      setShowCreateMgr(false);
      const issuedPassword = res.initialPassword || res.temporaryPassword;
      if (issuedPassword) {
        setCreatedManagerCreds({
          managerCode: res.manager.managerCode,
          fullName: res.manager.fullName,
          email: res.manager.email || newMgr.email,
          temporaryPassword: issuedPassword,
        });
      }
      setNewMgr({
        fullName: '',
        email: '',
        phoneNumber: '+91 ',
        department: 'Microsoft Practice',
        designation: 'Delivery Manager',
        dateOfJoining: getTodayKolkataISO(),
        accountStatus: 'ACTIVE',
        initialPassword: '',
      });
      setBannerMsg(`Manager account ${res.manager.managerCode} created successfully.`);
      await loadCore();
    } catch (err: any) {
      setBannerErr(err.message || 'Unable to create manager.');
    }
  };

  const handleQuickManagerAction = async (
    id: string,
    payload: Record<string, unknown>,
    successText: string
  ) => {
    setBannerErr('');
    setBannerMsg('');
    try {
      await apiRequest(`/api/admin/managers/${id}`, { method: 'PUT', body: payload });
      setBannerMsg(successText);
      await loadCore();
    } catch (err: any) {
      setBannerErr(err.message || 'Manager update failed.');
    }
  };

  const handleDeleteManager = async (id: string) => {
    if (!window.confirm('Archive/remove this manager account?')) return;
    setBannerErr('');
    try {
      const res = await apiRequest<{ message: string }>(`/api/admin/managers/${id}`, {
        method: 'DELETE',
      });
      setBannerMsg(res.message);
      await loadCore();
    } catch (err: any) {
      setBannerErr(err.message || 'Unable to remove manager.');
    }
  };

  const handleSaveEditedEmp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEmp) return;
    await handleQuickEmployeeAction(
      editingEmp.id,
      {
        fullName: editingEmp.fullName,
        phoneNumber: editingEmp.phoneNumber,
        designation: editingEmp.designation,
        department: editingEmp.department,
        accountStatus: editingEmp.accountStatus,
        reportingManagerId: editingEmp.reportingManagerId || null,
      },
      'Employee details updated successfully.'
    );
    setEditingEmp(null);
  };

  const handleSaveEditedMgr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMgr) return;
    await handleQuickManagerAction(
      editingMgr.id,
      {
        fullName: editingMgr.fullName,
        phoneNumber: editingMgr.phoneNumber,
        department: editingMgr.department,
        designation: editingMgr.designation,
        accountStatus: editingMgr.accountStatus,
      },
      'Manager details updated successfully.'
    );
    setEditingMgr(null);
  };

  const handleTransferManager = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferSourceMgr || !transferTargetMgrId) return;
    setBannerErr('');
    try {
      const res = await apiRequest<{ message: string }>(
        `/api/admin/managers/${transferSourceMgr.id}/transfer`,
        {
          method: 'POST',
          body: { targetManagerId: transferTargetMgrId },
        }
      );
      setBannerMsg(res.message);
      setTransferSourceMgr(null);
      setTransferTargetMgrId('');
      await loadCore();
    } catch (err: any) {
      setBannerErr(err.message || 'Transfer failed.');
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetCredTarget) return;
    setBannerErr('');
    try {
      const res = await apiRequest<{ message: string; temporaryPassword: string }>(
        `/api/admin/${resetCredTarget.kind}/${resetCredTarget.id}/reset-password`,
        {
          method: 'POST',
          body: resetNewPassword ? { newPassword: resetNewPassword } : {},
        }
      );
      setBannerMsg(
        `${res.message} Share temporary password cleanly with ${resetCredTarget.name}: ${res.temporaryPassword}`
      );
      setResetCredTarget(null);
      setResetNewPassword('');
    } catch (err: any) {
      setBannerErr(err.message || 'Reset password failed.');
    }
  };

  const handleAdminApproveSingle = async (id: string) => {
    setBannerErr('');
    setBannerMsg('');
    setAdminBusy(true);
    try {
      const res = await apiRequest<{ message: string }>(`/api/admin/work-logs/${id}/approve`, {
        method: 'POST',
        body: { remarks: 'Final approved by Admin for payroll' },
      });
      setBannerMsg(res.message);
      await Promise.all([loadWorkLogs(), loadCore()]);
    } catch (err: any) {
      setBannerErr(err.message || 'Admin approval failed.');
    } finally {
      setAdminBusy(false);
    }
  };

  const handleAdminBulkApprove = async () => {
    if (selectedAdminLogIds.length === 0) return;
    setBannerErr('');
    setBannerMsg('');
    setAdminBusy(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/admin/work-logs/bulk-approve', {
        method: 'POST',
        body: { workLogIds: selectedAdminLogIds },
      });
      setBannerMsg(res.message);
      await Promise.all([loadWorkLogs(), loadCore()]);
    } catch (err: any) {
      setBannerErr(err.message || 'Bulk approval failed.');
    } finally {
      setAdminBusy(false);
    }
  };

  const handleAdminReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminReviewModal) return;
    setBannerErr('');
    setBannerMsg('');
    setAdminBusy(true);
    try {
      const endpoint =
        adminReviewModal.mode === 'return'
          ? `/api/admin/work-logs/${adminReviewModal.log.id}/return-for-review`
          : `/api/admin/work-logs/${adminReviewModal.log.id}/reject`;
      const res = await apiRequest<{ message: string }>(endpoint, {
        method: 'POST',
        body:
          adminReviewModal.mode === 'return'
            ? { remarks: adminReviewText.trim() }
            : { reason: adminReviewText.trim() },
      });
      setBannerMsg(res.message);
      setAdminReviewModal(null);
      setAdminReviewText('');
      await Promise.all([loadWorkLogs(), loadCore()]);
    } catch (err: any) {
      setBannerErr(err.message || 'Action failed.');
    } finally {
      setAdminBusy(false);
    }
  };

  const openRecordPaymentModal = (payroll: any) => {
    setPayModalPayroll(payroll);
    setPayAmount(String(payroll.netSalary || '0'));
    setPayDate(getTodayKolkataISO());
    setPayMethod('NEFT');
    setPayUtr('');
    setPayRemarks('');
    setPayProofFile(null);
    setPayConfirmed(false);
    setShowPayConfirmPopup(false);
    setPayModalRevealedBank(null);
    setPayModalRevealPw('');
    setIdempotencyKey(`PAY_${payroll.id.slice(0, 8)}_${Date.now()}`);
  };

  const handleRevealPayModalBank = async () => {
    await handleVerifySensitiveSession(payModalRevealPw, true);
  };

  const handleRecordPayment = async () => {
    if (!payModalPayroll || !payConfirmed) return;
    setBannerErr('');
    setBannerMsg('');
    setRecordingPayment(true);
    try {
      const fd = new FormData();
      fd.append('payrollId', payModalPayroll.id);
      fd.append('idempotencyKey', idempotencyKey);
      fd.append('paymentAmount', payAmount);
      fd.append('paymentDate', payDate);
      fd.append('paymentMethod', payMethod);
      fd.append('transactionReference', payUtr.trim());
      if (payRemarks.trim()) fd.append('remarks', payRemarks.trim());
      fd.append('externalConfirmed', 'true');
      if (payProofFile) fd.append('paymentProof', payProofFile);

      const res = await apiRequest<{ message: string; receipt: any }>(
        '/api/admin/payments/record',
        { method: 'POST', body: fd }
      );
      setBannerMsg(res.message);
      setShowPayConfirmPopup(false);
      setPayModalPayroll(null);
      if (res.receipt) setActiveReceipt(res.receipt);
      await Promise.all([loadPayrollsAndReceipts(), loadCore()]);
    } catch (err: any) {
      setBannerErr(err.message || 'Recording payment failed.');
      setShowPayConfirmPopup(false);
    } finally {
      setRecordingPayment(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setBannerErr('');
    setBannerMsg('');
    try {
      const res = await apiRequest<{ message: string }>('/api/admin/settings', {
        method: 'PUT',
        body: { settings },
      });
      setBannerMsg(res.message);
    } catch (err: any) {
      setBannerErr(err.message || 'Failed to update settings.');
    }
  };

  const navItems: SidebarNavItem[] = [
    { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'employees', label: 'Employee Management', icon: Users },
    { id: 'managers', label: 'Manager Management', icon: Briefcase },
    { id: 'worklogs', label: 'Work Log Management', icon: Clock },
    { id: 'leaves', label: 'Leave Management', icon: Calendar },
    {
      id: 'approvals',
      label: 'Approval Monitoring',
      icon: ClipboardCheck,
      badge: overview?.metrics?.awaitingAdminApproval || 0,
    },
    { id: 'salary', label: 'Salary Management', icon: IndianRupee },
    { id: 'profit_loss', label: 'Profit & Loss', icon: TrendingUp },
    {
      id: 'payments',
      label: 'Payment Management',
      icon: CreditCard,
      badge: overview?.metrics?.pendingSalaryPayments || 0,
    },
    { id: 'receipts', label: 'Payment Receipts', icon: Receipt },
    { id: 'reports', label: 'Reports & Analytics', icon: BarChart3 },
    {
      id: 'notifications',
      label: 'Notifications',
      icon: Bell,
      badge: user?.unreadNotifications || 0,
    },
    { id: 'audit', label: 'Audit Logs', icon: Activity },
    { id: 'settings', label: 'Settings', icon: Settings },
    { id: 'security', label: 'Security', icon: Shield },
    { id: 'logout', label: 'Logout', icon: LogOut },
  ];

  return (
    <PortalLayout
      title="Admin Control Tower"
      subtitle="Workforce Governance, Approvals, Payroll & Compliance"
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setTab}
      unreadNotifications={user?.unreadNotifications || 0}
      hideHeaderActions
    >
      {bannerMsg && (
        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span className="break-all">{bannerMsg}</span>
          </div>
          <button type="button" onClick={() => setBannerMsg('')} className="text-[11px] underline">
            Dismiss
          </button>
        </div>
      )}
      {bannerErr && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{bannerErr}</span>
          </div>
          <button type="button" onClick={() => setBannerErr('')} className="text-[11px] underline">
            Dismiss
          </button>
        </div>
      )}

      {/* DASHBOARD OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-heading text-xl font-bold text-[#0F172A]">
                  Enterprise Workforce &amp; Payroll Overview
                </h2>
                <p className="text-xs text-[#64748B]">
                  Live PostgreSQL metrics · Active Period:{' '}
                  <strong className="text-[#0F172A]">
                    {overview?.period?.from || '—'} to {overview?.period?.to || '—'}
                  </strong>{' '}
                  (Asia/Kolkata)
                </p>
              </div>
              <button
                type="button"
                onClick={loadCore}
                disabled={ovLoading}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#475569] hover:text-[#1D4ED8] disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${ovLoading ? 'animate-spin' : ''}`} />
                <span>Refresh Metrics</span>
              </button>
            </div>

            {/* Period Filter Bar */}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#F1F5F9]">
              <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1">
                {(
                  [
                    ['month', 'This Month'],
                    ['prev_month', 'Last Month'],
                    ['all', 'All Time'],
                    ['month_wise', 'Month Wise'],
                    ['custom', 'Custom Date Range'],
                  ] as const
                ).map(([key, label]) => {
                  const active = ovPeriod === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setOvPeriod(key)}
                      className={`relative z-10 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                        active ? 'text-white' : 'text-[#64748B] hover:text-[#0F172A]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="admin-overview-pill"
                          transition={{ type: 'spring', stiffness: 280, damping: 30 }}
                          className="absolute inset-0 -z-10 rounded-lg bg-[#1D4ED8] shadow-xs"
                        />
                      )}
                      {label}
                    </button>
                  );
                })}
              </div>

              {ovPeriod === 'month_wise' && (
                <input
                  type="month"
                  max={getTodayKolkataISO().slice(0, 7)}
                  value={ovMonth}
                  onChange={(e) => setOvMonth(e.target.value)}
                  className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A]"
                />
              )}

              {ovPeriod === 'custom' && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <input
                    type="date"
                    max={getTodayKolkataISO()}
                    value={ovFrom}
                    onChange={(e) => setOvFrom(e.target.value)}
                    className="rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs"
                  />
                  <span className="text-xs text-[#64748B]">to</span>
                  <input
                    type="date"
                    max={getTodayKolkataISO()}
                    value={ovTo}
                    onChange={(e) => setOvTo(e.target.value)}
                    className="rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={loadCore}
                    className="rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Apply
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Company-Wide Directory Counts */}
          <div className="space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              Company-Wide Directory
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3.5">
              {[
                {
                  label: 'Total Employees',
                  value: overview?.metrics?.totalEmployees ?? 0,
                  tone: 'text-[#0F172A]',
                },
                {
                  label: 'Active Employees',
                  value: overview?.metrics?.activeEmployees ?? 0,
                  tone: 'text-emerald-700',
                },
                {
                  label: 'Inactive Employees',
                  value: overview?.metrics?.inactiveEmployees ?? 0,
                  tone: 'text-[#475569]',
                },
                {
                  label: 'Pending Accounts',
                  value: overview?.metrics?.pendingEmployees ?? 0,
                  tone: 'text-amber-700',
                },
                {
                  label: 'Total Managers',
                  value: overview?.metrics?.totalManagers ?? 0,
                  tone: 'text-[#1D4ED8]',
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs"
                >
                  <p className="text-[11px] font-medium text-[#64748B]">{item.label}</p>
                  <motion.p
                    key={`${item.label}-${item.value}`}
                    initial={{ opacity: 0.4, y: 2 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`mt-1 font-heading text-2xl font-bold tabular-nums ${item.tone}`}
                  >
                    {item.value}
                  </motion.p>
                </div>
              ))}
            </div>
          </div>

          {/* Date-Filtered Work & Salary Metrics */}
          <div className="space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              Period Work &amp; Salary Summary ({overview?.period?.from || '—'} to{' '}
              {overview?.period?.to || '—'})
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                {
                  label: 'Total Working Hours',
                  value: `${overview?.metrics?.totalWorkingHours || '0.00'} hrs`,
                  sub: `Mgr Approved: ${overview?.metrics?.managerApprovedHours || '0.00'}h · Admin Approved: ${overview?.metrics?.adminApprovedHours || '0.00'}h`,
                },
                {
                  label: 'Pending Work Approvals',
                  value: `${overview?.metrics?.pendingWorkApprovals ?? 0}`,
                  sub: `${overview?.metrics?.pendingManagerApprovals ?? 0} Pending Manager · ${overview?.metrics?.awaitingAdminApproval ?? 0} Pending Admin`,
                },
                {
                  label: 'Total Salary Earned',
                  value: formatInr(overview?.metrics?.totalSalaryEarned),
                  sub: `Paid: ${formatInr(overview?.metrics?.totalPaidSalary)} · Pending: ${formatInr(overview?.metrics?.pendingSalaryBalance)}`,
                },
                {
                  label: 'Completed Salary Payments',
                  value: formatInr(overview?.metrics?.monthlyPayrollAmount),
                  sub: `${overview?.metrics?.completedSalaryPayments ?? 0} Paid · ${overview?.metrics?.pendingSalaryPayments ?? 0} Pending Settlement`,
                },
              ].map((k) => (
                <div
                  key={k.label}
                  className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs"
                >
                  <p className="text-xs font-medium text-[#64748B]">{k.label}</p>
                  <motion.p
                    key={`${k.label}-${k.value}`}
                    initial={{ opacity: 0.4, y: 2 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mt-1.5 font-heading text-2xl font-bold tabular-nums text-[#0F172A]"
                  >
                    {k.value}
                  </motion.p>
                  <p className="mt-1 text-[11px] text-[#64748B]">{k.sub}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Company Financial Overview (Revenue, Salary, P&L, Client Collections) */}
          {financeOverview?.summary && (
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                Company Financial Overview ({financeOverview.period?.from} to {financeOverview.period?.to})
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                <div className="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF]/60 p-4 shadow-xs">
                  <p className="text-[11px] font-medium text-[#1D4ED8]">Total Revenue Earned</p>
                  <p className="mt-1 font-heading text-xl font-bold tabular-nums text-[#0F172A]">
                    {formatInr(financeOverview.summary.totalRevenueEarned)}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#64748B]">
                    {financeOverview.summary.totalApprovedHours}h approved billable
                  </p>
                </div>
                <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs">
                  <p className="text-[11px] font-medium text-[#64748B]">Total Salary Expense</p>
                  <p className="mt-1 font-heading text-xl font-bold tabular-nums text-[#0F172A]">
                    {formatInr(financeOverview.summary.totalSalaryExpense)}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#64748B]">
                    Paid: {formatInr(financeOverview.summary.totalSalaryPaid)} · Pend:{' '}
                    {formatInr(financeOverview.summary.totalPendingSalary)}
                  </p>
                </div>
                <div
                  className={`rounded-2xl border p-4 shadow-xs ${
                    financeOverview.summary.grossProfitOrLoss >= 0
                      ? 'border-[#A7F3D0] bg-[#ECFDF5]/60'
                      : 'border-red-200 bg-red-50/60'
                  }`}
                >
                  <p
                    className={`text-[11px] font-medium ${
                      financeOverview.summary.grossProfitOrLoss >= 0
                        ? 'text-[#047857]'
                        : 'text-red-700'
                    }`}
                  >
                    {financeOverview.summary.grossProfitOrLoss >= 0
                      ? 'Company Gross Profit'
                      : 'Company Gross Loss'}
                  </p>
                  <p
                    className={`mt-1 font-heading text-xl font-bold tabular-nums ${
                      financeOverview.summary.grossProfitOrLoss >= 0
                        ? 'text-[#047857]'
                        : 'text-red-700'
                    }`}
                  >
                    {formatInr(financeOverview.summary.grossProfitOrLoss)}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#64748B]">
                    Margin:{' '}
                    {financeOverview.summary.overallProfitMarginPercent !== null
                      ? `${financeOverview.summary.overallProfitMarginPercent}%`
                      : 'N/A'}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs">
                  <p className="text-[11px] font-medium text-[#64748B]">Client Payments Received</p>
                  <p className="mt-1 font-heading text-xl font-bold tabular-nums text-[#047857]">
                    {formatInr(financeOverview.summary.totalClientPaymentsReceived)}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#B45309]">
                    Outstanding: {formatInr(financeOverview.summary.outstandingClientPayments)}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* EMPLOYEE MANAGEMENT */}
      {activeTab === 'employees' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search name, ID or email..."
                  value={empSearch}
                  onChange={(e) => setEmpSearch(e.target.value)}
                  className="rounded-xl border border-[#E2E8F0] bg-white pl-9 pr-3 py-2 text-xs w-64"
                />
              </div>
              <select
                value={empStatusFilter}
                onChange={(e) => setEmpStatusFilter(e.target.value)}
                className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
              >
                <option value="">All Account Statuses</option>
                <option value="ACTIVE">Active</option>
                <option value="PENDING_ADMIN_ACTIVATION">Pending Activation</option>
                <option value="PENDING_VERIFICATION">Pending Email Verification</option>
                <option value="INACTIVE">Inactive</option>
                <option value="REJECTED">Rejected</option>
                <option value="SUSPENDED">Suspended</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => setShowCreateEmp(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] px-4 py-2 text-xs font-semibold text-white"
            >
              <Plus className="w-4 h-4" /> Create Employee
            </button>
          </div>

          <div className="rounded-2xl border border-[#E2E8F0] bg-white shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                  <tr>
                    <th className="py-3.5 px-5 font-semibold">Employee</th>
                    <th className="py-3.5 px-5 font-semibold">Status &amp; KYC</th>
                    <th className="py-3.5 px-5 font-semibold">Masked KYC / Bank</th>
                    <th className="py-3.5 px-5 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {employees.map((emp) => (
                    <tr
                      key={emp.id}
                      className="hover:bg-[#F8FAFC]/80 transition-colors duration-150"
                    >
                      <td className="py-3.5 px-5">
                        <button
                          type="button"
                          onClick={() => handleOpenEmployeeDetail(emp.id)}
                          className="font-bold text-[#0F172A] hover:text-[#1D4ED8] transition-colors text-left"
                        >
                          {emp.fullName}
                        </button>
                        <p className="mt-0.5 text-[11px] text-[#64748B]">
                          {emp.employeeCode} · {emp.email}
                        </p>
                      </td>
                      <td className="py-3.5 px-5 space-y-1">
                        <div>
                          <StatusBadge status={emp.accountStatus} />
                        </div>
                        <p className="text-[11px] text-[#64748B]">
                          Profile {emp.profileCompletionPercent}% · KYC {emp.profileCompletionStatus}
                        </p>
                      </td>
                      <td className="py-3.5 px-5 text-[11px] text-[#475569] space-y-0.5">
                        <p>
                          Aadhaar: <span className="font-mono">{emp.aadhaarMasked || '—'}</span> · PAN:{' '}
                          <span className="font-mono">{emp.panMasked || '—'}</span>
                        </p>
                        <p>
                          Bank:{' '}
                          {emp.bankDetails
                            ? `${emp.bankDetails.bankName} (${emp.bankDetails.accountMasked})`
                            : 'Not set'}
                        </p>
                        {emp.pendingChangeCount > 0 && (
                          <span className="inline-block mt-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                            {emp.pendingChangeCount} Sensitive Change Pending
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleOpenEmployeeDetail(emp.id)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] hover:bg-[#DBEAFE] px-3 py-1.5 text-xs font-semibold text-[#1D4ED8] transition-colors"
                          >
                            <User className="w-3.5 h-3.5" />
                            <span>View Full Profile</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteEmpTarget({
                                id: emp.id,
                                fullName: emp.fullName,
                                employeeCode: emp.employeeCode,
                              })
                            }
                            className="inline-flex items-center justify-center rounded-xl border border-red-200 bg-white hover:bg-red-50 p-1.5 text-red-600 transition-colors"
                            title="Delete / Archive Employee"
                            aria-label={`Delete ${emp.fullName}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {employees.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-8 px-5 text-center text-xs text-[#64748B]">
                        No employees match the current search or status filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Company Financial Overview (Revenue, Salary, P&L, Client Collections) */}
          {financeOverview?.summary && (
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                Company Financial Overview ({financeOverview.period?.from} to {financeOverview.period?.to})
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                <div className="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF]/60 p-4 shadow-xs">
                  <p className="text-[11px] font-medium text-[#1D4ED8]">Total Revenue Earned</p>
                  <p className="mt-1 font-heading text-xl font-bold tabular-nums text-[#0F172A]">
                    {formatInr(financeOverview.summary.totalRevenueEarned)}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#64748B]">
                    {financeOverview.summary.totalApprovedHours}h approved billable
                  </p>
                </div>
                <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs">
                  <p className="text-[11px] font-medium text-[#64748B]">Total Salary Expense</p>
                  <p className="mt-1 font-heading text-xl font-bold tabular-nums text-[#0F172A]">
                    {formatInr(financeOverview.summary.totalSalaryExpense)}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#64748B]">
                    Paid: {formatInr(financeOverview.summary.totalSalaryPaid)} · Pend:{' '}
                    {formatInr(financeOverview.summary.totalPendingSalary)}
                  </p>
                </div>
                <div
                  className={`rounded-2xl border p-4 shadow-xs ${
                    financeOverview.summary.grossProfitOrLoss >= 0
                      ? 'border-[#A7F3D0] bg-[#ECFDF5]/60'
                      : 'border-red-200 bg-red-50/60'
                  }`}
                >
                  <p
                    className={`text-[11px] font-medium ${
                      financeOverview.summary.grossProfitOrLoss >= 0
                        ? 'text-[#047857]'
                        : 'text-red-700'
                    }`}
                  >
                    {financeOverview.summary.grossProfitOrLoss >= 0
                      ? 'Company Gross Profit'
                      : 'Company Gross Loss'}
                  </p>
                  <p
                    className={`mt-1 font-heading text-xl font-bold tabular-nums ${
                      financeOverview.summary.grossProfitOrLoss >= 0
                        ? 'text-[#047857]'
                        : 'text-red-700'
                    }`}
                  >
                    {formatInr(financeOverview.summary.grossProfitOrLoss)}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#64748B]">
                    Margin:{' '}
                    {financeOverview.summary.overallProfitMarginPercent !== null
                      ? `${financeOverview.summary.overallProfitMarginPercent}%`
                      : 'N/A'}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs">
                  <p className="text-[11px] font-medium text-[#64748B]">Client Payments Received</p>
                  <p className="mt-1 font-heading text-xl font-bold tabular-nums text-[#047857]">
                    {formatInr(financeOverview.summary.totalClientPaymentsReceived)}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#B45309]">
                    Outstanding: {formatInr(financeOverview.summary.outstandingClientPayments)}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* MANAGER MANAGEMENT */}
      {activeTab === 'managers' && (
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-heading text-xl font-bold text-[#0F172A]">Manager Management</h2>
              <p className="text-xs text-[#64748B]">
                Only Admins can create managers, invite credentials, or reassign reporting teams.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCreateMgr(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] px-4 py-2 text-xs font-semibold text-white"
            >
              <Plus className="w-4 h-4" /> Add Manager
            </button>
          </div>

          <div className="rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Manager</th>
                    <th className="py-3 px-4 font-semibold">Department &amp; Role</th>
                    <th className="py-3 px-4 font-semibold">Assigned Team</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {managers.map((m) => (
                    <tr key={m.id}>
                      <td className="py-3 px-4">
                        <p className="font-bold text-[#0F172A]">{m.fullName}</p>
                        <p className="text-[11px] text-[#64748B]">
                          {m.managerCode} · {m.email}
                        </p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="text-[#0F172A]">{m.designation}</p>
                        <p className="text-[11px] text-[#64748B]">{m.department}</p>
                      </td>
                      <td className="py-3 px-4 font-semibold text-[#1D4ED8]">
                        {m.assignedEmployees?.length || 0} employee(s)
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge status={m.accountStatus} />
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                        {m.accountStatus === 'ACTIVE' ? (
                          <button
                            type="button"
                            onClick={() =>
                              handleQuickManagerAction(
                                m.id,
                                { accountStatus: 'INACTIVE' },
                                'Manager deactivated.'
                              )
                            }
                            className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 font-semibold text-amber-800"
                          >
                            Deactivate
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              handleQuickManagerAction(
                                m.id,
                                { accountStatus: 'ACTIVE' },
                                'Manager activated.'
                              )
                            }
                            className="rounded-lg bg-emerald-600 px-2.5 py-1 font-semibold text-white"
                          >
                            Activate
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleOpenManagerDetail(m.id)}
                          className="rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] px-2.5 py-1 font-semibold text-[#1D4ED8]"
                        >
                          View Profile
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingMgr({ ...m })}
                          className="rounded-lg border border-[#E2E8F0] px-2.5 py-1 font-semibold text-[#0F172A]"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setTransferSourceMgr(m)}
                          className="rounded-lg border border-[#E2E8F0] px-2.5 py-1 font-semibold text-[#1D4ED8]"
                        >
                          Transfer Team
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setResetCredTarget({ kind: 'managers', id: m.id, name: m.fullName })
                          }
                          className="rounded-lg border border-[#E2E8F0] px-2.5 py-1 font-semibold text-[#475569]"
                        >
                          Reset PW
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteManager(m.id)}
                          className="rounded-lg border border-red-200 px-2 py-1 text-red-600"
                          title="Remove Manager"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Company Financial Overview (Revenue, Salary, P&L, Client Collections) */}
          {financeOverview?.summary && (
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                Company Financial Overview ({financeOverview.period?.from} to {financeOverview.period?.to})
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                <div className="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF]/60 p-4 shadow-xs">
                  <p className="text-[11px] font-medium text-[#1D4ED8]">Total Revenue Earned</p>
                  <p className="mt-1 font-heading text-xl font-bold tabular-nums text-[#0F172A]">
                    {formatInr(financeOverview.summary.totalRevenueEarned)}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#64748B]">
                    {financeOverview.summary.totalApprovedHours}h approved billable
                  </p>
                </div>
                <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs">
                  <p className="text-[11px] font-medium text-[#64748B]">Total Salary Expense</p>
                  <p className="mt-1 font-heading text-xl font-bold tabular-nums text-[#0F172A]">
                    {formatInr(financeOverview.summary.totalSalaryExpense)}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#64748B]">
                    Paid: {formatInr(financeOverview.summary.totalSalaryPaid)} · Pend:{' '}
                    {formatInr(financeOverview.summary.totalPendingSalary)}
                  </p>
                </div>
                <div
                  className={`rounded-2xl border p-4 shadow-xs ${
                    financeOverview.summary.grossProfitOrLoss >= 0
                      ? 'border-[#A7F3D0] bg-[#ECFDF5]/60'
                      : 'border-red-200 bg-red-50/60'
                  }`}
                >
                  <p
                    className={`text-[11px] font-medium ${
                      financeOverview.summary.grossProfitOrLoss >= 0
                        ? 'text-[#047857]'
                        : 'text-red-700'
                    }`}
                  >
                    {financeOverview.summary.grossProfitOrLoss >= 0
                      ? 'Company Gross Profit'
                      : 'Company Gross Loss'}
                  </p>
                  <p
                    className={`mt-1 font-heading text-xl font-bold tabular-nums ${
                      financeOverview.summary.grossProfitOrLoss >= 0
                        ? 'text-[#047857]'
                        : 'text-red-700'
                    }`}
                  >
                    {formatInr(financeOverview.summary.grossProfitOrLoss)}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#64748B]">
                    Margin:{' '}
                    {financeOverview.summary.overallProfitMarginPercent !== null
                      ? `${financeOverview.summary.overallProfitMarginPercent}%`
                      : 'N/A'}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs">
                  <p className="text-[11px] font-medium text-[#64748B]">Client Payments Received</p>
                  <p className="mt-1 font-heading text-xl font-bold tabular-nums text-[#047857]">
                    {formatInr(financeOverview.summary.totalClientPaymentsReceived)}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#B45309]">
                    Outstanding: {formatInr(financeOverview.summary.outstandingClientPayments)}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* WORK LOG MANAGEMENT & APPROVAL MONITORING */}
      {(activeTab === 'worklogs' || activeTab === 'approvals') && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-heading text-xl font-bold text-[#0F172A]">
                {activeTab === 'approvals'
                  ? 'Admin Approval Monitoring (Manager-Approved Queue)'
                  : 'Global Work Log Management'}
              </h2>
              <p className="text-xs text-[#64748B]">
                Only manager-approved work logs are eligible for final Admin approval and payable
                salary inclusion.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={logEmpFilter}
                onChange={(e) => setLogEmpFilter(e.target.value)}
                className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
              >
                <option value="">All Employees</option>
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.fullName} ({e.employeeCode})
                  </option>
                ))}
              </select>
              <select
                value={logMgrFilter}
                onChange={(e) => setLogMgrFilter(e.target.value)}
                className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
              >
                <option value="">All Managers</option>
                {managers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.fullName}
                  </option>
                ))}
              </select>
              <select
                value={logStatusFilter || (activeTab === 'approvals' ? 'AWAITING_ADMIN' : '')}
                onChange={(e) => setLogStatusFilter(e.target.value)}
                className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
              >
                <option value="">All Approval Statuses</option>
                <option value="AWAITING_ADMIN">Awaiting Admin Final Approval</option>
                <option value="PENDING_MANAGER_APPROVAL">Pending Manager Approval</option>
                <option value="MANAGER_APPROVED">Manager Approved</option>
                <option value="RETURNED_FOR_CORRECTION">Returned for Correction</option>
                <option value="MANAGER_REJECTED">Manager Rejected</option>
                <option value="ADMIN_APPROVED">Admin Approved</option>
                <option value="ADMIN_REJECTED">Admin Rejected</option>
                <option value="DRAFT">Draft</option>
              </select>
              {selectedAdminLogIds.length > 0 && (
                <button
                  type="button"
                  disabled={adminBusy}
                  onClick={handleAdminBulkApprove}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Bulk Final Approve ({selectedAdminLogIds.length})</span>
                </button>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                  <tr>
                    <th className="py-3 px-4 w-8">Select</th>
                    <th className="py-3 px-4 font-semibold">Date &amp; Shift</th>
                    <th className="py-3 px-4 font-semibold">Employee &amp; Manager</th>
                    <th className="py-3 px-4 font-semibold">Hours &amp; Payable</th>
                    <th className="py-3 px-4 font-semibold">Description &amp; Remarks</th>
                    <th className="py-3 px-4 font-semibold">Approval &amp; Payment</th>
                    <th className="py-3 px-4 font-semibold text-right">Final Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {globalLogs.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-[#64748B]">
                        No work logs match the selected filters.
                      </td>
                    </tr>
                  ) : (
                    globalLogs.map((l) => {
                      const canAdminAct =
                        l.approvalStatus === 'MANAGER_APPROVED' ||
                        l.approvalStatus === 'PENDING_ADMIN_APPROVAL';
                      return (
                        <tr key={l.id} className="hover:bg-[#F8FAFC]/70">
                          <td className="py-3 px-4">
                            {canAdminAct ? (
                              <input
                                type="checkbox"
                                checked={selectedAdminLogIds.includes(l.id)}
                                onChange={() =>
                                  setSelectedAdminLogIds((prev) =>
                                    prev.includes(l.id)
                                      ? prev.filter((id) => id !== l.id)
                                      : [...prev, l.id]
                                  )
                                }
                                className="h-4 w-4 rounded border-[#CBD5E1]"
                              />
                            ) : null}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <p className="font-semibold text-[#0F172A]">{l.workDate}</p>
                            {l.startTime && l.endTime && (
                              <p className="text-[11px] text-[#64748B]">
                                {l.startTime}–{l.endTime} ({l.breakMinutes ?? 0}m)
                              </p>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-semibold text-[#0F172A]">
                              {l.employee?.fullName} ({l.employee?.employeeCode})
                            </p>
                            <p className="text-[11px] text-[#64748B]">
                              Mgr: {l.reportingManager?.fullName || 'Unassigned'}
                            </p>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <p className="font-bold text-[#1D4ED8]">{l.hoursWorked} hrs</p>
                            <p className="text-[11px] text-[#475569]">
                              {l.hourlyRate ? `${formatInr(l.hourlyRate)}/hr` : 'Rate Unset'} ·{' '}
                              <strong className="text-[#0F172A]">
                                {formatInr(l.calculatedPayableAmount)}
                              </strong>
                            </p>
                          </td>
                          <td className="py-3 px-4 max-w-sm">
                            {l.projectName && (
                              <span className="inline-block rounded bg-[#EFF6FF] px-2 py-0.5 text-[10px] font-bold text-[#1D4ED8] mb-1">
                                {l.projectName}
                              </span>
                            )}
                            <p className="text-[#0F172A]">{l.workDescription}</p>
                            {l.managerApprovedAt && (
                              <p className="text-[11px] text-[#1D4ED8] mt-1">
                                Mgr Approved:{' '}
                                {new Date(l.managerApprovedAt).toLocaleString('en-IN', {
                                  timeZone: 'Asia/Kolkata',
                                })}
                                {l.managerRemarks ? ` · "${l.managerRemarks}"` : ''}
                              </p>
                            )}
                            {l.hasAttachment && (
                              <a
                                href={`/api/admin/work-logs/${l.id}/attachment`}
                                className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D4ED8] hover:underline"
                              >
                                <Download className="w-3 h-3" /> {l.attachmentName || 'Attachment'}
                              </a>
                            )}
                            {l.rejectionReason && (
                              <p className="text-[11px] text-red-700 mt-1">
                                Feedback: {l.rejectionReason}
                              </p>
                            )}
                          </td>
                          <td className="py-3 px-4 space-y-1 whitespace-nowrap">
                            <div>
                              <StatusBadge status={l.approvalStatus} />
                            </div>
                            <div>
                              <StatusBadge status={l.paymentStatus} />
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                            {canAdminAct ? (
                              <>
                                <button
                                  type="button"
                                  disabled={adminBusy}
                                  onClick={() => handleAdminApproveSingle(l.id)}
                                  className="rounded-lg bg-emerald-600 hover:bg-emerald-700 px-2.5 py-1.5 font-semibold text-white"
                                >
                                  Final Approve
                                </button>
                                <button
                                  type="button"
                                  disabled={adminBusy}
                                  onClick={() => {
                                    setAdminReviewModal({ log: l, mode: 'return' });
                                    setAdminReviewText('');
                                  }}
                                  className="rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 px-2.5 py-1.5 font-semibold text-amber-800"
                                >
                                  Return
                                </button>
                                <button
                                  type="button"
                                  disabled={adminBusy}
                                  onClick={() => {
                                    setAdminReviewModal({ log: l, mode: 'reject' });
                                    setAdminReviewText('');
                                  }}
                                  className="rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 px-2.5 py-1.5 font-semibold text-red-700"
                                >
                                  Reject
                                </button>
                              </>
                            ) : (
                              <span className="text-[11px] text-[#94A3B8]">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Company Financial Overview (Revenue, Salary, P&L, Client Collections) */}
          {financeOverview?.summary && (
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                Company Financial Overview ({financeOverview.period?.from} to {financeOverview.period?.to})
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                <div className="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF]/60 p-4 shadow-xs">
                  <p className="text-[11px] font-medium text-[#1D4ED8]">Total Revenue Earned</p>
                  <p className="mt-1 font-heading text-xl font-bold tabular-nums text-[#0F172A]">
                    {formatInr(financeOverview.summary.totalRevenueEarned)}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#64748B]">
                    {financeOverview.summary.totalApprovedHours}h approved billable
                  </p>
                </div>
                <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs">
                  <p className="text-[11px] font-medium text-[#64748B]">Total Salary Expense</p>
                  <p className="mt-1 font-heading text-xl font-bold tabular-nums text-[#0F172A]">
                    {formatInr(financeOverview.summary.totalSalaryExpense)}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#64748B]">
                    Paid: {formatInr(financeOverview.summary.totalSalaryPaid)} · Pend:{' '}
                    {formatInr(financeOverview.summary.totalPendingSalary)}
                  </p>
                </div>
                <div
                  className={`rounded-2xl border p-4 shadow-xs ${
                    financeOverview.summary.grossProfitOrLoss >= 0
                      ? 'border-[#A7F3D0] bg-[#ECFDF5]/60'
                      : 'border-red-200 bg-red-50/60'
                  }`}
                >
                  <p
                    className={`text-[11px] font-medium ${
                      financeOverview.summary.grossProfitOrLoss >= 0
                        ? 'text-[#047857]'
                        : 'text-red-700'
                    }`}
                  >
                    {financeOverview.summary.grossProfitOrLoss >= 0
                      ? 'Company Gross Profit'
                      : 'Company Gross Loss'}
                  </p>
                  <p
                    className={`mt-1 font-heading text-xl font-bold tabular-nums ${
                      financeOverview.summary.grossProfitOrLoss >= 0
                        ? 'text-[#047857]'
                        : 'text-red-700'
                    }`}
                  >
                    {formatInr(financeOverview.summary.grossProfitOrLoss)}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#64748B]">
                    Margin:{' '}
                    {financeOverview.summary.overallProfitMarginPercent !== null
                      ? `${financeOverview.summary.overallProfitMarginPercent}%`
                      : 'N/A'}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs">
                  <p className="text-[11px] font-medium text-[#64748B]">Client Payments Received</p>
                  <p className="mt-1 font-heading text-xl font-bold tabular-nums text-[#047857]">
                    {formatInr(financeOverview.summary.totalClientPaymentsReceived)}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#B45309]">
                    Outstanding: {formatInr(financeOverview.summary.outstandingClientPayments)}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SALARY MANAGEMENT */}
      {activeTab === 'salary' && (
        <AdminSalaryStudio
          employees={employees}
          todayISO={getTodayKolkataISO()}
          initialEmployeeId={salaryInitialEmpId}
          onRateAdded={async (empId, rate, effectiveFrom) => {
            await apiRequest('/api/admin/salary-rates', {
              method: 'POST',
              body: {
                employeeId: empId,
                hourlyRate: Number(rate),
                effectiveFrom,
              },
            });
            setBannerMsg('Hourly salary rate saved cleanly.');
            await loadCore();
          }}
          onUnlockSensitive={async (pw) => {
            await handleVerifySensitiveSession(pw, false);
          }}
          onPaymentRecorded={async (message, receipt) => {
            setBannerMsg(message);
            if (receipt) setActiveReceipt(receipt);
            await Promise.all([loadPayrollsAndReceipts(), loadCore()]);
          }}
          onError={(msg) => setBannerErr(msg)}
        />
      )}

      {/* PAYMENT MANAGEMENT */}
      {activeTab === 'payments' && (
        <div className="space-y-5">
          <div>
            <h2 className="font-heading text-xl font-bold text-[#0F172A]">
              External Salary Payment Management
            </h2>
            <p className="text-xs text-[#64748B]">
              Record completed external bank/NEFT/UPI transfers, lock associated work logs
              permanently as PAID, and generate tamper-proof A4 PDF receipts.
            </p>
          </div>

          <div className="rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Employee</th>
                    <th className="py-3 px-4 font-semibold">Period</th>
                    <th className="py-3 px-4 font-semibold">Approved Hrs</th>
                    <th className="py-3 px-4 font-semibold">Net Payable</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {payrolls.map((p) => (
                    <tr key={p.id}>
                      <td className="py-3 px-4">
                        <p className="font-bold text-[#0F172A]">{p.employee?.fullName}</p>
                        <p className="text-[11px] text-[#64748B]">{p.employee?.employeeCode}</p>
                      </td>
                      <td className="py-3 px-4 text-[#475569]">
                        {p.periodStart} to {p.periodEnd}
                      </td>
                      <td className="py-3 px-4">{p.totalApprovedHours} hrs</td>
                      <td className="py-3 px-4 font-bold text-[#0F172A]">
                        {formatInr(p.netSalary)}
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge status={p.payrollStatus} />
                      </td>
                      <td className="py-3 px-4 text-right">
                        {p.payrollStatus === 'CALCULATED' ? (
                          <button
                            type="button"
                            onClick={() => openRecordPaymentModal(p)}
                            className="rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] px-3 py-1.5 font-semibold text-white"
                          >
                            Record External Payment
                          </button>
                        ) : p.payment?.receipt ? (
                          <button
                            type="button"
                            onClick={() => setActiveReceipt(p.payment.receipt)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#EFF6FF] px-3 py-1.5 font-semibold text-[#1D4ED8]"
                          >
                            <Receipt className="w-3.5 h-3.5" />
                            <span>{p.payment.receipt.receiptNumber}</span>
                          </button>
                        ) : (
                          'Paid'
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Company Financial Overview (Revenue, Salary, P&L, Client Collections) */}
          {financeOverview?.summary && (
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                Company Financial Overview ({financeOverview.period?.from} to {financeOverview.period?.to})
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                <div className="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF]/60 p-4 shadow-xs">
                  <p className="text-[11px] font-medium text-[#1D4ED8]">Total Revenue Earned</p>
                  <p className="mt-1 font-heading text-xl font-bold tabular-nums text-[#0F172A]">
                    {formatInr(financeOverview.summary.totalRevenueEarned)}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#64748B]">
                    {financeOverview.summary.totalApprovedHours}h approved billable
                  </p>
                </div>
                <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs">
                  <p className="text-[11px] font-medium text-[#64748B]">Total Salary Expense</p>
                  <p className="mt-1 font-heading text-xl font-bold tabular-nums text-[#0F172A]">
                    {formatInr(financeOverview.summary.totalSalaryExpense)}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#64748B]">
                    Paid: {formatInr(financeOverview.summary.totalSalaryPaid)} · Pend:{' '}
                    {formatInr(financeOverview.summary.totalPendingSalary)}
                  </p>
                </div>
                <div
                  className={`rounded-2xl border p-4 shadow-xs ${
                    financeOverview.summary.grossProfitOrLoss >= 0
                      ? 'border-[#A7F3D0] bg-[#ECFDF5]/60'
                      : 'border-red-200 bg-red-50/60'
                  }`}
                >
                  <p
                    className={`text-[11px] font-medium ${
                      financeOverview.summary.grossProfitOrLoss >= 0
                        ? 'text-[#047857]'
                        : 'text-red-700'
                    }`}
                  >
                    {financeOverview.summary.grossProfitOrLoss >= 0
                      ? 'Company Gross Profit'
                      : 'Company Gross Loss'}
                  </p>
                  <p
                    className={`mt-1 font-heading text-xl font-bold tabular-nums ${
                      financeOverview.summary.grossProfitOrLoss >= 0
                        ? 'text-[#047857]'
                        : 'text-red-700'
                    }`}
                  >
                    {formatInr(financeOverview.summary.grossProfitOrLoss)}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#64748B]">
                    Margin:{' '}
                    {financeOverview.summary.overallProfitMarginPercent !== null
                      ? `${financeOverview.summary.overallProfitMarginPercent}%`
                      : 'N/A'}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs">
                  <p className="text-[11px] font-medium text-[#64748B]">Client Payments Received</p>
                  <p className="mt-1 font-heading text-xl font-bold tabular-nums text-[#047857]">
                    {formatInr(financeOverview.summary.totalClientPaymentsReceived)}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#B45309]">
                    Outstanding: {formatInr(financeOverview.summary.outstandingClientPayments)}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* PAYMENT RECEIPTS & COMPLETE PAYMENT HISTORY */}
      {activeTab === 'receipts' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-heading text-xl font-bold text-[#0F172A]">
                Employee-Wise Payment History &amp; Receipts
              </h2>
              <p className="text-xs text-[#64748B]">
                Filter historical salary payments and A4 PDF receipts by employee, manager, month,
                or custom date range.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                value={receiptEmpFilter}
                onChange={(e) => setReceiptEmpFilter(e.target.value)}
                className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2"
              >
                <option value="">All Employees</option>
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.fullName}
                  </option>
                ))}
              </select>
              <select
                value={receiptMgrFilter}
                onChange={(e) => setReceiptMgrFilter(e.target.value)}
                className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2"
              >
                <option value="">All Managers</option>
                {managers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.fullName}
                  </option>
                ))}
              </select>
              <select
                value={receiptPeriodFilter}
                onChange={(e) => setReceiptPeriodFilter(e.target.value as any)}
                className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2"
              >
                <option value="all">All Time</option>
                <option value="month">This Month</option>
                <option value="prev_month">Previous Month</option>
                <option value="month_year">Select Month &amp; Year</option>
                <option value="custom">Custom Range</option>
              </select>
              {receiptPeriodFilter === 'month_year' && (
                <input
                  type="month"
                  value={receiptMonthFilter}
                  onChange={(e) => setReceiptMonthFilter(e.target.value)}
                  className="rounded-xl border border-[#E2E8F0] px-2.5 py-1.5"
                />
              )}
              {receiptPeriodFilter === 'custom' && (
                <>
                  <input
                    type="date"
                    value={receiptFromFilter}
                    onChange={(e) => setReceiptFromFilter(e.target.value)}
                    className="rounded-xl border border-[#E2E8F0] px-2.5 py-1.5"
                  />
                  <input
                    type="date"
                    value={receiptToFilter}
                    onChange={(e) => setReceiptToFilter(e.target.value)}
                    className="rounded-xl border border-[#E2E8F0] px-2.5 py-1.5"
                  />
                </>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                  <tr>
                    <th className="py-3 px-3 font-semibold">Payment ID / Receipt</th>
                    <th className="py-3 px-3 font-semibold">Employee</th>
                    <th className="py-3 px-3 font-semibold">Salary Period</th>
                    <th className="py-3 px-3 font-semibold">Approved Hrs</th>
                    <th className="py-3 px-3 font-semibold">Paid Amount</th>
                    <th className="py-3 px-3 font-semibold">Payment Date</th>
                    <th className="py-3 px-3 font-semibold">Transaction Ref</th>
                    <th className="py-3 px-3 font-semibold">Status</th>
                    <th className="py-3 px-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {receipts.map((r) => (
                    <tr key={r.id} className="hover:bg-[#F8FAFC]/60">
                      <td className="py-3 px-3">
                        <p className="font-bold text-[#1D4ED8]">{r.receiptNumber}</p>
                        <p className="text-[10px] font-mono text-[#64748B]">
                          {r.payment?.id?.slice(0, 12)}
                        </p>
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-semibold text-[#0F172A]">
                          {r.payment?.employee?.fullName}
                        </p>
                        <p className="text-[11px] text-[#64748B]">
                          {r.payment?.employee?.employeeCode}
                        </p>
                      </td>
                      <td className="py-3 px-3 text-[#475569]">
                        {r.receiptSnapshot?.salaryPeriod || '—'}
                      </td>
                      <td className="py-3 px-3">
                        {r.receiptSnapshot?.totalApprovedHours || '—'} hrs
                      </td>
                      <td className="py-3 px-3 font-bold text-[#0F172A]">
                        {formatInr(r.receiptSnapshot?.netSalary)}
                      </td>
                      <td className="py-3 px-3">{r.receiptSnapshot?.paymentDate || '—'}</td>
                      <td className="py-3 px-3 font-mono text-[11px]">
                        {r.receiptSnapshot?.transactionReference || '—'}
                      </td>
                      <td className="py-3 px-3">
                        <StatusBadge status="PAID" />
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap space-x-1.5">
                        <button
                          type="button"
                          onClick={() => setActiveReceipt(r)}
                          className="rounded-lg bg-[#1D4ED8] px-2.5 py-1 font-semibold text-white"
                        >
                          View Receipt
                        </button>
                        <a
                          href={getReceiptPdfUrl('admin', r.id, false)}
                          className="inline-block rounded-lg border border-[#E2E8F0] px-2.5 py-1 font-semibold text-[#0F172A]"
                        >
                          Download PDF
                        </a>
                      </td>
                    </tr>
                  ))}
                  {receipts.length === 0 && (
                    <tr>
                      <td colSpan={9} className="py-6 text-center text-[#64748B]">
                        No payment receipts match the selected filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Company Financial Overview (Revenue, Salary, P&L, Client Collections) */}
          {financeOverview?.summary && (
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                Company Financial Overview ({financeOverview.period?.from} to {financeOverview.period?.to})
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                <div className="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF]/60 p-4 shadow-xs">
                  <p className="text-[11px] font-medium text-[#1D4ED8]">Total Revenue Earned</p>
                  <p className="mt-1 font-heading text-xl font-bold tabular-nums text-[#0F172A]">
                    {formatInr(financeOverview.summary.totalRevenueEarned)}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#64748B]">
                    {financeOverview.summary.totalApprovedHours}h approved billable
                  </p>
                </div>
                <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs">
                  <p className="text-[11px] font-medium text-[#64748B]">Total Salary Expense</p>
                  <p className="mt-1 font-heading text-xl font-bold tabular-nums text-[#0F172A]">
                    {formatInr(financeOverview.summary.totalSalaryExpense)}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#64748B]">
                    Paid: {formatInr(financeOverview.summary.totalSalaryPaid)} · Pend:{' '}
                    {formatInr(financeOverview.summary.totalPendingSalary)}
                  </p>
                </div>
                <div
                  className={`rounded-2xl border p-4 shadow-xs ${
                    financeOverview.summary.grossProfitOrLoss >= 0
                      ? 'border-[#A7F3D0] bg-[#ECFDF5]/60'
                      : 'border-red-200 bg-red-50/60'
                  }`}
                >
                  <p
                    className={`text-[11px] font-medium ${
                      financeOverview.summary.grossProfitOrLoss >= 0
                        ? 'text-[#047857]'
                        : 'text-red-700'
                    }`}
                  >
                    {financeOverview.summary.grossProfitOrLoss >= 0
                      ? 'Company Gross Profit'
                      : 'Company Gross Loss'}
                  </p>
                  <p
                    className={`mt-1 font-heading text-xl font-bold tabular-nums ${
                      financeOverview.summary.grossProfitOrLoss >= 0
                        ? 'text-[#047857]'
                        : 'text-red-700'
                    }`}
                  >
                    {formatInr(financeOverview.summary.grossProfitOrLoss)}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#64748B]">
                    Margin:{' '}
                    {financeOverview.summary.overallProfitMarginPercent !== null
                      ? `${financeOverview.summary.overallProfitMarginPercent}%`
                      : 'N/A'}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs">
                  <p className="text-[11px] font-medium text-[#64748B]">Client Payments Received</p>
                  <p className="mt-1 font-heading text-xl font-bold tabular-nums text-[#047857]">
                    {formatInr(financeOverview.summary.totalClientPaymentsReceived)}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#B45309]">
                    Outstanding: {formatInr(financeOverview.summary.outstandingClientPayments)}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* REPORTS */}
      {activeTab === 'reports' && (
        <AdminReportsAnalytics
          employees={employees}
          managers={managers}
          todayISO={getTodayKolkataISO()}
        />
      )}

      {/* AUDIT LOGS */}
      {activeTab === 'audit' && (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
            <h2 className="font-heading text-base font-bold text-[#0F172A]">Security Audit Logs</h2>
            <button
              type="button"
              onClick={loadAuditLogs}
              className="text-xs font-semibold text-[#1D4ED8]"
            >
              Refresh
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                <tr>
                  <th className="py-3 px-4 font-semibold">Timestamp</th>
                  <th className="py-3 px-4 font-semibold">Actor</th>
                  <th className="py-3 px-4 font-semibold">Action</th>
                  <th className="py-3 px-4 font-semibold">Entity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {auditLogs.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2.5 px-4 whitespace-nowrap text-[#64748B]">
                      {new Date(a.createdAt).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-4 text-[#0F172A]">
                      {a.actor?.email || 'System'} ({a.actor?.role || '—'})
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[11px] font-semibold text-[#1D4ED8]">
                      {a.action}
                    </td>
                    <td className="py-2.5 px-4 text-[#475569]">
                      {a.entityType} · {a.entityId.slice(0, 12)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SETTINGS */}
      {activeTab === 'settings' && (
        <form
          onSubmit={handleSaveSettings}
          className="max-w-2xl rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-[#1D4ED8]" />
            <h2 className="font-heading text-lg font-bold text-[#0F172A]">
              Organisation &amp; Portal Settings
            </h2>
          </div>
          <div className="space-y-3">
            {settings.map((s, idx) => (
              <div key={s.key} className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                <label className="text-xs font-semibold text-[#475569] uppercase">{s.key}</label>
                <input
                  type="text"
                  value={s.value}
                  onChange={(e) => {
                    const next = [...settings];
                    next[idx] = { ...next[idx], value: e.target.value };
                    setSettings(next);
                  }}
                  className="sm:col-span-2 rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                />
              </div>
            ))}
          </div>
          <button
            type="submit"
            className="rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] px-5 py-2 text-xs font-semibold text-white"
          >
            Save Settings
          </button>
        </form>
      )}

      {activeTab === 'profit_loss' && (
        <AdminProfitLossPanel
          employees={employees}
          managers={managers}
          todayISO={getTodayKolkataISO()}
          onViewEmployeeFinance={(empId) => {
            handleOpenEmployeeDetail(empId);
            setEmpProfileTab('financial_perf');
          }}
        />
      )}

      {activeTab === 'leaves' && (
        <AdminLeaveManagementPanel
          employees={employees}
          managers={managers}
          todayISO={getTodayKolkataISO()}
        />
      )}

      {activeTab === 'notifications' && <NotificationsPanel onNavigateTab={setTab} />}
      {activeTab === 'security' && <ChangePasswordPanel />}

      {/* Create Employee Modal */}
      {showCreateEmp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setShowCreateEmp(false)}
            className="fixed inset-0 bg-[#0F172A]/45 backdrop-blur-[2px]"
          />
          <form
            onSubmit={handleCreateEmployee}
            className="relative z-10 w-full max-w-lg rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl space-y-3 max-h-[90vh] overflow-y-auto"
          >
            <h3 className="font-heading text-lg font-bold text-[#0F172A]">Create New Employee</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <input
                required
                placeholder="Full Name"
                value={newEmp.fullName}
                onChange={(e) => setNewEmp({ ...newEmp, fullName: e.target.value })}
                className="rounded-xl border border-[#E2E8F0] px-3 py-2"
              />
              <input
                required
                type="email"
                placeholder="Email"
                value={newEmp.email}
                onChange={(e) => setNewEmp({ ...newEmp, email: e.target.value })}
                className="rounded-xl border border-[#E2E8F0] px-3 py-2"
              />
              <input
                placeholder="Phone"
                value={newEmp.phoneNumber}
                onChange={(e) => setNewEmp({ ...newEmp, phoneNumber: e.target.value })}
                className="rounded-xl border border-[#E2E8F0] px-3 py-2"
              />
              <input
                required
                placeholder="Designation"
                value={newEmp.designation}
                onChange={(e) => setNewEmp({ ...newEmp, designation: e.target.value })}
                className="rounded-xl border border-[#E2E8F0] px-3 py-2"
              />
              <input
                required
                placeholder="Department"
                value={newEmp.department}
                onChange={(e) => setNewEmp({ ...newEmp, department: e.target.value })}
                className="rounded-xl border border-[#E2E8F0] px-3 py-2"
              />
              <input
                required
                type="date"
                value={newEmp.dateOfJoining}
                onChange={(e) => setNewEmp({ ...newEmp, dateOfJoining: e.target.value })}
                className="rounded-xl border border-[#E2E8F0] px-3 py-2"
              />
              <select
                value={newEmp.reportingManagerId}
                onChange={(e) => setNewEmp({ ...newEmp, reportingManagerId: e.target.value })}
                className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2"
              >
                <option value="">Reporting Manager (Optional)</option>
                {managers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.fullName}
                  </option>
                ))}
              </select>
              <input
                type="number"
                placeholder="Initial Hourly Rate (INR)"
                value={newEmp.hourlyRate}
                onChange={(e) => setNewEmp({ ...newEmp, hourlyRate: e.target.value })}
                className="rounded-xl border border-[#E2E8F0] px-3 py-2"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreateEmp(false)}
                className="rounded-xl border border-[#E2E8F0] px-4 py-2 text-xs font-semibold text-[#475569]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white"
              >
                Create Employee
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 9-Tab Employee Profile Workspace Modal */}
      <AnimatePresence>
        {selectedEmployeeDetail && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setSelectedEmployeeDetail(null)}
              className="fixed inset-0 bg-[#0F172A]/40 backdrop-blur-[2px]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 8 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 w-full max-w-5xl rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto text-xs"
            >
            {/* Profile Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F5F9] pb-3">
              <div className="flex items-center gap-3">
                {selectedEmployeeDetail.profilePhotoUrl ? (
                  <img
                    src={selectedEmployeeDetail.profilePhotoUrl}
                    alt={selectedEmployeeDetail.fullName}
                    className="w-11 h-11 rounded-full object-cover border border-[#BFDBFE]"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center font-heading font-bold text-sm text-[#1D4ED8]">
                    {(selectedEmployeeDetail.fullName || 'E')
                      .split(' ')
                      .map((n: string) => n[0])
                      .join('')
                      .slice(0, 2)
                      .toUpperCase()}
                  </div>
                )}
                <div>
                  <p className="text-[11px] font-bold text-[#1D4ED8]">
                    {selectedEmployeeDetail.employeeCode} ·{' '}
                    {selectedEmployeeDetail.designation || 'Employee'}
                  </p>
                  <h3 className="font-heading text-lg font-bold text-[#0F172A]">
                    {selectedEmployeeDetail.fullName}
                  </h3>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={selectedEmployeeDetail.user?.accountStatus || 'ACTIVE'} />
                <StatusBadge status={selectedEmployeeDetail.profileCompletionStatus} />
                {['personal', 'employment', 'kyc', 'bank'].includes(empProfileTab) && !empEditMode && (
                  <button
                    type="button"
                    onClick={() => setEmpEditMode(true)}
                    className="rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-1.5 font-semibold text-[#1D4ED8]"
                  >
                    Edit Profile
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedEmployeeDetail(null)}
                  className="rounded-lg border border-[#E2E8F0] px-3 py-1.5 font-semibold text-[#475569]"
                >
                  Close
                </button>
              </div>
            </div>

            {/* 9 Profile Navigation Tabs */}
            <div className="flex flex-wrap gap-1.5 border-b border-[#E2E8F0] pb-2.5">
              {(
                [
                  ['personal', 'Personal Details'],
                  ['employment', 'Employment Details'],
                  ['kyc', 'KYC Details'],
                  ['bank', 'Bank Details'],
                  ['salary_config', 'Salary & Billing Config'],
                  ['financial_perf', 'Financial Performance'],
                  ['leave_config', 'Leave Configuration'],
                  ['work_history', 'Work History'],
                  ['approval_history', 'Approval History'],
                  ['salary_payments', 'Salary & Payments'],
                  ['receipts', 'Payment Receipts'],
                  ['security', 'Account & Security'],
                ] as const
              ).map(([tabKey, tabLabel]) => (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => setEmpProfileTab(tabKey)}
                  className={`rounded-lg px-2.5 py-1.5 font-semibold transition-colors ${
                    empProfileTab === tabKey
                      ? 'bg-[#1D4ED8] text-white'
                      : 'bg-[#F8FAFC] text-[#475569] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]'
                  }`}
                >
                  {tabLabel}
                </button>
              ))}
            </div>

            {/* Tab 1: Personal Details */}
            {empProfileTab === 'personal' && (
              <form
                onSubmit={handleSaveEmployeeProfileEdit}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <p className="text-[11px] text-[#64748B]">Employee ID</p>
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-[#0F172A]">
                        {selectedEmployeeDetail.employeeCode}
                      </p>
                      {renderCopyBtn(selectedEmployeeDetail.employeeCode, 'empId', 'Employee ID')}
                    </div>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#64748B]">Email Address</p>
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-[#0F172A]">
                        {selectedEmployeeDetail.user?.email}
                      </p>
                      {renderCopyBtn(selectedEmployeeDetail.user?.email, 'empEmail', 'Employee Email')}
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#64748B] mb-1">Full Name</label>
                    {empEditMode ? (
                      <input
                        required
                        value={empEditForm.fullName}
                        onChange={(e) =>
                          setEmpEditForm({ ...empEditForm, fullName: e.target.value })
                        }
                        className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5"
                      />
                    ) : (
                      <p className="font-semibold text-[#0F172A]">
                        {selectedEmployeeDetail.fullName}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#64748B] mb-1">Phone Number</label>
                    {empEditMode ? (
                      <input
                        value={empEditForm.phoneNumber}
                        onChange={(e) =>
                          setEmpEditForm({ ...empEditForm, phoneNumber: e.target.value })
                        }
                        className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5"
                      />
                    ) : (
                      <div className="flex items-center gap-2">
                        <p className="font-semibold text-[#0F172A]">
                          {selectedEmployeeDetail.phoneNumber || 'Not Provided'}
                        </p>
                        {renderCopyBtn(selectedEmployeeDetail.phoneNumber, 'empPhone', 'Phone Number')}
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#64748B] mb-1">Date of Birth</label>
                    {empEditMode ? (
                      <input
                        type="date"
                        value={empEditForm.dateOfBirth}
                        onChange={(e) =>
                          setEmpEditForm({ ...empEditForm, dateOfBirth: e.target.value })
                        }
                        className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5"
                      />
                    ) : (
                      <p className="font-semibold text-[#0F172A]">
                        {selectedEmployeeDetail.dateOfBirth || 'Not Provided'}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#64748B] mb-1">Gender</label>
                    {empEditMode ? (
                      <input
                        value={empEditForm.gender}
                        onChange={(e) =>
                          setEmpEditForm({ ...empEditForm, gender: e.target.value })
                        }
                        className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5"
                      />
                    ) : (
                      <p className="font-semibold text-[#0F172A]">
                        {selectedEmployeeDetail.gender || 'Not Provided'}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#64748B] mb-1">
                      Profile Photo URL
                    </label>
                    {empEditMode ? (
                      <input
                        type="url"
                        placeholder="https://..."
                        value={empEditForm.profilePhotoUrl}
                        onChange={(e) =>
                          setEmpEditForm({ ...empEditForm, profilePhotoUrl: e.target.value })
                        }
                        className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5"
                      />
                    ) : (
                      <p className="font-semibold text-[#0F172A] truncate">
                        {selectedEmployeeDetail.profilePhotoUrl || 'Not Provided'}
                      </p>
                    )}
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] text-[#64748B] mb-1">
                      Residential Address
                    </label>
                    {empEditMode ? (
                      <textarea
                        rows={2}
                        value={empEditForm.residentialAddress}
                        onChange={(e) =>
                          setEmpEditForm({ ...empEditForm, residentialAddress: e.target.value })
                        }
                        className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5"
                      />
                    ) : (
                      <p className="font-semibold text-[#0F172A]">
                        {selectedEmployeeDetail.residentialAddress || 'Not Provided'}
                      </p>
                    )}
                  </div>
                </div>
                {empEditMode && (
                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setEmpEditMode(false)}
                      className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 font-semibold text-[#475569]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={savingEmpEdit}
                      className="rounded-lg bg-[#1D4ED8] px-4 py-1.5 font-semibold text-white disabled:opacity-60"
                    >
                      {savingEmpEdit ? 'Saving...' : 'Save Changes'}
                    </button>
                  </div>
                )}
              </form>
            )}

            {/* Tab 2: Employment Details */}
            {empProfileTab === 'employment' && (
              <form
                onSubmit={handleSaveEmployeeProfileEdit}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-[#64748B] mb-1">Department</label>
                    {empEditMode ? (
                      <input
                        value={empEditForm.department}
                        onChange={(e) =>
                          setEmpEditForm({ ...empEditForm, department: e.target.value })
                        }
                        className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5"
                      />
                    ) : (
                      <p className="font-semibold text-[#0F172A]">
                        {selectedEmployeeDetail.department || '—'}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#64748B] mb-1">Designation</label>
                    {empEditMode ? (
                      <input
                        value={empEditForm.designation}
                        onChange={(e) =>
                          setEmpEditForm({ ...empEditForm, designation: e.target.value })
                        }
                        className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5"
                      />
                    ) : (
                      <p className="font-semibold text-[#0F172A]">
                        {selectedEmployeeDetail.designation || '—'}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#64748B] mb-1">Date of Joining</label>
                    {empEditMode ? (
                      <input
                        type="date"
                        value={empEditForm.dateOfJoining}
                        onChange={(e) =>
                          setEmpEditForm({ ...empEditForm, dateOfJoining: e.target.value })
                        }
                        className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5"
                      />
                    ) : (
                      <p className="font-semibold text-[#0F172A]">
                        {selectedEmployeeDetail.dateOfJoining || '—'}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#64748B] mb-1">
                      Reporting Manager
                    </label>
                    {empEditMode ? (
                      <select
                        value={empEditForm.reportingManagerId}
                        onChange={(e) =>
                          setEmpEditForm({ ...empEditForm, reportingManagerId: e.target.value })
                        }
                        className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5"
                      >
                        <option value="">Unassigned</option>
                        {managers.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.fullName}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <p className="font-semibold text-[#0F172A]">
                        {selectedEmployeeDetail.reportingManager?.fullName || 'Not Assigned'}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#64748B] mb-1">
                      Account Activation Status
                    </label>
                    {empEditMode ? (
                      <select
                        value={empEditForm.accountStatus}
                        onChange={(e) =>
                          setEmpEditForm({ ...empEditForm, accountStatus: e.target.value })
                        }
                        className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5"
                      >
                        <option value="ACTIVE">Active</option>
                        <option value="PENDING_ADMIN_ACTIVATION">Pending Admin Approval</option>
                        <option value="INACTIVE">Inactive</option>
                        <option value="SUSPENDED">Suspended</option>
                        <option value="REJECTED">Rejected</option>
                      </select>
                    ) : (
                      <p className="font-semibold text-[#0F172A]">
                        {selectedEmployeeDetail.user?.accountStatus?.replace(/_/g, ' ') || '—'}
                      </p>
                    )}
                  </div>
                  <div>
                    <p className="text-[11px] text-[#64748B]">Current Hourly Salary Rate</p>
                    <p className="font-bold text-[#1D4ED8]">
                      {selectedEmployeeDetail.salaryRates?.[0]?.hourlyRate
                        ? `${formatInr(selectedEmployeeDetail.salaryRates[0].hourlyRate)}/hr`
                        : 'Not Provided'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#64748B]">Total Approved Working Hours</p>
                    <p className="font-bold text-[#0F172A]">
                      {selectedEmployeeDetail.salaryOverview?.totalApprovedHours || '0.00'} hrs
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#64748B]">Total Salary Earned</p>
                    <p className="font-bold text-[#0F172A]">
                      {formatInr(selectedEmployeeDetail.salaryOverview?.totalSalaryEarned)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#64748B]">Total Paid Salary</p>
                    <p className="font-bold text-emerald-700">
                      {formatInr(selectedEmployeeDetail.salaryOverview?.totalPaidSalary)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#64748B]">Pending Salary Balance</p>
                    <p className="font-bold text-[#1D4ED8]">
                      {formatInr(selectedEmployeeDetail.salaryOverview?.pendingSalaryBalance)}
                    </p>
                  </div>
                </div>
                {empEditMode && (
                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setEmpEditMode(false)}
                      className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 font-semibold text-[#475569]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={savingEmpEdit}
                      className="rounded-lg bg-[#1D4ED8] px-4 py-1.5 font-semibold text-white disabled:opacity-60"
                    >
                      {savingEmpEdit ? 'Saving...' : 'Save Changes'}
                    </button>
                  </div>
                )}
              </form>
            )}

            {/* Tab 3: KYC Details */}
            {empProfileTab === 'kyc' && (
              <div className="space-y-4">
                <form
                  onSubmit={handleSaveEmployeeProfileEdit}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <p className="text-[11px] text-[#64748B]">Aadhaar Card Number (12-Digit)</p>
                      {empEditMode ? (
                        <input
                          maxLength={12}
                          placeholder="Enter 12-digit Aadhaar to update"
                          value={empEditForm.aadhaarNumber}
                          onChange={(e) =>
                            setEmpEditForm({ ...empEditForm, aadhaarNumber: e.target.value })
                          }
                          className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 font-mono"
                        />
                      ) : (
                        <div className="flex items-center gap-2">
                          <p className="font-mono font-semibold text-[#0F172A]">
                            {selectedEmployeeDetail.aadhaarNumber ||
                              revealedPii?.aadhaarNumber ||
                              selectedEmployeeDetail.aadhaarMasked ||
                              'Not Provided'}
                          </p>
                          {renderCopyBtn(
                            selectedEmployeeDetail.aadhaarNumber || revealedPii?.aadhaarNumber,
                            'aadhaar',
                            'Aadhaar Number'
                          )}
                        </div>
                      )}
                    </div>
                    <div>
                      <p className="text-[11px] text-[#64748B]">PAN Card Number</p>
                      {empEditMode ? (
                        <input
                          maxLength={10}
                          placeholder="Enter 10-char PAN to update"
                          value={empEditForm.panNumber}
                          onChange={(e) =>
                            setEmpEditForm({
                              ...empEditForm,
                              panNumber: e.target.value.toUpperCase(),
                            })
                          }
                          className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 font-mono"
                        />
                      ) : (
                        <div className="flex items-center gap-2">
                          <p className="font-mono font-semibold text-[#0F172A]">
                            {selectedEmployeeDetail.panNumber ||
                              revealedPii?.panNumber ||
                              selectedEmployeeDetail.panMasked ||
                              'Not Provided'}
                          </p>
                          {renderCopyBtn(
                            selectedEmployeeDetail.panNumber || revealedPii?.panNumber,
                            'pan',
                            'PAN Number'
                          )}
                        </div>
                      )}
                    </div>
                    <div>
                      <p className="text-[11px] text-[#64748B]">UAN Number</p>
                      {empEditMode ? (
                        <input
                          placeholder="Enter UAN to update"
                          value={empEditForm.uanNumber}
                          onChange={(e) =>
                            setEmpEditForm({ ...empEditForm, uanNumber: e.target.value })
                          }
                          className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 font-mono"
                        />
                      ) : (
                        <div className="flex items-center gap-2">
                          <p className="font-mono font-semibold text-[#0F172A]">
                            {selectedEmployeeDetail.uanNotApplicable
                              ? 'Not Applicable'
                              : selectedEmployeeDetail.uanNumber ||
                                revealedPii?.uanNumber ||
                                selectedEmployeeDetail.uanMasked ||
                                'Not Provided'}
                          </p>
                          {!selectedEmployeeDetail.uanNotApplicable &&
                            renderCopyBtn(
                              selectedEmployeeDetail.uanNumber || revealedPii?.uanNumber,
                              'uan',
                              'UAN Number'
                            )}
                        </div>
                      )}
                    </div>
                    <div>
                      <p className="text-[11px] text-[#64748B]">PF Number</p>
                      {empEditMode ? (
                        <input
                          placeholder="Enter PF Number to update"
                          value={empEditForm.pfNumber}
                          onChange={(e) =>
                            setEmpEditForm({ ...empEditForm, pfNumber: e.target.value })
                          }
                          className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 font-mono"
                        />
                      ) : (
                        <div className="flex items-center gap-2">
                          <p className="font-mono font-semibold text-[#0F172A]">
                            {selectedEmployeeDetail.pfNotApplicable
                              ? 'Not Applicable'
                              : selectedEmployeeDetail.pfNumber ||
                                revealedPii?.pfNumber ||
                                selectedEmployeeDetail.pfMasked ||
                                'Not Provided'}
                          </p>
                          {!selectedEmployeeDetail.pfNotApplicable &&
                            renderCopyBtn(
                              selectedEmployeeDetail.pfNumber || revealedPii?.pfNumber,
                              'pf',
                              'PF Number'
                            )}
                        </div>
                      )}
                    </div>
                    <div>
                      <p className="text-[11px] text-[#64748B]">KYC Verification Status</p>
                      <StatusBadge status={selectedEmployeeDetail.profileCompletionStatus} />
                    </div>
                    <div>
                      <p className="text-[11px] text-[#64748B]">KYC Verification Date</p>
                      <p className="font-semibold text-[#0F172A]">
                        {selectedEmployeeDetail.kycVerifiedAt
                          ? new Date(selectedEmployeeDetail.kycVerifiedAt).toLocaleString()
                          : 'Not Provided'}
                      </p>
                    </div>
                  </div>
                  {empEditMode && (
                    <div className="flex justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setEmpEditMode(false)}
                        className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 font-semibold text-[#475569]"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={savingEmpEdit}
                        className="rounded-lg bg-[#1D4ED8] px-4 py-1.5 font-semibold text-white disabled:opacity-60"
                      >
                        {savingEmpEdit ? 'Saving...' : 'Save Changes'}
                      </button>
                    </div>
                  )}
                </form>

                {/* Session-Based Sensitive Access Status + Verify KYC */}
                <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/60 p-4 flex flex-wrap items-center justify-between gap-3">
                  {selectedEmployeeDetail.sensitiveAccessVerified ? (
                    <p className="text-[11px] font-medium text-[#1E40AF]">
                      Full KYC details are unlocked for this verified administrator session.
                    </p>
                  ) : (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleVerifySensitiveSession(revealPwInput);
                      }}
                      className="flex flex-wrap items-center gap-2 flex-1"
                    >
                      <input
                        type="password"
                        required
                        placeholder="Sensitive session expired — re-enter Admin password"
                        value={revealPwInput}
                        onChange={(e) => setRevealPwInput(e.target.value)}
                        className="flex-1 min-w-[200px] rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5"
                      />
                      <button
                        type="submit"
                        disabled={revealingPii}
                        className="rounded-lg bg-[#1D4ED8] px-3.5 py-1.5 font-semibold text-white disabled:opacity-60"
                      >
                        {revealingPii ? 'Verifying...' : 'Verify Session'}
                      </button>
                    </form>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      handleQuickEmployeeAction(
                        selectedEmployeeDetail.id,
                        { verifyKyc: true },
                        'Employee KYC marked VERIFIED.'
                      )
                    }
                    className="rounded-lg bg-emerald-600 px-4 py-1.5 font-semibold text-white"
                  >
                    Verify KYC
                  </button>
                </div>

                {selectedEmployeeDetail.pendingChangeRequests?.length > 0 && (
                  <div className="space-y-2">
                    <p className="font-bold text-amber-800">Pending Sensitive Change Requests</p>
                    {selectedEmployeeDetail.pendingChangeRequests.map((reqItem: any) => (
                      <div
                        key={reqItem.id}
                        className="rounded-xl border border-amber-200 bg-amber-50 p-3 flex items-center justify-between gap-3"
                      >
                        <div>
                          <p className="font-semibold text-[#0F172A]">
                            Change Request ({new Date(reqItem.createdAt).toLocaleDateString()}) ·{' '}
                            {reqItem.approvalStatus}
                          </p>
                          <p className="text-[11px] text-[#475569]">
                            Fields: {Object.keys(reqItem.requestedChanges || {}).join(', ')}
                          </p>
                        </div>
                        {reqItem.approvalStatus === 'PENDING' && (
                          <button
                            type="button"
                            onClick={() =>
                              handleQuickEmployeeAction(
                                selectedEmployeeDetail.id,
                                { approvePendingChangeRequestId: reqItem.id, verifyProfile: true },
                                'Sensitive profile change verified and applied.'
                              )
                            }
                            className="rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white"
                          >
                            Approve &amp; Verify
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Tab 4: Bank Details */}
            {empProfileTab === 'bank' && (
              <div className="space-y-4">
                <form
                  onSubmit={handleSaveEmployeeProfileEdit}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3"
                >
                  {selectedEmployeeDetail.bankDetails || empEditMode ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <p className="text-[11px] text-[#64748B]">Account Holder Name</p>
                        {empEditMode ? (
                          <input
                            value={empEditForm.accountHolderName}
                            onChange={(e) =>
                              setEmpEditForm({
                                ...empEditForm,
                                accountHolderName: e.target.value,
                              })
                            }
                            className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5"
                          />
                        ) : (
                          <div className="flex items-center gap-2">
                            <p className="font-semibold text-[#0F172A]">
                              {selectedEmployeeDetail.bankDetails?.accountHolderName ||
                                'Not Provided'}
                            </p>
                            {renderCopyBtn(
                              selectedEmployeeDetail.bankDetails?.accountHolderName,
                              'bankHolder',
                              'Account Holder Name'
                            )}
                          </div>
                        )}
                      </div>
                      <div>
                        <p className="text-[11px] text-[#64748B]">Bank Name</p>
                        {empEditMode ? (
                          <input
                            value={empEditForm.bankName}
                            onChange={(e) =>
                              setEmpEditForm({ ...empEditForm, bankName: e.target.value })
                            }
                            className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5"
                          />
                        ) : (
                          <p className="font-semibold text-[#0F172A]">
                            {selectedEmployeeDetail.bankDetails?.bankName || 'Not Provided'}
                          </p>
                        )}
                      </div>
                      <div>
                        <p className="text-[11px] text-[#64748B]">Bank Account Number</p>
                        {empEditMode ? (
                          <input
                            placeholder="Enter full account number to update"
                            value={empEditForm.bankAccountNumber}
                            onChange={(e) =>
                              setEmpEditForm({
                                ...empEditForm,
                                bankAccountNumber: e.target.value,
                              })
                            }
                            className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 font-mono"
                          />
                        ) : (
                          <div className="flex items-center gap-2">
                            <p className="font-mono font-semibold text-[#0F172A]">
                              {selectedEmployeeDetail.bankDetails?.accountNumber ||
                                revealedPii?.bankAccountNumber ||
                                selectedEmployeeDetail.bankDetails?.accountMasked ||
                                'Not Provided'}
                            </p>
                            {renderCopyBtn(
                              selectedEmployeeDetail.bankDetails?.accountNumber ||
                                revealedPii?.bankAccountNumber,
                              'bankAcc',
                              'Bank Account Number'
                            )}
                          </div>
                        )}
                      </div>
                      <div>
                        <p className="text-[11px] text-[#64748B]">IFSC Code</p>
                        {empEditMode ? (
                          <input
                            value={empEditForm.ifscCode}
                            onChange={(e) =>
                              setEmpEditForm({
                                ...empEditForm,
                                ifscCode: e.target.value.toUpperCase(),
                              })
                            }
                            className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 font-mono"
                          />
                        ) : (
                          <div className="flex items-center gap-2">
                            <p className="font-mono font-semibold text-[#0F172A]">
                              {selectedEmployeeDetail.bankDetails?.ifscCode || 'Not Provided'}
                            </p>
                            {renderCopyBtn(
                              selectedEmployeeDetail.bankDetails?.ifscCode,
                              'bankIfsc',
                              'IFSC Code'
                            )}
                          </div>
                        )}
                      </div>
                      <div>
                        <p className="text-[11px] text-[#64748B]">Branch Name</p>
                        {empEditMode ? (
                          <input
                            value={empEditForm.branchName}
                            onChange={(e) =>
                              setEmpEditForm({ ...empEditForm, branchName: e.target.value })
                            }
                            className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5"
                          />
                        ) : (
                          <p className="font-semibold text-[#0F172A]">
                            {selectedEmployeeDetail.bankDetails?.branchName || 'Not Provided'}
                          </p>
                        )}
                      </div>
                      <div>
                        <p className="text-[11px] text-[#64748B]">Account Type</p>
                        {empEditMode ? (
                          <select
                            value={empEditForm.accountType}
                            onChange={(e) =>
                              setEmpEditForm({ ...empEditForm, accountType: e.target.value })
                            }
                            className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5"
                          >
                            <option value="">Select Account Type</option>
                            <option value="SAVINGS">Savings</option>
                            <option value="CURRENT">Current</option>
                            <option value="SALARY">Salary</option>
                          </select>
                        ) : (
                          <p className="font-semibold text-[#0F172A]">
                            {selectedEmployeeDetail.bankDetails?.accountType || 'Not Provided'}
                          </p>
                        )}
                      </div>
                      <div>
                        <p className="text-[11px] text-[#64748B]">Bank Verification Status</p>
                        <StatusBadge
                          status={
                            selectedEmployeeDetail.bankDetails?.verificationStatus || 'PENDING'
                          }
                        />
                      </div>
                    </div>
                  ) : (
                    <p className="text-[#64748B]">
                      Employee has not submitted bank account details yet. Click Edit Profile to add
                      them.
                    </p>
                  )}
                  {empEditMode && (
                    <div className="flex justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setEmpEditMode(false)}
                        className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 font-semibold text-[#475569]"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={savingEmpEdit}
                        className="rounded-lg bg-[#1D4ED8] px-4 py-1.5 font-semibold text-white disabled:opacity-60"
                      >
                        {savingEmpEdit ? 'Saving...' : 'Save Changes'}
                      </button>
                    </div>
                  )}
                </form>

                {selectedEmployeeDetail.bankDetails && (
                  <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/60 p-4 flex flex-wrap items-center justify-between gap-3">
                    {selectedEmployeeDetail.sensitiveAccessVerified ? (
                      <p className="text-[11px] font-medium text-[#1E40AF]">
                        Full bank account details are unlocked for this verified administrator session.
                      </p>
                    ) : (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleVerifySensitiveSession(revealPwInput);
                        }}
                        className="flex flex-wrap items-center gap-2 flex-1"
                      >
                        <input
                          type="password"
                          required
                          placeholder="Sensitive session expired — re-enter Admin password"
                          value={revealPwInput}
                          onChange={(e) => setRevealPwInput(e.target.value)}
                          className="flex-1 min-w-[200px] rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5"
                        />
                        <button
                          type="submit"
                          disabled={revealingPii}
                          className="rounded-lg bg-[#1D4ED8] px-3.5 py-1.5 font-semibold text-white disabled:opacity-60"
                        >
                          {revealingPii ? 'Verifying...' : 'Verify Session'}
                        </button>
                      </form>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        handleQuickEmployeeAction(
                          selectedEmployeeDetail.id,
                          { verifyBank: true },
                          'Employee bank details marked VERIFIED.'
                        )
                      }
                      className="rounded-lg bg-emerald-600 px-4 py-1.5 font-semibold text-white"
                    >
                      Verify Bank Details
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Tab 5: Salary Configuration */}
            {empProfileTab === 'salary_config' && (
              <div className="space-y-4">
                <form
                  onSubmit={handleSaveEmployeeDetailRate}
                  className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/50 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-heading text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
                      Hourly Salary &amp; Client Billing Configuration (INR)
                    </p>
                    <span className="text-xs font-bold text-[#0F172A]">
                      Salary:{' '}
                      {selectedEmployeeDetail.salaryRates?.[0]?.hourlyRate
                        ? `${formatInr(selectedEmployeeDetail.salaryRates[0].hourlyRate)}/hr`
                        : 'Unset'}{' '}
                      · Billing:{' '}
                      {selectedEmployeeDetail.clientBillingRates?.[0]?.hourlyRate
                        ? `${formatInr(selectedEmployeeDetail.clientBillingRates[0].hourlyRate)}/hr`
                        : 'Rate Not Configured'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#0F172A] mb-1">
                        Employee Salary Rate (₹/hr)
                      </label>
                      <input
                        type="number"
                        min="1"
                        step="0.01"
                        required
                        value={detailRateValue}
                        onChange={(e) => setDetailRateValue(e.target.value)}
                        className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#0F172A] mb-1">
                        Client Billing Rate (₹/hr)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder={
                          selectedEmployeeDetail.clientBillingRates?.[0]?.hourlyRate || 'e.g. 1000'
                        }
                        value={detailBillingRateValue}
                        onChange={(e) => setDetailBillingRateValue(e.target.value)}
                        className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#0F172A] mb-1">
                        Effective Date
                      </label>
                      <input
                        type="date"
                        required
                        value={detailRateEffectiveFrom}
                        onChange={(e) => setDetailRateEffectiveFrom(e.target.value)}
                        className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={savingDetailRate}
                      className="rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] px-3 py-2 text-xs font-semibold text-white disabled:opacity-60"
                    >
                      {savingDetailRate ? 'Saving...' : 'Save Rates'}
                    </button>
                  </div>
                  {(() => {
                    const sal = Number(detailRateValue || 0);
                    const bill = Number(
                      detailBillingRateValue !== ''
                        ? detailBillingRateValue
                        : selectedEmployeeDetail.clientBillingRates?.[0]?.hourlyRate || 0
                    );
                    if (sal <= 0 && bill <= 0) return null;
                    const diff = bill - sal;
                    const margin = bill > 0 ? ((diff / bill) * 100).toFixed(2) : null;
                    return (
                      <div className="flex flex-wrap items-center justify-between rounded-lg bg-white border border-[#E2E8F0] px-3 py-2 text-[11px]">
                        <span>
                          Company Profit/Loss per Hour:{' '}
                          <strong className={diff >= 0 ? 'text-emerald-700' : 'text-red-600'}>
                            {formatInr(diff)}/hr
                          </strong>
                        </span>
                        <span>
                          Profit Margin:{' '}
                          <strong className="text-[#0F172A]">
                            {margin !== null ? `${margin}%` : 'Rate Not Configured'}
                          </strong>
                        </span>
                      </div>
                    );
                  })()}
                </form>

                <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-2">
                  <p className="font-heading text-xs font-bold uppercase text-[#0F172A]">
                    Previous &amp; Active Hourly Rates
                  </p>
                  {selectedEmployeeDetail.salaryRates?.length > 0 ? (
                    <div className="divide-y divide-[#F1F5F9]">
                      {selectedEmployeeDetail.salaryRates.map((r: any) => (
                        <div key={r.id} className="py-2 flex items-center justify-between">
                          <span className="font-bold text-[#0F172A]">
                            {formatInr(r.hourlyRate)}/hr
                          </span>
                          <span className="text-[#64748B]">
                            {r.effectiveFrom} → {r.effectiveTo || 'Present'}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[#64748B]">No salary rates configured yet.</p>
                  )}
                </div>
              </div>
            )}

            {/* Tab 6: Work History */}
            {empProfileTab === 'work_history' && (
              <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                    <tr>
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Hours</th>
                      <th className="py-2.5 px-3">Approval</th>
                      <th className="py-2.5 px-3">Payment</th>
                      <th className="py-2.5 px-3">Work Description</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {(selectedEmployeeDetail.workLogs || []).map((w: any) => (
                      <tr key={w.id}>
                        <td className="py-2 px-3 font-semibold whitespace-nowrap">{w.workDate}</td>
                        <td className="py-2 px-3">{w.hoursWorked}h</td>
                        <td className="py-2 px-3">
                          <StatusBadge status={w.approvalStatus} />
                        </td>
                        <td className="py-2 px-3">
                          <StatusBadge status={w.paymentStatus} />
                        </td>
                        <td className="py-2 px-3 max-w-md truncate">{w.workDescription}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Tab 7: Approval History */}
            {empProfileTab === 'approval_history' && (
              <div className="space-y-3">
                <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                      <tr>
                        <th className="py-2.5 px-3">Date</th>
                        <th className="py-2.5 px-3">Hours</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3">Manager Remarks</th>
                        <th className="py-2.5 px-3">Admin Remarks / Rejection</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F5F9]">
                      {(selectedEmployeeDetail.workLogs || []).map((w: any) => (
                        <tr key={w.id}>
                          <td className="py-2 px-3 font-semibold whitespace-nowrap">
                            {w.workDate}
                          </td>
                          <td className="py-2 px-3">{w.hoursWorked}h</td>
                          <td className="py-2 px-3">
                            <StatusBadge status={w.approvalStatus} />
                          </td>
                          <td className="py-2 px-3">{w.managerRemarks || '—'}</td>
                          <td className="py-2 px-3">
                            {w.adminRemarks || w.rejectionReason || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {selectedEmployeeDetail.auditLogs?.length > 0 && (
                  <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-1.5">
                    <p className="font-bold text-[#0F172A]">Profile Audit Trail</p>
                    {selectedEmployeeDetail.auditLogs.slice(0, 8).map((a: any) => (
                      <div key={a.id} className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-[#1D4ED8]">{a.action}</span>
                        <span className="text-[#64748B]">
                          {a.actor?.email || 'System'} ·{' '}
                          {new Date(a.createdAt).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Tab 8: Salary & Payments Calculator */}
            {empProfileTab === 'salary_payments' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-end gap-2">
                  <select
                    value={empCalcPeriod}
                    onChange={(e) => setEmpCalcPeriod(e.target.value as any)}
                    className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5"
                  >
                    <option value="today">Today</option>
                    <option value="yesterday">Yesterday</option>
                    <option value="week">This Week</option>
                    <option value="month">This Month</option>
                    <option value="prev_month">Previous Month</option>
                    <option value="month_year">Select Month &amp; Year</option>
                    <option value="custom">Custom Start &amp; End Date</option>
                    <option value="all">All Time</option>
                  </select>
                  {empCalcPeriod === 'month_year' && (
                    <input
                      type="month"
                      value={empCalcMonth}
                      onChange={(e) => setEmpCalcMonth(e.target.value)}
                      className="rounded-xl border border-[#E2E8F0] px-2.5 py-1.5"
                    />
                  )}
                  {empCalcPeriod === 'custom' && (
                    <>
                      <input
                        type="date"
                        value={empCalcFrom}
                        onChange={(e) => setEmpCalcFrom(e.target.value)}
                        className="rounded-xl border border-[#E2E8F0] px-2.5 py-1.5"
                      />
                      <input
                        type="date"
                        value={empCalcTo}
                        onChange={(e) => setEmpCalcTo(e.target.value)}
                        className="rounded-xl border border-[#E2E8F0] px-2.5 py-1.5"
                      />
                    </>
                  )}
                  <button
                    type="button"
                    disabled={calculatingEmpSalary}
                    onClick={() =>
                      fetchEmployeeSalaryForProfile(
                        selectedEmployeeDetail.id,
                        empCalcPeriod,
                        empCalcMonth,
                        empCalcFrom,
                        empCalcTo
                      )
                    }
                    className="rounded-xl bg-[#1D4ED8] px-3.5 py-1.5 font-semibold text-white"
                  >
                    {calculatingEmpSalary ? 'Calculating...' : 'Calculate Salary'}
                  </button>
                  {empSalarySummary && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          downloadSalaryReportCsv(
                            empSalarySummary,
                            empSalaryPeriodMeta
                              ? `${empSalaryPeriodMeta.from}_to_${empSalaryPeriodMeta.to}`
                              : empCalcPeriod
                          )
                        }
                        className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 font-semibold text-[#0F172A]"
                      >
                        Download Salary Report
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSalaryInitialEmpId(selectedEmployeeDetail.id);
                          setSelectedEmployeeDetail(null);
                          setTab('salary');
                        }}
                        className="rounded-xl bg-emerald-600 px-3.5 py-1.5 font-semibold text-white"
                      >
                        Proceed to Payment
                      </button>
                    </>
                  )}
                </div>

                {empSalarySummary && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                        <p className="text-[10px] text-[#64748B]">Working Days / Submitted</p>
                        <p className="font-bold text-[#0F172A]">
                          {empSalarySummary.totalWorkingDays ?? 0}d ·{' '}
                          {empSalarySummary.totalSubmittedHours}h
                        </p>
                      </div>
                      <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                        <p className="text-[10px] text-[#64748B]">Mgr / Admin Approved</p>
                        <p className="font-bold text-[#0F172A]">
                          {empSalarySummary.managerApprovedHours}h /{' '}
                          {empSalarySummary.adminApprovedHours}h
                        </p>
                      </div>
                      <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                        <p className="text-[10px] text-[#64748B]">Previously Paid</p>
                        <p className="font-bold text-emerald-700">
                          {formatInr(empSalarySummary.previouslyPaidSalary)}
                        </p>
                      </div>
                      <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-3">
                        <p className="text-[10px] text-[#1E40AF]">Outstanding Payable</p>
                        <p className="font-bold text-[#1D4ED8]">
                          {formatInr(empSalarySummary.outstandingBalance)}
                        </p>
                      </div>
                    </div>

                    <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
                      <table className="w-full text-left text-[11px]">
                        <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                          <tr>
                            <th className="py-2 px-3">Date</th>
                            <th className="py-2 px-3">Hours</th>
                            <th className="py-2 px-3">Rate</th>
                            <th className="py-2 px-3">Calculated</th>
                            <th className="py-2 px-3">Approval</th>
                            <th className="py-2 px-3">Payment</th>
                            <th className="py-2 px-3">Description</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F1F5F9]">
                          {(empSalarySummary.workLogsBreakdown || []).map((item: any) => (
                            <tr key={item.id}>
                              <td className="py-2 px-3 font-semibold whitespace-nowrap">
                                {item.workDate}
                              </td>
                              <td className="py-2 px-3">{item.hoursWorked}h</td>
                              <td className="py-2 px-3">
                                {item.hourlyRate ? `${formatInr(item.hourlyRate)}/hr` : 'Unset'}
                              </td>
                              <td className="py-2 px-3 font-bold">
                                {formatInr(item.calculatedAmount)}
                              </td>
                              <td className="py-2 px-3">
                                <StatusBadge status={item.approvalStatus} />
                              </td>
                              <td className="py-2 px-3">
                                <StatusBadge status={item.paymentStatus} />
                              </td>
                              <td className="py-2 px-3 max-w-xs truncate">
                                {item.workDescription}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Tab 9: Payment Receipts */}
            {empProfileTab === 'receipts' && (
              <div className="space-y-2.5">
                {selectedEmployeeDetail.payments?.length > 0 ? (
                  selectedEmployeeDetail.payments.map((p: any) => (
                    <div
                      key={p.id}
                      className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div>
                        <p className="font-bold text-[#0F172A]">
                          {formatInr(p.amount)} · {p.paymentDate} ({p.paymentMethod})
                        </p>
                        <p className="text-[11px] text-[#64748B]">
                          Period: {p.periodStart || '—'} to {p.periodEnd || '—'} · Ref:{' '}
                          {p.transactionReference} · Receipt:{' '}
                          {p.receipt?.receiptNumber || 'Pending'}
                        </p>
                      </div>
                      {p.receipt && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setActiveReceipt(p.receipt)}
                            className="rounded-lg bg-[#1D4ED8] px-3 py-1.5 font-semibold text-white"
                          >
                            View Receipt
                          </button>
                          <a
                            href={getReceiptPdfUrl('admin', p.receipt.id, false)}
                            className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 font-semibold text-[#0F172A]"
                          >
                            Download PDF
                          </a>
                        </div>
                      )}
                    </div>
                  ))
                ) : (
                  <p className="text-[#64748B]">No salary payments recorded for this employee yet.</p>
                )}
              </div>
            )}

            {empProfileTab === 'financial_perf' && (
              <AdminEmployeeFinanceTab
                employeeId={selectedEmployeeDetail.id}
                todayISO={getTodayKolkataISO()}
              />
            )}

            {empProfileTab === 'leave_config' && (
              <AdminLeaveConfigPanel
                employeeId={selectedEmployeeDetail.id}
                employeeName={selectedEmployeeDetail.fullName}
                todayISO={getTodayKolkataISO()}
              />
            )}

            {/* Tab 10: Account & Security Settings */}
            {empProfileTab === 'security' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
                  <div>
                    <h4 className="font-heading text-xs font-bold uppercase tracking-wider text-[#0F172A]">
                      Account Status &amp; Activation
                    </h4>
                    <p className="text-[11px] text-[#64748B] mt-0.5">
                      Control employee portal access. Deactivating preserves all historical work logs,
                      payroll records, and receipts.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-[#64748B]">Current Status:</span>
                    <StatusBadge status={selectedEmployeeDetail.user?.accountStatus || 'ACTIVE'} />
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {selectedEmployeeDetail.user?.accountStatus === 'PENDING_ADMIN_ACTIVATION' ? (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            handleQuickEmployeeAction(
                              selectedEmployeeDetail.id,
                              { accountStatus: 'ACTIVE' },
                              'Employee approved & activated.'
                            )
                          }
                          className="rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white"
                        >
                          Approve &amp; Activate Account
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleQuickEmployeeAction(
                              selectedEmployeeDetail.id,
                              { accountStatus: 'REJECTED' },
                              'Employee application rejected.'
                            )
                          }
                          className="rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 px-3.5 py-2 text-xs font-semibold text-red-700"
                        >
                          Reject Application
                        </button>
                      </>
                    ) : selectedEmployeeDetail.user?.accountStatus !== 'ACTIVE' ? (
                      <button
                        type="button"
                        onClick={() =>
                          handleQuickEmployeeAction(
                            selectedEmployeeDetail.id,
                            { accountStatus: 'ACTIVE' },
                            'Employee account activated.'
                          )
                        }
                        className="rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white"
                      >
                        Activate Account
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          handleQuickEmployeeAction(
                            selectedEmployeeDetail.id,
                            { accountStatus: 'INACTIVE' },
                            'Employee account deactivated.'
                          )
                        }
                        className="rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 px-3.5 py-2 text-xs font-semibold text-amber-800"
                      >
                        Deactivate Account
                      </button>
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
                  <div>
                    <h4 className="font-heading text-xs font-bold uppercase tracking-wider text-[#0F172A]">
                      Password &amp; Credential Security
                    </h4>
                    <p className="text-[11px] text-[#64748B] mt-0.5">
                      Securely reset the employee&apos;s login password. The new password will be hashed
                      and recorded in audit logs.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        setResetCredTarget({
                          kind: 'employees',
                          id: selectedEmployeeDetail.id,
                          name: selectedEmployeeDetail.fullName,
                        })
                      }
                      className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] hover:bg-[#DBEAFE] px-3.5 py-2 text-xs font-semibold text-[#1D4ED8]"
                    >
                      Reset Employee Password
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDeleteEmpTarget({
                          id: selectedEmployeeDetail.id,
                          fullName: selectedEmployeeDetail.fullName,
                          employeeCode: selectedEmployeeDetail.employeeCode,
                        })
                      }
                      className="rounded-xl border border-red-200 bg-white hover:bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-600"
                    >
                      Archive / Delete Employee
                    </button>
                  </div>
                </div>
              </div>
            )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete / Archive Employee Confirmation Dialog */}
      <AnimatePresence>
        {deleteEmpTarget && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => !deletingEmp && setDeleteEmpTarget(null)}
              className="fixed inset-0 bg-[#0F172A]/40 backdrop-blur-[2px]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 6 }}
              transition={{ duration: 0.18 }}
              className="relative z-10 w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl space-y-4 text-xs"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 border border-red-200 text-red-600">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-heading text-base font-bold text-[#0F172A]">
                    Confirm Employee Removal
                  </h3>
                  <p className="mt-1 text-xs text-[#64748B]">
                    Are you sure you want to remove{' '}
                    <strong className="text-[#0F172A]">{deleteEmpTarget.fullName}</strong> (
                    <span className="font-mono font-semibold text-[#1D4ED8]">
                      {deleteEmpTarget.employeeCode}
                    </span>
                    )?
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-[11px] text-[#475569]">
                If this employee has existing work logs, payroll records, or payment receipts, the
                account will be safely archived (soft-deleted) so all financial and audit records remain
                permanently preserved.
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={deletingEmp}
                  onClick={() => setDeleteEmpTarget(null)}
                  className="rounded-xl border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] px-4 py-2 text-xs font-semibold text-[#0F172A]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deletingEmp}
                  onClick={handleDeleteEmployee}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 hover:bg-red-700 px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
                >
                  {deletingEmp && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{deletingEmp ? 'Processing…' : 'Confirm Removal'}</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Add Manager Modal */}
      {showCreateMgr && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setShowCreateMgr(false)}
            className="fixed inset-0 bg-[#0F172A]/45 backdrop-blur-[2px]"
          />
          <form
            onSubmit={handleCreateManager}
            className="relative z-10 w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl space-y-3 text-xs max-h-[90vh] overflow-y-auto"
          >
            <h3 className="font-heading text-lg font-bold text-[#0F172A]">Add Manager</h3>
            <p className="text-[11px] text-[#64748B]">
              Creates an immediate Manager Portal login account with an auto-generated Manager ID
              and secure temporary password.
            </p>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Full Name</label>
              <input
                required
                placeholder="Full Name"
                value={newMgr.fullName}
                onChange={(e) => setNewMgr({ ...newMgr, fullName: e.target.value })}
                className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Email Address</label>
              <input
                required
                type="email"
                placeholder="manager@lcaptech.com"
                value={newMgr.email}
                onChange={(e) => setNewMgr({ ...newMgr, email: e.target.value })}
                className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Phone Number</label>
                <input
                  required
                  placeholder="+91 9876543210"
                  value={newMgr.phoneNumber}
                  onChange={(e) => setNewMgr({ ...newMgr, phoneNumber: e.target.value })}
                  className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Manager ID</label>
                <input
                  disabled
                  value="Auto-generated (LCAP-MGR-XXXX)"
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-[#64748B]"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Department</label>
                <input
                  required
                  placeholder="Department"
                  value={newMgr.department}
                  onChange={(e) => setNewMgr({ ...newMgr, department: e.target.value })}
                  className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Designation</label>
                <input
                  required
                  placeholder="Designation"
                  value={newMgr.designation}
                  onChange={(e) => setNewMgr({ ...newMgr, designation: e.target.value })}
                  className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Date of Joining</label>
                <input
                  required
                  type="date"
                  value={newMgr.dateOfJoining}
                  onChange={(e) => setNewMgr({ ...newMgr, dateOfJoining: e.target.value })}
                  className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Account Status</label>
                <select
                  value={newMgr.accountStatus}
                  onChange={(e) => setNewMgr({ ...newMgr, accountStatus: e.target.value })}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2"
                >
                  <option value="ACTIVE">Active</option>
                  <option value="INACTIVE">Inactive</option>
                </select>
              </div>
            </div>
            {import.meta.env.PROD ? (
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">
                  Initial Password (Required in Production)
                </label>
                <input
                  required
                  type="password"
                  minLength={8}
                  placeholder="Minimum 8 characters (must differ from email)"
                  value={newMgr.initialPassword}
                  onChange={(e) => setNewMgr({ ...newMgr, initialPassword: e.target.value })}
                  className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2"
                />
              </div>
            ) : (
              <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-2 text-[11px] text-[#1E40AF]">
                Local Development: Initial password is automatically set to the manager&apos;s
                registered email address.
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreateMgr(false)}
                className="rounded-xl border border-[#E2E8F0] px-4 py-2 font-semibold text-[#475569]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] px-4 py-2 font-semibold text-white"
              >
                Create Manager Account
              </button>
            </div>
          </form>
        </div>
      )}

      {/* One-time Manager Credentials Modal (shown once after creation/reset) */}
      {createdManagerCreds && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div
            onClick={() => setCreatedManagerCreds(null)}
            className="fixed inset-0 bg-[#0F172A]/50 backdrop-blur-[2px]"
          />
          <div className="relative z-10 w-full max-w-md rounded-2xl border border-[#BFDBFE] bg-white p-6 shadow-2xl space-y-4 text-xs">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8]">
                {createdManagerCreds.managerCode} · Manager Credentials
              </p>
              <h3 className="font-heading text-lg font-bold text-[#0F172A]">
                Share Securely with {createdManagerCreds.fullName}
              </h3>
              <p className="text-[#64748B] mt-1">
                This temporary password is displayed once. The manager can sign in immediately at{' '}
                <strong>/manager/login</strong>.
              </p>
            </div>

            <div className="space-y-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] text-[#64748B]">Login Email</p>
                  <p className="font-mono font-semibold text-[#0F172A] truncate">
                    {createdManagerCreds.email}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => copyTextToClipboard(createdManagerCreds.email, 'email')}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 font-semibold text-[#0F172A] shrink-0"
                >
                  {copiedField === 'email' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedField === 'email' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0]">
                <div className="min-w-0">
                  <p className="text-[11px] text-[#64748B]">Temporary Password</p>
                  <p className="font-mono font-bold text-[#1D4ED8] break-all">
                    {createdManagerCreds.temporaryPassword}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    copyTextToClipboard(createdManagerCreds.temporaryPassword, 'password')
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 font-semibold text-[#0F172A] shrink-0"
                >
                  {copiedField === 'password' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedField === 'password' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setCreatedManagerCreds(null)}
              className="w-full rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] py-2.5 font-semibold text-white"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* Manager Profile Modal (Edit Details, Email, Password Management, Assignments, Approval History) */}
      {selectedManagerDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setSelectedManagerDetail(null)}
            className="fixed inset-0 bg-[#0F172A]/45 backdrop-blur-[2px]"
          />
          <div className="relative z-10 w-full max-w-2xl rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F5F9] pb-3">
              <div>
                <p className="text-[11px] font-bold text-[#1D4ED8]">
                  {selectedManagerDetail.managerCode} · Joined {selectedManagerDetail.dateOfJoining}
                </p>
                <h3 className="font-heading text-lg font-bold text-[#0F172A]">
                  {selectedManagerDetail.fullName}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={selectedManagerDetail.accountStatus} />
                {selectedManagerDetail.accountStatus === 'ACTIVE' ? (
                  <button
                    type="button"
                    onClick={() =>
                      handleQuickManagerAction(
                        selectedManagerDetail.id,
                        { accountStatus: 'INACTIVE' },
                        'Manager deactivated.'
                      ).then(() => handleOpenManagerDetail(selectedManagerDetail.id))
                    }
                    className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 font-semibold text-amber-800"
                  >
                    Deactivate
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      handleQuickManagerAction(
                        selectedManagerDetail.id,
                        { accountStatus: 'ACTIVE' },
                        'Manager activated.'
                      ).then(() => handleOpenManagerDetail(selectedManagerDetail.id))
                    }
                    className="rounded-lg bg-emerald-600 px-2.5 py-1 font-semibold text-white"
                  >
                    Activate
                  </button>
                )}
              </div>
            </div>

            {/* Account Security & Lock Status */}
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-4">
                <div>
                  <p className="text-[11px] text-[#64748B]">Account Status</p>
                  <p className="font-semibold text-[#0F172A]">{selectedManagerDetail.accountStatus}</p>
                </div>
                <div>
                  <p className="text-[11px] text-[#64748B]">Login Lock Status</p>
                  <p
                    className={`font-semibold ${
                      selectedManagerDetail.isLocked ? 'text-rose-600' : 'text-emerald-700'
                    }`}
                  >
                    {selectedManagerDetail.isLocked ? 'Temporarily Locked' : 'Unlocked'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#64748B]">Failed Login Attempts</p>
                  <p className="font-semibold text-[#0F172A]">
                    {selectedManagerDetail.failedLoginAttempts ?? 0} / 5
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={
                  mgrPwBusy ||
                  (!selectedManagerDetail.isLocked &&
                    (selectedManagerDetail.failedLoginAttempts ?? 0) === 0)
                }
                onClick={handleUnlockManagerAccount}
                className="rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 font-semibold text-emerald-800 disabled:opacity-50"
              >
                Unlock Account
              </button>
            </div>

            {/* Edit Details & Login Email */}
            <form
              onSubmit={handleUpdateManagerProfile}
              className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3"
            >
              <p className="font-heading text-xs font-bold uppercase tracking-wider text-[#0F172A]">
                Manager Details &amp; Login Email
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  required
                  placeholder="Full Name"
                  value={mgrDetailForm.fullName}
                  onChange={(e) => setMgrDetailForm({ ...mgrDetailForm, fullName: e.target.value })}
                  className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5"
                />
                <input
                  required
                  type="email"
                  placeholder="Login Email"
                  value={mgrDetailForm.email}
                  onChange={(e) => setMgrDetailForm({ ...mgrDetailForm, email: e.target.value })}
                  className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5"
                />
                <input
                  required
                  placeholder="Phone Number"
                  value={mgrDetailForm.phoneNumber}
                  onChange={(e) =>
                    setMgrDetailForm({ ...mgrDetailForm, phoneNumber: e.target.value })
                  }
                  className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5"
                />
                <input
                  required
                  placeholder="Department"
                  value={mgrDetailForm.department}
                  onChange={(e) =>
                    setMgrDetailForm({ ...mgrDetailForm, department: e.target.value })
                  }
                  className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5"
                />
                <input
                  required
                  placeholder="Designation"
                  value={mgrDetailForm.designation}
                  onChange={(e) =>
                    setMgrDetailForm({ ...mgrDetailForm, designation: e.target.value })
                  }
                  className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 sm:col-span-2"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] px-3.5 py-1.5 font-semibold text-white"
                >
                  Save Details &amp; Email
                </button>
              </div>
            </form>

            {/* Admin-Controlled Password Management */}
            <form
              onSubmit={handleUpdateManagerPassword}
              className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/50 p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-heading text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
                  Change Password (Admin Only)
                </p>
                <button
                  type="button"
                  onClick={generateSecurePasswordClient}
                  className="rounded-lg border border-[#BFDBFE] bg-white px-2.5 py-1 font-semibold text-[#1D4ED8]"
                >
                  Generate Secure Password
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="relative">
                  <input
                    type={showMgrPw ? 'text' : 'password'}
                    required
                    minLength={8}
                    placeholder="New Password"
                    value={mgrPwNew}
                    onChange={(e) => setMgrPwNew(e.target.value)}
                    className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 pr-9"
                  />
                  <button
                    type="button"
                    onClick={() => setShowMgrPw((p) => !p)}
                    aria-label={showMgrPw ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B]"
                  >
                    {showMgrPw ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
                <input
                  type={showMgrPw ? 'text' : 'password'}
                  required
                  minLength={8}
                  placeholder="Confirm Password"
                  value={mgrPwConfirm}
                  onChange={(e) => setMgrPwConfirm(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                {!import.meta.env.PROD ? (
                  <button
                    type="button"
                    disabled={mgrPwBusy}
                    onClick={handleResetManagerPasswordInProfile}
                    className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 font-semibold text-amber-800"
                  >
                    Reset Password to Registered Email
                  </button>
                ) : (
                  <span className="text-[11px] text-[#64748B]">
                    Email-as-password reset disabled in production.
                  </span>
                )}
                <button
                  type="submit"
                  disabled={mgrPwBusy}
                  className="rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] px-4 py-1.5 font-semibold text-white disabled:opacity-60"
                >
                  Save Password
                </button>
              </div>
            </form>

            {/* Employee Assignments */}
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3">
              <p className="font-heading text-xs font-bold uppercase tracking-wider text-[#0F172A]">
                Assigned Employees ({selectedManagerDetail.assignedEmployees?.length || 0})
              </p>
              <div className="flex gap-2">
                <select
                  value={assignEmpToMgrId}
                  onChange={(e) => setAssignEmpToMgrId(e.target.value)}
                  className="flex-1 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5"
                >
                  <option value="">Select Employee to Assign...</option>
                  {employees
                    .filter((e) => e.reportingManagerId !== selectedManagerDetail.id)
                    .map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.fullName} ({e.employeeCode})
                      </option>
                    ))}
                </select>
                <button
                  type="button"
                  disabled={!assignEmpToMgrId}
                  onClick={() =>
                    handleAssignEmployeeToManager(assignEmpToMgrId, selectedManagerDetail.id)
                  }
                  className="rounded-lg bg-[#1D4ED8] px-3 py-1.5 font-semibold text-white disabled:opacity-50"
                >
                  Assign Employee
                </button>
              </div>

              {selectedManagerDetail.assignedEmployees?.length > 0 && (
                <div className="divide-y divide-[#F1F5F9] border border-[#F1F5F9] rounded-lg">
                  {selectedManagerDetail.assignedEmployees.map((emp: any) => (
                    <div key={emp.id} className="flex items-center justify-between px-3 py-2">
                      <span>
                        <strong className="text-[#0F172A]">{emp.fullName}</strong> (
                        {emp.employeeCode})
                      </span>
                      <button
                        type="button"
                        onClick={() => handleAssignEmployeeToManager(emp.id, null)}
                        className="text-red-600 font-semibold hover:underline"
                      >
                        Remove Assignment
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Manager Approval History */}
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-2">
              <p className="font-heading text-xs font-bold uppercase tracking-wider text-[#0F172A]">
                Manager Approval History
              </p>
              {selectedManagerDetail.approvalHistory?.length > 0 ? (
                <div className="max-h-40 overflow-y-auto divide-y divide-[#F1F5F9]">
                  {selectedManagerDetail.approvalHistory.map((h: any) => (
                    <div key={h.id} className="py-2 flex items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[#0F172A]">
                          {h.employeeName} ({h.employeeCode}) · {h.workDate} ({h.hoursWorked}h)
                        </p>
                        {h.managerRemarks && (
                          <p className="text-[11px] text-[#64748B]">{h.managerRemarks}</p>
                        )}
                      </div>
                      <StatusBadge status={h.approvalStatus} />
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[#64748B]">No work log reviews recorded yet.</p>
              )}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedManagerDetail(null)}
                className="rounded-xl border border-[#E2E8F0] px-4 py-2 font-semibold text-[#475569]"
              >
                Close
              </button>
            </div>
          </div>

          {/* Company Financial Overview (Revenue, Salary, P&L, Client Collections) */}
          {financeOverview?.summary && (
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                Company Financial Overview ({financeOverview.period?.from} to {financeOverview.period?.to})
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                <div className="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF]/60 p-4 shadow-xs">
                  <p className="text-[11px] font-medium text-[#1D4ED8]">Total Revenue Earned</p>
                  <p className="mt-1 font-heading text-xl font-bold tabular-nums text-[#0F172A]">
                    {formatInr(financeOverview.summary.totalRevenueEarned)}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#64748B]">
                    {financeOverview.summary.totalApprovedHours}h approved billable
                  </p>
                </div>
                <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs">
                  <p className="text-[11px] font-medium text-[#64748B]">Total Salary Expense</p>
                  <p className="mt-1 font-heading text-xl font-bold tabular-nums text-[#0F172A]">
                    {formatInr(financeOverview.summary.totalSalaryExpense)}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#64748B]">
                    Paid: {formatInr(financeOverview.summary.totalSalaryPaid)} · Pend:{' '}
                    {formatInr(financeOverview.summary.totalPendingSalary)}
                  </p>
                </div>
                <div
                  className={`rounded-2xl border p-4 shadow-xs ${
                    financeOverview.summary.grossProfitOrLoss >= 0
                      ? 'border-[#A7F3D0] bg-[#ECFDF5]/60'
                      : 'border-red-200 bg-red-50/60'
                  }`}
                >
                  <p
                    className={`text-[11px] font-medium ${
                      financeOverview.summary.grossProfitOrLoss >= 0
                        ? 'text-[#047857]'
                        : 'text-red-700'
                    }`}
                  >
                    {financeOverview.summary.grossProfitOrLoss >= 0
                      ? 'Company Gross Profit'
                      : 'Company Gross Loss'}
                  </p>
                  <p
                    className={`mt-1 font-heading text-xl font-bold tabular-nums ${
                      financeOverview.summary.grossProfitOrLoss >= 0
                        ? 'text-[#047857]'
                        : 'text-red-700'
                    }`}
                  >
                    {formatInr(financeOverview.summary.grossProfitOrLoss)}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#64748B]">
                    Margin:{' '}
                    {financeOverview.summary.overallProfitMarginPercent !== null
                      ? `${financeOverview.summary.overallProfitMarginPercent}%`
                      : 'N/A'}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs">
                  <p className="text-[11px] font-medium text-[#64748B]">Client Payments Received</p>
                  <p className="mt-1 font-heading text-xl font-bold tabular-nums text-[#047857]">
                    {formatInr(financeOverview.summary.totalClientPaymentsReceived)}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#B45309]">
                    Outstanding: {formatInr(financeOverview.summary.outstandingClientPayments)}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Edit Employee Modal */}
      {editingEmp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setEditingEmp(null)}
            className="fixed inset-0 bg-[#0F172A]/45 backdrop-blur-[2px]"
          />
          <form
            onSubmit={handleSaveEditedEmp}
            className="relative z-10 w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl space-y-3 text-xs"
          >
            <h3 className="font-heading text-lg font-bold text-[#0F172A]">
              Edit Employee · {editingEmp.employeeCode}
            </h3>
            <input
              required
              placeholder="Full Name"
              value={editingEmp.fullName || ''}
              onChange={(e) => setEditingEmp({ ...editingEmp, fullName: e.target.value })}
              className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2"
            />
            <input
              placeholder="Phone Number"
              value={editingEmp.phoneNumber || ''}
              onChange={(e) => setEditingEmp({ ...editingEmp, phoneNumber: e.target.value })}
              className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2"
            />
            <input
              placeholder="Designation"
              value={editingEmp.designation || ''}
              onChange={(e) => setEditingEmp({ ...editingEmp, designation: e.target.value })}
              className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2"
            />
            <input
              placeholder="Department"
              value={editingEmp.department || ''}
              onChange={(e) => setEditingEmp({ ...editingEmp, department: e.target.value })}
              className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2"
            />
            <select
              value={editingEmp.accountStatus || 'ACTIVE'}
              onChange={(e) => setEditingEmp({ ...editingEmp, accountStatus: e.target.value })}
              className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2"
            >
              <option value="ACTIVE">Active (Approved)</option>
              <option value="PENDING_ADMIN_ACTIVATION">Pending Admin Approval</option>
              <option value="INACTIVE">Inactive</option>
              <option value="REJECTED">Rejected</option>
              <option value="SUSPENDED">Suspended</option>
            </select>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingEmp(null)}
                className="rounded-xl border border-[#E2E8F0] px-4 py-2 font-semibold text-[#475569]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#1D4ED8] px-4 py-2 font-semibold text-white"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Manager Modal */}
      {editingMgr && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setEditingMgr(null)}
            className="fixed inset-0 bg-[#0F172A]/45 backdrop-blur-[2px]"
          />
          <form
            onSubmit={handleSaveEditedMgr}
            className="relative z-10 w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl space-y-3 text-xs"
          >
            <h3 className="font-heading text-lg font-bold text-[#0F172A]">
              Edit Manager · {editingMgr.managerCode}
            </h3>
            <input
              required
              placeholder="Full Name"
              value={editingMgr.fullName || ''}
              onChange={(e) => setEditingMgr({ ...editingMgr, fullName: e.target.value })}
              className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2"
            />
            <input
              required
              placeholder="Phone Number"
              value={editingMgr.phoneNumber || ''}
              onChange={(e) => setEditingMgr({ ...editingMgr, phoneNumber: e.target.value })}
              className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2"
            />
            <input
              required
              placeholder="Department"
              value={editingMgr.department || ''}
              onChange={(e) => setEditingMgr({ ...editingMgr, department: e.target.value })}
              className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2"
            />
            <input
              required
              placeholder="Designation"
              value={editingMgr.designation || ''}
              onChange={(e) => setEditingMgr({ ...editingMgr, designation: e.target.value })}
              className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2"
            />
            <select
              value={editingMgr.accountStatus || 'ACTIVE'}
              onChange={(e) => setEditingMgr({ ...editingMgr, accountStatus: e.target.value })}
              className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2"
            >
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
              <option value="SUSPENDED">Suspended</option>
            </select>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingMgr(null)}
                className="rounded-xl border border-[#E2E8F0] px-4 py-2 font-semibold text-[#475569]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#1D4ED8] px-4 py-2 font-semibold text-white"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Transfer Team Modal */}
      {transferSourceMgr && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setTransferSourceMgr(null)}
            className="fixed inset-0 bg-[#0F172A]/45 backdrop-blur-[2px]"
          />
          <form
            onSubmit={handleTransferManager}
            className="relative z-10 w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl space-y-4 text-xs"
          >
            <h3 className="font-heading text-lg font-bold text-[#0F172A]">
              Transfer Team from {transferSourceMgr.fullName}
            </h3>
            <select
              required
              value={transferTargetMgrId}
              onChange={(e) => setTransferTargetMgrId(e.target.value)}
              className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2"
            >
              <option value="">Select Receiving Active Manager</option>
              {managers
                .filter((m) => m.id !== transferSourceMgr.id && m.accountStatus === 'ACTIVE')
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.fullName} ({m.managerCode})
                  </option>
                ))}
            </select>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setTransferSourceMgr(null)}
                className="rounded-xl border border-[#E2E8F0] px-4 py-2 font-semibold text-[#475569]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#1D4ED8] px-4 py-2 font-semibold text-white"
              >
                Transfer Employees
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetCredTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setResetCredTarget(null)}
            className="fixed inset-0 bg-[#0F172A]/45 backdrop-blur-[2px]"
          />
          <form
            onSubmit={handleResetPasswordSubmit}
            className="relative z-10 w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl space-y-4 text-xs"
          >
            <h3 className="font-heading text-lg font-bold text-[#0F172A]">
              Reset Password · {resetCredTarget.name}
            </h3>
            <input
              type="text"
              placeholder="Optional custom password (leave blank to auto-generate)"
              value={resetNewPassword}
              onChange={(e) => setResetNewPassword(e.target.value)}
              className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResetCredTarget(null)}
                className="rounded-xl border border-[#E2E8F0] px-4 py-2 font-semibold text-[#475569]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#1D4ED8] px-4 py-2 font-semibold text-white"
              >
                Reset &amp; Invalidate Sessions
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Record External Salary Payment Modal */}
      {payModalPayroll && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => !recordingPayment && setPayModalPayroll(null)}
            className="fixed inset-0 bg-[#0F172A]/45 backdrop-blur-[2px]"
          />
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!payConfirmed) return;
              setShowPayConfirmPopup(true);
            }}
            className="relative z-10 w-full max-w-lg rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl space-y-4 text-xs max-h-[90vh] overflow-y-auto"
          >
            <div>
              <p className="text-[11px] font-bold uppercase text-[#1D4ED8]">
                External Salary Settlement (Manually Confirmed by Admin)
              </p>
              <h3 className="font-heading text-lg font-bold text-[#0F172A]">
                {payModalPayroll.employee?.fullName} ({payModalPayroll.employee?.employeeCode}) ·{' '}
                {formatInr(payModalPayroll.netSalary)}
              </h3>
              <p className="text-[#64748B]">
                Period: {payModalPayroll.periodStart} to {payModalPayroll.periodEnd} ·{' '}
                {payModalPayroll.totalApprovedHours} hrs @{' '}
                {formatInr(payModalPayroll.applicableHourlyRate)}/hr
              </p>
            </div>

            {payModalPayroll.employee?.bankDetails ? (
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-2.5 text-[11px]">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="text-[#64748B]">Account Holder:</span>{' '}
                    <strong className="text-[#0F172A]">
                      {payModalPayroll.employee.bankDetails.accountHolderName}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[#64748B]">Bank Name:</span>{' '}
                    <strong className="text-[#0F172A]">
                      {payModalPayroll.employee.bankDetails.bankName}
                    </strong>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[#64748B]">Account No:</span>{' '}
                    <strong className="font-mono text-[#0F172A]">
                      {payModalPayroll.employee.bankDetails.accountNumber ||
                        payModalRevealedBank?.bankAccountNumber ||
                        payModalPayroll.employee.bankDetails.accountNumberMasked}
                    </strong>
                    {renderCopyBtn(
                      payModalPayroll.employee.bankDetails.accountNumber ||
                        payModalRevealedBank?.bankAccountNumber,
                      'payBankAcc',
                      'Bank Account Number'
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[#64748B]">IFSC:</span>{' '}
                    <strong className="font-mono text-[#0F172A]">
                      {payModalPayroll.employee.bankDetails.ifscCode}
                    </strong>
                    {renderCopyBtn(
                      payModalPayroll.employee.bankDetails.ifscCode,
                      'payBankIfsc',
                      'IFSC Code'
                    )}
                  </div>
                </div>
                {!payModalPayroll.employee.bankDetails.accountNumber &&
                  !payModalRevealedBank?.bankAccountNumber && (
                    <div className="flex items-center gap-2 pt-1.5 border-t border-[#E2E8F0]">
                      <input
                        type="password"
                        placeholder="Sensitive session expired — re-enter Admin password"
                        value={payModalRevealPw}
                        onChange={(e) => setPayModalRevealPw(e.target.value)}
                        className="flex-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1 text-[11px]"
                      />
                      <button
                        type="button"
                        disabled={payModalRevealing || !payModalRevealPw}
                        onClick={handleRevealPayModalBank}
                        className="rounded-lg bg-[#1D4ED8] px-2.5 py-1 font-semibold text-white disabled:opacity-50"
                      >
                        {payModalRevealing ? 'Verifying...' : 'Verify Session'}
                      </button>
                    </div>
                  )}
              </div>
            ) : (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-800">
                No verified employee bank details on file yet.
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">
                  Payment Amount (INR)
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 font-semibold"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Payment Date</label>
                <input
                  type="date"
                  required
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Payment Method</label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2"
                >
                  <option value="NEFT">NEFT</option>
                  <option value="RTGS">RTGS</option>
                  <option value="IMPS">IMPS</option>
                  <option value="UPI">UPI</option>
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="CHEQUE">Cheque</option>
                  <option value="CASH">Cash</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">
                Transaction Reference / UTR Number
              </label>
              <input
                type="text"
                required
                minLength={3}
                placeholder="e.g. NEFT2612100049812"
                value={payUtr}
                onChange={(e) => setPayUtr(e.target.value)}
                className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 font-mono"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">
                Payment Proof Upload (Optional PDF/PNG/JPG)
              </label>
              <input
                type="file"
                accept=".pdf,image/png,image/jpeg,image/webp"
                onChange={(e) => setPayProofFile(e.target.files?.[0] || null)}
                className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Payment Remarks</label>
              <textarea
                rows={2}
                value={payRemarks}
                onChange={(e) => setPayRemarks(e.target.value)}
                className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2"
              />
            </div>

            <label className="flex items-start gap-2 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-3 cursor-pointer">
              <input
                type="checkbox"
                required
                checked={payConfirmed}
                onChange={(e) => setPayConfirmed(e.target.checked)}
                className="mt-0.5"
              />
              <span className="font-semibold text-[#1E40AF]">
                I confirm this external bank transfer has been completed manually. Recording it will
                permanently mark the associated work logs as PAID and generate the salary receipt.
              </span>
            </label>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPayModalPayroll(null)}
                className="rounded-xl border border-[#E2E8F0] px-4 py-2 font-semibold text-[#475569]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={recordingPayment || !payConfirmed}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2 font-semibold text-white disabled:opacity-50"
              >
                <span>Mark Salary as Paid</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Step 5: Explicit Payment Confirmation Popup */}
      {showPayConfirmPopup && payModalPayroll && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div
            onClick={() => !recordingPayment && setShowPayConfirmPopup(false)}
            className="fixed inset-0 bg-[#0F172A]/50 backdrop-blur-[2px]"
          />
          <div
            role="dialog"
            aria-modal="true"
            className="relative z-10 w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl space-y-4"
          >
            <h3 className="font-heading text-lg font-bold text-[#0F172A]">
              Confirm Salary Payment
            </h3>
            <p className="text-sm text-[#475569]">
              Are you sure you want to mark this employee&apos;s salary as paid?
            </p>
            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3 text-xs space-y-1">
              <p>
                Employee: <strong>{payModalPayroll.employee?.fullName}</strong>
              </p>
              <p>
                Amount: <strong className="text-emerald-700">{formatInr(payAmount)}</strong> · Ref:{' '}
                <strong className="font-mono">{payUtr}</strong>
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                disabled={recordingPayment}
                onClick={() => setShowPayConfirmPopup(false)}
                className="rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] px-4 py-2.5 text-xs font-semibold text-[#0F172A]"
              >
                No, Cancel
              </button>
              <button
                type="button"
                disabled={recordingPayment}
                onClick={handleRecordPayment}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50"
              >
                {recordingPayment ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                <span>Yes, Confirm Payment</span>
              </button>
            </div>
          </div>

          {/* Company Financial Overview (Revenue, Salary, P&L, Client Collections) */}
          {financeOverview?.summary && (
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                Company Financial Overview ({financeOverview.period?.from} to {financeOverview.period?.to})
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                <div className="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF]/60 p-4 shadow-xs">
                  <p className="text-[11px] font-medium text-[#1D4ED8]">Total Revenue Earned</p>
                  <p className="mt-1 font-heading text-xl font-bold tabular-nums text-[#0F172A]">
                    {formatInr(financeOverview.summary.totalRevenueEarned)}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#64748B]">
                    {financeOverview.summary.totalApprovedHours}h approved billable
                  </p>
                </div>
                <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs">
                  <p className="text-[11px] font-medium text-[#64748B]">Total Salary Expense</p>
                  <p className="mt-1 font-heading text-xl font-bold tabular-nums text-[#0F172A]">
                    {formatInr(financeOverview.summary.totalSalaryExpense)}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#64748B]">
                    Paid: {formatInr(financeOverview.summary.totalSalaryPaid)} · Pend:{' '}
                    {formatInr(financeOverview.summary.totalPendingSalary)}
                  </p>
                </div>
                <div
                  className={`rounded-2xl border p-4 shadow-xs ${
                    financeOverview.summary.grossProfitOrLoss >= 0
                      ? 'border-[#A7F3D0] bg-[#ECFDF5]/60'
                      : 'border-red-200 bg-red-50/60'
                  }`}
                >
                  <p
                    className={`text-[11px] font-medium ${
                      financeOverview.summary.grossProfitOrLoss >= 0
                        ? 'text-[#047857]'
                        : 'text-red-700'
                    }`}
                  >
                    {financeOverview.summary.grossProfitOrLoss >= 0
                      ? 'Company Gross Profit'
                      : 'Company Gross Loss'}
                  </p>
                  <p
                    className={`mt-1 font-heading text-xl font-bold tabular-nums ${
                      financeOverview.summary.grossProfitOrLoss >= 0
                        ? 'text-[#047857]'
                        : 'text-red-700'
                    }`}
                  >
                    {formatInr(financeOverview.summary.grossProfitOrLoss)}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#64748B]">
                    Margin:{' '}
                    {financeOverview.summary.overallProfitMarginPercent !== null
                      ? `${financeOverview.summary.overallProfitMarginPercent}%`
                      : 'N/A'}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs">
                  <p className="text-[11px] font-medium text-[#64748B]">Client Payments Received</p>
                  <p className="mt-1 font-heading text-xl font-bold tabular-nums text-[#047857]">
                    {formatInr(financeOverview.summary.totalClientPaymentsReceived)}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#B45309]">
                    Outstanding: {formatInr(financeOverview.summary.outstandingClientPayments)}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Admin Work Log Reject / Return for Review Modal */}
      {adminReviewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setAdminReviewModal(null)}
            className="fixed inset-0 bg-[#0F172A]/45 backdrop-blur-[2px]"
          />
          <form
            onSubmit={handleAdminReviewSubmit}
            className="relative z-10 w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl space-y-4 text-xs"
          >
            <h3 className="font-heading text-lg font-bold text-[#0F172A]">
              {adminReviewModal.mode === 'return'
                ? 'Return Work Log for Manager Review'
                : 'Reject Work Log (Admin Final Decision)'}
            </h3>
            <p className="text-[#64748B]">
              {adminReviewModal.log.employee?.fullName} · {adminReviewModal.log.workDate} (
              {adminReviewModal.log.hoursWorked} hrs)
            </p>
            <textarea
              required
              minLength={5}
              rows={3}
              placeholder={
                adminReviewModal.mode === 'return'
                  ? 'Enter review remarks for manager/employee (min 5 characters)...'
                  : 'Enter rejection reason (min 5 characters)...'
              }
              value={adminReviewText}
              onChange={(e) => setAdminReviewText(e.target.value)}
              className="w-full rounded-xl border border-[#E2E8F0] p-3 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAdminReviewModal(null)}
                className="rounded-xl border border-[#E2E8F0] px-4 py-2 font-semibold text-[#475569]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={adminBusy}
                className={`rounded-xl px-4 py-2 font-semibold text-white ${
                  adminReviewModal.mode === 'return'
                    ? 'bg-amber-600 hover:bg-amber-700'
                    : 'bg-red-600 hover:bg-red-700'
                }`}
              >
                {adminReviewModal.mode === 'return' ? 'Return for Review' : 'Confirm Rejection'}
              </button>
            </div>
          </form>
        </div>
      )}

      {activeReceipt && (
        <ReceiptViewerModal
          receipt={activeReceipt}
          role="admin"
          onClose={() => setActiveReceipt(null)}
        />
      )}
    </PortalLayout>
  );
}
