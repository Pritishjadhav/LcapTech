import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AlertCircle, Check, CheckCircle2, Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';

export function ChangePasswordPanel() {
  const { user, refreshUser } = useAuth();
  const shouldReduceMotion = useReducedMotion();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successPopup, setSuccessPopup] = useState(false);

  // Admin Two-Factor state
  const [twoFactorSetup, setTwoFactorSetup] = useState<{ secret: string; otpauthUrl: string } | null>(null);
  const [totpVerifyCode, setTotpVerifyCode] = useState('');
  const [twoFactorMsg, setTwoFactorMsg] = useState('');

  const checks = [
    { label: 'At least 8 characters', ok: newPassword.length >= 8 },
    { label: 'One uppercase letter (A-Z)', ok: /[A-Z]/.test(newPassword) },
    { label: 'One lowercase letter (a-z)', ok: /[a-z]/.test(newPassword) },
    { label: 'One number (0-9)', ok: /[0-9]/.test(newPassword) },
    { label: 'One special character', ok: /[^A-Za-z0-9]/.test(newPassword) },
  ];

  const strengthCount = checks.filter((c) => c.ok).length;
  const strengthLabel =
    strengthCount <= 2 ? 'Weak' : strengthCount <= 4 ? 'Moderate' : 'Strong';
  const strengthColor =
    strengthCount <= 2
      ? 'bg-red-500'
      : strengthCount <= 4
        ? 'bg-amber-500'
        : 'bg-emerald-500';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (newPassword !== confirmNewPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    setLoading(true);
    try {
      await apiRequest('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword, confirmNewPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setSuccessPopup(true);
    } catch (err: any) {
      setError(err?.message || 'Unable to change password.');
    } finally {
      setLoading(false);
    }
  };

  const handleInit2FA = async () => {
    setTwoFactorMsg('');
    const data = await apiRequest<{ secret: string; otpauthUrl: string }>(
      '/api/auth/admin/2fa/setup',
      { method: 'POST' }
    );
    setTwoFactorSetup(data);
  };

  const handleEnable2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/admin/2fa/enable', {
        method: 'POST',
        body: JSON.stringify({ code: totpVerifyCode }),
      });
      setTwoFactorMsg(res.message);
      setTwoFactorSetup(null);
      setTotpVerifyCode('');
      await refreshUser();
    } catch (err: any) {
      setTwoFactorMsg(err?.message || 'Verification failed.');
    }
  };

  const handleDisable2FA = async () => {
    await apiRequest('/api/auth/admin/2fa/disable', { method: 'POST' });
    setTwoFactorMsg('Two-factor authentication disabled.');
    await refreshUser();
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 sm:p-8 shadow-xs">
        <div className="flex items-center gap-3 pb-5 border-b border-[#E2E8F0]">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#1D4ED8]">
            <Lock className="w-5 h-5" />
          </span>
          <div>
            <h2 className="font-heading text-lg font-bold text-[#0F172A]">Change Password</h2>
            <p className="text-sm text-[#64748B]">
              Changing your password signs out other active sessions automatically.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Current Password */}
          <div>
            <label htmlFor="sec-curr" className="block text-sm font-semibold text-[#0F172A] mb-1.5">
              Current Password
            </label>
            <div className="relative">
              <input
                id="sec-curr"
                type={showCurrent ? 'text' : 'password'}
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] px-4 py-2.5 pr-11 text-sm text-[#0F172A] focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowCurrent((p) => !p)}
                aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A]"
              >
                {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* New Password */}
          <div>
            <label htmlFor="sec-new" className="block text-sm font-semibold text-[#0F172A] mb-1.5">
              New Password
            </label>
            <div className="relative">
              <input
                id="sec-new"
                type={showNew ? 'text' : 'password'}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] px-4 py-2.5 pr-11 text-sm text-[#0F172A] focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowNew((p) => !p)}
                aria-label={showNew ? 'Hide new password' : 'Show new password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A]"
              >
                {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {/* Strength Bar */}
            {newPassword && (
              <div className="mt-3 space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-[#64748B]">Password Strength</span>
                  <span className="text-[#0F172A]">{strengthLabel}</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#E2E8F0] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${strengthColor}`}
                    style={{ width: `${(strengthCount / 5) * 100}%` }}
                  />
                </div>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                  {checks.map((c) => (
                    <li
                      key={c.label}
                      className={`flex items-center gap-1.5 text-xs ${
                        c.ok ? 'text-emerald-700 font-medium' : 'text-[#64748B]'
                      }`}
                    >
                      <Check className={`w-3.5 h-3.5 ${c.ok ? 'text-emerald-600' : 'text-[#CBD5E1]'}`} />
                      <span>{c.label}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Confirm New Password */}
          <div>
            <label htmlFor="sec-conf" className="block text-sm font-semibold text-[#0F172A] mb-1.5">
              Confirm New Password
            </label>
            <div className="relative">
              <input
                id="sec-conf"
                type={showConfirm ? 'text' : 'password'}
                required
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                className="w-full rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] px-4 py-2.5 pr-11 text-sm text-[#0F172A] focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowConfirm((p) => !p)}
                aria-label={showConfirm ? 'Hide confirmation password' : 'Show confirmation password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A]"
              >
                {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-70 px-6 py-2.5 text-sm font-semibold text-white transition-colors"
          >
            {loading ? 'Updating...' : 'Change Password'}
          </button>
        </form>
      </div>

      {/* Admin Two-Factor Authentication Card */}
      {user?.role === 'ADMIN' && (
        <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 sm:p-8 shadow-xs">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#ECFEFF] text-[#0E7490]">
                <ShieldCheck className="w-5 h-5" />
              </span>
              <div>
                <h3 className="font-heading text-base font-bold text-[#0F172A]">
                  Two-Factor Authentication (TOTP)
                </h3>
                <p className="text-sm text-[#64748B]">
                  Protect the authorised Administrator account with an authenticator app.
                </p>
              </div>
            </div>

            {user.twoFactorEnabled ? (
              <button
                type="button"
                onClick={handleDisable2FA}
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
              >
                Disable 2FA
              </button>
            ) : (
              <button
                type="button"
                onClick={handleInit2FA}
                className="rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] px-4 py-2 text-xs font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE]"
              >
                Configure 2FA
              </button>
            )}
          </div>

          {twoFactorMsg && (
            <p className="mt-3 text-sm font-medium text-[#1D4ED8]">{twoFactorMsg}</p>
          )}

          {twoFactorSetup && (
            <form onSubmit={handleEnable2FA} className="mt-5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 space-y-3">
              <p className="text-xs font-semibold text-[#0F172A]">
                Add this Base32 Secret Key into Google Authenticator / 1Password / Microsoft Authenticator:
              </p>
              <code className="block rounded-lg bg-[#FFFFFF] border border-[#E2E8F0] px-3 py-2 text-xs font-mono text-[#1D4ED8] break-all">
                {twoFactorSetup.secret}
              </code>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  placeholder="Enter 6-digit code"
                  value={totpVerifyCode}
                  onChange={(e) => setTotpVerifyCode(e.target.value)}
                  className="rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 py-2 text-sm text-[#0F172A]"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-[#1D4ED8] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1E40AF]"
                >
                  Verify &amp; Activate
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Animated Password Changed Successfully Popup */}
      <AnimatePresence>
        {successPopup && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSuccessPopup(false)}
              className="fixed inset-0 bg-[#0F172A]/40 backdrop-blur-[2px]"
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, scale: 0.94, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
              transition={{ duration: 0.25 }}
              className="relative z-10 max-w-sm w-full rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 text-center shadow-xl"
            >
              <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <h3 className="mt-4 font-heading text-lg font-bold text-[#0F172A]">
                Password Changed Successfully
              </h3>
              <p className="mt-1.5 text-sm text-[#64748B]">
                Your password has been updated and other active sessions have been signed out.
              </p>
              <button
                type="button"
                onClick={() => setSuccessPopup(false)}
                className="mt-5 w-full rounded-xl bg-[#1D4ED8] py-2.5 text-sm font-semibold text-white hover:bg-[#1E40AF]"
              >
                Done
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

