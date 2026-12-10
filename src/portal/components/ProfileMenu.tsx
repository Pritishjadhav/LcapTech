import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Bell,
  ChevronDown,
  LayoutDashboard,
  Lock,
  LogOut,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface ProfileMenuProps {
  variant?: 'navbar-dark' | 'navbar-light' | 'sidebar';
  onSelectTab?: (tab: string) => void;
  onRequestLogout?: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase() || 'LC';
}

export function ProfileMenu({
  variant = 'navbar-light',
  onSelectTab,
  onRequestLogout,
}: ProfileMenuProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    if (!open) return undefined;
    const onOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!user) return null;

  const dashboardPath =
    user.role === 'ADMIN'
      ? '/admin/dashboard'
      : user.role === 'MANAGER'
        ? '/manager/dashboard'
        : '/employee/dashboard';

  const roleLabel =
    user.role === 'ADMIN' ? 'Administrator' : user.role === 'MANAGER' ? 'Manager' : 'Employee';

  const initials = getInitials(user.fullName);

  const navigateAction = (tab: string) => {
    setOpen(false);
    if (onSelectTab) {
      onSelectTab(tab);
    } else {
      navigate(tab === 'overview' ? dashboardPath : `${dashboardPath}?tab=${tab}`);
    }
  };

  const handleLogout = async () => {
    setOpen(false);
    if (onRequestLogout) {
      onRequestLogout();
      return;
    }
    await logout();
    navigate('/', { replace: true });
  };

  const isDarkHero = variant === 'navbar-dark';
  const isSidebar = variant === 'sidebar';

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        aria-expanded={open}
        aria-haspopup="menu"
        className={`flex items-center gap-2.5 rounded-xl px-2.5 py-1.5 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] ${
          isSidebar
            ? 'w-full justify-between border border-[#E2E8F0] bg-[#FFFFFF] hover:bg-[#F8FAFC] p-2.5'
            : isDarkHero
              ? 'border border-white/25 bg-white/10 text-white hover:bg-white/20'
              : 'border border-[#E2E8F0] bg-[#FFFFFF] text-[#0F172A] hover:bg-[#F8FAFC]'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#1D4ED8] to-[#06B6D4] text-xs font-bold text-white">
            {initials}
          </span>
          <div className="text-left min-w-0">
            <p
              className={`text-xs font-semibold truncate max-w-[130px] ${
                isDarkHero ? 'text-white' : 'text-[#0F172A]'
              }`}
            >
              {user.fullName}
            </p>
            <p
              className={`text-[10.5px] font-medium truncate ${
                isDarkHero ? 'text-[#BAE6FD]' : 'text-[#64748B]'
              }`}
            >
              {roleLabel}
            </p>
          </div>
        </div>

        <ChevronDown
          className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          } ${isDarkHero ? 'text-white/80' : 'text-[#64748B]'}`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: isSidebar ? 6 : -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: isSidebar ? 6 : -6 }}
            transition={{ duration: 0.16 }}
            style={{ backgroundColor: '#FFFFFF' }}
            className={`absolute z-50 w-56 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-1.5 shadow-[0_14px_34px_-10px_rgba(15,23,42,0.16)] ${
              isSidebar ? 'bottom-full left-0 mb-2' : 'right-0 top-full mt-2'
            }`}
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => navigateAction('overview')}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-[#0F172A] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] transition-colors"
            >
              <LayoutDashboard className="w-4 h-4" />
              <span>My Dashboard</span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => navigateAction(user.role === 'ADMIN' ? 'settings' : 'profile')}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-[#0F172A] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] transition-colors"
            >
              <User className="w-4 h-4" />
              <span>Profile Settings</span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => navigateAction('security')}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-[#0F172A] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] transition-colors"
            >
              <Lock className="w-4 h-4" />
              <span>Security Settings</span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => navigateAction('notifications')}
              className="flex w-full items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-[#0F172A] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] transition-colors"
            >
              <span className="flex items-center gap-2.5">
                <Bell className="w-4 h-4" />
                <span>Notifications</span>
              </span>
              {(user.unreadNotifications || 0) > 0 && (
                <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#1D4ED8] px-1.5 text-[11px] font-bold text-white">
                  {user.unreadNotifications}
                </span>
              )}
            </button>

            <div className="my-1 border-t border-[#E2E8F0]" />

            <button
              type="button"
              role="menuitem"
              onClick={handleLogout}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span>Logout</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

