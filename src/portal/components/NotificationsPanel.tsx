import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Bell, CheckCircle2, RefreshCw, Trash2 } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { NotificationItem } from '../types';

export function NotificationsPanel({ onNavigateTab }: { onNavigateTab?: (tab: string) => void }) {
  const { isDark } = useTheme();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [filter, setFilter] = useState<'all' | 'unread' | 'read'>('all');
  const [unreadCount, setUnreadCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const autoMarkingRef = useRef(false);
  const { refreshUser } = useAuth();
  const shouldReduceMotion = useReducedMotion();

  const loadNotifications = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const data = await apiRequest<{
          notifications: NotificationItem[];
          unreadCount: number;
          totalCount: number;
        }>(`/api/notifications?status=${filter}`);
        setNotifications(data.notifications);
        setUnreadCount(data.unreadCount ?? 0);
        setTotalCount(data.totalCount ?? data.notifications.length);
        setErrorMsg('');
      } catch (err: any) {
        if (!silent) {
          setErrorMsg(err?.message || 'Unable to load notifications.');
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [filter]
  );

  useEffect(() => {
    loadNotifications(false);
  }, [loadNotifications]);

  // Fallback polling for newly arriving notifications while visible (60s; SSE handles instant updates)
  useEffect(() => {
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadNotifications(true);
      }
    }, 300000);
    return () => window.clearInterval(interval);
  }, [loadNotifications]);

  // Automatically mark all unread notifications as read 2.5 seconds after opening/viewing
  useEffect(() => {
    if (loading || unreadCount <= 0) return;

    let timer: number | undefined;

    const scheduleAutoRead = () => {
      if (timer) window.clearTimeout(timer);
      if (document.visibilityState !== 'visible') return;

      timer = window.setTimeout(async () => {
        if (autoMarkingRef.current || document.visibilityState !== 'visible') return;
        autoMarkingRef.current = true;
        try {
          await apiRequest('/api/notifications/read-all', { method: 'PATCH' });
          setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
          setUnreadCount(0);
          setErrorMsg('');
          await refreshUser();
        } catch (err: any) {
          setErrorMsg(err?.message || 'Could not update notification read status.');
        } finally {
          autoMarkingRef.current = false;
        }
      }, 2500);
    };

    scheduleAutoRead();
    document.addEventListener('visibilitychange', scheduleAutoRead);

    return () => {
      if (timer) window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', scheduleAutoRead);
    };
  }, [loading, unreadCount, refreshUser]);

  const markReadAndNavigate = async (item: NotificationItem) => {
    if (!item.isRead) {
      try {
        const res = await apiRequest<{ unreadCount?: number }>(
          `/api/notifications/${item.id}/read`,
          { method: 'PATCH' }
        );
        setNotifications((prev) =>
          prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n))
        );
        setUnreadCount((c) => res.unreadCount ?? Math.max(0, c - 1));
        refreshUser();
      } catch (err: any) {
        setErrorMsg(err?.message || 'Unable to mark notification as read.');
        return;
      }
    }
    if (item.linkPath && onNavigateTab) {
      const url = new URL(item.linkPath, 'http://localhost');
      const tab = url.searchParams.get('tab');
      if (tab) onNavigateTab(tab);
    }
  };

  const deleteNotification = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    try {
      const res = await apiRequest<{ unreadCount: number }>(`/api/notifications/${id}`, {
        method: 'DELETE',
      });
      setUnreadCount(res.unreadCount ?? 0);
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      setTotalCount((c) => Math.max(0, c - 1));
      refreshUser();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to delete notification.');
    }
  };

  const clearReadNotifications = async () => {
    try {
      const res = await apiRequest<{ unreadCount: number }>('/api/notifications/clear-read', {
        method: 'DELETE',
      });
      setUnreadCount(res.unreadCount ?? 0);
      await loadNotifications(false);
      refreshUser();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to clear read notifications.');
    }
  };

  const readTransition = shouldReduceMotion
    ? { duration: 0 }
    : { duration: 0.4, ease: [0.22, 1, 0.36, 1] as const };

  return (
    <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E2E8F0]">
        <div className="flex items-center gap-2.5">
          <Bell className="w-5 h-5 text-[#1D4ED8]" />
          <h2 className="font-heading text-lg font-bold text-[#0F172A]">Notifications</h2>
          <AnimatePresence>
            {unreadCount > 0 && (
              <motion.span
                key="heading-unread-badge"
                initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={shouldReduceMotion ? undefined : { opacity: 0, scale: 0.7 }}
                transition={readTransition}
                className="rounded-full bg-[#1D4ED8] px-2 py-0.5 text-[11px] font-bold text-white"
              >
                {unreadCount} unread
              </motion.span>
            )}
          </AnimatePresence>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => loadNotifications(false)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] px-3 py-2 text-xs font-semibold text-[#475569] transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={clearReadNotifications}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-red-50 hover:text-red-700 px-3 py-2 text-xs font-semibold text-[#475569] transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear Read</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700">
          {errorMsg}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 py-3 border-b border-[#F1F5F9]">
        {(
          [
            ['all', `All Notifications (${totalCount})`],
            ['unread', `Unread (${unreadCount})`],
            ['read', `Read (${Math.max(0, totalCount - unreadCount)})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              filter === key
                ? 'bg-[#1D4ED8] text-white'
                : 'bg-[#F8FAFC] text-[#475569] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-[#64748B]">Loading notifications...</div>
      ) : notifications.length === 0 ? (
        <div className="py-12 text-center text-sm text-[#64748B]">
          No notifications yet. Activity updates will appear here.
        </div>
      ) : (
        <div className="space-y-2.5 pt-3">
          <AnimatePresence initial={false}>
            {notifications.map((n) => (
              <motion.div
                key={n.id}
                layout={!shouldReduceMotion}
                initial={shouldReduceMotion ? false : { opacity: 0, y: -8 }}
                animate={{
                  opacity: 1,
                  y: 0,
                  backgroundColor: isDark
                    ? n.isRead
                      ? '#1E293B'
                      : '#172B46'
                    : n.isRead
                      ? '#FFFFFF'
                      : '#EFF6FF',
                }}
                exit={shouldReduceMotion ? undefined : { opacity: 0, height: 0 }}
                transition={readTransition}
                onClick={() => markReadAndNavigate(n)}
                className="flex items-start justify-between gap-4 py-4 px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#334155] cursor-pointer hover:brightness-[0.99] dark:hover:!bg-[#263449] transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <AnimatePresence>
                      {!n.isRead && (
                        <motion.span
                          key="unread-dot"
                          initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.5 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={shouldReduceMotion ? undefined : { opacity: 0, scale: 0.3 }}
                          transition={readTransition}
                          className="h-2 w-2 rounded-full bg-[#1D4ED8] dark:bg-[#60A5FA] shrink-0"
                        />
                      )}
                    </AnimatePresence>
                    <p className="font-heading text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                      {n.title}
                    </p>
                  </div>
                  <p className="mt-1 text-sm text-[#475569] dark:text-[#CBD5E1]">{n.message}</p>
                  {n.metadata && (
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                      {n.metadata.amount && (
                        <span className="rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 font-semibold text-emerald-700">
                          Amount: ₹{Number(n.metadata.amount).toLocaleString('en-IN')}
                        </span>
                      )}
                      {n.metadata.salaryPeriod && (
                        <span className="rounded-md bg-[#F8FAFC] border border-[#E2E8F0] px-2 py-0.5 text-[#475569]">
                          Period: {n.metadata.salaryPeriod}
                        </span>
                      )}
                      {n.metadata.paymentDate && (
                        <span className="rounded-md bg-[#F8FAFC] border border-[#E2E8F0] px-2 py-0.5 text-[#475569]">
                          Paid: {n.metadata.paymentDate}
                        </span>
                      )}
                      {n.metadata.transactionReference && (
                        <span className="rounded-md bg-[#F8FAFC] border border-[#E2E8F0] px-2 py-0.5 font-mono text-[#0F172A]">
                          Ref: {n.metadata.transactionReference}
                        </span>
                      )}
                      {n.metadata.receiptNumber && (
                        <span className="rounded-md bg-[#EFF6FF] border border-[#BFDBFE] px-2 py-0.5 font-semibold text-[#1D4ED8]">
                          Receipt: {n.metadata.receiptNumber}
                        </span>
                      )}
                    </div>
                  )}
                  <p className="mt-1.5 text-xs text-[#94A3B8]">
                    {new Date(n.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0 mt-0.5">
                  <AnimatePresence mode="wait">
                    {n.isRead ? (
                      <motion.span
                        key="read-label"
                        initial={shouldReduceMotion ? false : { opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={shouldReduceMotion ? undefined : { opacity: 0 }}
                        transition={readTransition}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#94A3B8]"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#94A3B8]" />
                        <span>Read</span>
                      </motion.span>
                    ) : (
                      <motion.span
                        key="unread-label"
                        initial={shouldReduceMotion ? false : { opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={shouldReduceMotion ? undefined : { opacity: 0 }}
                        transition={readTransition}
                        className="text-[11px] font-semibold text-[#1D4ED8] dark:text-[#60A5FA]"
                      >
                        Unread
                      </motion.span>
                    )}
                  </AnimatePresence>
                  <button
                    type="button"
                    onClick={(e) => deleteNotification(e, n.id)}
                    aria-label="Delete notification"
                    title="Delete notification"
                    className="rounded-lg p-1 text-[#94A3B8] hover:bg-red-50 hover:text-red-600 dark:hover:bg-[#F87171]/15 dark:hover:text-[#F87171] transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
