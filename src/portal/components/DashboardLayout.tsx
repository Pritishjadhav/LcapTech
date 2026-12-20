import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Bell, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import { Logo } from '../../components/ui/Logo';
import { ThemeToggle } from '../../components/ThemeToggle';
import { useAuth } from '../context/AuthContext';
import { LogoutConfirmModal } from './LogoutConfirmModal';
import { ProfileMenu } from './ProfileMenu';
import { SignOutButton } from './SignOutButton';
import { PortalFooter } from './PortalFooter';
import { dashboardPathForRole, loginPathForRole } from './RouteGuards';

export interface SidebarNavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

interface DashboardLayoutProps {
  title: string;
  subtitle?: string;
  navItems: SidebarNavItem[];
  activeTab: string;
  onTabChange: (id: string) => void;
  unreadNotifications?: number;
  hideHeaderActions?: boolean;
  children: React.ReactNode;
}

export function DashboardLayout({
  title,
  subtitle,
  navItems,
  activeTab,
  onTabChange,
  unreadNotifications = 0,
  hideHeaderActions = false,
  children,
}: DashboardLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutSuccess, setLogoutSuccess] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const logoutInFlightRef = useRef(false);
  const logoutTimerRef = useRef<number | null>(null);
  const mainScrollRef = useRef<HTMLElement | null>(null);
  const { user, logout, setUser } = useAuth();
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();

  const roleStorageKey = `lcaptech_sidebar_open_${(user?.role || 'guest').toLowerCase()}`;
  const [desktopOpen, setDesktopOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const saved = window.localStorage.getItem(roleStorageKey);
    return saved === null ? true : saved === 'true';
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const saved = window.localStorage.getItem(roleStorageKey);
    setDesktopOpen(saved === null ? true : saved === 'true');
  }, [roleStorageKey]);

  const toggleDesktopSidebar = () => {
    setDesktopOpen((prev) => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(roleStorageKey, String(next));
      }
      return next;
    });
  };

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  useEffect(() => {
    return () => {
      if (logoutTimerRef.current !== null) {
        window.clearTimeout(logoutTimerRef.current);
      }
    };
  }, []);

  const dashboardHome = user ? dashboardPathForRole(user.role) : '/';

  const openLogoutModal = () => {
    setLogoutError('');
    setLogoutSuccess(false);
    setLogoutConfirmOpen(true);
  };

  const closeLogoutModal = () => {
    if (loggingOut || logoutSuccess || logoutInFlightRef.current) return;
    setLogoutError('');
    setLogoutConfirmOpen(false);
  };

  const handleNavClick = (id: string) => {
    setMobileOpen(false);
    if (id === 'logout') {
      openLogoutModal();
      return;
    }
    onTabChange(id);
  };

  const handleConfirmLogout = async () => {
    if (logoutInFlightRef.current || loggingOut || logoutSuccess) return;
    logoutInFlightRef.current = true;
    const targetLogin = loginPathForRole(user?.role);
    setLoggingOut(true);
    setLogoutError('');
    try {
      await logout({ deferStateClear: true });
      setLoggingOut(false);
      setLogoutSuccess(true);
      logoutTimerRef.current = window.setTimeout(
        () => {
          setLogoutConfirmOpen(false);
          setLogoutSuccess(false);
          setUser(null);
          logoutInFlightRef.current = false;
          navigate(targetLogin, { replace: true });
        },
        shouldReduceMotion ? 600 : 1150
      );
    } catch (err: any) {
      setLoggingOut(false);
      logoutInFlightRef.current = false;
      setLogoutError(err?.message || 'Unable to log out cleanly. Please try again.');
    }
  };

  const visibleNavItems = navItems.filter((item) => item.id !== 'logout');

  const renderSidebarInner = () => (
    <div className="flex h-full flex-col justify-between bg-[#FFFFFF] dark:bg-[#101827] border-r border-[#E2E8F0] shadow-[4px_0_24px_-12px_rgba(15,23,42,0.12)] lg:shadow-none">
      <div className="flex flex-col min-h-0 flex-1">
        {/* Sidebar Header: Logo navigates strictly to the user's dashboard home */}
        <div className="flex items-center justify-between h-14 sm:h-16 px-4 sm:px-5 border-b border-[#E2E8F0] shrink-0 pt-[env(safe-area-inset-top)]">
          <Link
            to={dashboardHome}
            onClick={() => {
              setMobileOpen(false);
              onTabChange('overview');
            }}
            className="inline-flex items-center"
            aria-label="Dashboard Home"
          >
            <Logo compact />
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close sidebar"
            className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav
          aria-label="Portal navigation"
          className="px-2.5 py-2 sm:px-3 sm:py-2.5 space-y-0.5 overflow-y-auto overscroll-contain flex-1"
        >
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`relative flex w-full items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 sm:py-1.5 min-h-[38px] sm:min-h-[36px] text-[13px] sm:text-[13.5px] font-medium transition-all duration-200 ${
                  isActive
                    ? 'bg-[#EFF6FF] text-[#1D4ED8] font-semibold border border-[#BFDBFE]/80 shadow-[0_1px_2px_rgba(29,78,216,0.06)]'
                    : 'text-[#475569] border border-transparent hover:bg-[#F8FAFC] hover:text-[#0F172A]'
                }`}
              >
                <span className="flex items-center gap-2.5 sm:gap-2.5 min-w-0">
                  <span
                    className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg transition-colors duration-200 ${
                      isActive ? 'bg-[#DBEAFE]/70 text-[#1D4ED8]' : 'text-[#64748B]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </span>
                  <span className="truncate">{item.label}</span>
                </span>
                <AnimatePresence>
                  {typeof item.badge === 'number' && item.badge > 0 ? (
                    <motion.span
                      key="sidebar-badge"
                      initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.75 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={shouldReduceMotion ? undefined : { opacity: 0, scale: 0.6 }}
                      transition={
                        shouldReduceMotion ? { duration: 0 } : { duration: 0.4, ease: [0.22, 1, 0.36, 1] }
                      }
                      className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#1D4ED8] px-1.5 text-[11px] font-bold text-white"
                    >
                      {item.badge}
                    </motion.span>
                  ) : null}
                </AnimatePresence>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom of Sidebar: Static non-clickable profile card + standalone Logout button */}
      <div className="p-2.5 sm:p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-[#E2E8F0] bg-[#F8FAFC] space-y-2 shrink-0">
        {user ? (
          <div className="flex items-center gap-2.5 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-2.5 select-none">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#1D4ED8] to-[#06B6D4] text-xs font-bold text-white">
              {(() => {
                const parts = (user.fullName || '').trim().split(/\s+/);
                if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
                return (user.fullName || 'LC').slice(0, 2).toUpperCase();
              })()}
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#0F172A] truncate">
                {user.fullName}
              </p>
              <p className="text-[10.5px] font-medium text-[#64748B] truncate">
                {user.role === 'ADMIN'
                  ? 'Administrator'
                  : user.role === 'MANAGER'
                    ? 'Manager'
                    : 'Employee'}
              </p>
            </div>
          </div>
        ) : null}
        <SignOutButton
          onClick={() => {
            setMobileOpen(false);
            openLogoutModal();
          }}
        />
      </div>
    </div>
  );

  useEffect(() => {
    mainScrollRef.current?.scrollTo({ top: 0 });
  }, [activeTab]);

  return (
    <div className="h-[100dvh] bg-[#F8FAFC] text-[#0F172A] flex overflow-hidden">
      {/* Desktop Collapsible Fixed Sidebar */}
      <motion.aside
        initial={false}
        animate={{
          width: desktopOpen ? 256 : 0,
          opacity: desktopOpen ? 1 : 0,
        }}
        transition={
          shouldReduceMotion ? { duration: 0 } : { duration: 0.3, ease: [0.4, 0, 0.2, 1] }
        }
        aria-hidden={!desktopOpen}
        className={`hidden lg:block shrink-0 h-full overflow-hidden ${
          desktopOpen ? '' : 'pointer-events-none'
        }`}
      >
        <motion.div
          initial={false}
          animate={{ x: desktopOpen ? 0 : -256 }}
          transition={
            shouldReduceMotion ? { duration: 0 } : { duration: 0.3, ease: [0.4, 0, 0.2, 1] }
          }
          className="w-64 h-full"
        >
          {renderSidebarInner()}
        </motion.div>
      </motion.aside>

      {/* Mobile & Tablet Sliding Sidebar Drawer (70-75% width, light-grey translucent overlay) */}
      <AnimatePresence>
        {mobileOpen ? (
          <div
            id="lcap-mobile-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            className="lg:hidden fixed inset-0 z-50 flex"
          >
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={shouldReduceMotion ? undefined : { opacity: 0 }}
              transition={{ duration: 0.22 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 bg-[#94A3B8]/35 backdrop-blur-[2px]"
              aria-hidden="true"
            />
            <motion.aside
              initial={shouldReduceMotion ? false : { x: '-100%' }}
              animate={{ x: 0 }}
              exit={shouldReduceMotion ? undefined : { x: '-100%' }}
              transition={
                shouldReduceMotion ? { duration: 0 } : { duration: 0.28, ease: [0.22, 1, 0.36, 1] }
              }
              className="relative z-10 w-[74vw] min-w-[240px] max-w-[300px] h-full"
            >
              {renderSidebarInner()}
            </motion.aside>
          </div>
        ) : null}
      </AnimatePresence>

      {/* Main Content Area */}
      <div
        {...(mobileOpen ? ({ inert: '' } as any) : {})}
        className="flex-1 min-w-0 min-h-0 h-full flex flex-col overflow-hidden"
      >
        {/* Fixed Top Navigation Bar (No Public Navbar) */}
        <header className="shrink-0 z-30 min-h-14 sm:h-16 bg-[#FFFFFF]/95 backdrop-blur border-b border-[#E2E8F0] px-3 sm:px-6 lg:px-8 pt-[env(safe-area-inset-top)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 py-2 sm:py-0">
            {/* Desktop Sidebar Toggle */}
            <button
              type="button"
              onClick={toggleDesktopSidebar}
              title={desktopOpen ? 'Close Sidebar' : 'Open Sidebar'}
              aria-label={desktopOpen ? 'Close Sidebar' : 'Open Sidebar'}
              aria-expanded={desktopOpen}
              className="hidden lg:inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] text-[#475569] hover:bg-[#EFF6FF] hover:border-[#93C5FD] hover:text-[#1D4ED8] transition-colors shrink-0"
            >
              {desktopOpen ? (
                <PanelLeftClose className="w-4 h-4" />
              ) : (
                <PanelLeftOpen className="w-4 h-4" />
              )}
            </button>

            {/* Mobile / Tablet Sidebar Toggle */}
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              title={mobileOpen ? 'Close Sidebar' : 'Open Sidebar'}
              aria-label={mobileOpen ? 'Close Sidebar' : 'Open Sidebar'}
              aria-expanded={mobileOpen}
              aria-controls="lcap-mobile-drawer"
              className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] text-[#475569] hover:bg-[#EFF6FF] hover:border-[#93C5FD] hover:text-[#1D4ED8] transition-colors shrink-0"
            >
              {mobileOpen ? (
                <PanelLeftClose className="w-4 h-4" />
              ) : (
                <PanelLeftOpen className="w-4 h-4" />
              )}
            </button>

            <div className="min-w-0">
              <h1 className="font-heading text-[15px] sm:text-lg font-bold text-[#0F172A] leading-tight truncate">
                {title}
              </h1>
              {subtitle ? (
                <p
                  className={`text-[11px] sm:text-xs text-[#64748B] leading-tight truncate ${
                    hideHeaderActions ? 'block' : 'hidden sm:block'
                  }`}
                >
                  {subtitle}
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <ThemeToggle variant="portal" />
            {!hideHeaderActions ? (
              <>
                <button
                  type="button"
                  onClick={() => onTabChange('notifications')}
                  aria-label="Open notifications"
                  className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] text-[#475569] hover:border-[#93C5FD] hover:text-[#1D4ED8] transition-colors"
                >
                  <Bell className="w-4 h-4" />
                  {unreadNotifications > 0 ? (
                    <span className="absolute -top-1 -right-1 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#1D4ED8] px-1 text-[10px] font-bold text-white">
                      {unreadNotifications}
                    </span>
                  ) : null}
                </button>

                <div className="hidden sm:block">
                  <ProfileMenu
                    variant="navbar-light"
                    onSelectTab={(t) => onTabChange(t)}
                    onRequestLogout={openLogoutModal}
                  />
                </div>
              </>
            ) : null}
          </div>
        </header>

        <main
          ref={mainScrollRef}
          className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden"
        >
          <div className="min-h-full flex flex-col">
            <div
              className={`flex-1 p-3 sm:p-6 lg:p-8 w-full mx-auto transition-[max-width] duration-300 ease-in-out ${
                desktopOpen ? 'max-w-7xl' : 'max-w-full'
              }`}
            >
              <motion.div
                key={activeTab}
                initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              >
                {children}
              </motion.div>
            </div>

            <PortalFooter />
          </div>
        </main>
      </div>

      <LogoutConfirmModal
        open={logoutConfirmOpen}
        loading={loggingOut}
        success={logoutSuccess}
        error={logoutError}
        onCancel={closeLogoutModal}
        onConfirm={handleConfirmLogout}
      />
    </div>
  );
}

