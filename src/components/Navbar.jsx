import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  BarChart3,
  Boxes,
  Building2,
  GitBranch,
  Info,
  Layers,
  LogIn,
  Mail,
  Menu,
  X,
} from 'lucide-react';
import { NAV_LINKS, SITE_INFO } from '../data/content';
import { useScrollSpy } from '../hooks/useScrollSpy';
import { Logo } from './ui/Logo';
import { useAuth } from '../portal/context/AuthContext';
import { RoleLoginModal } from '../portal/components/RoleLoginModal';
import { ProfileMenu } from '../portal/components/ProfileMenu';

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
  industries: Building2,
  about: Info,
  process: GitBranch,
  contact: Mail,
};

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const NAVBAR_EASE = [0.22, 1, 0.36, 1];
const NAVBAR_DURATION = 0.65;

export function Navbar() {
  const [isPastHero, setIsPastHero] = useState(false);
  const [heroHeight, setHeroHeight] = useState(720);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const { user } = useAuth();

  const shouldReduceMotion = useReducedMotion();

  const headerRef = useRef(null);
  const drawerRef = useRef(null);
  const hamburgerRef = useRef(null);
  const closeBtnRef = useRef(null);

  const sectionIds = useMemo(() => ['home', ...NAV_LINKS.map((l) => l.id)], []);
  const activeId = useScrollSpy(sectionIds);

  // Single unified Framer Motion controller driving all navbar visual properties in lockstep
  const transitionProgress = useMotionValue(0);

  const overlayOpacity = transitionProgress;
  const logoHexFill = useTransform(transitionProgress, [0, 1], ['#122C50', '#0B1F3A']);
  const logoHexStroke = useTransform(transitionProgress, [0, 1], ['#06B6D4', '#1D4ED8']);
  const logoLcapColor = useTransform(transitionProgress, [0, 1], ['#FFFFFF', '#0B1F3A']);
  const logoTechColor = useTransform(transitionProgress, [0, 1], ['#06B6D4', '#1D4ED8']);

  const linkColor = useTransform(transitionProgress, [0, 1], ['#F8FAFC', '#0F172A']);
  const underlineColor = useTransform(transitionProgress, [0, 1], ['#22D3EE', '#1D4ED8']);

  const hamburgerColor = useTransform(transitionProgress, [0, 1], ['#FFFFFF', '#0F172A']);
  const hamburgerBorder = useTransform(
    transitionProgress,
    [0, 1],
    ['rgba(255, 255, 255, 0.25)', '#E2E8F0']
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
                {/* Backdrop Overlay */}
                <motion.div
                  key="mobile-nav-backdrop"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.25, ease: 'easeOut' }}
                  onClick={() => closeDrawer(true)}
                  aria-hidden="true"
                  className="fixed inset-0 bg-[#0F172A]/45 backdrop-blur-[2px]"
                />

                {/* Left-Side Navigation Drawer */}
                <motion.aside
                  key="mobile-nav-drawer"
                  ref={drawerRef}
                  id="mobile-nav-drawer"
                  role="dialog"
                  aria-modal="true"
                  aria-label="Mobile navigation"
                  initial={{ x: '-100%' }}
                  animate={{ x: 0 }}
                  exit={{ x: '-100%' }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  className="fixed top-0 left-0 w-[70vw] min-w-[244px] max-w-[360px] h-screen h-[100dvh] bg-gradient-to-b from-white to-[#F8FAFC] border-r border-line shadow-[12px_0_32px_-8px_rgba(15,23,42,0.18)] flex flex-col overscroll-contain pl-[env(safe-area-inset-left)] pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
                >
                  {/* Top Header */}
                  <div className="flex items-center justify-between gap-2 px-3.5 sm:px-5 h-[60px] border-b border-line shrink-0">
                    <a
                      href="#home"
                      onClick={() => closeDrawer(false)}
                      aria-label={`${SITE_INFO.name} Home`}
                      className="inline-flex items-center min-h-[44px] rounded-lg"
                    >
                      <Logo compact />
                    </a>
                    <button
                      ref={closeBtnRef}
                      type="button"
                      onClick={() => closeDrawer(true)}
                      aria-label="Close navigation menu"
                      className="inline-flex items-center justify-center w-11 h-11 rounded-lg text-navy hover:bg-surface-alt hover:text-brand-blue border border-line transition-colors shrink-0"
                    >
                      <X className="w-5 h-5" aria-hidden="true" />
                    </button>
                  </div>

                  {/* Independently Scrollable Navigation Links */}
                  <nav
                    aria-label="Mobile primary"
                    className="flex-1 overflow-y-auto px-3 py-3"
                  >
                    <ul className="space-y-1">
                      {NAV_LINKS.map((link) => {
                        const isActive = activeId === link.id;
                        const Icon = NAV_ICON_MAP[link.id] || Layers;

                        return (
                          <li key={link.id}>
                            <a
                              href={link.href}
                              onClick={() => closeDrawer(false)}
                              aria-current={isActive ? 'location' : undefined}
                              className={[
                                'relative flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-[16px] leading-snug font-medium min-h-[44px] transition-colors duration-150',
                                isActive
                                  ? 'bg-brand-soft text-brand-blue font-semibold'
                                  : 'text-navy hover:bg-surface-alt hover:text-brand-blue active:bg-brand-soft',
                              ].join(' ')}
                            >
                              {isActive && (
                                <span
                                  className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-brand-blue"
                                  aria-hidden="true"
                                />
                              )}
                              <Icon
                                className={[
                                  'w-5 h-5 shrink-0',
                                  isActive ? 'text-brand-blue' : 'text-ink-body',
                                ].join(' ')}
                                strokeWidth={1.85}
                                aria-hidden="true"
                              />
                              <span className="truncate">{link.label}</span>
                            </a>
                          </li>
                        );
                      })}
                    </ul>
                  </nav>

                  {/* Compact Pinned Bottom CTA */}
                  <div className="px-4 py-3.5 border-t border-line bg-[#F8FAFC] space-y-2.5 shrink-0">
                    {user ? (
                      <ProfileMenu variant="sidebar" />
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          closeDrawer(false);
                          setLoginModalOpen(true);
                        }}
                        className="w-full inline-flex items-center justify-center gap-2 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] hover:bg-[#DBEAFE] px-4 py-2.5 text-[14px] font-semibold text-[#1D4ED8] transition-colors"
                      >
                        <LogIn className="w-4 h-4" />
                        <span>Login</span>
                      </button>
                    )}
                    <ConnectPillButton
                      fullWidth
                      onClick={() => closeDrawer(false)}
                    />
                    <div className="text-center space-y-0.5">
                      <p className="text-xs font-semibold text-navy">
                        {SITE_INFO.tagline}
                      </p>
                      <p className="text-[11px] text-ink-body truncate">
                        {SITE_INFO.email} &bull; {SITE_INFO.phoneDisplay}
                      </p>
                    </div>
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

            {/* Desktop Navigation: Clean text-only links with animated left-to-right underline */}
            <motion.nav
              aria-label="Primary"
              style={{ color: linkColor }}
              className="hidden lg:flex items-center gap-6 xl:gap-7"
            >
              {NAV_LINKS.map((link) => {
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

            {/* Desktop CTA + Mobile Hamburger */}
            <div className="flex items-center gap-2 shrink-0">
              <div className="hidden lg:flex items-center gap-2.5">
                {user ? (
                  <ProfileMenu variant={isPastHero ? 'navbar-light' : 'navbar-dark'} />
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

              <motion.button
                ref={hamburgerRef}
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-expanded={drawerOpen}
                aria-controls="mobile-nav-drawer"
                aria-label="Open navigation menu"
                style={{
                  color: hamburgerColor,
                  borderColor: hamburgerBorder,
                }}
                className={[
                  'lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border',
                  isPastHero
                    ? 'hover:bg-surface-subtle focus-visible:outline-[#1D4ED8]'
                    : 'hover:bg-white/10 focus-visible:outline-brand-cyan',
                ].join(' ')}
              >
                <Menu className="w-5 h-5" aria-hidden="true" />
              </motion.button>
            </div>
          </div>
        </div>
      </header>

      {mobileDrawerPortal}
      <RoleLoginModal open={loginModalOpen} onClose={() => setLoginModalOpen(false)} />
    </>
  );
}
