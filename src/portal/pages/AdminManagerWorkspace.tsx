import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  ArrowRightLeft,
  Briefcase,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  KeyRound,
  LayoutDashboard,
  Loader2,
  Lock,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Shield,
  Trash2,
  Unlock,
  User,
  UserCheck,
  UserPlus,
  Users,
  UserX,
  Eye,
  EyeOff,
  X,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { AccountRemovalModal, AccountTarget } from '../components/AccountRemovalModal';
import { PortalFooter } from '../components/PortalFooter';
import { useRealtimeSync } from '../hooks/useRealtimeSync';

type ManagerWorkspaceSection =
  | 'overview'
  | 'personal'
  | 'employment'
  | 'assigned_employees'
  | 'approval_history'
  | 'team_management'
  | 'security';

const SIDEBAR_ITEMS: Array<{
  id: ManagerWorkspaceSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'personal', label: 'Personal Details', icon: User },
  { id: 'employment', label: 'Employment Details', icon: Briefcase },
  { id: 'assigned_employees', label: 'Assigned Employees', icon: Users },
  { id: 'approval_history', label: 'Work Log & Approval History', icon: Clock },
  { id: 'team_management', label: 'Team Management', icon: ArrowRightLeft },
  { id: 'security', label: 'Account & Security', icon: Shield },
];

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    ADMIN_APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    MANAGER_APPROVED: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
    PENDING_MANAGER_APPROVAL: 'bg-amber-50 text-amber-800 border-amber-200',
    PENDING_ADMIN_APPROVAL: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
    PENDING_VERIFICATION: 'bg-amber-50 text-amber-800 border-amber-200',
    PENDING_ADMIN_ACTIVATION: 'bg-amber-50 text-amber-800 border-amber-200',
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

function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function AdminManagerWorkspace() {
  const { managerId } = useParams<{ managerId: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const rawSection = searchParams.get('section') as ManagerWorkspaceSection | null;
  const activeSection: ManagerWorkspaceSection = SIDEBAR_ITEMS.some((i) => i.id === rawSection)
    ? (rawSection as ManagerWorkspaceSection)
    : 'overview';

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const setSection = (sec: ManagerWorkspaceSection) => {
    setSearchParams({ section: sec }, { replace: true });
    setMobileOpen(false);
  };

  const [manager, setManager] = useState<any>(null);
  const [allManagers, setAllManagers] = useState<any[]>([]);
  const [allEmployees, setAllEmployees] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [bannerMsg, setBannerMsg] = useState('');
  const [bannerErr, setBannerErr] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Personal & Employment forms
  const [personalForm, setPersonalForm] = useState({
    fullName: '',
    email: '',
    phoneNumber: '',
  });
  const [savingPersonal, setSavingPersonal] = useState(false);

  const [employmentForm, setEmploymentForm] = useState({
    department: '',
    designation: '',
    dateOfJoining: '',
    accountStatus: 'ACTIVE',
  });
  const [savingEmployment, setSavingEmployment] = useState(false);

  // Assigned Employees / Assign & Individual Transfer
  const [assignEmpId, setAssignEmpId] = useState('');
  const [assignTransferPending, setAssignTransferPending] = useState(true);
  const [assignBusy, setAssignBusy] = useState(false);

  const [transferEmpTarget, setTransferEmpTarget] = useState<{
    id: string;
    fullName: string;
    employeeCode: string;
  } | null>(null);
  const [transferEmpToMgrId, setTransferEmpToMgrId] = useState('');
  const [transferEmpPending, setTransferEmpPending] = useState(true);
  const [transferEmpBusy, setTransferEmpBusy] = useState(false);

  // Full Team Transfer
  const [teamTargetMgrId, setTeamTargetMgrId] = useState('');
  const [teamTransferConfirmed, setTeamTransferConfirmed] = useState(false);
  const [teamTransferBusy, setTeamTransferBusy] = useState(false);

  // Approval History filters
  const [approvalFilter, setApprovalFilter] = useState('ALL');
  const [approvalSearch, setApprovalSearch] = useState('');

  // Security & Password
  const [securityBusy, setSecurityBusy] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [removalTarget, setRemovalTarget] = useState<AccountTarget | null>(null);

  const syncFormsFromManager = useCallback((mgr: any) => {
    setPersonalForm({
      fullName: mgr.fullName || '',
      email: mgr.email || '',
      phoneNumber: mgr.phoneNumber || '',
    });
    setEmploymentForm({
      department: mgr.department || '',
      designation: mgr.designation || '',
      dateOfJoining: mgr.dateOfJoining || '',
      accountStatus: mgr.accountStatus || 'ACTIVE',
    });
  }, []);

  const loadWorkspaceData = useCallback(
    async (silent = false) => {
      if (!managerId) return;
      if (!silent) setLoading(true);
      else setRefreshing(true);
      try {
        const [mgrRes, allMgrsRes, allEmpsRes] = await Promise.all([
          apiRequest<{ manager: any }>(`/api/admin/managers/${managerId}`),
          apiRequest<{ managers: any[] }>('/api/admin/managers'),
          apiRequest<{ employees: any[] }>('/api/admin/employees'),
        ]);
        setManager(mgrRes.manager);
        syncFormsFromManager(mgrRes.manager);
        setAllManagers(allMgrsRes.managers || []);
        setAllEmployees(allEmpsRes.employees || []);
      } catch (err: any) {
        setBannerErr(err.message || 'Unable to load manager workspace.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [managerId, syncFormsFromManager]
  );

  useEffect(() => {
    loadWorkspaceData(false);
  }, [loadWorkspaceData]);

  useRealtimeSync(Boolean(managerId), () => {
    loadWorkspaceData(true);
  });

  const copyValue = (key: string, val: string) => {
    if (!val) return;
    navigator.clipboard.writeText(val);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  const otherActiveManagers = useMemo(
    () =>
      allManagers.filter(
        (m) => m.id !== managerId && m.accountStatus === 'ACTIVE'
      ),
    [allManagers, managerId]
  );

  const assignableEmployees = useMemo(
    () =>
      allEmployees.filter(
        (e) =>
          e.reportingManagerId !== managerId &&
          e.accountStatus !== 'ARCHIVED'
      ),
    [allEmployees, managerId]
  );

  const filteredApprovals = useMemo(() => {
    const list: any[] = manager?.approvalHistory || [];
    return list.filter((item) => {
      if (approvalFilter !== 'ALL' && item.approvalStatus !== approvalFilter) {
        return false;
      }
      if (approvalSearch.trim()) {
        const q = approvalSearch.trim().toLowerCase();
        const hay = `${item.employeeName} ${item.employeeCode} ${item.projectName} ${item.workDescription}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [manager?.approvalHistory, approvalFilter, approvalSearch]);

  const handleSavePersonal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!managerId) return;
    setBannerErr('');
    setBannerMsg('');
    setSavingPersonal(true);
    try {
      const res = await apiRequest<{ message: string }>(`/api/admin/managers/${managerId}`, {
        method: 'PUT',
        body: {
          fullName: personalForm.fullName,
          email: personalForm.email,
          phoneNumber: personalForm.phoneNumber,
        },
      });
      setBannerMsg(res.message || 'Personal details updated.');
      await loadWorkspaceData(true);
    } catch (err: any) {
      setBannerErr(err.message || 'Unable to update personal details.');
    } finally {
      setSavingPersonal(false);
    }
  };

  const handleSaveEmployment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!managerId) return;
    setBannerErr('');
    setBannerMsg('');
    setSavingEmployment(true);
    try {
      const res = await apiRequest<{ message: string }>(`/api/admin/managers/${managerId}`, {
        method: 'PUT',
        body: {
          department: employmentForm.department,
          designation: employmentForm.designation,
          dateOfJoining: employmentForm.dateOfJoining,
          accountStatus: employmentForm.accountStatus,
        },
      });
      setBannerMsg(res.message || 'Employment details updated.');
      await loadWorkspaceData(true);
    } catch (err: any) {
      setBannerErr(err.message || 'Unable to update employment details.');
    } finally {
      setSavingEmployment(false);
    }
  };

  const handleAssignEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!managerId || !assignEmpId) return;
    setBannerErr('');
    setBannerMsg('');
    setAssignBusy(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/admin/assign-manager', {
        method: 'POST',
        body: {
          employeeId: assignEmpId,
          managerId,
          transferPendingApprovals: assignTransferPending,
        },
      });
      setBannerMsg(res.message || 'Employee assigned to manager.');
      setAssignEmpId('');
      await loadWorkspaceData(true);
    } catch (err: any) {
      setBannerErr(err.message || 'Unable to assign employee.');
    } finally {
      setAssignBusy(false);
    }
  };

  const handleTransferSingleEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferEmpTarget || !transferEmpToMgrId) return;
    setBannerErr('');
    setBannerMsg('');
    setTransferEmpBusy(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/admin/assign-manager', {
        method: 'POST',
        body: {
          employeeId: transferEmpTarget.id,
          managerId: transferEmpToMgrId,
          transferPendingApprovals: transferEmpPending,
        },
      });
      setBannerMsg(
        res.message || `${transferEmpTarget.fullName} transferred to the selected manager.`
      );
      setTransferEmpTarget(null);
      setTransferEmpToMgrId('');
      await loadWorkspaceData(true);
    } catch (err: any) {
      setBannerErr(err.message || 'Unable to transfer employee.');
    } finally {
      setTransferEmpBusy(false);
    }
  };

  const handleTransferEntireTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!managerId || !teamTargetMgrId || !teamTransferConfirmed) return;
    setBannerErr('');
    setBannerMsg('');
    setTeamTransferBusy(true);
    try {
      const res = await apiRequest<{ message: string }>(
        `/api/admin/managers/${managerId}/transfer`,
        {
          method: 'POST',
          body: { targetManagerId: teamTargetMgrId },
        }
      );
      setBannerMsg(res.message || 'Entire team transferred successfully.');
      setTeamTargetMgrId('');
      setTeamTransferConfirmed(false);
      await loadWorkspaceData(true);
    } catch (err: any) {
      setBannerErr(err.message || 'Unable to transfer team.');
    } finally {
      setTeamTransferBusy(false);
    }
  };

  const handleActivateManager = async () => {
    if (!managerId) return;
    setBannerErr('');
    setBannerMsg('');
    setSecurityBusy(true);
    try {
      const res = await apiRequest<{ message: string }>(
        `/api/admin/managers/${managerId}/activate`,
        { method: 'POST', body: {} }
      );
      setBannerMsg(res.message || 'Manager account activated.');
      await loadWorkspaceData(true);
    } catch (err: any) {
      setBannerErr(err.message || 'Unable to activate manager account.');
    } finally {
      setSecurityBusy(false);
    }
  };

  const openManagerLifecycleModal = (action: 'deactivate' | 'delete') => {
    if (!manager) return;
    setRemovalTarget({
      type: 'manager',
      action,
      id: manager.id,
      fullName: manager.fullName,
      code: manager.managerCode,
      assignedEmployees: manager.assignedEmployees || [],
      pendingApprovalsCount: manager.stats?.pendingApprovalCount || 0,
    });
  };

  const handleUnlockAccount = async () => {
    if (!managerId) return;
    setBannerErr('');
    setBannerMsg('');
    setSecurityBusy(true);
    try {
      const res = await apiRequest<{ message: string }>(
        `/api/admin/managers/${managerId}/unlock`,
        { method: 'POST', body: {} }
      );
      setBannerMsg(res.message || 'Manager account unlocked.');
      await loadWorkspaceData(true);
    } catch (err: any) {
      setBannerErr(err.message || 'Unable to unlock manager account.');
    } finally {
      setSecurityBusy(false);
    }
  };

  const generateStrongPassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%';
    let generated = '';
    for (let i = 0; i < 12; i += 1) {
      generated += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setNewPassword(generated);
    setConfirmPassword(generated);
    setShowPassword(true);
  };

  const handleSaveCustomPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!managerId) return;
    if (newPassword.length < 8) {
      setBannerErr('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setBannerErr('New password and confirmation do not match.');
      return;
    }
    setBannerErr('');
    setBannerMsg('');
    setSavingPassword(true);
    try {
      const res = await apiRequest<{ message: string }>(
        `/api/admin/managers/${managerId}/password`,
        {
          method: 'POST',
          body: { newPassword, confirmNewPassword: confirmPassword },
        }
      );
      setBannerMsg(res.message || 'Manager password updated.');
      setNewPassword('');
      setConfirmPassword('');
      await loadWorkspaceData(true);
    } catch (err: any) {
      setBannerErr(err.message || 'Unable to update manager password.');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleResetPasswordToEmail = async () => {
    if (!managerId) return;
    setBannerErr('');
    setBannerMsg('');
    setSavingPassword(true);
    try {
      const res = await apiRequest<{ message: string }>(
        `/api/admin/managers/${managerId}/reset-password`,
        { method: 'POST', body: {} }
      );
      setBannerMsg(res.message || 'Manager password reset to registered email.');
      await loadWorkspaceData(true);
    } catch (err: any) {
      setBannerErr(err.message || 'Unable to reset manager password.');
    } finally {
      setSavingPassword(false);
    }
  };

  const initials = (manager?.fullName || 'M')
    .split(/\s+/)
    .slice(0, 2)
    .map((s: string) => s.charAt(0).toUpperCase())
    .join('');

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#FFFFFF] border-r border-[#E2E8F0]">
      <div className="p-4 border-b border-[#E2E8F0]">
        <button
          type="button"
          onClick={() => navigate('/admin/dashboard?tab=managers')}
          className="mb-3 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#DBEAFE] bg-[#EFF6FF] px-3 py-2 text-[12.5px] font-semibold text-[#1D4ED8] transition-colors hover:bg-[#DBEAFE]/70"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Manager Management
        </button>

        <div className="flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#DBEAFE] to-[#E0F2FE] text-[14px] font-bold text-[#1E3A8A] border border-[#BFDBFE]">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13.5px] font-bold text-[#0F172A]">
              {manager?.fullName || 'Loading...'}
            </p>
            <p className="truncate text-[11px] font-mono font-semibold text-[#1D4ED8]">
              {manager?.managerCode || '—'}
            </p>
            <div className="mt-1">
              {manager?.accountStatus ? <StatusBadge status={manager.accountStatus} /> : null}
            </div>
          </div>
        </div>
      </div>

      <nav
        aria-label="Manager workspace navigation"
        className="flex-1 overflow-y-auto overscroll-contain px-2.5 py-2.5 space-y-0.5"
      >
        {SIDEBAR_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`relative flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 sm:py-1.5 min-h-[38px] sm:min-h-[36px] text-left text-[13px] font-medium transition-all duration-200 ${
                isActive
                  ? 'bg-[#EFF6FF] text-[#1D4ED8] font-semibold border border-[#BFDBFE]/80 shadow-[0_1px_2px_rgba(29,78,216,0.06)]'
                  : 'text-[#475569] border border-transparent hover:bg-[#F8FAFC] hover:text-[#0F172A]'
              }`}
            >
              <span
                className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg transition-colors duration-200 ${
                  isActive ? 'bg-[#DBEAFE]/70 text-[#1D4ED8]' : 'text-[#64748B]'
                }`}
              >
                <Icon className="h-4 w-4" />
              </span>
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="border-t border-[#E2E8F0] p-3 text-[11px] text-[#64748B]">
        <p className="truncate font-medium text-[#0F172A]">{manager?.designation || 'Manager'}</p>
        <p className="truncate">{manager?.department || '—'}</p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-[#0F172A]">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-300 ease-out overflow-hidden ${
          sidebarCollapsed ? 'w-0' : 'w-64'
        }`}
      >
        <div className="fixed inset-y-0 left-0 z-30 w-64">{!sidebarCollapsed && sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 bg-[#0F172A]/40 backdrop-blur-[2px]"
            />
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 320 }}
              className="relative z-10 w-[78vw] max-w-[300px] h-full bg-white shadow-2xl"
            >
              {sidebarContent}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-[100dvh] overflow-hidden">
        {/* Top Header */}
        <header className="shrink-0 z-20 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-md px-4 sm:px-6 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]"
                aria-label="Open manager navigation"
              >
                <Menu className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setSidebarCollapsed((c) => !c)}
                className="hidden lg:inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]"
                title={sidebarCollapsed ? 'Open Sidebar' : 'Close Sidebar'}
                aria-label={sidebarCollapsed ? 'Open Sidebar' : 'Close Sidebar'}
              >
                {sidebarCollapsed ? (
                  <PanelLeftOpen className="h-4 w-4" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" />
                )}
              </button>

              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="truncate font-heading text-base sm:text-lg font-bold text-[#0F172A]">
                    {manager?.fullName ? `${manager.fullName} — Manager Workspace` : 'Manager Workspace'}
                  </h1>
                  {manager?.managerCode && (
                    <span className="hidden sm:inline-flex rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] px-2 py-0.5 text-[11px] font-mono font-semibold text-[#1D4ED8]">
                      {manager.managerCode}
                    </span>
                  )}
                </div>
                <p className="text-[11.5px] text-[#64748B] truncate">
                  {SIDEBAR_ITEMS.find((i) => i.id === activeSection)?.label || 'Overview'} · Admin
                  Governance Portal
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => loadWorkspaceData(true)}
                disabled={refreshing}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#0F172A] disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Refresh</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/admin/dashboard?tab=managers')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DBEAFE] bg-[#EFF6FF] hover:bg-[#DBEAFE]/70 px-3 py-1.5 text-xs font-semibold text-[#1D4ED8]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Manager List</span>
              </button>
            </div>
          </div>
        </header>

        {/* Main Body */}
        <main className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden">
          <div className="p-4 sm:p-6 max-w-6xl w-full mx-auto space-y-5">
          {bannerMsg && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
              <span className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                {bannerMsg}
              </span>
              <button
                type="button"
                onClick={() => setBannerMsg('')}
                className="text-emerald-700 hover:text-emerald-900"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {bannerErr && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
              <span className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
                {bannerErr}
              </span>
              <button
                type="button"
                onClick={() => setBannerErr('')}
                className="text-red-600 hover:text-red-900"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {loading ? (
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-12 text-center text-xs text-[#64748B]">
              <Loader2 className="h-6 w-6 animate-spin text-[#1D4ED8] mx-auto mb-2" />
              Loading manager workspace...
            </div>
          ) : !manager ? (
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-10 text-center space-y-3">
              <p className="text-sm font-semibold text-[#0F172A]">Manager record not found</p>
              <p className="text-xs text-[#64748B]">
                The manager profile may have been archived or does not exist.
              </p>
              <button
                type="button"
                onClick={() => navigate('/admin/dashboard?tab=managers')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Manager Management
              </button>
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={activeSection}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16 }}
                className="space-y-5"
              >
                {/* SECTION 1: OVERVIEW */}
                {activeSection === 'overview' && (
                  <div className="space-y-5">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                      <div className="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF] p-4">
                        <p className="text-[11.5px] font-semibold text-[#1E40AF]">Assigned Team</p>
                        <p className="mt-1 text-2xl font-bold text-[#1D4ED8]">
                          {manager.stats?.totalAssigned ?? manager.assignedEmployees?.length ?? 0}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#1E40AF]">
                          {manager.stats?.activeAssigned ?? 0} active employee(s)
                        </p>
                      </div>

                      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
                        <p className="text-[11.5px] font-semibold text-[#64748B]">
                          Pending Approvals
                        </p>
                        <p className="mt-1 text-2xl font-bold text-[#B45309]">
                          {manager.stats?.pendingApprovalCount ?? 0}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#64748B]">
                          Awaiting manager review
                        </p>
                      </div>

                      <div className="rounded-2xl border border-[#BBF7D0] bg-[#ECFDF5] p-4">
                        <p className="text-[11.5px] font-semibold text-[#047857]">
                          Reviewed Work Logs
                        </p>
                        <p className="mt-1 text-2xl font-bold text-[#065F46]">
                          {(manager.stats?.approvedCount ?? 0) + (manager.stats?.rejectedCount ?? 0)}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#047857]">
                          {manager.stats?.approvedCount ?? 0} approved ·{' '}
                          {manager.stats?.rejectedCount ?? 0} rejected
                        </p>
                      </div>

                      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
                        <p className="text-[11.5px] font-semibold text-[#64748B]">
                          Account &amp; Security
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2">
                          <StatusBadge status={manager.accountStatus} />
                          <span
                            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10.5px] font-semibold ${
                              manager.isLocked
                                ? 'bg-red-50 text-red-700 border-red-200'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            }`}
                          >
                            {manager.isLocked ? 'Locked' : 'Unlocked'}
                          </span>
                        </div>
                        <p className="mt-1.5 text-[11px] text-[#64748B]">
                          Failed attempts: {manager.failedLoginAttempts ?? 0} / 5
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
                        <div className="flex items-center justify-between">
                          <h2 className="font-heading text-sm font-bold text-[#0F172A]">
                            Manager Summary
                          </h2>
                          <button
                            type="button"
                            onClick={() => setSection('personal')}
                            className="text-xs font-semibold text-[#1D4ED8] hover:underline"
                          >
                            Edit Profile
                          </button>
                        </div>
                        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                          <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
                            <dt className="text-[11px] text-[#64748B]">Full Name</dt>
                            <dd className="mt-0.5 font-semibold text-[#0F172A]">
                              {manager.fullName}
                            </dd>
                          </div>
                          <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
                            <dt className="text-[11px] text-[#64748B]">Manager ID</dt>
                            <dd className="mt-0.5 font-mono font-semibold text-[#1D4ED8]">
                              {manager.managerCode}
                            </dd>
                          </div>
                          <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
                            <dt className="text-[11px] text-[#64748B]">Email Address</dt>
                            <dd className="mt-0.5 font-medium text-[#0F172A] truncate">
                              {manager.email}
                            </dd>
                          </div>
                          <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
                            <dt className="text-[11px] text-[#64748B]">Phone Number</dt>
                            <dd className="mt-0.5 font-medium text-[#0F172A]">
                              {manager.phoneNumber || '—'}
                            </dd>
                          </div>
                          <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
                            <dt className="text-[11px] text-[#64748B]">Department</dt>
                            <dd className="mt-0.5 font-medium text-[#0F172A]">
                              {manager.department}
                            </dd>
                          </div>
                          <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
                            <dt className="text-[11px] text-[#64748B]">Designation &amp; Joined</dt>
                            <dd className="mt-0.5 font-medium text-[#0F172A]">
                              {manager.designation} · {manager.dateOfJoining || '—'}
                            </dd>
                          </div>
                        </dl>
                      </div>

                      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
                        <div className="flex items-center justify-between">
                          <h2 className="font-heading text-sm font-bold text-[#0F172A]">
                            Assigned Team Snapshot
                          </h2>
                          <button
                            type="button"
                            onClick={() => setSection('assigned_employees')}
                            className="text-xs font-semibold text-[#1D4ED8] hover:underline"
                          >
                            Manage Team
                          </button>
                        </div>
                        {manager.assignedEmployees?.length > 0 ? (
                          <div className="divide-y divide-[#F1F5F9]">
                            {manager.assignedEmployees.slice(0, 5).map((emp: any) => (
                              <div
                                key={emp.id}
                                className="py-2.5 flex items-center justify-between gap-3 text-xs"
                              >
                                <div className="min-w-0">
                                  <button
                                    type="button"
                                    onClick={() => navigate(`/admin/employees/${emp.id}`)}
                                    className="font-semibold text-[#0F172A] hover:text-[#1D4ED8] truncate block text-left"
                                  >
                                    {emp.fullName}
                                  </button>
                                  <p className="text-[11px] text-[#64748B] truncate">
                                    {emp.employeeCode} · {emp.designation || emp.department || 'Employee'}
                                  </p>
                                </div>
                                <StatusBadge status={emp.accountStatus} />
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-6 text-center text-xs text-[#64748B]">
                            No employees currently assigned to this manager.
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* SECTION 2: PERSONAL DETAILS */}
                {activeSection === 'personal' && (
                  <form
                    onSubmit={handleSavePersonal}
                    className="rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-6 space-y-5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F5F9] pb-4">
                      <div>
                        <h2 className="font-heading text-base font-bold text-[#0F172A]">
                          Personal Details
                        </h2>
                        <p className="text-[11.5px] text-[#64748B]">
                          Update the manager&apos;s identity and contact details. Changing the email
                          updates their login email and invalidates active sessions.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyValue('mgrCode', manager.managerCode)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 font-mono text-[11px] font-semibold text-[#1D4ED8]"
                      >
                        {copiedKey === 'mgrCode' ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        {manager.managerCode}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[11.5px] font-semibold text-[#334155] mb-1">
                          Full Name
                        </label>
                        <input
                          required
                          value={personalForm.fullName}
                          onChange={(e) =>
                            setPersonalForm({ ...personalForm, fullName: e.target.value })
                          }
                          className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-xs focus:border-[#1D4ED8] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11.5px] font-semibold text-[#334155] mb-1">
                          Registered Email Address
                        </label>
                        <input
                          type="email"
                          required
                          value={personalForm.email}
                          onChange={(e) =>
                            setPersonalForm({ ...personalForm, email: e.target.value })
                          }
                          className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-xs focus:border-[#1D4ED8] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11.5px] font-semibold text-[#334155] mb-1">
                          Phone Number
                        </label>
                        <input
                          value={personalForm.phoneNumber}
                          onChange={(e) =>
                            setPersonalForm({ ...personalForm, phoneNumber: e.target.value })
                          }
                          className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-xs focus:border-[#1D4ED8] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11.5px] font-semibold text-[#334155] mb-1">
                          Manager ID
                        </label>
                        <input
                          readOnly
                          value={manager.managerCode || ''}
                          className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-xs font-mono text-[#64748B]"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end pt-2">
                      <button
                        type="submit"
                        disabled={savingPersonal}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-60"
                      >
                        {savingPersonal && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        <span>{savingPersonal ? 'Saving...' : 'Save Personal Details'}</span>
                      </button>
                    </div>
                  </form>
                )}

                {/* SECTION 3: EMPLOYMENT DETAILS */}
                {activeSection === 'employment' && (
                  <form
                    onSubmit={handleSaveEmployment}
                    className="rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-6 space-y-5 text-xs"
                  >
                    <div className="border-b border-[#F1F5F9] pb-4">
                      <h2 className="font-heading text-base font-bold text-[#0F172A]">
                        Employment Details
                      </h2>
                      <p className="text-[11.5px] text-[#64748B]">
                        Manage department, designation, joining date, and employment account status.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[11.5px] font-semibold text-[#334155] mb-1">
                          Department
                        </label>
                        <input
                          required
                          value={employmentForm.department}
                          onChange={(e) =>
                            setEmploymentForm({ ...employmentForm, department: e.target.value })
                          }
                          className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-xs focus:border-[#1D4ED8] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11.5px] font-semibold text-[#334155] mb-1">
                          Designation / Role
                        </label>
                        <input
                          required
                          value={employmentForm.designation}
                          onChange={(e) =>
                            setEmploymentForm({ ...employmentForm, designation: e.target.value })
                          }
                          className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-xs focus:border-[#1D4ED8] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11.5px] font-semibold text-[#334155] mb-1">
                          Date of Joining
                        </label>
                        <input
                          type="date"
                          value={employmentForm.dateOfJoining}
                          onChange={(e) =>
                            setEmploymentForm({
                              ...employmentForm,
                              dateOfJoining: e.target.value,
                            })
                          }
                          className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-xs focus:border-[#1D4ED8] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11.5px] font-semibold text-[#334155] mb-1">
                          Account Status
                        </label>
                        <select
                          value={employmentForm.accountStatus}
                          onChange={(e) =>
                            setEmploymentForm({
                              ...employmentForm,
                              accountStatus: e.target.value,
                            })
                          }
                          className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-xs focus:border-[#1D4ED8] focus:outline-none"
                        >
                          <option value="ACTIVE">ACTIVE</option>
                          <option value="INACTIVE">INACTIVE</option>
                          <option value="SUSPENDED">SUSPENDED</option>
                        </select>
                      </div>
                    </div>

                    {(manager.assignedEmployees?.length > 0 ||
                      (manager.stats?.pendingApprovalCount ?? 0) > 0) && (
                      <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-3 text-[11.5px] text-[#1E40AF]">
                        Note: This manager currently has{' '}
                        <strong>{manager.assignedEmployees?.length || 0}</strong> assigned
                        employee(s) and{' '}
                        <strong>{manager.stats?.pendingApprovalCount ?? 0}</strong> pending
                        approval(s). Transfer their team first before deactivating or suspending the
                        account.
                      </div>
                    )}

                    <div className="flex justify-end pt-2">
                      <button
                        type="submit"
                        disabled={savingEmployment}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-60"
                      >
                        {savingEmployment && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        <span>{savingEmployment ? 'Saving...' : 'Save Employment Details'}</span>
                      </button>
                    </div>
                  </form>
                )}

                {/* SECTION 4: ASSIGNED EMPLOYEES */}
                {activeSection === 'assigned_employees' && (
                  <div className="space-y-5 text-xs">
                    {/* Assign Employee Card */}
                    <form
                      onSubmit={handleAssignEmployee}
                      className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4"
                    >
                      <div className="flex items-center gap-2">
                        <UserPlus className="h-4 w-4 text-[#1D4ED8]" />
                        <h2 className="font-heading text-sm font-bold text-[#0F172A]">
                          Assign Employee to {manager.fullName}
                        </h2>
                      </div>
                      <div className="flex flex-wrap items-center gap-3">
                        <select
                          value={assignEmpId}
                          onChange={(e) => setAssignEmpId(e.target.value)}
                          className="flex-1 min-w-[240px] rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs focus:border-[#1D4ED8] focus:outline-none"
                        >
                          <option value="">Select Employee to Assign</option>
                          {assignableEmployees.map((emp) => (
                            <option key={emp.id} value={emp.id}>
                              {emp.fullName} ({emp.employeeCode})
                              {emp.reportingManagerName
                                ? ` · Current: ${emp.reportingManagerName}`
                                : ' · Unassigned'}
                            </option>
                          ))}
                        </select>
                        <label className="inline-flex items-center gap-2 text-xs text-[#475569]">
                          <input
                            type="checkbox"
                            checked={assignTransferPending}
                            onChange={(e) => setAssignTransferPending(e.target.checked)}
                            className="rounded border-[#CBD5E1] text-[#1D4ED8]"
                          />
                          <span>Transfer pending work log approvals</span>
                        </label>
                        <button
                          type="submit"
                          disabled={!assignEmpId || assignBusy}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] px-4 py-2 font-semibold text-white disabled:opacity-50"
                        >
                          {assignBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                          Assign Employee
                        </button>
                      </div>
                    </form>

                    {/* Assigned Employees List */}
                    <div className="rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden">
                      <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
                        <div>
                          <h2 className="font-heading text-sm font-bold text-[#0F172A]">
                            Assigned Employees ({manager.assignedEmployees?.length || 0})
                          </h2>
                          <p className="text-[11px] text-[#64748B]">
                            Employees reporting to {manager.fullName}. Transferring requires
                            selecting a receiving active manager so employees are never left
                            unassigned.
                          </p>
                        </div>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                            <tr>
                              <th className="py-3 px-4 font-semibold">Employee</th>
                              <th className="py-3 px-4 font-semibold">Department &amp; Role</th>
                              <th className="py-3 px-4 font-semibold">Status</th>
                              <th className="py-3 px-4 font-semibold text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#F1F5F9]">
                            {manager.assignedEmployees?.length > 0 ? (
                              manager.assignedEmployees.map((emp: any) => (
                                <tr key={emp.id} className="hover:bg-[#F8FAFC]/80">
                                  <td className="py-3 px-4">
                                    <button
                                      type="button"
                                      onClick={() => navigate(`/admin/employees/${emp.id}`)}
                                      className="text-left hover:text-[#1D4ED8]"
                                    >
                                      <p className="font-bold text-[#0F172A]">{emp.fullName}</p>
                                      <p className="text-[11px] text-[#64748B]">
                                        {emp.employeeCode} · {emp.email}
                                      </p>
                                    </button>
                                  </td>
                                  <td className="py-3 px-4">
                                    <p className="text-[#0F172A]">{emp.designation || '—'}</p>
                                    <p className="text-[11px] text-[#64748B]">
                                      {emp.department || '—'}
                                    </p>
                                  </td>
                                  <td className="py-3 px-4">
                                    <StatusBadge status={emp.accountStatus} />
                                  </td>
                                  <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                                    <button
                                      type="button"
                                      onClick={() => navigate(`/admin/employees/${emp.id}`)}
                                      className="rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] px-2.5 py-1 font-semibold text-[#1D4ED8]"
                                    >
                                      View Employee
                                    </button>
                                    <button
                                      type="button"
                                      disabled={otherActiveManagers.length === 0}
                                      onClick={() => {
                                        setTransferEmpTarget({
                                          id: emp.id,
                                          fullName: emp.fullName,
                                          employeeCode: emp.employeeCode,
                                        });
                                        setTransferEmpToMgrId('');
                                        setTransferEmpPending(true);
                                      }}
                                      className="rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] px-2.5 py-1 font-semibold text-[#0F172A] disabled:opacity-50"
                                    >
                                      Transfer
                                    </button>
                                  </td>
                                </tr>
                              ))
                            ) : (
                              <tr>
                                <td colSpan={4} className="py-8 text-center text-[#64748B]">
                                  No employees assigned to this manager.
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Individual Employee Transfer Confirmation Card */}
                    {transferEmpTarget && (
                      <form
                        onSubmit={handleTransferSingleEmployee}
                        className="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF]/60 p-5 space-y-4"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <h3 className="font-heading text-sm font-bold text-[#0F172A]">
                              Confirm Employee Transfer: {transferEmpTarget.fullName} (
                              {transferEmpTarget.employeeCode})
                            </h3>
                            <p className="text-[11px] text-[#475569] mt-0.5">
                              Select the receiving active manager. This ensures the employee remains
                              continuously assigned without any reporting gap.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setTransferEmpTarget(null)}
                            className="text-[#64748B] hover:text-[#0F172A]"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                          <select
                            required
                            value={transferEmpToMgrId}
                            onChange={(e) => setTransferEmpToMgrId(e.target.value)}
                            className="flex-1 min-w-[240px] rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs"
                          >
                            <option value="">Select Receiving Active Manager</option>
                            {otherActiveManagers.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.fullName} ({m.managerCode}) · {m.department}
                              </option>
                            ))}
                          </select>
                          <label className="inline-flex items-center gap-2 text-xs text-[#334155]">
                            <input
                              type="checkbox"
                              checked={transferEmpPending}
                              onChange={(e) => setTransferEmpPending(e.target.checked)}
                              className="rounded border-[#CBD5E1] text-[#1D4ED8]"
                            />
                            <span>Transfer pending work log approvals</span>
                          </label>
                          <button
                            type="submit"
                            disabled={!transferEmpToMgrId || transferEmpBusy}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] px-4 py-2 font-semibold text-white disabled:opacity-50"
                          >
                            {transferEmpBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                            Confirm Transfer
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                )}

                {/* SECTION 5: WORK LOG & APPROVAL HISTORY */}
                {activeSection === 'approval_history' && (
                  <div className="rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden text-xs">
                    <div className="p-5 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="font-heading text-sm font-bold text-[#0F172A]">
                          Work Log &amp; Approval History
                        </h2>
                        <p className="text-[11px] text-[#64748B]">
                          Complete history of employee work logs assigned to or reviewed by{' '}
                          {manager.fullName}.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={approvalSearch}
                          onChange={(e) => setApprovalSearch(e.target.value)}
                          placeholder="Search employee or project..."
                          className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs"
                        />
                        <select
                          value={approvalFilter}
                          onChange={(e) => setApprovalFilter(e.target.value)}
                          className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs"
                        >
                          <option value="ALL">All Statuses</option>
                          <option value="PENDING_MANAGER_APPROVAL">Pending Manager Approval</option>
                          <option value="MANAGER_APPROVED">Manager Approved</option>
                          <option value="ADMIN_APPROVED">Admin Approved</option>
                          <option value="MANAGER_REJECTED">Manager Rejected</option>
                          <option value="ADMIN_REJECTED">Admin Rejected</option>
                        </select>
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                          <tr>
                            <th className="py-3 px-4 font-semibold">Work Date</th>
                            <th className="py-3 px-4 font-semibold">Employee</th>
                            <th className="py-3 px-4 font-semibold">Work Summary</th>
                            <th className="py-3 px-4 font-semibold">Hours</th>
                            <th className="py-3 px-4 font-semibold">Status</th>
                            <th className="py-3 px-4 font-semibold">Manager Remarks</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F1F5F9]">
                          {filteredApprovals.length > 0 ? (
                            filteredApprovals.map((w: any) => (
                              <tr key={w.id} className="hover:bg-[#F8FAFC]/80">
                                <td className="py-3 px-4 whitespace-nowrap font-medium text-[#0F172A]">
                                  {w.workDate}
                                </td>
                                <td className="py-3 px-4">
                                  <p className="font-semibold text-[#0F172A]">{w.employeeName}</p>
                                  <p className="text-[11px] font-mono text-[#64748B]">
                                    {w.employeeCode}
                                  </p>
                                </td>
                                <td className="py-3 px-4 max-w-xs">
                                  {w.projectName && (
                                    <p className="font-semibold text-[#1D4ED8] truncate">
                                      {w.projectName}
                                    </p>
                                  )}
                                  <p className="text-[11px] text-[#475569] line-clamp-2">
                                    {w.workDescription || '—'}
                                  </p>
                                </td>
                                <td className="py-3 px-4 whitespace-nowrap font-semibold text-[#0F172A]">
                                  {w.hoursWorked} hrs
                                </td>
                                <td className="py-3 px-4 whitespace-nowrap">
                                  <StatusBadge status={w.approvalStatus} />
                                </td>
                                <td className="py-3 px-4 text-[11px] text-[#64748B] max-w-[200px]">
                                  {w.managerRemarks || '—'}
                                </td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td colSpan={6} className="py-8 text-center text-[#64748B]">
                                No work log approval records match the current filter.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* SECTION 6: TEAM MANAGEMENT */}
                {activeSection === 'team_management' && (
                  <div className="space-y-5 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
                        <p className="text-[11px] font-semibold text-[#64748B]">
                          Employees in Team
                        </p>
                        <p className="mt-1 text-2xl font-bold text-[#0F172A]">
                          {manager.assignedEmployees?.length || 0}
                        </p>
                      </div>
                      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
                        <p className="text-[11px] font-semibold text-[#64748B]">
                          Pending Work Log Approvals
                        </p>
                        <p className="mt-1 text-2xl font-bold text-[#B45309]">
                          {manager.stats?.pendingApprovalCount ?? 0}
                        </p>
                      </div>
                      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
                        <p className="text-[11px] font-semibold text-[#64748B]">
                          Available Receiving Managers
                        </p>
                        <p className="mt-1 text-2xl font-bold text-[#1D4ED8]">
                          {otherActiveManagers.length}
                        </p>
                      </div>
                    </div>

                    <form
                      onSubmit={handleTransferEntireTeam}
                      className="rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-6 space-y-4"
                    >
                      <div className="border-b border-[#F1F5F9] pb-4">
                        <h2 className="font-heading text-base font-bold text-[#0F172A]">
                          Transfer Entire Team
                        </h2>
                        <p className="text-[11.5px] text-[#64748B] mt-0.5">
                          Safely reassign all{' '}
                          <strong>{manager.assignedEmployees?.length || 0}</strong> employee(s) and{' '}
                          <strong>{manager.stats?.pendingApprovalCount ?? 0}</strong> pending
                          approval(s) from {manager.fullName} to another active manager.
                        </p>
                      </div>

                      {manager.assignedEmployees?.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-5 text-center text-[#64748B]">
                          This manager has no assigned employees to transfer.
                        </div>
                      ) : otherActiveManagers.length === 0 ? (
                        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
                          No other active managers are available to receive this team. Create or
                          activate another manager first.
                        </div>
                      ) : (
                        <>
                          <div>
                            <label className="block text-[11.5px] font-semibold text-[#334155] mb-1">
                              Receiving Active Manager
                            </label>
                            <select
                              required
                              value={teamTargetMgrId}
                              onChange={(e) => {
                                setTeamTargetMgrId(e.target.value);
                                setTeamTransferConfirmed(false);
                              }}
                              className="w-full max-w-md rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-xs focus:border-[#1D4ED8] focus:outline-none"
                            >
                              <option value="">Select Receiving Active Manager</option>
                              {otherActiveManagers.map((m) => (
                                <option key={m.id} value={m.id}>
                                  {m.fullName} ({m.managerCode}) · {m.department} (
                                  {m.assignedEmployees?.length || 0} employees)
                                </option>
                              ))}
                            </select>
                          </div>

                          {teamTargetMgrId && (
                            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-3 text-amber-950">
                              <p className="font-semibold">
                                Confirmation Required Before Team Transfer
                              </p>
                              <p className="text-[11.5px]">
                                All <strong>{manager.assignedEmployees?.length || 0}</strong>{' '}
                                assigned employee(s) and{' '}
                                <strong>{manager.stats?.pendingApprovalCount ?? 0}</strong> pending
                                work log approval(s) will immediately move to the selected manager,
                                and all affected employees will be notified.
                              </p>
                              <label className="flex items-center gap-2 font-medium cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={teamTransferConfirmed}
                                  onChange={(e) => setTeamTransferConfirmed(e.target.checked)}
                                  className="rounded border-amber-400 text-[#1D4ED8]"
                                />
                                <span>
                                  I confirm transferring the entire team to the selected manager.
                                </span>
                              </label>
                            </div>
                          )}

                          <div className="flex justify-end pt-1">
                            <button
                              type="submit"
                              disabled={
                                !teamTargetMgrId || !teamTransferConfirmed || teamTransferBusy
                              }
                              className="inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-50"
                            >
                              {teamTransferBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                              <span>Confirm Full Team Transfer</span>
                            </button>
                          </div>
                        </>
                      )}
                    </form>
                  </div>
                )}

                {/* SECTION 7: ACCOUNT & SECURITY */}
                {activeSection === 'security' && (
                  <div className="space-y-5 text-xs">
                    {/* Account Activation & Lockout */}
                    <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-6 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F5F9] pb-4">
                        <div>
                          <h2 className="font-heading text-base font-bold text-[#0F172A]">
                            Account Status &amp; Login Security
                          </h2>
                          <p className="text-[11.5px] text-[#64748B]">
                            Activate or deactivate portal access, inspect failed login attempts, or
                            clear temporary account lockouts.
                          </p>
                        </div>
                        <StatusBadge status={manager.accountStatus} />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                          <p className="text-[11px] text-[#64748B]">Lockout State</p>
                          <p
                            className={`mt-1 font-bold ${
                              manager.isLocked ? 'text-red-600' : 'text-emerald-700'
                            }`}
                          >
                            {manager.isLocked ? 'Temporarily Locked' : 'Unlocked'}
                          </p>
                        </div>
                        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                          <p className="text-[11px] text-[#64748B]">Failed Login Attempts</p>
                          <p className="mt-1 font-bold text-[#0F172A]">
                            {manager.failedLoginAttempts ?? 0} / 5
                          </p>
                        </div>
                        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                          <p className="text-[11px] text-[#64748B]">Account Created</p>
                          <p className="mt-1 font-semibold text-[#0F172A]">
                            {formatDateTime(manager.createdAt)}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 pt-1">
                        {manager.accountStatus === 'ACTIVE' ? (
                          <button
                            type="button"
                            disabled={securityBusy}
                            onClick={() => openManagerLifecycleModal('deactivate')}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 px-4 py-2 font-semibold text-amber-800 disabled:opacity-60"
                          >
                            <UserX className="h-3.5 w-3.5" />
                            Deactivate Manager Account
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={securityBusy}
                            onClick={handleActivateManager}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2 font-semibold text-white disabled:opacity-60"
                          >
                            <UserCheck className="h-3.5 w-3.5" />
                            Activate Manager Account
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={
                            securityBusy ||
                            (!manager.isLocked && (manager.failedLoginAttempts ?? 0) === 0)
                          }
                          onClick={handleUnlockAccount}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] hover:bg-[#DBEAFE]/70 px-4 py-2 font-semibold text-[#1D4ED8] disabled:opacity-50"
                        >
                          {manager.isLocked ? (
                            <Unlock className="h-3.5 w-3.5" />
                          ) : (
                            <Lock className="h-3.5 w-3.5" />
                          )}
                          Unlock Account &amp; Reset Attempts
                        </button>

                        <button
                          type="button"
                          disabled={securityBusy}
                          onClick={() => openManagerLifecycleModal('delete')}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#F5C2CC] bg-[#FFF5F7] hover:bg-[#FFE4E9] px-4 py-2 font-semibold text-[#BE123C] disabled:opacity-60"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Remove / Archive Manager
                        </button>
                      </div>
                    </div>

                    {/* Password Management */}
                    <form
                      onSubmit={handleSaveCustomPassword}
                      className="rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-6 space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F5F9] pb-4">
                        <div className="flex items-center gap-2">
                          <KeyRound className="h-4 w-4 text-[#1D4ED8]" />
                          <div>
                            <h3 className="font-heading text-sm font-bold text-[#0F172A]">
                              Password Management
                            </h3>
                            <p className="text-[11px] text-[#64748B]">
                              Only Administrators can set or reset manager passwords. Updating a
                              password invalidates all active manager sessions.
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={generateStrongPassword}
                          className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-1.5 text-[11px] font-semibold text-[#1D4ED8]"
                        >
                          Generate Strong Password
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-[11.5px] font-semibold text-[#334155] mb-1">
                            New Password
                          </label>
                          <div className="relative">
                            <input
                              type={showPassword ? 'text' : 'password'}
                              required
                              minLength={8}
                              value={newPassword}
                              onChange={(e) => setNewPassword(e.target.value)}
                              placeholder="Minimum 8 characters"
                              className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 pr-9 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => setShowPassword((s) => !s)}
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B]"
                            >
                              {showPassword ? (
                                <EyeOff className="h-4 w-4" />
                              ) : (
                                <Eye className="h-4 w-4" />
                              )}
                            </button>
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11.5px] font-semibold text-[#334155] mb-1">
                            Confirm New Password
                          </label>
                          <input
                            type={showPassword ? 'text' : 'password'}
                            required
                            minLength={8}
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            placeholder="Re-enter new password"
                            className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-xs"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        <button
                          type="button"
                          disabled={savingPassword}
                          onClick={handleResetPasswordToEmail}
                          className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-[#F1F5F9] px-4 py-2 font-semibold text-[#475569] disabled:opacity-50"
                        >
                          Reset Password to Registered Email (Local Dev)
                        </button>
                        <button
                          type="submit"
                          disabled={savingPassword}
                          className="inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] px-5 py-2.5 font-semibold text-white disabled:opacity-60"
                        >
                          {savingPassword && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                          Save New Password
                        </button>
                      </div>
                    </form>

                    {/* Account Activity & Audit History */}
                    <div className="rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden">
                      <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center gap-2">
                        <Activity className="h-4 w-4 text-[#1D4ED8]" />
                        <h3 className="font-heading text-sm font-bold text-[#0F172A]">
                          Recent Account Activity &amp; Audit History
                        </h3>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                            <tr>
                              <th className="py-2.5 px-4 font-semibold">Timestamp</th>
                              <th className="py-2.5 px-4 font-semibold">Action</th>
                              <th className="py-2.5 px-4 font-semibold">Performed By</th>
                              <th className="py-2.5 px-4 font-semibold">IP Address</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#F1F5F9]">
                            {manager.auditLogs?.length > 0 ? (
                              manager.auditLogs.map((log: any) => (
                                <tr key={log.id}>
                                  <td className="py-2.5 px-4 whitespace-nowrap text-[#475569]">
                                    {formatDateTime(log.createdAt)}
                                  </td>
                                  <td className="py-2.5 px-4 font-semibold text-[#0F172A]">
                                    {String(log.action).replace(/_/g, ' ')}
                                  </td>
                                  <td className="py-2.5 px-4 text-[#475569]">
                                    {log.actorEmail} ({log.actorRole})
                                  </td>
                                  <td className="py-2.5 px-4 font-mono text-[11px] text-[#64748B]">
                                    {log.ipAddress || '—'}
                                  </td>
                                </tr>
                              ))
                            ) : (
                              <tr>
                                <td colSpan={4} className="py-6 text-center text-[#64748B]">
                                  No audit activity recorded for this manager yet.
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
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

      <AccountRemovalModal
        target={removalTarget}
        activeManagers={allManagers}
        onClose={() => setRemovalTarget(null)}
        onSuccess={async (msg) => {
          if (removalTarget?.action === 'delete') {
            navigate('/admin/dashboard?tab=managers', { replace: true });
            return;
          }
          setBannerMsg(msg);
          await loadWorkspaceData(true);
        }}
      />
    </div>
  );
}
