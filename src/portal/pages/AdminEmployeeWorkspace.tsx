import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  Briefcase,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Download,
  Eye,
  EyeOff,
  FileCheck2,
  IndianRupee,
  KeyRound,
  LayoutDashboard,
  Loader2,
  Lock,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Receipt,
  RefreshCw,
  Shield,
  TrendingUp,
  Unlock,
  User,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { apiRequest, getReceiptPdfUrl } from '../api/client';
import { AdminLeaveConfigPanel } from '../components/AdminLeaveConfigPanel';
import { ReceiptViewerModal } from '../components/ReceiptViewerModal';
import {
  AdminSalarySlipsWorkspaceSection,
  AdminSalaryStructureCard,
} from '../components/AdminSalarySlipPanel';
import { AdminEmployeeBillingSalaryOverview } from '../components/AdminEmployeeBillingSalaryOverview';
import { PortalFooter } from '../components/PortalFooter';
import { useRealtimeSync } from '../hooks/useRealtimeSync';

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

function getCurrentMonthKolkata(): string {
  return getTodayKolkataISO().slice(0, 7);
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

type WorkspaceSection =
  | 'overview'
  | 'billing_salary_overview'
  | 'personal'
  | 'employment'
  | 'kyc'
  | 'bank'
  | 'salary_billing'
  | 'leaves'
  | 'work_history'
  | 'approval_history'
  | 'salary_payments'
  | 'receipts'
  | 'profit_loss'
  | 'security';

const SIDEBAR_ITEMS: Array<{
  id: WorkspaceSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'billing_salary_overview', label: 'Billing & Salary Overview', icon: IndianRupee },
  { id: 'personal', label: 'Personal Details', icon: User },
  { id: 'employment', label: 'Employment Details', icon: Briefcase },
  { id: 'kyc', label: 'KYC Details', icon: FileCheck2 },
  { id: 'bank', label: 'Bank Details', icon: Building2 },
  { id: 'salary_billing', label: 'Salary & Billing Configuration', icon: IndianRupee },
  { id: 'leaves', label: 'Leave Management', icon: Calendar },
  { id: 'work_history', label: 'Work History', icon: Clock },
  { id: 'approval_history', label: 'Approval History', icon: Activity },
  { id: 'salary_payments', label: 'Salary & Payments', icon: CreditCard },
  { id: 'receipts', label: 'Payment Receipts', icon: Receipt },
  { id: 'profit_loss', label: 'Profit & Loss', icon: TrendingUp },
  { id: 'security', label: 'Account & Security', icon: Shield },
];

type DateFilterMode = 'month' | 'month_wise' | 'all' | 'custom';

function getPreviousMonthKey(): string {
  const cur = getCurrentMonthKolkata();
  const [y, m] = cur.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 2, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function AdminEmployeeWorkspace() {
  const { employeeId } = useParams<{ employeeId: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const rawSection = searchParams.get('section') as WorkspaceSection | null;
  const activeSection: WorkspaceSection = SIDEBAR_ITEMS.some((i) => i.id === rawSection)
    ? (rawSection as WorkspaceSection)
    : 'overview';

  const setSection = (sec: WorkspaceSection) => {
    setSearchParams({ section: sec }, { replace: true });
    setMobileOpen(false);
  };

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const [employee, setEmployee] = useState<any>(null);
  const [managers, setManagers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [bannerMsg, setBannerMsg] = useState('');
  const [bannerErr, setBannerErr] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Overview date filter state (Current Month default)
  const [ovMode, setOvMode] = useState<DateFilterMode>('month');
  const [ovMonth, setOvMonth] = useState(getCurrentMonthKolkata());
  const [ovFrom, setOvFrom] = useState(`${getCurrentMonthKolkata()}-01`);
  const [ovTo, setOvTo] = useState(getTodayKolkataISO());
  const [overviewData, setOverviewData] = useState<any>(null);
  const [overviewLoading, setOverviewLoading] = useState(false);

  // Admin-controlled Reporting Manager assignment
  const [employmentForm, setEmploymentForm] = useState({
    reportingManagerId: '',
  });
  const [savingSection, setSavingSection] = useState(false);

  // Salary & Billing config
  const [salaryTypeMode, setSalaryTypeMode] = useState<'HOURLY' | 'FIXED_ANNUAL'>('HOURLY');
  const [rateSalary, setRateSalary] = useState('');
  const [annualSalaryInput, setAnnualSalaryInput] = useState('');
  const [rateBilling, setRateBilling] = useState('');
  const [rateEffectiveFrom, setRateEffectiveFrom] = useState(getTodayKolkataISO());
  const [savingRates, setSavingRates] = useState(false);
  const [realtimeTick, setRealtimeTick] = useState(0);

  // Leaves
  const [empLeaves, setEmpLeaves] = useState<any[]>([]);
  const [leaveActionModal, setLeaveActionModal] = useState<{
    req: any;
    mode: 'APPROVE' | 'REJECT';
  } | null>(null);
  const [leaveRemarks, setLeaveRemarks] = useState('');
  const [leaveOverride, setLeaveOverride] = useState(false);
  const [leaveActionBusy, setLeaveActionBusy] = useState(false);

  // Work history filter
  const [workStatusFilter, setWorkStatusFilter] = useState<string>('ALL');

  // Salary Calculation & Payment
  const [calcMode, setCalcMode] = useState<'this_month' | 'prev_month' | 'month_wise' | 'custom'>(
    'this_month'
  );
  const [calcMonth, setCalcMonth] = useState(getCurrentMonthKolkata());
  const [calcFrom, setCalcFrom] = useState(`${getCurrentMonthKolkata()}-01`);
  const [calcTo, setCalcTo] = useState(getTodayKolkataISO());
  const [salaryCalc, setSalaryCalc] = useState<any>(null);
  const [calcLoading, setCalcLoading] = useState(false);
  const [payForm, setPayForm] = useState({
    amount: '',
    paymentDate: getTodayKolkataISO(),
    paymentMethod: 'BANK_TRANSFER',
    transactionReference: '',
    notes: '',
  });
  const [recordingPay, setRecordingPay] = useState(false);

  // Receipt viewer
  const [selectedReceipt, setSelectedReceipt] = useState<any>(null);

  // Profit & Loss
  const [pnlMode, setPnlMode] = useState<DateFilterMode>('month');
  const [pnlMonth, setPnlMonth] = useState(getCurrentMonthKolkata());
  const [pnlFrom, setPnlFrom] = useState(`${getCurrentMonthKolkata()}-01`);
  const [pnlTo, setPnlTo] = useState(getTodayKolkataISO());
  const [pnlData, setPnlData] = useState<any>(null);
  const [pnlLoading, setPnlLoading] = useState(false);

  // Account & Security + Sensitive Field Reveal + Photo Preview
  const [tempPasswordModal, setTempPasswordModal] = useState<string | null>(null);
  const [securityBusy, setSecurityBusy] = useState(false);
  const [revealedFields, setRevealedFields] = useState<Record<string, string | null>>({});
  const [visibleFields, setVisibleFields] = useState<Record<string, boolean>>({});
  const [revealingField, setRevealingField] = useState<string | null>(null);
  const [photoPreviewOpen, setPhotoPreviewOpen] = useState(false);

  const handleCopy = async (value: string | null | undefined, key: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  // Reset all state cleanly whenever switching employees
  useEffect(() => {
    setEmployee(null);
    setOverviewData(null);
    setEmpLeaves([]);
    setSalaryCalc(null);
    setPnlData(null);
    setSelectedReceipt(null);
    setTempPasswordModal(null);
    setRevealedFields({});
    setVisibleFields({});
    setPhotoPreviewOpen(false);
    setBannerErr('');
    setBannerMsg('');
  }, [employeeId]);

  const fetchDecryptedField = async (
    field: 'aadhaar' | 'pan' | 'uan' | 'pf' | 'bankAccount'
  ): Promise<string | null> => {
    if (revealedFields[field] !== undefined) {
      return revealedFields[field];
    }
    const existingPlain =
      field === 'aadhaar'
        ? employee?.aadhaarNumber
        : field === 'pan'
          ? employee?.panNumber
          : field === 'uan'
            ? employee?.uanNumber
            : field === 'pf'
              ? employee?.pfNumber
              : employee?.bankDetails?.accountNumber;

    if (existingPlain) {
      setRevealedFields((prev) => ({ ...prev, [field]: existingPlain }));
      return existingPlain;
    }

    if (!employeeId) return null;
    setRevealingField(field);
    try {
      const res = await apiRequest<{ field: string; value: string | null }>(
        `/api/admin/employees/${employeeId}/reveal-field`,
        {
          method: 'POST',
          body: JSON.stringify({ field }),
        }
      );
      setRevealedFields((prev) => ({ ...prev, [field]: res.value }));
      return res.value;
    } catch (err: any) {
      setBannerErr(err.message || 'Unable to reveal sensitive information.');
      return null;
    } finally {
      setRevealingField(null);
    }
  };

  const toggleRevealField = async (
    field: 'aadhaar' | 'pan' | 'uan' | 'pf' | 'bankAccount'
  ) => {
    if (visibleFields[field]) {
      setVisibleFields((prev) => ({ ...prev, [field]: false }));
      return;
    }
    const val = await fetchDecryptedField(field);
    if (val !== null) {
      setVisibleFields((prev) => ({ ...prev, [field]: true }));
    }
  };

  const copySensitiveField = async (
    field: 'aadhaar' | 'pan' | 'uan' | 'pf' | 'bankAccount',
    copyKey: string
  ) => {
    const val = await fetchDecryptedField(field);
    if (val) {
      await handleCopy(val, copyKey);
    }
  };

  const loadEmployeeCore = useCallback(async () => {
    if (!employeeId) return;
    setLoading(true);
    setBannerErr('');
    try {
      const [empRes, mgrRes] = await Promise.all([
        apiRequest<{ employee: any }>(`/api/admin/employees/${employeeId}`),
        apiRequest<{ managers: any[] }>('/api/admin/managers').catch(() => ({ managers: [] })),
      ]);
      const emp = empRes.employee;
      setEmployee(emp);
      setManagers(mgrRes.managers || []);

      setEmploymentForm({
        reportingManagerId: emp.reportingManagerId || '',
      });
      const latestSalaryRate = emp.salaryRates?.[0];
      setSalaryTypeMode(latestSalaryRate?.salaryType === 'FIXED_ANNUAL' ? 'FIXED_ANNUAL' : 'HOURLY');
      setRateSalary(
        latestSalaryRate?.hourlyRate !== undefined &&
          latestSalaryRate?.hourlyRate !== null &&
          Number(latestSalaryRate.hourlyRate) > 0
          ? String(latestSalaryRate.hourlyRate)
          : ''
      );
      setAnnualSalaryInput(
        latestSalaryRate?.annualSalary !== undefined && latestSalaryRate?.annualSalary !== null
          ? String(latestSalaryRate.annualSalary)
          : ''
      );
      setRateBilling(
        emp.clientBillingRates?.[0]?.hourlyRate !== undefined &&
          emp.clientBillingRates?.[0]?.hourlyRate !== null
          ? String(emp.clientBillingRates[0].hourlyRate)
          : ''
      );
      setRateEffectiveFrom(getTodayKolkataISO());
    } catch (err: any) {
      setBannerErr(err.message || 'Failed to load employee workspace.');
    } finally {
      setLoading(false);
    }
  }, [employeeId]);

  const loadOverview = useCallback(async () => {
    if (!employeeId) return;
    setOverviewLoading(true);
    try {
      const params = new URLSearchParams();
      if (ovMode === 'month') {
        params.set('period', 'month');
      } else if (ovMode === 'month_wise') {
        params.set('month', ovMonth);
      } else if (ovMode === 'all') {
        params.set('period', 'all');
      } else if (ovMode === 'custom') {
        params.set('from', ovFrom);
        params.set('to', ovTo);
      }
      const data = await apiRequest(`/api/admin/employees/${employeeId}/overview?${params.toString()}`);
      setOverviewData(data);
    } catch (err: any) {
      setBannerErr(err.message || 'Failed to load overview metrics.');
    } finally {
      setOverviewLoading(false);
    }
  }, [employeeId, ovMode, ovMonth, ovFrom, ovTo]);

  const loadEmployeeLeaves = useCallback(async () => {
    if (!employeeId) return;
    try {
      const data = await apiRequest<{ requests: any[] }>(
        `/api/leaves/admin/requests?employeeId=${employeeId}`
      );
      setEmpLeaves(data.requests || []);
    } catch {
      // ignore
    }
  }, [employeeId]);

  const getMonthStartEnd = (mKey: string) => {
    const [y, m] = mKey.split('-').map(Number);
    const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return {
      periodStart: `${mKey}-01`,
      periodEnd: `${mKey}-${String(lastDay).padStart(2, '0')}`,
    };
  };

  const loadSalaryCalc = useCallback(async () => {
    if (!employeeId) return;
    setCalcLoading(true);
    try {
      const { periodStart, periodEnd } =
        calcMode === 'this_month'
          ? getMonthStartEnd(getCurrentMonthKolkata())
          : calcMode === 'prev_month'
            ? getMonthStartEnd(getPreviousMonthKey())
            : calcMode === 'month_wise'
              ? getMonthStartEnd(calcMonth)
              : { periodStart: calcFrom, periodEnd: calcTo };

      const data = await apiRequest<{ preview: any }>('/api/admin/payroll/calculate', {
        method: 'POST',
        body: JSON.stringify({
          employeeId,
          periodStart,
          periodEnd,
          commitRecord: false,
        }),
      });
      const p = data.preview || {};
      const normalized = {
        periodStart,
        periodEnd,
        totalApprovedHours: p.totalApprovedHours ?? '0.00',
        totalCalculatedSalary: p.totalEarnedSalary ?? '0.00',
        alreadyPaidAmount: p.previouslyPaidSalary ?? '0.00',
        pendingPayableAmount: p.finalPayableSalary ?? '0.00',
      };
      setSalaryCalc(normalized);
      setPayForm((prev) => ({
        ...prev,
        amount:
          Number(normalized.pendingPayableAmount) > 0
            ? String(normalized.pendingPayableAmount)
            : '',
      }));
    } catch (err: any) {
      setBannerErr(err.message || 'Failed to calculate salary.');
    } finally {
      setCalcLoading(false);
    }
  }, [employeeId, calcMode, calcMonth, calcFrom, calcTo]);

  const loadEmployeePnl = useCallback(async () => {
    if (!employeeId) return;
    setPnlLoading(true);
    try {
      const params = new URLSearchParams();
      if (pnlMode === 'month') {
        params.set('period', 'month');
      } else if (pnlMode === 'month_wise') {
        params.set('month', pnlMonth);
      } else if (pnlMode === 'all') {
        params.set('period', 'all');
      } else {
        params.set('from', pnlFrom);
        params.set('to', pnlTo);
      }
      const data = await apiRequest(`/api/admin/finance/employee/${employeeId}?${params.toString()}`);
      setPnlData(data);
    } catch (err: any) {
      setBannerErr(err.message || 'Failed to load employee Profit & Loss.');
    } finally {
      setPnlLoading(false);
    }
  }, [employeeId, pnlMode, pnlMonth, pnlFrom, pnlTo]);

  useEffect(() => {
    loadEmployeeCore();
    loadEmployeeLeaves();
  }, [loadEmployeeCore, loadEmployeeLeaves]);

  useEffect(() => {
    if (activeSection === 'overview') loadOverview();
  }, [activeSection, loadOverview]);

  useEffect(() => {
    if (activeSection === 'salary_payments') loadSalaryCalc();
  }, [activeSection, loadSalaryCalc]);

  useEffect(() => {
    if (activeSection === 'profit_loss') loadEmployeePnl();
  }, [activeSection, loadEmployeePnl]);

  useRealtimeSync(Boolean(employeeId), (evt) => {
    if (evt.employeeId && evt.employeeId !== employeeId) return;
    setRealtimeTick((t) => t + 1);
    loadEmployeeCore();
    loadEmployeeLeaves();
    if (activeSection === 'overview') loadOverview();
    if (activeSection === 'salary_payments') loadSalaryCalc();
    if (activeSection === 'profit_loss') loadEmployeePnl();
  });

  const handleSaveEmployment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employeeId) return;
    setSavingSection(true);
    setBannerErr('');
    setBannerMsg('');
    try {
      await apiRequest(`/api/admin/employees/${employeeId}`, {
        method: 'PUT',
        body: JSON.stringify({ reportingManagerId: employmentForm.reportingManagerId }),
      });
      setBannerMsg('Reporting manager assignment updated cleanly.');
      await loadEmployeeCore();
    } catch (err: any) {
      setBannerErr(err.message || 'Failed to update reporting manager.');
    } finally {
      setSavingSection(false);
    }
  };

  const handleSaveRates = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employeeId || savingRates) return;
    setBannerErr('');
    setBannerMsg('');

    const salaryTrim = rateSalary.trim();
    const annualTrim = annualSalaryInput.trim();
    const billingTrim = rateBilling.trim();
    const hasSalaryValue = salaryTypeMode === 'FIXED_ANNUAL' ? annualTrim !== '' : salaryTrim !== '';

    if (!hasSalaryValue && !billingTrim) {
      setBannerErr('Please enter an employee salary rate/annual salary, a client billing rate, or both.');
      return;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(rateEffectiveFrom)) {
      setBannerErr('Please select a valid effective date.');
      return;
    }

    const payload: {
      salaryType: 'HOURLY' | 'FIXED_ANNUAL';
      salaryHourlyRate?: number;
      annualSalary?: number;
      billingHourlyRate?: number;
      effectiveFrom: string;
    } = {
      salaryType: salaryTypeMode,
      effectiveFrom: rateEffectiveFrom,
    };

    if (salaryTypeMode === 'FIXED_ANNUAL' && annualTrim !== '') {
      const parsedAnnual = Number(annualTrim);
      if (!Number.isFinite(parsedAnnual) || parsedAnnual <= 0 || parsedAnnual > 100000000) {
        setBannerErr('Annual salary must be greater than ₹0 and at most ₹10,00,00,000.');
        return;
      }
      payload.annualSalary = parsedAnnual;
    } else if (salaryTypeMode === 'HOURLY' && salaryTrim !== '') {
      const parsedSalary = Number(salaryTrim);
      if (!Number.isFinite(parsedSalary) || parsedSalary <= 0 || parsedSalary > 1000000) {
        setBannerErr('Employee hourly salary rate must be greater than ₹0 and at most ₹10,00,000.');
        return;
      }
      payload.salaryHourlyRate = parsedSalary;
    }

    if (billingTrim !== '') {
      const parsedBilling = Number(billingTrim);
      if (!Number.isFinite(parsedBilling) || parsedBilling < 0 || parsedBilling > 1000000) {
        setBannerErr('Client hourly billing rate must be ₹0 or greater and at most ₹10,00,000.');
        return;
      }
      payload.billingHourlyRate = parsedBilling;
    }

    setSavingRates(true);
    try {
      const res = await apiRequest<{ message?: string }>(`/api/admin/finance/rates/${employeeId}`, {
        method: 'POST',
        body: payload,
      });
      setBannerMsg(res?.message || 'Salary & client billing rates updated cleanly.');
      setRealtimeTick((t) => t + 1);
      await Promise.all([loadEmployeeCore(), loadOverview()]);
    } catch (err: any) {
      setBannerErr(err.message || 'Failed to update financial rates.');
    } finally {
      setSavingRates(false);
    }
  };

  const handleLeaveDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leaveActionModal) return;
    setLeaveActionBusy(true);
    setBannerErr('');
    setBannerMsg('');
    try {
      const endpoint =
        leaveActionModal.mode === 'APPROVE'
          ? `/api/leaves/admin/${leaveActionModal.req.id}/approve`
          : `/api/leaves/admin/${leaveActionModal.req.id}/reject`;
      const payload =
        leaveActionModal.mode === 'APPROVE'
          ? { remarks: leaveRemarks, allowOverride: leaveOverride }
          : { reason: leaveRemarks };
      await apiRequest(endpoint, { method: 'POST', body: JSON.stringify(payload) });
      setLeaveActionModal(null);
      setLeaveRemarks('');
      setLeaveOverride(false);
      setBannerMsg(
        leaveActionModal.mode === 'APPROVE'
          ? 'Leave request approved.'
          : 'Leave request rejected.'
      );
      await loadEmployeeLeaves();
    } catch (err: any) {
      setBannerErr(err.message || 'Leave decision failed.');
    } finally {
      setLeaveActionBusy(false);
    }
  };

  const handleWorkLogDecision = async (logId: string, decision: 'APPROVE' | 'REJECT') => {
    setBannerErr('');
    setBannerMsg('');
    try {
      if (decision === 'APPROVE') {
        await apiRequest(`/api/admin/work-logs/${logId}/approve`, {
          method: 'POST',
          body: JSON.stringify({ remarks: 'Approved by Admin' }),
        });
        setBannerMsg('Work log approved.');
      } else {
        const reason = window.prompt('Enter rejection reason for this work log:');
        if (!reason || reason.trim().length < 3) return;
        await apiRequest(`/api/admin/work-logs/${logId}/reject`, {
          method: 'POST',
          body: JSON.stringify({ reason: reason.trim() }),
        });
        setBannerMsg('Work log rejected.');
      }
      await loadEmployeeCore();
    } catch (err: any) {
      setBannerErr(err.message || 'Work log action failed.');
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employeeId || !salaryCalc) return;
    setRecordingPay(true);
    setBannerErr('');
    setBannerMsg('');
    try {
      const payrollRes = await apiRequest<{ payroll: { id: string } }>(
        '/api/admin/payroll/calculate',
        {
          method: 'POST',
          body: JSON.stringify({
            employeeId,
            periodStart: salaryCalc.periodStart,
            periodEnd: salaryCalc.periodEnd,
            commitRecord: true,
          }),
        }
      );

      const idempotencyKey = `PAY_${employeeId}_${salaryCalc.periodStart}_${salaryCalc.periodEnd}_${Date.now()}`;
      await apiRequest('/api/admin/payments/record', {
        method: 'POST',
        body: JSON.stringify({
          payrollId: payrollRes.payroll.id,
          paymentDate: payForm.paymentDate,
          paymentMethod: payForm.paymentMethod,
          transactionReference: payForm.transactionReference,
          remarks: payForm.notes || 'Salary payout recorded via Employee Workspace',
          externalConfirmed: true,
          idempotencyKey,
        }),
      });
      setBannerMsg('Salary payment recorded and PDF receipt generated.');
      setPayForm((p) => ({ ...p, transactionReference: '', notes: '' }));
      await Promise.all([loadEmployeeCore(), loadSalaryCalc()]);
    } catch (err: any) {
      setBannerErr(err.message || 'Failed to record salary payment.');
    } finally {
      setRecordingPay(false);
    }
  };

  const handleAccountAction = async (
    action: 'activate' | 'deactivate' | 'reset-password' | 'unlock'
  ) => {
    if (!employeeId) return;
    setSecurityBusy(true);
    setBannerErr('');
    setBannerMsg('');
    try {
      const res = await apiRequest<any>(`/api/admin/employees/${employeeId}/${action}`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      if (action === 'reset-password' && res.temporaryPassword) {
        setTempPasswordModal(res.temporaryPassword);
      }
      setBannerMsg(res.message || 'Account updated.');
      await loadEmployeeCore();
    } catch (err: any) {
      setBannerErr(err.message || 'Account action failed.');
    } finally {
      setSecurityBusy(false);
    }
  };

  const initials = (employee?.fullName || 'E')
    .split(/\s+/)
    .slice(0, 2)
    .map((s: string) => s.charAt(0).toUpperCase())
    .join('');

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#FFFFFF] border-r border-[#E2E8F0]">
      <div className="p-4 border-b border-[#E2E8F0]">
        <button
          type="button"
          onClick={() => navigate('/admin/dashboard?tab=employees')}
          className="mb-3 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#DBEAFE] bg-[#EFF6FF] px-3 py-2 text-[12.5px] font-semibold text-[#1D4ED8] transition-colors hover:bg-[#DBEAFE]/70"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Employee Management
        </button>

        <div className="flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
          {employee?.profilePhotoUrl ? (
            <img
              src={employee.profilePhotoUrl}
              alt={employee.fullName}
              className="h-11 w-11 shrink-0 rounded-full object-cover border border-[#CBD5E1]"
            />
          ) : (
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#DBEAFE] to-[#DCFCE7] text-[14px] font-bold text-[#1E3A8A] border border-[#BFDBFE]">
              {initials}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13.5px] font-bold text-[#0F172A]">
              {employee?.fullName || 'Loading...'}
            </p>
            <p className="truncate text-[11.5px] font-medium text-[#64748B]">
              {employee?.employeeCode || '—'}
            </p>
            {employee?.user?.accountStatus && (
              <div className="mt-1">
                <StatusBadge status={employee.user.accountStatus} />
              </div>
            )}
          </div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
        {SIDEBAR_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[12.5px] font-medium transition-all ${
                isActive
                  ? 'bg-[#EFF6FF] text-[#1D4ED8] font-semibold shadow-2xs border border-[#BFDBFE]'
                  : 'text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A] border border-transparent'
              }`}
            >
              <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#1D4ED8]' : 'text-[#64748B]'}`} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );

  const previewSalary = Number(rateSalary || 0);
  const previewBilling = Number(rateBilling || 0);
  const previewProfitPerHour = previewBilling - previewSalary;
  const previewMargin =
    previewBilling > 0 ? ((previewProfitPerHour / previewBilling) * 100).toFixed(1) : '0.0';

  const filteredWorkLogs = (employee?.workLogs || []).filter((w: any) => {
    if (workStatusFilter === 'ALL') return true;
    return w.approvalStatus === workStatusFilter;
  });

  const activeSectionMeta = SIDEBAR_ITEMS.find((i) => i.id === activeSection);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {/* Fixed Desktop Sidebar */}
      <aside
        className={`hidden lg:block fixed inset-y-0 left-0 z-30 w-[272px] transition-transform duration-300 ease-out ${
          sidebarCollapsed ? '-translate-x-full' : 'translate-x-0'
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Drawer (70-75% width, light-grey translucent overlay) */}
      <AnimatePresence>
        {mobileOpen && (
          <div role="dialog" aria-modal="true" aria-label="Employee workspace menu" className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 bg-[#94A3B8]/35 backdrop-blur-[2px]"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 w-[74vw] min-w-[240px] max-w-[300px] h-full shadow-[4px_0_24px_-12px_rgba(15,23,42,0.12)]"
            >
              {sidebarContent}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div
        className={`h-[100dvh] flex flex-col overflow-hidden transition-[padding] duration-300 ease-out ${
          sidebarCollapsed ? 'lg:pl-0' : 'lg:pl-[272px]'
        }`}
      >
        {/* Fixed Top Header */}
        <header className="shrink-0 z-20 flex items-center justify-between gap-4 border-b border-[#E2E8F0] bg-[#FFFFFF]/95 px-4 py-3 backdrop-blur-sm sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="inline-flex lg:hidden h-9 w-9 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#334155]"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              title={sidebarCollapsed ? 'Open Sidebar' : 'Close Sidebar'}
              className="hidden lg:inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#334155] hover:bg-[#F8FAFC]"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-[16px] font-bold text-[#0F172A]">
                  {activeSectionMeta?.label || 'Employee Workspace'}
                </h1>
                {employee?.employeeCode && (
                  <span className="hidden sm:inline-flex rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#1D4ED8] border border-[#BFDBFE]">
                    {employee.employeeCode}
                  </span>
                )}
              </div>
              <p className="truncate text-[12px] text-[#64748B]">
                {employee
                  ? `${employee.fullName} · ${employee.designation || 'Team Member'}`
                  : 'Dedicated Employee Administration'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              loadEmployeeCore();
              if (activeSection === 'overview') loadOverview();
              if (activeSection === 'leaves') loadEmployeeLeaves();
              if (activeSection === 'salary_payments') loadSalaryCalc();
              if (activeSection === 'profit_loss') loadEmployeePnl();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-[12.5px] font-semibold text-[#334155] hover:bg-[#F8FAFC]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </header>

        <main className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden">
          <div className="w-full mx-auto max-w-6xl p-4 sm:p-6 space-y-5">
          {bannerErr && (
            <div className="flex items-center gap-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[13px] font-medium text-[#B91C1C]">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{bannerErr}</span>
            </div>
          )}
          {bannerMsg && (
            <div className="flex items-center gap-2.5 rounded-xl border border-[#BBF7D0] bg-[#ECFDF5] px-4 py-3 text-[13px] font-medium text-[#047857]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{bannerMsg}</span>
            </div>
          )}

          {loading && !employee ? (
            <div className="flex items-center justify-center rounded-2xl border border-[#E2E8F0] bg-white py-20">
              <Loader2 className="h-6 w-6 animate-spin text-[#1D4ED8]" />
              <span className="ml-2.5 text-[14px] font-medium text-[#64748B]">
                Loading employee workspace...
              </span>
            </div>
          ) : !employee ? (
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center">
              <p className="text-[15px] font-semibold text-[#0F172A]">Employee not found.</p>
              <button
                type="button"
                onClick={() => navigate('/admin/dashboard?tab=employees')}
                className="mt-3 rounded-xl bg-[#1D4ED8] px-4 py-2 text-[13px] font-semibold text-white"
              >
                Back to Employee Management
              </button>
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={`${employeeId}-${activeSection}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              >
                {/* 1. OVERVIEW */}
                {activeSection === 'overview' && (
                  <div className="space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs">
                      <div className="flex flex-wrap items-center gap-2">
                        {(
                          [
                            ['month', 'Current Month'],
                            ['month_wise', 'Month Wise'],
                            ['all', 'All Time'],
                            ['custom', 'Custom Date Range'],
                          ] as const
                        ).map(([mode, label]) => (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => setOvMode(mode)}
                            className={`rounded-xl px-3.5 py-1.5 text-[12.5px] font-semibold transition-colors ${
                              ovMode === mode
                                ? 'bg-[#1D4ED8] text-white'
                                : 'bg-[#F8FAFC] text-[#475569] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {ovMode === 'month_wise' && (
                          <input
                            type="month"
                            value={ovMonth}
                            onChange={(e) => setOvMonth(e.target.value)}
                            className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-1.5 text-[12.5px]"
                          />
                        )}
                        {ovMode === 'custom' && (
                          <>
                            <input
                              type="date"
                              value={ovFrom}
                              onChange={(e) => setOvFrom(e.target.value)}
                              className="rounded-xl border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-[12.5px]"
                            />
                            <span className="text-[12px] text-[#64748B]">to</span>
                            <input
                              type="date"
                              value={ovTo}
                              onChange={(e) => setOvTo(e.target.value)}
                              className="rounded-xl border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-[12.5px]"
                            />
                          </>
                        )}
                        {overviewData?.period && (
                          <span className="rounded-lg bg-[#EFF6FF] px-2.5 py-1 text-[11.5px] font-medium text-[#1D4ED8]">
                            {overviewData.period.from} → {overviewData.period.to}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Profile & Compliance Strip */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
                      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs">
                        <p className="text-[11.5px] font-semibold text-[#64748B]">Profile Completion</p>
                        <p className="mt-1 text-[22px] font-bold text-[#1D4ED8]">
                          {employee.profileCompletionPercent ?? 0}%
                        </p>
                        <div className="mt-2 h-1.5 w-full rounded-full bg-[#EFF6FF]">
                          <div
                            className="h-1.5 rounded-full bg-[#1D4ED8]"
                            style={{ width: `${employee.profileCompletionPercent ?? 0}%` }}
                          />
                        </div>
                      </div>

                      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs">
                        <p className="text-[11.5px] font-semibold text-[#64748B]">Account Status</p>
                        <div className="mt-2">
                          <StatusBadge status={employee.user?.accountStatus || 'ACTIVE'} />
                        </div>
                        <p className="mt-2 text-[11.5px] text-[#64748B]">
                          Joined: {employee.dateOfJoining || '—'}
                        </p>
                      </div>

                      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs">
                        <p className="text-[11.5px] font-semibold text-[#64748B]">Profile &amp; Bank Info</p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                              employee.profileCompletionPercent === 100
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                          >
                            {employee.profileCompletionPercent === 100 ? 'Complete' : 'Incomplete'}
                          </span>
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                              employee.bankDetails?.accountMasked
                                ? 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]'
                                : 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]'
                            }`}
                          >
                            Bank: {employee.bankDetails?.accountMasked ? 'Provided' : 'Not Provided'}
                          </span>
                        </div>
                      </div>

                      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs">
                        <p className="text-[11.5px] font-semibold text-[#64748B]">Reporting Manager</p>
                        <p className="mt-1.5 truncate text-[14px] font-bold text-[#0F172A]">
                          {employee.reportingManager?.fullName || 'Not Assigned'}
                        </p>
                        <p className="mt-0.5 truncate text-[11.5px] text-[#64748B]">
                          {employee.department || '—'}
                        </p>
                      </div>

                      <div className="rounded-2xl border border-[#BBF7D0] bg-[#ECFDF5] p-4 shadow-2xs">
                        <p className="text-[11.5px] font-semibold text-[#047857]">Leave Balance</p>
                        <p className="mt-1 text-[20px] font-bold text-[#065F46]">
                          {overviewData?.leaves?.totalAvailable ?? '—'} avail
                        </p>
                        <p className="mt-0.5 text-[11.5px] text-[#047857]">
                          Used: {overviewData?.leaves?.totalUsed ?? 0} days
                        </p>
                      </div>
                    </div>

                    {/* Hours & Financial KPIs */}
                    {overviewLoading && !overviewData ? (
                      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center text-[#64748B]">
                        Calculating period metrics...
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs">
                          <p className="text-[11.5px] font-semibold text-[#64748B]">Total Working Hours</p>
                          <p className="mt-1 text-[22px] font-bold text-[#0F172A]">
                            {overviewData?.hours?.totalWorkingHours ?? 0} hrs
                          </p>
                          <p className="mt-1 text-[11.5px] text-[#64748B]">
                            Approved: {overviewData?.hours?.adminApprovedHours ?? 0}h · Pending:{' '}
                            {overviewData?.hours?.pendingApprovalHours ?? 0}h
                          </p>
                        </div>

                        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs">
                          <p className="text-[11.5px] font-semibold text-[#64748B]">Hourly Rates</p>
                          <p className="mt-1 text-[20px] font-bold text-[#0F172A]">
                            {formatInr(overviewData?.rates?.hourlySalaryRate || 0)}/hr
                          </p>
                          <p className="mt-1 text-[11.5px] text-[#1D4ED8]">
                            Client Billing: {formatInr(overviewData?.rates?.clientBillingRate || 0)}/hr
                          </p>
                        </div>

                        <div className="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF] p-4 shadow-2xs">
                          <p className="text-[11.5px] font-semibold text-[#1E40AF]">Total Revenue Earned</p>
                          <p className="mt-1 text-[22px] font-bold text-[#1D4ED8]">
                            {formatInr(overviewData?.financials?.totalRevenue || 0)}
                          </p>
                          <p className="mt-1 text-[11.5px] text-[#1E40AF]">
                            Salary Earned: {formatInr(overviewData?.financials?.totalSalaryExpense || 0)}
                          </p>
                        </div>

                        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs">
                          <p className="text-[11.5px] font-semibold text-[#64748B]">
                            Paid vs Pending Salary
                          </p>
                          <p className="mt-1 text-[20px] font-bold text-[#047857]">
                            {formatInr(overviewData?.financials?.totalSalaryPaid || 0)} paid
                          </p>
                          <p className="mt-1 text-[11.5px] text-[#B45309]">
                            Pending: {formatInr(overviewData?.financials?.pendingSalary || 0)}
                          </p>
                        </div>

                        <div
                          className={`sm:col-span-2 lg:col-span-4 rounded-2xl border p-4 shadow-2xs flex flex-wrap items-center justify-between gap-4 ${
                            (overviewData?.financials?.grossProfitOrLoss ?? 0) >= 0
                              ? 'border-[#BBF7D0] bg-[#ECFDF5]'
                              : 'border-[#FECACA] bg-[#FEF2F2]'
                          }`}
                        >
                          <div>
                            <p className="text-[12px] font-semibold text-[#475569]">
                              Employee Gross Profit / Loss (Selected Period)
                            </p>
                            <p
                              className={`mt-0.5 text-[24px] font-bold ${
                                (overviewData?.financials?.grossProfitOrLoss ?? 0) >= 0
                                  ? 'text-[#047857]'
                                  : 'text-[#B91C1C]'
                              }`}
                            >
                              {formatInr(overviewData?.financials?.grossProfitOrLoss || 0)}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-[12px] font-semibold text-[#475569]">Profit Margin</p>
                            <p className="mt-0.5 text-[22px] font-bold text-[#0F172A]">
                              {overviewData?.financials?.profitMarginPercent !== null &&
                              overviewData?.financials?.profitMarginPercent !== undefined
                                ? `${overviewData.financials.profitMarginPercent}%`
                                : '—'}
                            </p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* 2. PERSONAL DETAILS (Employee-managed, read-only for Admin) */}
                {activeSection === 'personal' && (
                  <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F5F9] pb-4">
                      <div>
                        <h2 className="text-[16px] font-bold text-[#0F172A]">Personal Details</h2>
                        <p className="text-[12.5px] text-[#64748B]">
                          Employee-managed personal contact and profile information (synced automatically).
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleCopy(employee.employeeCode, 'code')}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[11.5px] font-semibold text-[#334155]"
                        >
                          {copiedKey === 'code' ? <Check className="h-3 w-3 text-[#047857]" /> : <Copy className="h-3 w-3" />}
                          ID: {employee.employeeCode}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopy(employee.user?.email, 'email')}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[11.5px] font-semibold text-[#334155]"
                        >
                          {copiedKey === 'email' ? <Check className="h-3 w-3 text-[#047857]" /> : <Copy className="h-3 w-3" />}
                          {employee.user?.email}
                        </button>
                        {employee.phoneNumber && (
                          <button
                            type="button"
                            onClick={() => handleCopy(employee.phoneNumber, 'phone')}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[11.5px] font-semibold text-[#334155]"
                          >
                            {copiedKey === 'phone' ? <Check className="h-3 w-3 text-[#047857]" /> : <Copy className="h-3 w-3" />}
                            {employee.phoneNumber}
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                      {employee.profilePhotoUrl ? (
                        <button
                          type="button"
                          onClick={() => setPhotoPreviewOpen(true)}
                          className="group relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-[#CBD5E1] bg-white shadow-2xs focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                          title="Click to enlarge photograph"
                        >
                          <img
                            src={employee.profilePhotoUrl}
                            alt={employee.fullName}
                            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                          />
                        </button>
                      ) : (
                        <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-[#BFDBFE] bg-gradient-to-br from-[#DBEAFE] to-[#DCFCE7] text-[22px] font-bold text-[#1E3A8A]">
                          {initials}
                        </div>
                      )}

                      <div className="flex-1 min-w-[200px]">
                        <p className="text-[13px] font-bold text-[#0F172A]">
                          Employee Profile Photograph
                        </p>
                        <p className="mt-0.5 text-[12px] text-[#64748B]">
                          {employee.profilePhotoUrl
                            ? 'Click photograph to enlarge preview or download original resolution.'
                            : 'No profile photograph uploaded by employee yet.'}
                        </p>
                        <div className="mt-2.5 flex flex-wrap items-center gap-2">
                          {employee.profilePhotoUrl ? (
                            <>
                              <button
                                type="button"
                                onClick={() => setPhotoPreviewOpen(true)}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#334155] hover:bg-[#F1F5F9]"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                Enlarge Preview
                              </button>
                              <a
                                href={`/api/admin/employees/${employeeId}/photo?download=true`}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-[#1E40AF]"
                              >
                                <Download className="h-3.5 w-3.5" />
                                Download Profile Photo
                              </a>
                            </>
                          ) : (
                            <button
                              type="button"
                              disabled
                              className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F1F5F9] px-3 py-1.5 text-[12px] font-semibold text-[#94A3B8]"
                            >
                              <Download className="h-3.5 w-3.5" />
                              Download Profile Photo
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      {[
                        ['Full Name', employee.fullName || 'Not Provided'],
                        ['Phone Number', employee.phoneNumber || 'Not Provided'],
                        ['Date of Birth', employee.dateOfBirth || 'Not Provided'],
                        ['Gender', employee.gender || 'Not Provided'],
                        ['Residential Address', employee.residentialAddress || 'Not Provided'],
                        ['Profile Photograph', employee.profilePhotoUrl ? 'Provided' : 'Not Provided'],
                      ].map(([label, val]) => (
                        <div
                          key={String(label)}
                          className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3"
                        >
                          <p className="text-[11px] font-semibold text-[#64748B]">{label}</p>
                          <p className="mt-1 text-[13px] font-semibold text-[#0F172A] break-words">
                            {val}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 3. EMPLOYMENT DETAILS */}
                {activeSection === 'employment' && (
                  <form
                    onSubmit={handleSaveEmployment}
                    className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs space-y-5"
                  >
                    <div className="border-b border-[#F1F5F9] pb-4">
                      <h2 className="text-[16px] font-bold text-[#0F172A]">Employment Details</h2>
                      <p className="text-[12.5px] text-[#64748B]">
                        Employee-submitted employment &amp; PF details, plus Admin-controlled Reporting Manager assignment.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {[
                        ['Employee ID', employee.employeeCode || '—'],
                        ['Department', employee.department || 'Not Provided'],
                        ['Designation', employee.designation || 'Not Provided'],
                        ['Date of Joining', employee.dateOfJoining || 'Not Provided'],
                      ].map(([label, val]) => (
                        <div
                          key={String(label)}
                          className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3"
                        >
                          <p className="text-[11px] font-semibold text-[#64748B]">{label}</p>
                          <p className="mt-1 text-[13px] font-semibold text-[#0F172A]">{val}</p>
                        </div>
                      ))}

                      {(
                        [
                          {
                            field: 'uan' as const,
                            label: 'UAN Number',
                            notApplicable: Boolean(employee.uanNotApplicable),
                            masked: employee.uanMasked,
                            copyKey: 'emp-uan',
                          },
                          {
                            field: 'pf' as const,
                            label: 'PF Number',
                            notApplicable: Boolean(employee.pfNotApplicable),
                            masked: employee.pfMasked,
                            copyKey: 'emp-pf',
                          },
                        ] as const
                      ).map((item) => {
                        const isVisible = Boolean(visibleFields[item.field]);
                        const actualVal = revealedFields[item.field];
                        const displayVal = item.notApplicable
                          ? 'Not Applicable'
                          : isVisible && actualVal
                            ? actualVal
                            : item.masked || 'Not Provided';
                        const hasValue = !item.notApplicable && Boolean(item.masked || actualVal);

                        return (
                          <div
                            key={item.field}
                            className="flex items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3"
                          >
                            <div className="min-w-0">
                              <p className="text-[11px] font-semibold text-[#64748B]">{item.label}</p>
                              <p className="mt-1 truncate font-mono text-[13px] font-semibold text-[#0F172A]">
                                {displayVal}
                              </p>
                            </div>
                            {hasValue && (
                              <div className="flex shrink-0 items-center gap-1">
                                <button
                                  type="button"
                                  disabled={revealingField === item.field}
                                  onClick={() => toggleRevealField(item.field)}
                                  title={isVisible ? 'Hide' : 'Show full value'}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#334155] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]"
                                >
                                  {isVisible ? (
                                    <EyeOff className="h-3.5 w-3.5" />
                                  ) : (
                                    <Eye className="h-3.5 w-3.5" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => copySensitiveField(item.field, item.copyKey)}
                                  className="rounded-lg border border-[#E2E8F0] bg-white px-2 py-1 text-[11px] font-semibold text-[#334155] hover:bg-[#EFF6FF]"
                                >
                                  {copiedKey === item.copyKey ? 'Copied' : 'Copy'}
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <div className="border-t border-[#F1F5F9] pt-4 flex flex-wrap items-end justify-between gap-4">
                      <div className="flex-1 min-w-[240px]">
                        <label className="mb-1 block text-[12px] font-semibold text-[#334155]">
                          Assigned Reporting Manager (Admin Controlled)
                        </label>
                        <select
                          value={employmentForm.reportingManagerId}
                          onChange={(e) =>
                            setEmploymentForm({
                              ...employmentForm,
                              reportingManagerId: e.target.value,
                            })
                          }
                          className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-[13px]"
                        >
                          <option value="">Unassigned</option>
                          {managers.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.fullName} ({m.managerCode})
                            </option>
                          ))}
                        </select>
                      </div>

                      <button
                        type="submit"
                        disabled={savingSection}
                        className="rounded-xl bg-[#1D4ED8] px-5 py-2 text-[13px] font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-60"
                      >
                        {savingSection ? 'Saving...' : 'Save Reporting Manager'}
                      </button>
                    </div>
                  </form>
                )}

                {/* 4. KYC DETAILS (Read-only synchronized view) */}
                {activeSection === 'kyc' && (
                  <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F5F9] pb-4">
                      <div>
                        <h2 className="text-[16px] font-bold text-[#0F172A]">KYC Details</h2>
                        <p className="text-[12.5px] text-[#64748B]">
                          Authorized Administrator view of employee-submitted Aadhaar, PAN, UAN, PF, and uploaded documents.
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                          employee.aadhaarNumber || employee.aadhaarMasked
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]'
                        }`}
                      >
                        {employee.aadhaarNumber || employee.aadhaarMasked
                          ? 'Provided'
                          : 'Not Provided'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      {(
                        [
                          {
                            field: 'aadhaar' as const,
                            label: 'Aadhaar Number',
                            notApplicable: false,
                            masked: employee.aadhaarMasked,
                            copyKey: 'kyc-aadhaar',
                          },
                          {
                            field: 'pan' as const,
                            label: 'PAN Number',
                            notApplicable: false,
                            masked: employee.panMasked,
                            copyKey: 'kyc-pan',
                          },
                          {
                            field: 'uan' as const,
                            label: 'UAN Number',
                            notApplicable: Boolean(employee.uanNotApplicable),
                            masked: employee.uanMasked,
                            copyKey: 'kyc-uan',
                          },
                          {
                            field: 'pf' as const,
                            label: 'PF Number',
                            notApplicable: Boolean(employee.pfNotApplicable),
                            masked: employee.pfMasked,
                            copyKey: 'kyc-pf',
                          },
                        ] as const
                      ).map((item) => {
                        const isVisible = Boolean(visibleFields[item.field]);
                        const actualVal = revealedFields[item.field];
                        const displayVal = item.notApplicable
                          ? 'Not Applicable'
                          : isVisible && actualVal
                            ? actualVal
                            : item.masked || 'Not Provided';
                        const hasValue = !item.notApplicable && Boolean(item.masked || actualVal);

                        return (
                          <div
                            key={item.field}
                            className="flex items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4"
                          >
                            <div className="min-w-0">
                              <p className="text-[11.5px] font-semibold text-[#64748B]">
                                {item.label}
                              </p>
                              <p className="mt-1 truncate font-mono text-[14px] font-bold text-[#0F172A]">
                                {displayVal}
                              </p>
                            </div>
                            {hasValue && (
                              <div className="flex shrink-0 items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={revealingField === item.field}
                                  onClick={() => toggleRevealField(item.field)}
                                  title={isVisible ? 'Hide' : 'Show full value'}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#334155] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]"
                                >
                                  {isVisible ? (
                                    <EyeOff className="h-4 w-4" />
                                  ) : (
                                    <Eye className="h-4 w-4" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => copySensitiveField(item.field, item.copyKey)}
                                  className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11.5px] font-semibold text-[#334155] hover:bg-[#EFF6FF]"
                                >
                                  {copiedKey === item.copyKey ? 'Copied' : 'Copy'}
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      {[
                        ['Aadhaar Document', employee.aadhaarDocUrl, employee.aadhaarDocName],
                        ['PAN Document', employee.panDocUrl, employee.panDocName],
                      ].map(([docLabel, docUrl, docName]) => (
                        <div
                          key={String(docLabel)}
                          className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4"
                        >
                          <div className="min-w-0">
                            <p className="text-[11.5px] font-semibold text-[#64748B]">{docLabel}</p>
                            <p className="mt-1 truncate text-[12.5px] font-medium text-[#0F172A]">
                              {docName || (docUrl ? 'Provided' : 'Not Provided')}
                            </p>
                          </div>
                          {docUrl && (
                            <a
                              href={String(docUrl)}
                              download={String(docName || `${docLabel}.file`)}
                              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-1 text-[11.5px] font-semibold text-[#1D4ED8]"
                            >
                              <Download className="h-3.5 w-3.5" />
                              View / Download
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 5. BANK DETAILS (Employee-managed, read-only for Admin) */}
                {activeSection === 'bank' && (
                  <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F5F9] pb-4">
                      <div>
                        <h2 className="text-[16px] font-bold text-[#0F172A]">Bank Details</h2>
                        <p className="text-[12.5px] text-[#64748B]">
                          Employee-managed bank payout details (synced automatically).
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                          employee.bankDetails?.accountMasked
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]'
                        }`}
                      >
                        {employee.bankDetails?.accountMasked ? 'Provided' : 'Not Provided'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
                        <p className="text-[11px] font-semibold text-[#64748B]">Account Holder Name</p>
                        <p className="mt-1 font-mono text-[13px] font-semibold text-[#0F172A]">
                          {employee.bankDetails?.accountHolderName || 'Not Provided'}
                        </p>
                      </div>
                      <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
                        <p className="text-[11px] font-semibold text-[#64748B]">Bank Name</p>
                        <p className="mt-1 font-mono text-[13px] font-semibold text-[#0F172A]">
                          {employee.bankDetails?.bankName || 'Not Provided'}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold text-[#64748B]">Account Number</p>
                          <p className="mt-1 truncate font-mono text-[13px] font-semibold text-[#0F172A]">
                            {visibleFields.bankAccount && revealedFields.bankAccount
                              ? revealedFields.bankAccount
                              : employee.bankDetails?.accountMasked || 'Not Provided'}
                          </p>
                        </div>
                        {employee.bankDetails?.accountMasked && (
                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              disabled={revealingField === 'bankAccount'}
                              onClick={() => toggleRevealField('bankAccount')}
                              title={visibleFields.bankAccount ? 'Hide' : 'Show full account number'}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#334155] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]"
                            >
                              {visibleFields.bankAccount ? (
                                <EyeOff className="h-4 w-4" />
                              ) : (
                                <Eye className="h-4 w-4" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => copySensitiveField('bankAccount', 'bank-acc')}
                              className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11.5px] font-semibold text-[#334155] hover:bg-[#EFF6FF]"
                            >
                              {copiedKey === 'bank-acc' ? 'Copied' : 'Copy'}
                            </button>
                          </div>
                        )}
                      </div>

                      {[
                        ['IFSC Code', employee.bankDetails?.ifscCode || 'Not Provided'],
                        ['Branch Name', employee.bankDetails?.branchName || 'Not Provided'],
                        ['Account Type', employee.bankDetails?.accountType || 'Not Provided'],
                      ].map(([label, val]) => (
                        <div
                          key={String(label)}
                          className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3"
                        >
                          <p className="text-[11px] font-semibold text-[#64748B]">{label}</p>
                          <p className="mt-1 font-mono text-[13px] font-semibold text-[#0F172A]">
                            {val}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 6. SALARY & BILLING CONFIGURATION */}
                {/* 1B. BILLING & SALARY OVERVIEW */}
                {activeSection === 'billing_salary_overview' && (
                  <AdminEmployeeBillingSalaryOverview
                    employeeId={employee.id}
                    refreshSignal={realtimeTick}
                  />
                )}

                {activeSection === 'salary_billing' && (
                  <div className="space-y-5">
                    <form
                      onSubmit={handleSaveRates}
                      className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs space-y-5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F5F9] pb-4">
                        <div>
                          <h2 className="text-[16px] font-bold text-[#0F172A]">
                            Salary &amp; Client Billing Configuration
                          </h2>
                          <p className="text-[12.5px] text-[#64748B]">
                            Configure Fixed Annual Salary or Hourly Salary along with Client Billing Rate and effective date tracking.
                          </p>
                        </div>
                        <div className="inline-flex rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1">
                          {(
                            [
                              ['HOURLY', 'Hourly Salary'],
                              ['FIXED_ANNUAL', 'Fixed Annual Salary'],
                            ] as const
                          ).map(([modeKey, label]) => (
                            <button
                              key={modeKey}
                              type="button"
                              onClick={() => setSalaryTypeMode(modeKey)}
                              className={`rounded-lg px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                                salaryTypeMode === modeKey
                                  ? 'bg-[#1D4ED8] text-white shadow-2xs'
                                  : 'text-[#475569] hover:text-[#0F172A]'
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        {salaryTypeMode === 'FIXED_ANNUAL' ? (
                          <div>
                            <label className="mb-1 block text-[12px] font-semibold text-[#334155]">
                              Annual Payable Salary (₹/year)
                            </label>
                            <input
                              type="number"
                              step="0.01"
                              min="1"
                              placeholder="e.g. 1200000"
                              value={annualSalaryInput}
                              onChange={(e) => setAnnualSalaryInput(e.target.value)}
                              className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
                            />
                            <p className="mt-1 text-[11px] font-medium text-[#1D4ED8]">
                              Monthly Salary (Annual ÷ 12):{' '}
                              {annualSalaryInput && Number(annualSalaryInput) > 0
                                ? formatInr(Number(annualSalaryInput) / 12)
                                : '₹0.00'}
                            </p>
                          </div>
                        ) : (
                          <div>
                            <label className="mb-1 block text-[12px] font-semibold text-[#334155]">
                              Employee Hourly Salary Rate (₹/hr)
                            </label>
                            <input
                              type="number"
                              step="0.01"
                              min="0.01"
                              placeholder="e.g. 800"
                              value={rateSalary}
                              onChange={(e) => setRateSalary(e.target.value)}
                              className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
                            />
                          </div>
                        )}
                        <div>
                          <label className="mb-1 block text-[12px] font-semibold text-[#334155]">
                            Client Hourly Billing Rate (₹/hr)
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="e.g. 1000"
                            value={rateBilling}
                            onChange={(e) => setRateBilling(e.target.value)}
                            className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[12px] font-semibold text-[#334155]">
                            Effective Date
                          </label>
                          <input
                            type="date"
                            required
                            value={rateEffectiveFrom}
                            onChange={(e) => setRateEffectiveFrom(e.target.value)}
                            className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#DBEAFE] bg-[#EFF6FF] p-4">
                        {salaryTypeMode === 'FIXED_ANNUAL' ? (
                          <div>
                            <p className="text-[12px] font-semibold text-[#1E40AF]">
                              Fixed Annual Compensation Summary
                            </p>
                            <p className="text-[15px] font-bold text-[#0F172A]">
                              Annual:{' '}
                              {annualSalaryInput && Number(annualSalaryInput) > 0
                                ? formatInr(Number(annualSalaryInput))
                                : '₹0.00'}{' '}
                              · Monthly:{' '}
                              {annualSalaryInput && Number(annualSalaryInput) > 0
                                ? formatInr(Number(annualSalaryInput) / 12)
                                : '₹0.00'}
                            </p>
                            <p className="text-[11px] text-[#475569]">
                              Supports joining-date proration &amp; unpaid leave deductions; no deduction for fewer logged hours.
                            </p>
                          </div>
                        ) : (
                          <div>
                            <p className="text-[12px] font-semibold text-[#1E40AF]">
                              Projected Profit / Loss Per Hour
                            </p>
                            <p
                              className={`text-[18px] font-bold ${
                                previewProfitPerHour >= 0 ? 'text-[#047857]' : 'text-[#B91C1C]'
                              }`}
                            >
                              {formatInr(previewProfitPerHour)}/hr ({previewMargin}% margin)
                            </p>
                          </div>
                        )}
                        <button
                          type="submit"
                          disabled={savingRates}
                          className="inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-2 text-[13px] font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-60"
                        >
                          {savingRates && <Loader2 className="h-4 w-4 animate-spin" />}
                          {savingRates ? 'Saving...' : 'Save Rate Configuration'}
                        </button>
                      </div>
                    </form>

                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
                        <h3 className="mb-3 text-[14px] font-bold text-[#0F172A]">Salary Rate History</h3>
                        <div className="space-y-2">
                          {(employee.salaryRates || []).map((r: any) => (
                            <div
                              key={r.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] px-3 py-2 text-[12.5px]"
                            >
                              <div>
                                <span className="mr-2 rounded bg-[#EFF6FF] px-1.5 py-0.5 text-[10px] font-semibold text-[#1D4ED8]">
                                  {r.salaryType === 'FIXED_ANNUAL' ? 'FIXED' : 'HOURLY'}
                                </span>
                                {r.salaryType === 'FIXED_ANNUAL' ? (
                                  <span className="font-bold text-[#0F172A]">
                                    {formatInr(r.annualSalary)}/yr ({formatInr(r.monthlySalary)}/mo)
                                  </span>
                                ) : (
                                  <span className="font-bold text-[#0F172A]">{formatInr(r.hourlyRate)}/hr</span>
                                )}
                              </div>
                              <span className="text-[#64748B]">
                                {r.effectiveFrom} → {r.effectiveTo || 'Present'}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
                        <h3 className="mb-3 text-[14px] font-bold text-[#0F172A]">
                          Client Billing Rate History
                        </h3>
                        <div className="space-y-2">
                          {(employee.clientBillingRates || []).length === 0 ? (
                            <p className="text-[12.5px] text-[#64748B]">No billing rates configured yet.</p>
                          ) : (
                            employee.clientBillingRates.map((r: any) => (
                              <div
                                key={r.id}
                                className="flex items-center justify-between rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] px-3 py-2 text-[12.5px]"
                              >
                                <span className="font-bold text-[#1D4ED8]">
                                  {formatInr(r.hourlyRate)}/hr
                                </span>
                                <span className="text-[#64748B]">
                                  {r.effectiveFrom} → {r.effectiveTo || 'Present'}
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </div>

                    <AdminSalaryStructureCard
                      employeeId={employee.id}
                      todayISO={getTodayKolkataISO()}
                      onNotify={(msg, isErr) => {
                        if (isErr) {
                          setBannerErr(msg);
                          setBannerMsg('');
                        } else {
                          setBannerMsg(msg);
                          setBannerErr('');
                        }
                      }}
                    />
                  </div>
                )}

                {/* 7. LEAVE MANAGEMENT */}
                {activeSection === 'leaves' && (
                  <div className="space-y-5">
                    <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
                      <AdminLeaveConfigPanel
                        employeeId={employee.id}
                        employeeName={employee.fullName}
                        todayISO={getTodayKolkataISO()}
                      />
                    </div>

                    <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
                      <div className="mb-3 flex items-center justify-between">
                        <h3 className="text-[15px] font-bold text-[#0F172A]">
                          Employee Leave Requests (Direct Admin Approval)
                        </h3>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-[12.5px]">
                          <thead>
                            <tr className="border-b border-[#E2E8F0] text-[11px] uppercase text-[#64748B]">
                              <th className="py-2.5 pr-3">Type</th>
                              <th className="py-2.5 pr-3">Dates</th>
                              <th className="py-2.5 pr-3">Days</th>
                              <th className="py-2.5 pr-3">Reason</th>
                              <th className="py-2.5 pr-3">Status</th>
                              <th className="py-2.5 text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#F1F5F9]">
                            {empLeaves.length === 0 ? (
                              <tr>
                                <td colSpan={6} className="py-6 text-center text-[#64748B]">
                                  No leave requests submitted by this employee.
                                </td>
                              </tr>
                            ) : (
                              empLeaves.map((lr) => (
                                <tr key={lr.id}>
                                  <td className="py-2.5 pr-3 font-semibold">{lr.leaveType}</td>
                                  <td className="py-2.5 pr-3">
                                    {lr.fromDate} → {lr.toDate}
                                  </td>
                                  <td className="py-2.5 pr-3">{lr.totalDays}</td>
                                  <td className="py-2.5 pr-3 max-w-xs truncate">{lr.reason}</td>
                                  <td className="py-2.5 pr-3">
                                    <StatusBadge status={lr.status} />
                                  </td>
                                  <td className="py-2.5 text-right">
                                    {(lr.status === 'PENDING_ADMIN_APPROVAL' ||
                                      lr.status === 'PENDING_MANAGER_APPROVAL') && (
                                      <div className="inline-flex gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setLeaveRemarks('');
                                            setLeaveOverride(false);
                                            setLeaveActionModal({ req: lr, mode: 'APPROVE' });
                                          }}
                                          className="rounded-lg bg-[#047857] px-2.5 py-1 text-[11.5px] font-semibold text-white"
                                        >
                                          Approve
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setLeaveRemarks('');
                                            setLeaveActionModal({ req: lr, mode: 'REJECT' });
                                          }}
                                          className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1 text-[11.5px] font-semibold text-[#B91C1C]"
                                        >
                                          Reject
                                        </button>
                                      </div>
                                    )}
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <AdminSalaryStructureCard
                      employeeId={employee.id}
                      todayISO={getTodayKolkataISO()}
                      onNotify={(msg, isErr) => {
                        if (isErr) {
                          setBannerErr(msg);
                          setBannerMsg('');
                        } else {
                          setBannerMsg(msg);
                          setBannerErr('');
                        }
                      }}
                    />
                  </div>
                )}

                {/* 8. WORK HISTORY */}
                {activeSection === 'work_history' && (
                  <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h2 className="text-[16px] font-bold text-[#0F172A]">Work History</h2>
                      <select
                        value={workStatusFilter}
                        onChange={(e) => setWorkStatusFilter(e.target.value)}
                        className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-1.5 text-[12.5px]"
                      >
                        <option value="ALL">All Statuses</option>
                        <option value="MANAGER_APPROVED">Awaiting Admin Approval</option>
                        <option value="ADMIN_APPROVED">Admin Approved</option>
                        <option value="PENDING_MANAGER_APPROVAL">Pending Manager</option>
                        <option value="ADMIN_REJECTED">Admin Rejected</option>
                        <option value="MANAGER_REJECTED">Manager Rejected</option>
                      </select>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-[12.5px]">
                        <thead>
                          <tr className="border-b border-[#E2E8F0] text-[11px] uppercase text-[#64748B]">
                            <th className="py-2.5 pr-3">Date</th>
                            <th className="py-2.5 pr-3">Hours</th>
                            <th className="py-2.5 pr-3">Description</th>
                            <th className="py-2.5 pr-3">Approval</th>
                            <th className="py-2.5 pr-3">Payment</th>
                            <th className="py-2.5 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F1F5F9]">
                          {filteredWorkLogs.length === 0 ? (
                            <tr>
                              <td colSpan={6} className="py-6 text-center text-[#64748B]">
                                No work logs found for the selected filter.
                              </td>
                            </tr>
                          ) : (
                            filteredWorkLogs.map((w: any) => (
                              <tr key={w.id}>
                                <td className="py-2.5 pr-3 font-medium">{w.workDate}</td>
                                <td className="py-2.5 pr-3 font-bold">{w.hoursWorked} hrs</td>
                                <td className="py-2.5 pr-3 max-w-md truncate">
                                  {w.workDescription}
                                </td>
                                <td className="py-2.5 pr-3">
                                  <StatusBadge status={w.approvalStatus} />
                                </td>
                                <td className="py-2.5 pr-3">
                                  <StatusBadge status={w.paymentStatus} />
                                </td>
                                <td className="py-2.5 text-right">
                                  {(w.approvalStatus === 'MANAGER_APPROVED' ||
                                    w.approvalStatus === 'PENDING_ADMIN_APPROVAL') && (
                                    <div className="inline-flex gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => handleWorkLogDecision(w.id, 'APPROVE')}
                                        className="rounded-lg bg-[#047857] px-2.5 py-1 text-[11.5px] font-semibold text-white"
                                      >
                                        Approve
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleWorkLogDecision(w.id, 'REJECT')}
                                        className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1 text-[11.5px] font-semibold text-[#B91C1C]"
                                      >
                                        Reject
                                      </button>
                                    </div>
                                  )}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* 9. APPROVAL HISTORY */}
                {activeSection === 'approval_history' && (
                  <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs space-y-4">
                    <div>
                      <h2 className="text-[16px] font-bold text-[#0F172A]">Approval &amp; Audit History</h2>
                      <p className="text-[12.5px] text-[#64748B]">
                        Chronological verification, approval, and profile audit trail for{' '}
                        {employee.fullName}.
                      </p>
                    </div>
                    <div className="space-y-2.5">
                      {(employee.auditLogs || []).length === 0 ? (
                        <p className="text-[13px] text-[#64748B]">No audit records found.</p>
                      ) : (
                        employee.auditLogs.map((a: any) => (
                          <div
                            key={a.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-[12.5px]"
                          >
                            <div>
                              <span className="font-bold text-[#0F172A]">
                                {a.action.replace(/_/g, ' ')}
                              </span>
                              <p className="text-[11.5px] text-[#64748B]">
                                By: {a.actor?.email || 'System'} ({a.actor?.role || 'SYSTEM'})
                              </p>
                            </div>
                            <span className="text-[11.5px] text-[#64748B]">
                              {new Date(a.createdAt).toLocaleString()}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}

                {/* 10. SALARY & PAYMENTS */}
                {activeSection === 'salary_payments' && (
                  <div className="space-y-5">
                    <AdminSalarySlipsWorkspaceSection
                      employeeId={employee.id}
                      todayISO={getTodayKolkataISO()}
                      onNotify={(msg, isErr) => {
                        if (isErr) {
                          setBannerErr(msg);
                          setBannerMsg('');
                        } else {
                          setBannerMsg(msg);
                          setBannerErr('');
                        }
                      }}
                    />
                    <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <h2 className="text-[16px] font-bold text-[#0F172A]">
                          Date-Wise Salary Calculation
                        </h2>
                        <div className="flex flex-wrap gap-2">
                          {(
                            [
                              ['this_month', 'This Month'],
                              ['prev_month', 'Previous Month'],
                              ['month_wise', 'Month Wise'],
                              ['custom', 'Custom Date Range'],
                            ] as const
                          ).map(([m, label]) => (
                            <button
                              key={m}
                              type="button"
                              onClick={() => setCalcMode(m)}
                              className={`rounded-xl px-3 py-1.5 text-[12px] font-semibold ${
                                calcMode === m
                                  ? 'bg-[#1D4ED8] text-white'
                                  : 'bg-[#F8FAFC] text-[#475569] hover:bg-[#EFF6FF]'
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {(calcMode === 'month_wise' || calcMode === 'custom') && (
                        <div className="flex flex-wrap items-center gap-2">
                          {calcMode === 'month_wise' && (
                            <input
                              type="month"
                              value={calcMonth}
                              onChange={(e) => setCalcMonth(e.target.value)}
                              className="rounded-xl border border-[#CBD5E1] px-3 py-1.5 text-[12.5px]"
                            />
                          )}
                          {calcMode === 'custom' && (
                            <>
                              <input
                                type="date"
                                value={calcFrom}
                                onChange={(e) => setCalcFrom(e.target.value)}
                                className="rounded-xl border border-[#CBD5E1] px-3 py-1.5 text-[12.5px]"
                              />
                              <span className="text-[12px] text-[#64748B]">to</span>
                              <input
                                type="date"
                                value={calcTo}
                                onChange={(e) => setCalcTo(e.target.value)}
                                className="rounded-xl border border-[#CBD5E1] px-3 py-1.5 text-[12.5px]"
                              />
                            </>
                          )}
                        </div>
                      )}

                      {calcLoading ? (
                        <p className="text-[13px] text-[#64748B]">Calculating salary...</p>
                      ) : salaryCalc ? (
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                            <p className="text-[11px] font-semibold text-[#64748B]">Approved Hours</p>
                            <p className="mt-1 text-[18px] font-bold text-[#0F172A]">
                              {salaryCalc.totalApprovedHours} hrs
                            </p>
                          </div>
                          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                            <p className="text-[11px] font-semibold text-[#64748B]">Total Salary</p>
                            <p className="mt-1 text-[18px] font-bold text-[#1D4ED8]">
                              {formatInr(salaryCalc.totalCalculatedSalary)}
                            </p>
                          </div>
                          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                            <p className="text-[11px] font-semibold text-[#64748B]">Already Paid</p>
                            <p className="mt-1 text-[18px] font-bold text-[#047857]">
                              {formatInr(salaryCalc.alreadyPaidAmount)}
                            </p>
                          </div>
                          <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3.5">
                            <p className="text-[11px] font-semibold text-[#92400E]">Pending Payable</p>
                            <p className="mt-1 text-[18px] font-bold text-[#B45309]">
                              {formatInr(salaryCalc.pendingPayableAmount)}
                            </p>
                          </div>
                        </div>
                      ) : null}
                    </div>

                    <form
                      onSubmit={handleRecordPayment}
                      className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs space-y-4"
                    >
                      <h3 className="text-[15px] font-bold text-[#0F172A]">Record Salary Payment</h3>
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        <div>
                          <label className="mb-1 block text-[12px] font-semibold text-[#334155]">
                            Amount (₹)
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            min="1"
                            required
                            value={payForm.amount}
                            onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
                            className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[12px] font-semibold text-[#334155]">
                            Payment Date
                          </label>
                          <input
                            type="date"
                            required
                            value={payForm.paymentDate}
                            onChange={(e) => setPayForm({ ...payForm, paymentDate: e.target.value })}
                            className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[12px] font-semibold text-[#334155]">
                            Method
                          </label>
                          <select
                            value={payForm.paymentMethod}
                            onChange={(e) =>
                              setPayForm({ ...payForm, paymentMethod: e.target.value })
                            }
                            className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-[13px]"
                          >
                            <option value="BANK_TRANSFER">Bank Transfer</option>
                            <option value="NEFT">NEFT</option>
                            <option value="RTGS">RTGS</option>
                            <option value="IMPS">IMPS</option>
                            <option value="UPI">UPI</option>
                          </select>
                        </div>
                        <div>
                          <label className="mb-1 block text-[12px] font-semibold text-[#334155]">
                            Transaction Reference / UTR
                          </label>
                          <input
                            type="text"
                            required
                            value={payForm.transactionReference}
                            onChange={(e) =>
                              setPayForm({ ...payForm, transactionReference: e.target.value })
                            }
                            placeholder="e.g. UTR99887766"
                            className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
                          />
                        </div>
                      </div>
                      <div className="flex justify-end">
                        <button
                          type="submit"
                          disabled={
                            recordingPay || !salaryCalc || Number(salaryCalc.pendingPayableAmount) <= 0
                          }
                          className="rounded-xl bg-[#047857] px-5 py-2 text-[13px] font-semibold text-white hover:bg-[#065F46] disabled:opacity-50"
                        >
                          {recordingPay ? 'Recording...' : 'Confirm & Record Payment'}
                        </button>
                      </div>
                    </form>
                  </div>
                )}

                {/* 11. PAYMENT RECEIPTS */}
                {activeSection === 'receipts' && (
                  <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs space-y-4">
                    <h2 className="text-[16px] font-bold text-[#0F172A]">Payment Receipts</h2>
                    {(employee.payments || []).length === 0 ? (
                      <p className="text-[13px] text-[#64748B]">
                        No salary payments or receipts issued for this employee yet.
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {employee.payments.map((p: any) => (
                          <div
                            key={p.id}
                            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4"
                          >
                            <div>
                              <p className="text-[14px] font-bold text-[#0F172A]">
                                {formatInr(p.amount)} · {p.paymentMethod}
                              </p>
                              <p className="text-[12px] text-[#64748B]">
                                Date: {p.paymentDate} · Ref: {p.transactionReference || '—'} · Period:{' '}
                                {p.periodStart || '—'} to {p.periodEnd || '—'}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              {p.receipt && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => setSelectedReceipt(p.receipt)}
                                    className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#0F172A]"
                                  >
                                    View Receipt
                                  </button>
                                  <a
                                    href={getReceiptPdfUrl('admin', p.receipt.id, false)}
                                    className="inline-flex items-center gap-1 rounded-xl bg-[#1D4ED8] px-3 py-1.5 text-[12px] font-semibold text-white"
                                  >
                                    <Download className="h-3.5 w-3.5" />
                                    PDF
                                  </a>
                                </>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* 12. PROFIT & LOSS */}
                {activeSection === 'profit_loss' && (
                  <div className="space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs">
                      <div className="flex flex-wrap gap-2">
                        {(
                          [
                            ['month', 'Current Month'],
                            ['month_wise', 'Month Wise'],
                            ['all', 'All Time'],
                            ['custom', 'Custom Date Range'],
                          ] as const
                        ).map(([m, label]) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setPnlMode(m)}
                            className={`rounded-xl px-3 py-1.5 text-[12px] font-semibold ${
                              pnlMode === m
                                ? 'bg-[#1D4ED8] text-white'
                                : 'bg-[#F8FAFC] text-[#475569] hover:bg-[#EFF6FF]'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {pnlMode === 'month_wise' && (
                          <input
                            type="month"
                            value={pnlMonth}
                            onChange={(e) => setPnlMonth(e.target.value)}
                            className="rounded-xl border border-[#CBD5E1] px-3 py-1.5 text-[12.5px]"
                          />
                        )}
                        {pnlMode === 'custom' && (
                          <>
                            <input
                              type="date"
                              value={pnlFrom}
                              onChange={(e) => setPnlFrom(e.target.value)}
                              className="rounded-xl border border-[#CBD5E1] px-2.5 py-1.5 text-[12.5px]"
                            />
                            <input
                              type="date"
                              value={pnlTo}
                              onChange={(e) => setPnlTo(e.target.value)}
                              className="rounded-xl border border-[#CBD5E1] px-2.5 py-1.5 text-[12.5px]"
                            />
                          </>
                        )}
                      </div>
                    </div>

                    {pnlLoading && !pnlData ? (
                      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center text-[#64748B]">
                        Loading employee financial breakdown...
                      </div>
                    ) : pnlData ? (
                      <div className="space-y-4">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                          <div className="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF] p-4">
                            <p className="text-[11.5px] font-semibold text-[#1E40AF]">Client Revenue</p>
                            <p className="mt-1 text-[20px] font-bold text-[#1D4ED8]">
                              {formatInr(pnlData.summary.totalRevenue)}
                            </p>
                          </div>
                          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
                            <p className="text-[11.5px] font-semibold text-[#64748B]">Salary Expense</p>
                            <p className="mt-1 text-[20px] font-bold text-[#0F172A]">
                              {formatInr(pnlData.summary.totalSalaryExpense)}
                            </p>
                          </div>
                          <div className="rounded-2xl border border-[#BBF7D0] bg-[#ECFDF5] p-4">
                            <p className="text-[11.5px] font-semibold text-[#047857]">Gross Profit/Loss</p>
                            <p className="mt-1 text-[20px] font-bold text-[#065F46]">
                              {formatInr(pnlData.summary.grossProfitOrLoss)}
                            </p>
                          </div>
                          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
                            <p className="text-[11.5px] font-semibold text-[#64748B]">Profit Margin</p>
                            <p className="mt-1 text-[20px] font-bold text-[#0F172A]">
                              {pnlData.summary.profitMarginPercent !== null
                                ? `${pnlData.summary.profitMarginPercent}%`
                                : '—'}
                            </p>
                          </div>
                        </div>

                        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
                          <h3 className="mb-3 text-[14.5px] font-bold text-[#0F172A]">
                            Monthly Profit &amp; Loss Breakdown
                          </h3>
                          <div className="overflow-x-auto">
                            <table className="w-full text-left text-[12.5px]">
                              <thead>
                                <tr className="border-b border-[#E2E8F0] text-[11px] uppercase text-[#64748B]">
                                  <th className="py-2 pr-3">Month</th>
                                  <th className="py-2 pr-3">Hours</th>
                                  <th className="py-2 pr-3">Revenue</th>
                                  <th className="py-2 pr-3">Salary Expense</th>
                                  <th className="py-2 pr-3">Profit / Loss</th>
                                  <th className="py-2">Margin %</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[#F1F5F9]">
                                {(pnlData.monthlyHistory || []).length === 0 ? (
                                  <tr>
                                    <td colSpan={6} className="py-5 text-center text-[#64748B]">
                                      No approved logs in this period.
                                    </td>
                                  </tr>
                                ) : (
                                  pnlData.monthlyHistory.map((m: any) => (
                                    <tr key={m.month}>
                                      <td className="py-2 pr-3 font-semibold">{m.month}</td>
                                      <td className="py-2 pr-3">{m.hours}h</td>
                                      <td className="py-2 pr-3 text-[#1D4ED8]">
                                        {formatInr(m.revenue)}
                                      </td>
                                      <td className="py-2 pr-3">{formatInr(m.salaryExpense)}</td>
                                      <td
                                        className={`py-2 pr-3 font-bold ${
                                          m.grossProfitOrLoss >= 0
                                            ? 'text-[#047857]'
                                            : 'text-[#B91C1C]'
                                        }`}
                                      >
                                        {formatInr(m.grossProfitOrLoss)}
                                      </td>
                                      <td className="py-2">
                                        {m.marginPercent !== null ? `${m.marginPercent}%` : '—'}
                                      </td>
                                    </tr>
                                  ))
                                )}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </div>
                    ) : null}
                  </div>
                )}

                {/* 13. ACCOUNT & SECURITY */}
                {activeSection === 'security' && (
                  <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F5F9] pb-4">
                      <div>
                        <h2 className="text-[16px] font-bold text-[#0F172A]">
                          Account &amp; Security Controls
                        </h2>
                        <p className="text-[12.5px] text-[#64748B]">
                          Manage account activation, password resets, and login lockout protection.
                        </p>
                      </div>
                      <StatusBadge status={employee.user?.accountStatus || 'ACTIVE'} />
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                      <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                        <p className="text-[11.5px] font-semibold text-[#64748B]">Email Verified</p>
                        <p className="mt-1 text-[13.5px] font-bold text-[#0F172A]">
                          {employee.user?.emailVerifiedAt ? 'Verified' : 'Pending Verification'}
                        </p>
                      </div>
                      <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                        <p className="text-[11.5px] font-semibold text-[#64748B]">
                          Failed Login Attempts
                        </p>
                        <p className="mt-1 text-[13.5px] font-bold text-[#0F172A]">
                          {employee.user?.failedLoginAttempts ?? 0}
                        </p>
                      </div>
                      <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                        <p className="text-[11.5px] font-semibold text-[#64748B]">Lockout Status</p>
                        <p className="mt-1 text-[13.5px] font-bold text-[#0F172A]">
                          {employee.user?.lockedUntil &&
                          new Date(employee.user.lockedUntil) > new Date()
                            ? 'Locked'
                            : 'Unlocked'}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-3 pt-2">
                      {employee.user?.accountStatus !== 'ACTIVE' ? (
                        <button
                          type="button"
                          disabled={securityBusy}
                          onClick={() => handleAccountAction('activate')}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#047857] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#065F46] disabled:opacity-60"
                        >
                          <UserCheck className="h-4 w-4" />
                          Activate Employee Account
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={securityBusy}
                          onClick={() => handleAccountAction('deactivate')}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-2 text-[13px] font-semibold text-[#B45309] disabled:opacity-60"
                        >
                          <UserX className="h-4 w-4" />
                          Deactivate Account
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={securityBusy}
                        onClick={() => handleAccountAction('reset-password')}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D4ED8] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-60"
                      >
                        <KeyRound className="h-4 w-4" />
                        Reset Password
                      </button>

                      <button
                        type="button"
                        disabled={securityBusy}
                        onClick={() => handleAccountAction('unlock')}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-[13px] font-semibold text-[#334155] hover:bg-[#F8FAFC] disabled:opacity-60"
                      >
                        {employee.user?.lockedUntil &&
                        new Date(employee.user.lockedUntil) > new Date() ? (
                          <Lock className="h-4 w-4 text-[#B91C1C]" />
                        ) : (
                          <Unlock className="h-4 w-4 text-[#047857]" />
                        )}
                        Unlock Account
                      </button>
                    </div>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          )}
          </div>
        </main>

        <PortalFooter />
      </div>

      {/* Leave Decision Modal */}
      {leaveActionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => !leaveActionBusy && setLeaveActionModal(null)}
            className="fixed inset-0 bg-[#0F172A]/40 backdrop-blur-[2px]"
          />
          <form
            onSubmit={handleLeaveDecision}
            className="relative z-10 w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xl"
          >
            <h3 className="text-[16px] font-bold text-[#0F172A]">
              {leaveActionModal.mode === 'APPROVE' ? 'Approve Leave Request' : 'Reject Leave Request'}
            </h3>
            <p className="mt-1 text-[12.5px] text-[#64748B]">
              {leaveActionModal.req.leaveType} · {leaveActionModal.req.fromDate} →{' '}
              {leaveActionModal.req.toDate} ({leaveActionModal.req.totalDays} days)
            </p>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-[12px] font-semibold text-[#334155]">
                  {leaveActionModal.mode === 'APPROVE'
                    ? 'Admin Remarks (Optional)'
                    : 'Rejection Reason (Required)'}
                </label>
                <textarea
                  rows={3}
                  required={leaveActionModal.mode === 'REJECT'}
                  value={leaveRemarks}
                  onChange={(e) => setLeaveRemarks(e.target.value)}
                  className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-[13px]"
                />
              </div>
              {leaveActionModal.mode === 'APPROVE' && (
                <label className="flex items-center gap-2 text-[12.5px] text-[#334155]">
                  <input
                    type="checkbox"
                    checked={leaveOverride}
                    onChange={(e) => setLeaveOverride(e.target.checked)}
                  />
                  Allow balance override if leave quota is exceeded
                </label>
              )}
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setLeaveActionModal(null)}
                className="rounded-xl border border-[#E2E8F0] px-4 py-2 text-[12.5px] font-semibold text-[#334155]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={leaveActionBusy}
                className={`rounded-xl px-4 py-2 text-[12.5px] font-semibold text-white ${
                  leaveActionModal.mode === 'APPROVE' ? 'bg-[#047857]' : 'bg-[#DC2626]'
                }`}
              >
                {leaveActionBusy
                  ? 'Saving...'
                  : leaveActionModal.mode === 'APPROVE'
                    ? 'Confirm Approval'
                    : 'Confirm Rejection'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Temporary Password Modal */}
      {tempPasswordModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setTempPasswordModal(null)}
            className="fixed inset-0 bg-[#0F172A]/40 backdrop-blur-[2px]"
          />
          <div className="relative z-10 w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xl">
            <h3 className="text-[16px] font-bold text-[#0F172A]">Temporary Password Generated</h3>
            <p className="mt-1 text-[12.5px] text-[#64748B]">
              Share this temporary password securely. The employee will be required to set a new
              password on next login.
            </p>
            <div className="mt-4 flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <span className="font-mono text-[14px] font-bold text-[#1D4ED8]">
                {tempPasswordModal}
              </span>
              <button
                type="button"
                onClick={() => handleCopy(tempPasswordModal, 'tempPw')}
                className="rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1 text-[12px] font-semibold"
              >
                {copiedKey === 'tempPw' ? 'Copied' : 'Copy'}
              </button>
            </div>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setTempPasswordModal(null)}
                className="rounded-xl bg-[#0F172A] px-4 py-2 text-[12.5px] font-semibold text-white"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Receipt Viewer Modal */}
      {selectedReceipt && (
        <ReceiptViewerModal
          receipt={selectedReceipt}
          role="admin"
          onClose={() => setSelectedReceipt(null)}
        />
      )}

      {/* Enlarged Profile Photo Preview Modal */}
      {photoPreviewOpen && employee?.profilePhotoUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setPhotoPreviewOpen(false)}
            className="fixed inset-0 bg-[#0F172A]/60 backdrop-blur-[2px]"
          />
          <div className="relative z-10 w-full max-w-lg rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="text-[15px] font-bold text-[#0F172A]">{employee.fullName}</h3>
                <p className="text-[12px] text-[#64748B]">{employee.employeeCode} · Profile Photo</p>
              </div>
              <button
                type="button"
                onClick={() => setPhotoPreviewOpen(false)}
                className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9]"
                aria-label="Close preview"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]">
              <img
                src={employee.profilePhotoUrl}
                alt={employee.fullName}
                className="mx-auto max-h-[65vh] w-auto object-contain"
              />
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPhotoPreviewOpen(false)}
                className="rounded-xl border border-[#E2E8F0] px-4 py-2 text-[12.5px] font-semibold text-[#334155]"
              >
                Close
              </button>
              <a
                href={`/api/admin/employees/${employeeId}/photo?download=true`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D4ED8] px-4 py-2 text-[12.5px] font-semibold text-white hover:bg-[#1E40AF]"
              >
                <Download className="h-4 w-4" />
                Download Profile Photo
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
