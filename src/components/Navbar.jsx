import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from 'framer-motion';
import {
  ArrowUpRight,
  Award,
  BarChart3,
  Bot,
  Boxes,
  Building2,
  ChevronDown,
  GitBranch,
  Info,
  Layers,
  LogIn,
  Mail,
  Menu,
  ShieldCheck,
  X,
} from 'lucide-react';
import { NAV_LINKS, SITE_INFO, SOLUTIONS_DROPDOWN_LINKS } from '../data/content';
import { useScrollSpy } from '../hooks/useScrollSpy';
import { useTheme } from '../context/ThemeContext';
import { ThemeToggle } from './ThemeToggle';
import { Logo } from './ui/Logo';
import { useAuth } from '../portal/context/AuthContext';
const RoleLoginModal = lazy(() =>
  import('../portal/components/RoleLoginModal').then((m) => ({ default: m.RoleLoginModal }))
);
const ProfileMenu = lazy(() =>
  import('../portal/components/ProfileMenu').then((m) => ({ default: m.ProfileMenu }))
);

function ConnectPillButton({ fullWidth = false, onClick, className = '' }) {
  return (
    <a
      href="#contact"
      onClick={onClick}
      className={[
        'group items-center rounded-full bg-gradient-to-r from-[#1D4ED8] to-[#2563EB] text-white',
        'font-semibold tracking-tight whitespace-nowrap',
        fullWidth
          ? 'flex w-full justify-between h-[44px] pl-5 pr-1.5 gap-3 text-[14.5px]'
          : 'inline-flex justify-center h-[40px] pl-4 pr-1.5 gap-2.5 text-[14px]',
        'shadow-[0_3px_10px_-2px_rgba(29,78,216,0.24)]',
        'transition-all duration-[250ms] ease-out',
        'hover:from-[#1E40AF] hover:to-[#1D4ED8] hover:shadow-[0_6px_14px_-3px_rgba(29,78,216,0.32)]',
        'motion-safe:hover:-translate-y-[1.5px] motion-safe:active:translate-y-0 motion-safe:active:scale-[0.985]',
        'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]',
        className,
      ].join(' ')}
    >
      <span>Let&apos;s Connect</span>
      <span
        aria-hidden="true"
        className={[
          'inline-flex items-center justify-center rounded-full bg-white/20 border border-white/25 shrink-0 transition-colors duration-[250ms] group-hover:bg-white/30',
          fullWidth ? 'w-8 h-8' : 'w-7 h-7',
        ].join(' ')}
      >
        <ArrowUpRight
          className={[
            'text-white transition-transform duration-[250ms] ease-out motion-safe:group-hover:translate-x-[1.5px] motion-safe:group-hover:-translate-y-[1.5px]',
            fullWidth ? 'w-4 h-4' : 'w-3.5 h-3.5',
          ].join(' ')}
          strokeWidth={2.2}
        />
      </span>
    </a>
  );
}

const NAV_ICON_MAP = {
  services: Layers,
  powerbi: BarChart3,
  mendix: Boxes,
  'cyber-security': ShieldCheck,
  'enterprise-ai': Bot,
  industries: Building2,
  customers: Award,
  about: Info,
  process: GitBranch,
  contact: Mail,
};

const SOLUTIONS_IDS = new Set(['services', 'powerbi', 'mendix', 'cyber-security', 'enterprise-ai']);
const TOP_LEVEL_NAV_LINKS = NAV_LINKS.filter((l) => !SOLUTIONS_IDS.has(l.id));

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const NAVBAR_EASE = [0.22, 1, 0.36, 1];
const NAVBAR_DURATION = 0.65;

export function Navbar() {
  const [isPastHero, setIsPastHero] = useState(false);
  const [heroHeight, setHeroHeight] = useState(720);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [solutionsOpen, setSolutionsOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const { user } = useAuth();
  const { isDark } = useTheme();

  const shouldReduceMotion = useReducedMotion();

  const headerRef = useRef(null);
  const drawerRef = useRef(null);
  const solutionsRef = useRef(null);
  const hamburgerRef = useRef(null);
  const closeBtnRef = useRef(null);

  const sectionIds = useMemo(() => ['home', 'offerings', ...NAV_LINKS.map((l) => l.id)], []);
  const activeId = useScrollSpy(sectionIds);
  const isSolutionsActive = SOLUTIONS_IDS.has(activeId) || activeId === 'offerings';

  // Single unified Framer Motion controller driving all navbar visual properties in lockstep
  const transitionProgress = useMotionValue(0);

  const overlayOpacity = transitionProgress;
  const logoHexFill = useTransform(
    transitionProgress,
    [0, 1],
    ['#122C50', isDark ? '#162235' : '#0B1F3A']
  );
  const logoHexStroke = useTransform(
    transitionProgress,
    [0, 1],
    ['#06B6D4', isDark ? '#3B82F6' : '#1D4ED8']
  );
  const logoLcapColor = useTransform(
    transitionProgress,
    [0, 1],
    ['#FFFFFF', isDark ? '#F1F5F9' : '#0B1F3A']
  );
  const logoTechColor = useTransform(
    transitionProgress,
    [0, 1],
    ['#06B6D4', isDark ? '#60A5FA' : '#1D4ED8']
  );

  const linkColor = useTransform(
    transitionProgress,
    [0, 1],
    ['#F8FAFC', isDark ? '#F1F5F9' : '#0F172A']
  );
  const underlineColor = useTransform(
    transitionProgress,
    [0, 1],
    ['#22D3EE', isDark ? '#3B82F6' : '#1D4ED8']
  );

  const hamburgerColor = useTransform(
    transitionProgress,
    [0, 1],
    ['#FFFFFF', isDark ? '#F1F5F9' : '#0F172A']
  );
  const hamburgerBorder = useTransform(
    transitionProgress,
    [0, 1],
    ['rgba(255, 255, 255, 0.25)', isDark ? '#2A3B50' : '#E2E8F0']
  );

  const motionLogoColors = useMemo(
    () => ({
      hexFill: logoHexFill,
      hexStroke: logoHexStroke,
      lcapColor: logoLcapColor,
      techColor: logoTechColor,
    }),
    [logoHexFill, logoHexStroke, logoLcapColor, logoTechColor]
  );

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!solutionsOpen) return;
    const handleOutside = (e) => {
      if (solutionsRef.current && !solutionsRef.current.contains(e.target)) {
        setSolutionsOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setSolutionsOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [solutionsOpen]);

  // Animate single MotionValue smoothly whenever `isPastHero` changes; interrupted runs continue from current value
  useEffect(() => {
    if (shouldReduceMotion) {
      transitionProgress.set(isPastHero ? 1 : 0);
      return;
    }

    const controls = animate(transitionProgress, isPastHero ? 1 : 0, {
      duration: NAVBAR_DURATION,
      ease: NAVBAR_EASE,
    });

    return () => controls.stop();
  }, [isPastHero, shouldReduceMotion, transitionProgress]);

  // Dynamically detect the Hero-to-next-section boundary relative to the navbar's bottom edge
  useEffect(() => {
    const heroEl = document.getElementById('home');
    const headerEl = headerRef.current;
    if (!heroEl || !headerEl) return;

    let rafId = 0;

    const evaluateBoundary = () => {
      rafId = 0;
      const navbarBottom = headerEl.getBoundingClientRect().bottom || 64;
      const whiteEdgeEl = heroEl.lastElementChild;
      const nextSectionEl = heroEl.nextElementSibling;

      const boundaryTop =
        whiteEdgeEl && whiteEdgeEl.classList.contains('bg-white')
          ? whiteEdgeEl.getBoundingClientRect().top
          : nextSectionEl
            ? nextSectionEl.getBoundingClientRect().top
            : heroEl.getBoundingClientRect().bottom;

      // 3px hysteresis prevents repeated state flips right at the boundary
      setIsPastHero((prev) => {
        if (!prev && boundaryTop <= navbarBottom) return true;
        if (prev && boundaryTop > navbarBottom + 3) return false;
        return prev;
      });
    };

    const updateHeroHeight = () => {
      const measured = heroEl.offsetHeight;
      if (measured > 0) {
        setHeroHeight((prev) => (Math.abs(prev - measured) > 2 ? measured : prev));
      }
      scheduleEvaluation();
    };

    const scheduleEvaluation = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(evaluateBoundary);
    };

    updateHeroHeight();

    window.addEventListener('scroll', scheduleEvaluation, { passive: true });
    window.addEventListener('resize', updateHeroHeight, { passive: true });
    window.addEventListener('hashchange', scheduleEvaluation);

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(updateHeroHeight)
        : null;
    if (resizeObserver) {
      resizeObserver.observe(heroEl);
      resizeObserver.observe(headerEl);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', scheduleEvaluation);
      window.removeEventListener('resize', updateHeroHeight);
      window.removeEventListener('hashchange', scheduleEvaluation);
      resizeObserver?.disconnect();
    };
  }, []);

  const restoreScrollAndInert = useCallback(() => {
    document.body.style.overflow = '';
    const mainEl = document.querySelector('main');
    const footerEl = document.querySelector('footer');
    if (headerRef.current) headerRef.current.inert = false;
    if (mainEl) mainEl.inert = false;
    if (footerEl) footerEl.inert = false;
  }, []);

  const closeDrawer = useCallback(
    (restoreFocus = false) => {
      restoreScrollAndInert();
      setDrawerOpen(false);
      if (restoreFocus) {
        requestAnimationFrame(() => {
          hamburgerRef.current?.focus();
        });
      }
    },
    [restoreScrollAndInert]
  );

  // Lock body scroll, mark background inert, focus close button, and trap Tab + Escape
  useEffect(() => {
    if (!drawerOpen) {
      restoreScrollAndInert();
      return;
    }

    document.body.style.overflow = 'hidden';
    const mainEl = document.querySelector('main');
    const footerEl = document.querySelector('footer');
    if (headerRef.current) headerRef.current.inert = true;
    if (mainEl) mainEl.inert = true;
    if (footerEl) footerEl.inert = true;

    const rafId = requestAnimationFrame(() => {
      closeBtnRef.current?.focus();
    });

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeDrawer(true);
        return;
      }

      if (e.key === 'Tab' && drawerRef.current) {
        const focusables = Array.from(
          drawerRef.current.querySelectorAll(FOCUSABLE_SELECTOR)
        );
        if (focusables.length === 0) return;

        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener('keydown', handleKeyDown);
      restoreScrollAndInert();
    };
  }, [drawerOpen, closeDrawer, restoreScrollAndInert]);

  // Automatically close drawer when resizing to desktop breakpoint (>= 1024px)
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const handleMediaChange = (e) => {
      if (e.matches && drawerOpen) {
        closeDrawer(false);
      }
    };
    mq.addEventListener('change', handleMediaChange);
    return () => mq.removeEventListener('change', handleMediaChange);
  }, [drawerOpen, closeDrawer]);

  const mobileDrawerPortal =
    mounted && typeof document !== 'undefined'
      ? createPortal(
          <AnimatePresence>
            {drawerOpen && (
              <div className="lg:hidden fixed inset-0 z-50">
                {/* Soft Frosted-Glass Light Backdrop Overlay */}
                <motion.div
                  key="mobile-nav-backdrop"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: shouldReduceMotion ? 0 : 0.22, ease: 'easeOut' }}
                  onClick={() => closeDrawer(true)}
                  aria-hidden="true"
                  className="fixed inset-0 bg-[#F1F5F9]/65 backdrop-blur-[6px]"
                />

                {/* Left-Side Navigation Drawer (70–75% width, light enterprise theme) */}
                <motion.aside
                  key="mobile-nav-drawer"
                  ref={drawerRef}
                  id="mobile-nav-drawer"
                  role="dialog"
                  aria-modal="true"
                  aria-label="Mobile navigation"
                  initial={shouldReduceMotion ? { x: 0, opacity: 1 } : { x: '-100%' }}
                  animate={{ x: 0, opacity: 1 }}
                  exit={shouldReduceMotion ? { opacity: 0 } : { x: '-100%' }}
                  transition={{ duration: shouldReduceMotion ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] }}
                  className="fixed top-0 left-0 w-[74vw] min-w-[260px] max-w-[330px] h-[100dvh] bg-gradient-to-b from-[#FFFFFF] via-[#FFFFFF] to-[#F8FAFC] dark:from-[#101827] dark:via-[#101827] dark:to-[#0B1220] border-r border-[#E2E8F0] shadow-[16px_0_40px_-12px_rgba(15,23,42,0.14)] flex flex-col overscroll-contain overflow-x-hidden pl-[env(safe-area-inset-left)] pt-[env(safe-area-inset-top)]"
                >
                  {/* Aligned Top Header */}
                  <div className="flex items-center justify-between gap-2 px-4 h-[60px] border-b border-[#E2E8F0] bg-[#FFFFFF] shrink-0">
                    <a
                      href="#home"
                      onClick={() => closeDrawer(false)}
                      aria-label={`${SITE_INFO.name} Home`}
                      className="inline-flex items-center min-h-[40px] rounded-lg"
                    >
                      <Logo compact />
                    </a>
                    <motion.button
                      ref={closeBtnRef}
                      type="button"
                      onClick={() => closeDrawer(true)}
                      aria-label="Close navigation menu"
                      whileHover={shouldReduceMotion ? undefined : { rotate: 90 }}
                      whileTap={shouldReduceMotion ? undefined : { scale: 0.92 }}
                      transition={{ duration: 0.2 }}
                      className="inline-flex items-center justify-center w-9 h-9 rounded-xl text-[#475569] bg-[#F8FAFC] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] border border-[#E2E8F0] hover:border-[#BFDBFE] transition-colors shrink-0"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </motion.button>
                  </div>

                  {/* Independently Scrollable Navigation Links */}
                  <nav
                    aria-label="Mobile primary"
                    className="flex-1 overflow-y-auto overscroll-contain px-3 py-3"
                  >
                    <p className="px-2.5 pb-1.5 text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#64748B]">
                      Navigation
                    </p>
                    <ul className="space-y-1">
                      {NAV_LINKS.map((link, idx) => {
                        const isActive = activeId === link.id;
                        const Icon = NAV_ICON_MAP[link.id] || Layers;

                        return (
                          <motion.li
                            key={link.id}
                            initial={
                              shouldReduceMotion ? { opacity: 1, x: 0 } : { opacity: 0, x: -10 }
                            }
                            animate={{ opacity: 1, x: 0 }}
                            transition={{
                              duration: shouldReduceMotion ? 0 : 0.22,
                              delay: shouldReduceMotion ? 0 : 0.04 + idx * 0.032,
                              ease: [0.22, 1, 0.36, 1],
                            }}
                          >
                            <a
                              href={link.href}
                              onClick={() => closeDrawer(false)}
                              aria-current={isActive ? 'location' : undefined}
                              className={[
                                'relative flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-[14.5px] leading-snug min-h-[42px] transition-all duration-150',
                                isActive
                                  ? 'bg-[#EFF6FF] text-[#1D4ED8] font-semibold border border-[#BFDBFE]/80 shadow-[0_1px_3px_rgba(29,78,216,0.08)]'
                                  : 'text-[#334155] font-medium border border-transparent hover:bg-[#F8FAFC] hover:text-[#1D4ED8] active:bg-[#EFF6FF]',
                              ].join(' ')}
                            >
                              {isActive && (
                                <span
                                  className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-[#1D4ED8]"
                                  aria-hidden="true"
                                />
                              )}
                              <span
                                className={[
                                  'inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors',
                                  isActive
                                    ? 'bg-[#DBEAFE]/70 text-[#1D4ED8]'
                                    : 'bg-[#F8FAFC] text-[#64748B]',
                                ].join(' ')}
                                aria-hidden="true"
                              >
                                <Icon className="w-4 h-4" strokeWidth={1.9} />
                              </span>
                              <span className="truncate">{link.label}</span>
                            </a>
                          </motion.li>
                        );
                      })}
                    </ul>
                  </nav>

                  {/* Dedicated Bottom Section with Generous Safe-Area Spacing */}
                  <div className="px-4 pt-3.5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] border-t border-[#E2E8F0] bg-[#FFFFFF] space-y-2.5 shrink-0 shadow-[0_-4px_16px_-8px_rgba(15,23,42,0.06)]">
                    <a
                      href="#contact"
                      onClick={() => closeDrawer(false)}
                      className="flex w-full items-center justify-between rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] hover:bg-[#EFF6FF] hover:border-[#93C5FD] px-3.5 h-[42px] text-[13.5px] font-semibold text-[#0F172A] hover:text-[#1D4ED8] transition-colors"
                    >
                      <span>Let&apos;s Connect</span>
                      <ArrowUpRight className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
                    </a>

                    {user ? (
                      <Suspense fallback={null}>
                        <ProfileMenu variant="sidebar" />
                      </Suspense>
                    ) : (
                      <motion.button
                        type="button"
                        onClick={() => {
                          closeDrawer(false);
                          setLoginModalOpen(true);
                        }}
                        whileHover={shouldReduceMotion ? undefined : { y: -1 }}
                        whileTap={shouldReduceMotion ? undefined : { scale: 0.985 }}
                        className="group flex w-full items-center justify-between rounded-2xl bg-gradient-to-r from-[#1D4ED8] to-[#2563EB] hover:from-[#1E40AF] hover:to-[#1D4ED8] px-4 h-[46px] text-[14.5px] font-semibold text-white shadow-[0_8px_20px_-6px_rgba(29,78,216,0.45)] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-2"
                      >
                        <span className="inline-flex items-center gap-2.5">
                          <LogIn className="w-4 h-4" aria-hidden="true" />
                          <span>Login to Portal</span>
                        </span>
                        <span
                          aria-hidden="true"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/20 border border-white/25 transition-transform duration-200 motion-safe:group-hover:translate-x-0.5"
                        >
                          <ArrowUpRight className="w-3.5 h-3.5 text-white" />
                        </span>
                      </motion.button>
                    )}

                    <p className="text-center text-[11px] font-medium text-[#64748B] pt-0.5 truncate">
                      {SITE_INFO.tagline}
                    </p>
                  </div>
                </motion.aside>
              </div>
            )}
          </AnimatePresence>,
          document.body
        )
      : null;

  return (
    <>
      <header
        ref={headerRef}
        className="fixed top-0 inset-x-0 z-40"
      >
        {/* Base Layer: Permanently mounted, fully opaque Hero gradient */}
        <div
          aria-hidden="true"
          className="absolute inset-0 overflow-hidden pointer-events-none bg-[#071321]"
        >
          <div
            className="relative w-full bg-hero-surface"
            style={{ height: `${heroHeight}px` }}
          />
        </div>

        {/* Overlay Layer: Permanently mounted white navbar + border + shadow animated purely via opacity */}
        <motion.div
          aria-hidden="true"
          style={{ opacity: overlayOpacity }}
          className="absolute inset-0 pointer-events-none bg-white border-b border-[#E2E8F0] shadow-[0_4px_16px_-4px_rgba(15,23,42,0.08)]"
        />

        {/* Navbar Foreground Content */}
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-[60px] lg:h-16 gap-4">
            {/* Brand Logo */}
            <a
              href="#home"
              aria-label={`${SITE_INFO.name} Home`}
              className={[
                'inline-flex items-center min-h-[44px] shrink-0 rounded-lg',
                isPastHero ? 'focus-visible:outline-[#1D4ED8]' : 'focus-visible:outline-brand-cyan',
              ].join(' ')}
            >
              <Logo compact motionColors={motionLogoColors} />
            </a>

            {/* Desktop Navigation: Solutions Dropdown + Direct Section Links */}
            <motion.nav
              aria-label="Primary"
              style={{ color: linkColor }}
              className="hidden lg:flex items-center gap-5 xl:gap-6"
            >
              {/* Solutions Dropdown */}
              <div
                ref={solutionsRef}
                className="relative"
                onMouseEnter={() => setSolutionsOpen(true)}
                onMouseLeave={() => setSolutionsOpen(false)}
              >
                <button
                  type="button"
                  onClick={() => setSolutionsOpen((prev) => !prev)}
                  aria-expanded={solutionsOpen}
                  aria-haspopup="true"
                  className={[
                    'group relative bg-transparent border-0 shadow-none px-0.5 py-2 text-[14.5px] min-h-[40px] inline-flex items-center gap-1',
                    'transition-colors duration-[250ms] ease-out motion-reduce:transition-none',
                    'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 rounded-sm',
                    isSolutionsActive ? 'font-semibold' : 'font-medium',
                    isPastHero
                      ? [
                          'focus-visible:outline-[#1D4ED8]',
                          isSolutionsActive ? 'text-[#1D4ED8]' : 'text-inherit hover:text-[#1D4ED8]',
                        ].join(' ')
                      : [
                          'focus-visible:outline-[#22D3EE]',
                          isSolutionsActive ? 'text-[#22D3EE]' : 'text-inherit hover:text-[#22D3EE]',
                        ].join(' '),
                  ].join(' ')}
                >
                  <span>Solutions</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-200 ${
                      solutionsOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                  <motion.span
                    style={{ backgroundColor: underlineColor }}
                    className={[
                      'pointer-events-none absolute left-0 right-0 bottom-1 h-[2px] rounded-full origin-left',
                      'transition-transform duration-[250ms] ease-out motion-reduce:transition-none',
                      isSolutionsActive ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100',
                    ].join(' ')}
                    aria-hidden="true"
                  />
                </button>

                <AnimatePresence>
                  {solutionsOpen ? (
                    <motion.div
                      initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 4 }}
                      transition={{ duration: 0.16 }}
                      className="absolute left-0 top-full pt-2 w-72 z-50"
                    >
                      <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#243247] bg-[#FFFFFF] dark:bg-[#101827] p-2 shadow-[0_16px_40px_-12px_rgba(15,23,42,0.22)]">
                        {SOLUTIONS_DROPDOWN_LINKS.map((item) => {
                          const Icon = NAV_ICON_MAP[item.id] || Layers;
                          const itemActive = activeId === item.id;
                          return (
                            <a
                              key={item.id}
                              href={item.href}
                              onClick={() => setSolutionsOpen(false)}
                              className={[
                                'flex items-start gap-2.5 rounded-xl px-3 py-2.5 transition-colors',
                                itemActive
                                  ? 'bg-[#EFF6FF] dark:bg-[#1E3A5F]/60 text-[#1D4ED8] dark:text-[#60A5FA]'
                                  : 'text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#F8FAFC] dark:hover:bg-[#162235]',
                              ].join(' ')}
                            >
                              <Icon className="w-4 h-4 mt-0.5 shrink-0 text-[#1D4ED8] dark:text-[#60A5FA]" aria-hidden="true" />
                              <div className="min-w-0">
                                <p className="text-[13px] font-semibold leading-tight">{item.label}</p>
                                <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5 leading-snug">
                                  {item.description}
                                </p>
                              </div>
                            </a>
                          );
                        })}
                      </div>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>

              {TOP_LEVEL_NAV_LINKS.map((link) => {
                const isActive = activeId === link.id;
                return (
                  <a
                    key={link.id}
                    href={link.href}
                    aria-current={isActive ? 'location' : undefined}
                    className={[
                      'group relative bg-transparent border-0 shadow-none px-0.5 py-2 text-[14.5px] min-h-[40px] inline-flex items-center',
                      'transition-colors duration-[250ms] ease-out motion-reduce:transition-none',
                      'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 rounded-sm',
                      isActive ? 'font-semibold' : 'font-medium',
                      isPastHero
                        ? [
                            'focus-visible:outline-[#1D4ED8]',
                            isActive ? 'text-[#1D4ED8]' : 'text-inherit hover:text-[#1D4ED8]',
                          ].join(' ')
                        : [
                            'focus-visible:outline-[#22D3EE]',
                            isActive ? 'text-[#22D3EE]' : 'text-inherit hover:text-[#22D3EE]',
                          ].join(' '),
                    ].join(' ')}
                  >
                    <span>{link.label}</span>
                    <motion.span
                      style={{ backgroundColor: underlineColor }}
                      className={[
                        'pointer-events-none absolute left-0 right-0 bottom-1 h-[2px] rounded-full origin-left',
                        'transition-transform duration-[250ms] ease-out motion-reduce:transition-none',
                        isActive ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100',
                      ].join(' ')}
                      aria-hidden="true"
                    />
                  </a>
                );
              })}
            </motion.nav>

            {/* Desktop CTA + Theme Switcher + Mobile Hamburger */}
            <div className="flex items-center gap-2 shrink-0">
              <div className="hidden lg:flex items-center gap-2.5">
                <ThemeToggle variant={isPastHero ? 'navbar-light' : 'navbar-dark'} />
                {user ? (
                  <Suspense fallback={null}>
                    <ProfileMenu variant={isPastHero ? 'navbar-light' : 'navbar-dark'} />
                  </Suspense>
                ) : (
                  <button
                    type="button"
                    onClick={() => setLoginModalOpen(true)}
                    className={[
                      'inline-flex items-center gap-1.5 rounded-full h-10 px-4 text-[13.5px] font-semibold border transition-all duration-300',
                      isPastHero
                        ? 'border-[#CBD5E1] bg-[#FFFFFF] text-[#0F172A] hover:border-[#1D4ED8] hover:text-[#1D4ED8]'
                        : 'border-white/25 bg-white/10 text-white hover:bg-white/20',
                    ].join(' ')}
                  >
                    <LogIn className="w-4 h-4" />
                    <span>Login</span>
                  </button>
                )}
                <ConnectPillButton />
              </div>

              <div className="lg:hidden flex items-center gap-2">
                <ThemeToggle variant={isPastHero ? 'navbar-light' : 'navbar-dark'} />
              </div>

              <motion.button
                ref={hamburgerRef}
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-expanded={drawerOpen}
                aria-controls="mobile-nav-drawer"
                aria-label="Open navigation menu"
                whileTap={shouldReduceMotion ? undefined : { scale: 0.94 }}
                style={{
                  color: hamburgerColor,
                  borderColor: hamburgerBorder,
                }}
                className={[
                  'lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-xl border transition-colors',
                  isPastHero
                    ? 'hover:bg-surface-subtle focus-visible:outline-[#1D4ED8]'
                    : 'hover:bg-white/10 focus-visible:outline-brand-cyan',
                ].join(' ')}
              >
                <motion.span
                  animate={{ rotate: drawerOpen ? 90 : 0, opacity: drawerOpen ? 0 : 1 }}
                  transition={{ duration: shouldReduceMotion ? 0 : 0.2 }}
                  className="inline-flex"
                  aria-hidden="true"
                >
                  <Menu className="w-5 h-5" />
                </motion.span>
              </motion.button>
            </div>
          </div>
        </div>
      </header>

      {mobileDrawerPortal}
      {loginModalOpen && (
        <Suspense fallback={null}>
          <RoleLoginModal open={loginModalOpen} onClose={() => setLoginModalOpen(false)} />
        </Suspense>
      )}
    </>
  );
}
