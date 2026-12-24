import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  BarChart3,
  Bell,
  CheckCircle2,
  CheckSquare,
  Clock,
  Download,
  FileSpreadsheet,
  History,
  LayoutDashboard,
  Loader2,
  LogOut,
  RefreshCw,
  User,
  Users,
  XCircle,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { PortalLayout, type SidebarNavItem } from '../components/PortalLayout';
import { NotificationsPanel } from '../components/NotificationsPanel';
import { useRealtimeSync } from '../hooks/useRealtimeSync';
import { exportRowsToCsv, exportRowsToExcel } from '../utils/exportReports';
import type { WorkLogItem } from '../types';

function getCurrentMonthKolkata(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value;
  const m = parts.find((p) => p.type === 'month')?.value;
  return `${y}-${m}`;
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    ADMIN_APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    MANAGER_APPROVED: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
    PENDING_ADMIN_APPROVAL: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
    PENDING_APPROVAL: 'bg-amber-50 text-amber-800 border-amber-200',
    PENDING_MANAGER_APPROVAL: 'bg-amber-50 text-amber-800 border-amber-200',
    RETURNED_FOR_CORRECTION: 'bg-amber-50 text-amber-800 border-amber-200',
    REJECTED: 'bg-red-50 text-red-700 border-red-200',
    MANAGER_REJECTED: 'bg-red-50 text-red-700 border-red-200',
    ADMIN_REJECTED: 'bg-red-50 text-red-700 border-red-200',
    PAID: 'bg-emerald-50 text-emerald-700 border-emerald-200',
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

export function ManagerDashboard() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, refreshUser } = useAuth();
  const activeTab = searchParams.get('tab') || 'overview';
  const setTab = (tab: string) => setSearchParams({ tab });

  const [overview, setOverview] = useState<any>(null);
  const [team, setTeam] = useState<any[]>([]);
  const [workLogs, setWorkLogs] = useState<WorkLogItem[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  // Filters
  const [filterEmployee, setFilterEmployee] = useState('');
  const [filterMonth, setFilterMonth] = useState(getCurrentMonthKolkata());
  const [filterFrom, setFilterFrom] = useState('');
  const [filterTo, setFilterTo] = useState('');

  // Selection for bulk approve
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [actionMsg, setActionMsg] = useState('');
  const [actionErr, setActionErr] = useState('');
  const [busyAction, setBusyAction] = useState(false);

  // Reject or Return for Correction modal
  const [rejectTarget, setRejectTarget] = useState<WorkLogItem | null>(null);
  const [reviewActionMode, setReviewActionMode] = useState<'reject' | 'return'>('reject');
  const [rejectReason, setRejectReason] = useState('');

  // Manager profile
  const [mgrProfile, setMgrProfile] = useState<any>(null);
  const [mgrFullName, setMgrFullName] = useState('');
  const [mgrPhone, setMgrPhone] = useState('');
  const [savingMgr, setSavingMgr] = useState(false);

  // Reports
  const [reportData, setReportData] = useState<any>(null);
  const [reportFrom, setReportFrom] = useState('');
  const [reportTo, setReportTo] = useState('');

  const loadOverviewAndTeam = useCallback(async () => {
    try {
      const [ov, tm, pr] = await Promise.all([
        apiRequest<any>('/api/manager/overview'),
        apiRequest<{ employees: any[] }>('/api/manager/employees'),
        apiRequest<{ profile: any }>('/api/manager/profile'),
      ]);
      setOverview(ov);
      setTeam(tm.employees || []);
      setMgrProfile(pr.profile);
      setMgrFullName(pr.profile?.fullName || '');
      setMgrPhone(pr.profile?.phoneNumber || '');
    } catch (err: any) {
      setActionErr(err.message || 'Unable to load manager data.');
    }
  }, []);

  const loadLogsForTab = useCallback(async () => {
    setLoadingLogs(true);
    try {
      const qs = new URLSearchParams();
      if (activeTab === 'pending') qs.set('status', 'PENDING_MANAGER_APPROVAL');
      else if (activeTab === 'approved') qs.set('status', 'APPROVED_ALL');
      else if (activeTab === 'rejected') qs.set('status', 'REJECTED_ALL');

      if (filterEmployee) qs.set('employeeId', filterEmployee);
      if (filterFrom && filterTo) {
        qs.set('from', filterFrom);
        qs.set('to', filterTo);
      } else if (filterMonth && activeTab !== 'pending') {
        qs.set('month', filterMonth);
      }

      const res = await apiRequest<{ workLogs: WorkLogItem[] }>(
        `/api/manager/work-logs?${qs.toString()}`
      );
      setWorkLogs(res.workLogs || []);
      setSelectedIds([]);
    } catch {
      setWorkLogs([]);
    } finally {
      setLoadingLogs(false);
    }
  }, [activeTab, filterEmployee, filterMonth, filterFrom, filterTo]);

  const loadReports = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (reportFrom && reportTo) {
        qs.set('from', reportFrom);
        qs.set('to', reportTo);
      }
      const res = await apiRequest<any>(`/api/manager/reports?${qs.toString()}`);
      setReportData(res);
    } catch {
      setReportData(null);
    }
  }, [reportFrom, reportTo]);

  useEffect(() => {
    loadOverviewAndTeam();
  }, [loadOverviewAndTeam]);

  useEffect(() => {
    if (['pending', 'approved', 'rejected', 'history'].includes(activeTab)) {
      loadLogsForTab();
    } else if (activeTab === 'reports') {
      loadReports();
    }
  }, [activeTab, loadLogsForTab, loadReports]);

  useRealtimeSync(Boolean(user), (evt) => {
    if (evt.type === 'session.updated') return;
    loadOverviewAndTeam();
    refreshUser();
    if (['pending', 'approved', 'rejected', 'history'].includes(activeTab)) {
      loadLogsForTab();
    }
  });

  // Real-time 60s fallback polling when visible + debounced focus sync
  useEffect(() => {
    let lastSyncMs = 0;
    const syncManager = () => {
      if (document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - lastSyncMs < 15000) return;
      lastSyncMs = now;
      loadOverviewAndTeam();
      refreshUser();
      if (['pending', 'approved', 'rejected', 'history'].includes(activeTab)) {
        loadLogsForTab();
      }
    };
    const timer = window.setInterval(syncManager, 300000);
    window.addEventListener('focus', syncManager);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', syncManager);
    };
  }, [activeTab, loadOverviewAndTeam, loadLogsForTab, refreshUser]);

  const handleApproveSingle = async (id: string) => {
    setActionErr('');
    setActionMsg('');
    setBusyAction(true);
    try {
      const res = await apiRequest<{ message: string }>(`/api/manager/work-logs/${id}/approve`, {
        method: 'POST',
        body: { remarks: 'Approved via Manager Portal' },
      });
      setActionMsg(res.message);
      await Promise.all([loadLogsForTab(), loadOverviewAndTeam()]);
    } catch (err: any) {
      setActionErr(err.message || 'Approval failed.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleBulkApprove = async () => {
    if (selectedIds.length === 0) return;
    setActionErr('');
    setActionMsg('');
    setBusyAction(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/manager/work-logs/bulk-approve', {
        method: 'POST',
        body: { workLogIds: selectedIds },
      });
      setActionMsg(res.message);
      await Promise.all([loadLogsForTab(), loadOverviewAndTeam()]);
    } catch (err: any) {
      setActionErr(err.message || 'Bulk approval failed.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    setActionErr('');
    setActionMsg('');
    setBusyAction(true);
    try {
      const endpoint =
        reviewActionMode === 'return'
          ? `/api/manager/work-logs/${rejectTarget.id}/return-for-correction`
          : `/api/manager/work-logs/${rejectTarget.id}/reject`;
      const res = await apiRequest<{ message: string }>(endpoint, {
        method: 'POST',
        body:
          reviewActionMode === 'return'
            ? { remarks: rejectReason.trim() }
            : { reason: rejectReason.trim() },
      });
      setActionMsg(res.message);
      setRejectTarget(null);
      setRejectReason('');
      await Promise.all([loadLogsForTab(), loadOverviewAndTeam()]);
    } catch (err: any) {
      setActionErr(err.message || 'Action failed.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleSaveMgrProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionErr('');
    setActionMsg('');
    setSavingMgr(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/manager/profile', {
        method: 'PUT',
        body: { fullName: mgrFullName, phoneNumber: mgrPhone },
      });
      setActionMsg(res.message);
      await loadOverviewAndTeam();
      await refreshUser();
    } catch (err: any) {
      setActionErr(err.message || 'Unable to update profile.');
    } finally {
      setSavingMgr(false);
    }
  };

  const navItems: SidebarNavItem[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'team', label: 'My Team', icon: Users },
    {
      id: 'pending',
      label: 'Pending Approvals',
      icon: Clock,
      badge: overview?.metrics?.pendingApprovals || 0,
    },
    { id: 'approved', label: 'Approved Work Logs', icon: CheckCircle2 },
    { id: 'rejected', label: 'Rejected Work Logs', icon: XCircle },
    { id: 'history', label: 'Team Work History', icon: History },
    { id: 'reports', label: 'Reports', icon: BarChart3 },
    { id: 'profile', label: 'My Profile', icon: User },
    {
      id: 'notifications',
      label: 'Notifications',
      icon: Bell,
      badge: user?.unreadNotifications || 0,
    },
    { id: 'logout', label: 'Logout', icon: LogOut },
  ];

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <PortalLayout
      title="Manager Operations Portal"
      subtitle={
        overview?.manager
          ? `${overview.manager.managerCode} · ${overview.manager.department || 'Delivery'}`
          : 'Team Approval & Productivity Console'
      }
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setTab}
      unreadNotifications={user?.unreadNotifications || 0}
      hideHeaderActions
    >
      {actionMsg && (
        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{actionMsg}</span>
        </div>
      )}
      {actionErr && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{actionErr}</span>
        </div>
      )}

      {/* OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-heading text-xl font-bold text-[#0F172A]">
                Team Overview · {overview?.manager?.fullName || user?.fullName}
              </h2>
              <p className="text-xs text-[#64748B]">
                Scoped strictly to employees assigned under your reporting hierarchy. Confidential
                KYC &amp; salary rates remain hidden.
              </p>
            </div>
            <button
              type="button"
              onClick={loadOverviewAndTeam}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#475569] hover:text-[#1D4ED8]"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {[
              {
                label: 'Assigned Employees',
                value: `${overview?.metrics?.activeEmployees ?? 0} / ${overview?.metrics?.totalAssignedEmployees ?? 0}`,
                sub: 'Active / Total',
              },
              {
                label: 'Pending Approvals',
                value: String(overview?.metrics?.pendingApprovals ?? 0),
                sub: 'Awaiting your review',
              },
              {
                label: "Today's Team Hours",
                value: `${overview?.metrics?.todaySubmittedHours || '0.00'} hrs`,
                sub: 'Submitted today',
              },
              {
                label: 'Monthly Approved Hours',
                value: `${overview?.metrics?.approvedHours || '0.00'} hrs`,
                sub: `Monthly Total: ${overview?.metrics?.monthlyTeamHours || '0.00'} hrs`,
              },
            ].map((m) => (
              <div key={m.label} className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
                <p className="text-xs font-medium text-[#64748B]">{m.label}</p>
                <p className="mt-1.5 font-heading text-2xl font-bold text-[#0F172A]">{m.value}</p>
                <p className="mt-1 text-[11px] text-[#64748B]">{m.sub}</p>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="font-heading text-sm font-bold text-[#0F172A]">
                Pending Timesheet Approvals
              </h3>
              <p className="text-xs text-[#64748B]">
                You have {overview?.metrics?.pendingApprovals ?? 0} submitted daily work log(s)
                waiting for review.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setTab('pending')}
              className="rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] px-4 py-2 text-xs font-semibold text-white"
            >
              Review Pending Approvals →
            </button>
          </div>
        </div>
      )}

      {/* MY TEAM */}
      {activeTab === 'team' && (
        <div className="space-y-4">
          <div>
            <h2 className="font-heading text-xl font-bold text-[#0F172A]">Assigned Team Members</h2>
            <p className="text-xs text-[#64748B]">
              Displays professional &amp; operational details only (no confidential personal IDs or
              compensation data).
            </p>
          </div>

          <div className="rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden">
            {team.length === 0 ? (
              <p className="p-8 text-center text-xs text-[#64748B]">
                No employees are currently assigned to you.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                    <tr>
                      <th className="py-3 px-4 font-semibold">Employee</th>
                      <th className="py-3 px-4 font-semibold">Designation &amp; Dept</th>
                      <th className="py-3 px-4 font-semibold">Contact</th>
                      <th className="py-3 px-4 font-semibold">Monthly Hours</th>
                      <th className="py-3 px-4 font-semibold">Pending</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {team.map((emp) => (
                      <tr key={emp.id}>
                        <td className="py-3 px-4">
                          <p className="font-bold text-[#0F172A]">{emp.fullName}</p>
                          <p className="text-[11px] text-[#64748B]">{emp.employeeCode}</p>
                        </td>
                        <td className="py-3 px-4">
                          <p className="text-[#0F172A]">{emp.designation}</p>
                          <p className="text-[11px] text-[#64748B]">{emp.department}</p>
                        </td>
                        <td className="py-3 px-4 text-[#475569]">
                          <p>{emp.email}</p>
                          <p className="text-[11px]">{emp.phoneNumber || '—'}</p>
                        </td>
                        <td className="py-3 px-4 font-semibold text-[#1D4ED8]">
                          {emp.monthlyHours} hrs
                        </td>
                        <td className="py-3 px-4 font-semibold text-amber-700">
                          {emp.pendingCount}
                        </td>
                        <td className="py-3 px-4">
                          <StatusBadge status={emp.accountStatus} />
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

      {/* WORK LOG LISTS (PENDING / APPROVED / REJECTED / HISTORY) */}
      {['pending', 'approved', 'rejected', 'history'].includes(activeTab) && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#64748B] mb-1">
                  Team Member
                </label>
                <select
                  value={filterEmployee}
                  onChange={(e) => setFilterEmployee(e.target.value)}
                  className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
                >
                  <option value="">All Assigned Employees</option>
                  {team.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.fullName} ({emp.employeeCode})
                    </option>
                  ))}
                </select>
              </div>
              {activeTab !== 'pending' && (
                <>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#64748B] mb-1">
                      Month
                    </label>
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
                  <div>
                    <label className="block text-[11px] font-semibold text-[#64748B] mb-1">
                      From
                    </label>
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

            {activeTab === 'pending' && selectedIds.length > 0 && (
              <button
                type="button"
                disabled={busyAction}
                onClick={handleBulkApprove}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-semibold text-white"
              >
                <CheckSquare className="w-4 h-4" />
                <span>Bulk Approve ({selectedIds.length})</span>
              </button>
            )}
          </div>

          <div className="rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden">
            {loadingLogs ? (
              <div className="p-8 text-center">
                <Loader2 className="w-5 h-5 animate-spin text-[#1D4ED8] mx-auto" />
              </div>
            ) : workLogs.length === 0 ? (
              <p className="p-8 text-center text-xs text-[#64748B]">
                No matching work logs found in this queue.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                    <tr>
                      {activeTab === 'pending' && <th className="py-3 px-4 w-8">Select</th>}
                      <th className="py-3 px-4 font-semibold">Date</th>
                      <th className="py-3 px-4 font-semibold">Employee</th>
                      <th className="py-3 px-4 font-semibold">Hours</th>
                      <th className="py-3 px-4 font-semibold">Project &amp; Work Description</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                      {activeTab === 'pending' && (
                        <th className="py-3 px-4 font-semibold text-right">Actions</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {workLogs.map((w) => (
                      <tr key={w.id} className="hover:bg-[#F8FAFC]/70">
                        {activeTab === 'pending' && (
                          <td className="py-3 px-4">
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(w.id)}
                              onChange={() => toggleSelect(w.id)}
                              className="h-4 w-4 rounded border-[#CBD5E1]"
                            />
                          </td>
                        )}
                        <td className="py-3 px-4 whitespace-nowrap">
                          <p className="font-semibold text-[#0F172A]">{w.workDate}</p>
                          {w.startTime && w.endTime && (
                            <p className="text-[11px] text-[#64748B]">
                              {w.startTime}–{w.endTime} ({w.breakMinutes ?? 0}m break)
                            </p>
                          )}
                          {w.submittedAt && (
                            <p className="text-[10px] text-[#94A3B8]">
                              Sent {new Date(w.submittedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                            </p>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-semibold text-[#0F172A]">{w.employee?.fullName}</p>
                          <p className="text-[11px] text-[#64748B]">{w.employee?.employeeCode}</p>
                        </td>
                        <td className="py-3 px-4 font-bold text-[#1D4ED8] whitespace-nowrap">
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
                            <p className="mt-1 text-[11px] text-[#64748B]">Remarks: {w.remarks}</p>
                          )}
                          {w.hasAttachment && (
                            <a
                              href={`/api/manager/work-logs/${w.id}/attachment`}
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
                        {activeTab === 'pending' && (
                          <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={() => handleApproveSingle(w.id)}
                              className="rounded-lg bg-emerald-600 hover:bg-emerald-700 px-2.5 py-1.5 font-semibold text-white"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={() => {
                                setReviewActionMode('return');
                                setRejectTarget(w);
                                setRejectReason('');
                              }}
                              className="rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 px-2.5 py-1.5 font-semibold text-amber-800"
                            >
                              Return
                            </button>
                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={() => {
                                setReviewActionMode('reject');
                                setRejectTarget(w);
                                setRejectReason('');
                              }}
                              className="rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 px-2.5 py-1.5 font-semibold text-red-700"
                            >
                              Reject
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* REPORTS */}
      {activeTab === 'reports' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#64748B] mb-1">From</label>
                <input
                  type="date"
                  value={reportFrom}
                  onChange={(e) => setReportFrom(e.target.value)}
                  className="rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#64748B] mb-1">To</label>
                <input
                  type="date"
                  value={reportTo}
                  onChange={(e) => setReportTo(e.target.value)}
                  className="rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                />
              </div>
              <button
                type="button"
                onClick={loadReports}
                className="rounded-xl bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white"
              >
                Apply Period
              </button>
            </div>

            {reportData?.rows && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    exportRowsToCsv('manager-team-productivity.csv', reportData.rows)
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#0F172A]"
                >
                  <Download className="w-3.5 h-3.5" /> CSV
                </button>
                <button
                  type="button"
                  onClick={() =>
                    exportRowsToExcel(
                      'manager-team-productivity.xlsx',
                      'Team Productivity',
                      reportData.rows
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D4ED8] px-3 py-2 text-xs font-semibold text-white"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" /> Excel
                </button>
              </div>
            )}
          </div>

          {reportData?.teamSummary && reportData.teamSummary.length > 0 && (
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6">
              <h3 className="font-heading text-sm font-bold text-[#0F172A] mb-4">
                Team Approved vs Pending Hours ({reportData.period?.from} to {reportData.period?.to})
              </h3>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={reportData.teamSummary.map((r: any) => ({
                      name: r.fullName.split(' ')[0],
                      Approved: Number(r.approvedHours),
                      Pending: Number(r.pendingHours),
                    }))}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} />
                    <YAxis tick={{ fontSize: 12, fill: '#475569' }} />
                    <Tooltip />
                    <Bar dataKey="Approved" fill="#1D4ED8" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="Pending" fill="#06B6D4" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      )}

      {/* MY PROFILE */}
      {activeTab === 'profile' && mgrProfile && (
        <form
          onSubmit={handleSaveMgrProfile}
          className="max-w-xl rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-4"
        >
          <div>
            <h2 className="font-heading text-lg font-bold text-[#0F172A]">Manager Profile</h2>
            <p className="text-xs text-[#64748B]">
              Code: <strong>{mgrProfile.managerCode}</strong> · Department:{' '}
              <strong>{mgrProfile.department}</strong>
            </p>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1">Full Name</label>
            <input
              type="text"
              value={mgrFullName}
              onChange={(e) => setMgrFullName(e.target.value)}
              className="w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1">Phone Number</label>
            <input
              type="text"
              value={mgrPhone}
              onChange={(e) => setMgrPhone(e.target.value)}
              className="w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={savingMgr}
            className="rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] px-5 py-2.5 text-xs font-semibold text-white"
          >
            {savingMgr ? 'Saving...' : 'Save Manager Profile'}
          </button>
        </form>
      )}

      {activeTab === 'notifications' && <NotificationsPanel onNavigateTab={setTab} />}

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setRejectTarget(null)}
            className="fixed inset-0 bg-[#0F172A]/45 backdrop-blur-[2px]"
          />
          <form
            onSubmit={handleRejectSubmit}
            className="relative z-10 w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl space-y-4"
          >
            <h3 className="font-heading text-lg font-bold text-[#0F172A]">
              {reviewActionMode === 'return' ? 'Return Work Log for Correction' : 'Reject Work Log'}
            </h3>
            <p className="text-xs text-[#64748B]">
              {rejectTarget.employee?.fullName} · {rejectTarget.workDate} ({rejectTarget.hoursWorked}{' '}
              hrs). Please enter clear feedback so the employee can correct and resubmit.
            </p>
            <textarea
              required
              minLength={5}
              rows={3}
              placeholder={
                reviewActionMode === 'return'
                  ? 'Correction remarks (mandatory)...'
                  : 'Reason for rejection (mandatory)...'
              }
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              className="w-full rounded-xl border border-[#E2E8F0] p-3 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="rounded-xl border border-[#E2E8F0] px-4 py-2 text-xs font-semibold text-[#475569]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyAction}
                className={`rounded-xl px-4 py-2 text-xs font-semibold text-white ${
                  reviewActionMode === 'return'
                    ? 'bg-amber-600 hover:bg-amber-700'
                    : 'bg-red-600 hover:bg-red-700'
                }`}
              >
                {reviewActionMode === 'return' ? 'Return for Correction' : 'Confirm Rejection'}
              </button>
            </div>
          </form>
        </div>
      )}
    </PortalLayout>
  );
}

