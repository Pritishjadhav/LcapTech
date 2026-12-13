import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  KeyRound,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';

interface AdminAccountRow {
  id: string;
  email: string;
  accountStatus: 'ACTIVE' | 'INACTIVE' | string;
  mustChangePassword: boolean;
  createdAt: string;
  isSuperAdmin: boolean;
  adminCode: string;
  fullName: string;
  phoneNumber: string | null;
  designation: string;
}

interface AdminCredentialsModal {
  email: string;
  temporaryPassword: string;
  isDevelopmentEmailPassword: boolean;
  title: string;
}

export function AdminManagementPanel() {
  const { user } = useAuth();
  const isSuperAdmin = Boolean(user?.isSuperAdmin);

  const [admins, setAdmins] = useState<AdminAccountRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [showAddModal, setShowAddModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phoneNumber: '',
    designation: 'Administrator',
    accountStatus: 'ACTIVE' as 'ACTIVE' | 'INACTIVE',
  });

  const [credsModal, setCredsModal] = useState<AdminCredentialsModal | null>(null);
  const [copiedKey, setCopiedKey] = useState<'email' | 'password' | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadAdmins = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest<{ admins: AdminAccountRow[] }>('/api/admin/admins');
      setAdmins(data.admins || []);
    } catch (err: any) {
      setError(err.message || 'Failed to load administrator accounts.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAdmins();
  }, [loadAdmins]);

  const handleCopy = async (value: string, key: 'email' | 'password') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setNotice('');
    try {
      const res = await apiRequest<{
        message: string;
        admin: AdminAccountRow;
        credentials: {
          email: string;
          temporaryPassword: string;
          isDevelopmentEmailPassword: boolean;
        };
      }>('/api/admin/admins', {
        method: 'POST',
        body: JSON.stringify(form),
      });

      setShowAddModal(false);
      setForm({
        fullName: '',
        email: '',
        phoneNumber: '',
        designation: 'Administrator',
        accountStatus: 'ACTIVE',
      });
      setCredsModal({
        ...res.credentials,
        title: 'Administrator Account Created',
      });
      setNotice(res.message);
      await loadAdmins();
    } catch (err: any) {
      setError(err.message || 'Failed to create administrator account.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (row: AdminAccountRow) => {
    const nextStatus = row.accountStatus === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    setBusyId(row.id);
    setError('');
    setNotice('');
    try {
      const res = await apiRequest<{ message: string }>(`/api/admin/admins/${row.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ accountStatus: nextStatus }),
      });
      setNotice(res.message);
      await loadAdmins();
    } catch (err: any) {
      setError(err.message || 'Failed to update administrator status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleResetPassword = async (row: AdminAccountRow) => {
    setBusyId(row.id);
    setError('');
    setNotice('');
    try {
      const res = await apiRequest<{
        message: string;
        credentials: {
          email: string;
          temporaryPassword: string;
          isDevelopmentEmailPassword: boolean;
        };
      }>(`/api/admin/admins/${row.id}/reset-password`, {
        method: 'POST',
      });
      setCredsModal({
        ...res.credentials,
        title: 'Administrator Password Reset',
      });
      setNotice(res.message);
      await loadAdmins();
    } catch (err: any) {
      setError(err.message || 'Failed to reset administrator password.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteAdmin = async (row: AdminAccountRow) => {
    if (!window.confirm(`Delete administrator account for ${row.fullName} (${row.email})?`)) {
      return;
    }
    setBusyId(row.id);
    setError('');
    setNotice('');
    try {
      const res = await apiRequest<{ message: string }>(`/api/admin/admins/${row.id}`, {
        method: 'DELETE',
      });
      setNotice(res.message);
      await loadAdmins();
    } catch (err: any) {
      setError(err.message || 'Failed to delete administrator account.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#1D4ED8]">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-[17px] font-bold text-[#0F172A]">Admin Management</h2>
            <p className="text-[13px] text-[#64748B]">
              Manage authorized LCAPTECH administrators, account status, and initial access credentials.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={loadAdmins}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-[12.5px] font-semibold text-[#334155] hover:bg-[#F8FAFC]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
          {isSuperAdmin && (
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D4ED8] px-4 py-2 text-[13px] font-semibold text-white shadow-xs hover:bg-[#1E40AF]"
            >
              <Plus className="h-4 w-4" />
              Add Administrator
            </button>
          )}
        </div>
      </div>

      {!isSuperAdmin && (
        <div className="flex items-start gap-3 rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-[13px] text-[#92400E]">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <span className="font-semibold">Super Admin Access Required:</span> Only the primary Super Administrator can create, deactivate, delete, or reset passwords for other administrators.
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[13px] font-medium text-[#B91C1C]">
          {error}
        </div>
      )}

      {notice && (
        <div className="rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-3 text-[13px] font-medium text-[#15803D]">
          {notice}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                <th className="px-5 py-3.5">Administrator</th>
                <th className="px-5 py-3.5">Email &amp; Phone</th>
                <th className="px-5 py-3.5">Designation</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-[#64748B]">
                    Loading administrators...
                  </td>
                </tr>
              ) : admins.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-[#64748B]">
                    No administrator accounts found.
                  </td>
                </tr>
              ) : (
                admins.map((row) => (
                  <tr key={row.id} className="hover:bg-[#F8FAFC]/70">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] text-[12px] font-bold text-[#1D4ED8]">
                          {row.fullName.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-[#0F172A]">{row.fullName}</span>
                            {row.isSuperAdmin && (
                              <span className="rounded-full bg-[#DBEAFE] px-2 py-0.5 text-[10.5px] font-semibold text-[#1E40AF]">
                                Super Admin
                              </span>
                            )}
                          </div>
                          <p className="text-[11.5px] text-[#64748B]">{row.adminCode}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-[#0F172A]">{row.email}</p>
                      <p className="text-[11.5px] text-[#64748B]">
                        {row.phoneNumber || 'Not specified'}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-[#334155]">{row.designation}</td>
                    <td className="px-5 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            row.accountStatus === 'ACTIVE'
                              ? 'bg-[#DCFCE7] text-[#15803D]'
                              : 'bg-[#F1F5F9] text-[#475569]'
                          }`}
                        >
                          {row.accountStatus}
                        </span>
                        {row.mustChangePassword && (
                          <span className="inline-flex items-center rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[10.5px] font-semibold text-[#B45309]">
                            Password Setup Pending
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {row.isSuperAdmin ? (
                        <span className="text-[11.5px] font-medium text-[#64748B]">
                          Protected Primary Account
                        </span>
                      ) : isSuperAdmin ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busyId === row.id}
                            onClick={() => handleToggleStatus(row)}
                            title={row.accountStatus === 'ACTIVE' ? 'Deactivate Admin' : 'Activate Admin'}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-[11.5px] font-semibold text-[#334155] hover:bg-[#F8FAFC] disabled:opacity-50"
                          >
                            {row.accountStatus === 'ACTIVE' ? (
                              <>
                                <UserX className="h-3.5 w-3.5 text-[#D97706]" />
                                Deactivate
                              </>
                            ) : (
                              <>
                                <UserCheck className="h-3.5 w-3.5 text-[#15803D]" />
                                Activate
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={busyId === row.id}
                            onClick={() => handleResetPassword(row)}
                            title="Reset Password"
                            className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-[11.5px] font-semibold text-[#1D4ED8] hover:bg-[#EFF6FF] disabled:opacity-50"
                          >
                            <KeyRound className="h-3.5 w-3.5" />
                            Reset Password
                          </button>
                          <button
                            type="button"
                            disabled={busyId === row.id}
                            onClick={() => handleDeleteAdmin(row)}
                            title="Delete Admin"
                            className="inline-flex items-center justify-center rounded-lg border border-[#FECACA] bg-[#FFF5F5] p-1.5 text-[#DC2626] hover:bg-[#FEE2E2] disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11.5px] text-[#94A3B8]">View Only</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Administrator Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => !submitting && setShowAddModal(false)}
            className="fixed inset-0 bg-[#0F172A]/45 backdrop-blur-[2px]"
          />
          <form
            onSubmit={handleCreateAdmin}
            className="relative z-10 w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-[17px] font-bold text-[#0F172A]">Create Administrator Account</h3>
                <p className="text-[12.5px] text-[#64748B]">
                  New administrators must set a secure password on first login.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-lg p-1 text-[#64748B] hover:bg-[#F1F5F9]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3.5">
              <div>
                <label className="mb-1 block text-[12px] font-semibold text-[#334155]">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  placeholder="e.g. Priya Sharma"
                  className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-[13px] text-[#0F172A] focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-[12px] font-semibold text-[#334155]">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="admin.name@company.com"
                  className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-[13px] text-[#0F172A] focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-[#334155]">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    required
                    value={form.phoneNumber}
                    onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })}
                    placeholder="+91 9876543210"
                    className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-[13px] text-[#0F172A] focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-[#334155]">
                    Account Status
                  </label>
                  <select
                    value={form.accountStatus}
                    onChange={(e) =>
                      setForm({ ...form, accountStatus: e.target.value as 'ACTIVE' | 'INACTIVE' })
                    }
                    className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-[13px] text-[#0F172A] focus:border-[#1D4ED8] focus:outline-none"
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[12px] font-semibold text-[#334155]">
                  Designation
                </label>
                <input
                  type="text"
                  required
                  value={form.designation}
                  onChange={(e) => setForm({ ...form, designation: e.target.value })}
                  placeholder="e.g. HR & Operations Admin"
                  className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-[13px] text-[#0F172A] focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-[13px] font-semibold text-[#334155] hover:bg-[#F8FAFC]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-[#1D4ED8] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-60"
              >
                {submitting ? 'Creating...' : 'Create Admin Account'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* One-time Credentials Modal */}
      {credsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setCredsModal(null)}
            className="fixed inset-0 bg-[#0F172A]/45 backdrop-blur-[2px]"
          />
          <div className="relative z-10 w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-[17px] font-bold text-[#0F172A]">{credsModal.title}</h3>
              <button
                type="button"
                onClick={() => setCredsModal(null)}
                className="rounded-lg p-1 text-[#64748B] hover:bg-[#F1F5F9]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mb-4 text-[12.5px] text-[#475569]">
              {credsModal.isDevelopmentEmailPassword
                ? 'Local development mode: the initial password matches the registered email address. The administrator will be required to change it on first sign-in.'
                : 'Production mode: share this one-time temporary password securely. The administrator must set a new password upon first sign-in.'}
            </p>

            <div className="space-y-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase text-[#64748B]">Login Email</p>
                  <p className="truncate text-[13px] font-semibold text-[#0F172A]">
                    {credsModal.email}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(credsModal.email, 'email')}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1 text-[11.5px] font-semibold text-[#334155]"
                >
                  {copiedKey === 'email' ? <Check className="h-3.5 w-3.5 text-[#15803D]" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedKey === 'email' ? 'Copied' : 'Copy'}
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-[#E2E8F0] pt-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase text-[#64748B]">
                    Initial Password
                  </p>
                  <p className="truncate font-mono text-[13px] font-semibold text-[#1D4ED8]">
                    {credsModal.temporaryPassword}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(credsModal.temporaryPassword, 'password')}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1 text-[11.5px] font-semibold text-[#334155]"
                >
                  {copiedKey === 'password' ? <Check className="h-3.5 w-3.5 text-[#15803D]" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedKey === 'password' ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setCredsModal(null)}
                className="rounded-xl bg-[#0F172A] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#1E293B]"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
