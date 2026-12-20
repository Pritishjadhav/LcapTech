import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Pause, Play } from 'lucide-react';
import { PLATFORM_LOGO_MAP } from '../ui/PlatformLogos';

const ECO_EASE = [0.22, 1, 0.36, 1];
const CYCLE_DURATION = 9.0;

// Balanced twin-wing architectural topology inside a 600x410 light SVG stage
const DESKTOP_LAYOUT = {
  'power-platform': {
    left: '19%',
    top: '15.6%',
    path: 'M 300 205 C 232 140, 178 96, 114 64',
    tWindow: [0, 0.04, 0.18, 0.28, 0.34, 1],
    illuminateWindow: [0, 0.14, 0.2, 0.28, 0.36, 1],
  },
  'power-bi': {
    left: '81%',
    top: '15.6%',
    path: 'M 300 205 C 368 140, 422 96, 486 64',
    tWindow: [0, 0.16, 0.3, 0.4, 0.46, 1],
    illuminateWindow: [0, 0.26, 0.32, 0.4, 0.48, 1],
  },
  'microsoft-fabric': {
    left: '16%',
    top: '50%',
    path: 'M 300 205 C 230 192, 166 196, 96 205',
    tWindow: [0, 0.28, 0.42, 0.52, 0.58, 1],
    illuminateWindow: [0, 0.38, 0.44, 0.52, 0.6, 1],
  },
  'power-apps': {
    left: '84%',
    top: '50%',
    path: 'M 300 205 C 370 192, 434 196, 504 205',
    tWindow: [0, 0.4, 0.54, 0.64, 0.7, 1],
    illuminateWindow: [0, 0.5, 0.56, 0.64, 0.72, 1],
  },
  mendix: {
    left: '19%',
    top: '84.4%',
    path: 'M 300 205 C 232 270, 178 314, 114 346',
    tWindow: [0, 0.52, 0.66, 0.76, 0.82, 1],
    illuminateWindow: [0, 0.62, 0.68, 0.76, 0.84, 1],
  },
  'power-automate': {
    left: '81%',
    top: '84.4%',
    path: 'M 300 205 C 368 270, 422 314, 486 346',
    tWindow: [0, 0.64, 0.78, 0.88, 0.94, 1],
    illuminateWindow: [0, 0.74, 0.8, 0.88, 0.96, 1],
  },
};

function CentralBrandHub({ visible, shouldReduceMotion }) {
  return (
    <motion.div
      initial={shouldReduceMotion ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.9 }}
      animate={visible ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.9 }}
      transition={{ duration: shouldReduceMotion ? 0 : 0.65, ease: ECO_EASE }}
      className="flex flex-col items-center select-none pointer-events-none"
    >
      <svg
        width="82"
        height="82"
        viewBox="0 0 84 84"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <path
          d="M42 4L74.9 23V61L42 80L9.1 61V23L42 4Z"
          className="fill-[#EFF6FF] stroke-[#BFDBFE] dark:fill-[#1C2B40] dark:stroke-[#304158]"
          strokeWidth="1.25"
        />
        <path
          d="M42 11L68.8 26.5V57.5L42 73L15.2 57.5V26.5L42 11Z"
          className="fill-[#FFFFFF] stroke-[#1D4ED8] dark:fill-[#162235] dark:stroke-[#60A5FA]"
          strokeWidth="1.6"
        />
        <path
          d="M34 33L25 42L34 51M50 33L59 42L50 51"
          className="stroke-[#06B6D4] dark:stroke-[#22D3EE]"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="42" cy="42" r="2.6" className="fill-[#1D4ED8] dark:fill-[#60A5FA]" />
      </svg>
      <span className="mt-1.5 font-heading text-[11px] font-extrabold tracking-[0.16em] text-[#0F172A]">
        LCAP<span className="text-[#1D4ED8]">TECH</span>
      </span>
    </motion.div>
  );
}

/**
 * Interactive Technology Ecosystem architecture stage + live platform detail panel.
 * Displays official brand-coloured SVG marks without rounded-square containers.
 */
export function EcosystemShowcase({ platforms, visible, sectionActive }) {
  const [selectedId, setSelectedId] = useState(platforms[0]?.id || 'power-platform');
  const [hoveredId, setHoveredId] = useState(null);
  const [userPaused, setUserPaused] = useState(false);

  const shouldReduceMotion = useReducedMotion();
  const isLooping = visible && sectionActive && !userPaused && !shouldReduceMotion;

  const activeId = hoveredId || selectedId;
  const activePlatform = platforms.find((p) => p.id === activeId) || platforms[0];
  const ActiveLogo = PLATFORM_LOGO_MAP[activePlatform.id];

  return (
    <div className="relative">
      {/* Soft radial ambient surface behind desktop illustration */}
      <div
        aria-hidden="true"
        className="hidden sm:block pointer-events-none absolute -inset-4 rounded-3xl bg-[radial-gradient(ellipse_72%_70%_at_50%_46%,#EFF6FF_0%,#ECFEFF_44%,rgba(248,250,252,0)_76%)] dark:bg-[radial-gradient(ellipse_72%_70%_at_50%_46%,rgba(30,58,138,0.28)_0%,rgba(8,145,178,0.14)_44%,rgba(11,18,32,0)_76%)]"
      />

      {/* Accessible Pause/Play control for continuous animations */}
      {!shouldReduceMotion && (
        <div className="relative z-30 flex items-center justify-between sm:justify-end mb-2.5 sm:mb-2">
          <span className="sm:hidden text-[11px] font-semibold uppercase tracking-[0.12em] text-[#1D4ED8]">
            Connected Stack
          </span>
          <button
            type="button"
            onClick={() => setUserPaused((p) => !p)}
            aria-label={userPaused ? 'Resume flow animation' : 'Pause flow animation'}
            aria-pressed={userPaused}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] sm:min-h-[40px] rounded-full border border-[#DBEAFE] bg-[#FFFFFF] text-xs font-semibold text-[#475569] hover:text-[#1D4ED8] hover:border-[#93C5FD] shadow-2xs transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
          >
            {userPaused ? (
              <>
                <Play className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
                <span>Resume flow</span>
              </>
            ) : (
              <>
                <Pause className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
                <span>Pause flow</span>
              </>
            )}
          </button>
        </div>
      )}

      {/* Desktop / Tablet Connected Architecture (>= 640px) */}
      <div className="hidden sm:block relative w-full max-w-[600px] mx-auto">
        <div className="relative w-full aspect-[600/410]">
          {/* Curved SVG Connection Paths & Gradient Signals */}
          <svg
            viewBox="0 0 600 410"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
            className="absolute inset-0 w-full h-full overflow-visible"
          >
            <defs>
              <linearGradient id="eco-light-signal" x1="96" y1="64" x2="504" y2="346" gradientUnits="userSpaceOnUse">
                <stop stopColor="#1D4ED8" />
                <stop offset="0.5" stopColor="#06B6D4" />
                <stop offset="1" stopColor="#1D4ED8" />
              </linearGradient>
            </defs>

            {/* Subtle architectural structural frame lines */}
            <line
              x1="60"
              y1="205"
              x2="540"
              y2="205"
              stroke="#E2E8F0"
              strokeWidth="0.8"
              strokeDasharray="3 6"
            />
            <line
              x1="300"
              y1="30"
              x2="300"
              y2="380"
              stroke="#E2E8F0"
              strokeWidth="0.8"
              strokeDasharray="3 6"
            />

            {platforms.map((platform, idx) => {
              const cfg = DESKTOP_LAYOUT[platform.id];
              if (!cfg) return null;
              const isSelected = activeId === platform.id;

              return (
                <g key={`${platform.id}-conn`}>
                  {/* Base curved architectural path */}
                  <motion.path
                    d={cfg.path}
                    stroke={isSelected ? '#1D4ED8' : '#CBD5E1'}
                    strokeWidth={isSelected ? 2 : 1.3}
                    strokeLinecap="round"
                    initial={shouldReduceMotion ? { pathLength: 1, opacity: 1 } : { pathLength: 0, opacity: 0 }}
                    animate={visible ? { pathLength: 1, opacity: 1 } : { pathLength: 0, opacity: 0 }}
                    transition={{
                      pathLength: {
                        duration: shouldReduceMotion ? 0 : 1.15,
                        delay: 0.18 + idx * 0.1,
                        ease: ECO_EASE,
                      },
                      opacity: { duration: 0.4, delay: 0.18 + idx * 0.1 },
                    }}
                    style={{ transition: 'stroke 250ms ease, stroke-width 250ms ease' }}
                  />

                  {/* Soft travelling gradient highlight along path */}
                  {isLooping && (
                    <motion.path
                      d={cfg.path}
                      stroke="url(#eco-light-signal)"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeDasharray="52 280"
                      initial={{ strokeDashoffset: 52, opacity: 0 }}
                      animate={{
                        strokeDashoffset: [52, 52, -160, -240, 52, 52],
                        opacity: [0, 0, 0.95, 0, 0, 0],
                      }}
                      transition={{
                        duration: CYCLE_DURATION,
                        times: cfg.tWindow,
                        repeat: Infinity,
                        ease: ECO_EASE,
                      }}
                    />
                  )}
                </g>
              );
            })}
          </svg>

          {/* Center LCAPTECH Symbol */}
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10">
            <CentralBrandHub visible={visible} shouldReduceMotion={shouldReduceMotion} />
          </div>

          {/* 6 Interactive Platform Nodes (44px official logos, no rounded-square containers) */}
          {platforms.map((platform, idx) => {
            const cfg = DESKTOP_LAYOUT[platform.id];
            if (!cfg) return null;
            const LogoMark = PLATFORM_LOGO_MAP[platform.id];
            const isSelected = activeId === platform.id;

            return (
              <div
                key={platform.id}
                style={{ left: cfg.left, top: cfg.top }}
                className="absolute -translate-x-1/2 -translate-y-1/2 z-20"
              >
                <motion.button
                  type="button"
                  onMouseEnter={() => setHoveredId(platform.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onFocus={() => setSelectedId(platform.id)}
                  onClick={() => setSelectedId(platform.id)}
                  aria-pressed={isSelected}
                  initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
                  animate={visible ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
                  transition={{
                    duration: shouldReduceMotion ? 0 : 0.55,
                    delay: shouldReduceMotion ? 0 : 0.2 + idx * 0.12,
                    ease: ECO_EASE,
                  }}
                  className={[
                    'group relative flex flex-col items-center gap-2 px-3 py-2 rounded-xl min-w-[96px] min-h-[44px]',
                    'transition-all duration-[280ms] [transition-timing-function:cubic-bezier(0.22,1,0.36,1)]',
                    'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]',
                    isSelected ? 'bg-[#FFFFFF]/95 shadow-[0_8px_22px_-8px_rgba(29,78,216,0.2)]' : 'bg-transparent hover:bg-[#FFFFFF]/75',
                  ].join(' ')}
                >
                  {/* Subtle sequential illumination ring when signal reaches node */}
                  <div className="relative flex items-center justify-center">
                    {isLooping && (
                      <motion.span
                        aria-hidden="true"
                        className="absolute -inset-2 rounded-full bg-[#06B6D4]/15 border border-[#06B6D4]/30 pointer-events-none"
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{
                          opacity: [0, 0, 1, 0.8, 0, 0],
                          scale: [0.9, 0.9, 1.06, 1.08, 0.95, 0.9],
                        }}
                        transition={{
                          duration: CYCLE_DURATION,
                          times: cfg.illuminateWindow,
                          repeat: Infinity,
                          ease: ECO_EASE,
                        }}
                      />
                    )}
                    {isSelected && (
                      <span
                        aria-hidden="true"
                        className="absolute -inset-2 rounded-full bg-[#EFF6FF] border border-[#93C5FD]/70 pointer-events-none"
                      />
                    )}
                    {LogoMark && (
                      <LogoMark className="relative w-11 h-11 transition-transform duration-[280ms] motion-safe:group-hover:scale-105" />
                    )}
                  </div>

                  <span
                    className={[
                      'text-xs sm:text-[13px] font-semibold tracking-tight whitespace-nowrap transition-colors duration-200',
                      isSelected
                        ? 'text-[#1D4ED8]'
                        : 'text-[#0F172A] group-hover:text-[#1D4ED8]',
                    ].join(' ')}
                  >
                    {platform.shortName}
                  </span>
                </motion.button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Mobile Clean Connected Flow (< 640px) */}
      <div className="sm:hidden relative z-10 rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] p-4 shadow-[0_6px_24px_-12px_rgba(15,23,42,0.08)]">
        <div className="flex flex-col items-center">
          <div className="relative z-10 rounded-2xl bg-gradient-to-b from-[#F8FAFC] to-[#EFF6FF] border border-[#DBEAFE] px-5 py-2.5 shadow-2xs">
            <CentralBrandHub visible={true} shouldReduceMotion={shouldReduceMotion} />
          </div>

          {/* Symmetrical animated twin-branch SVG flow connector */}
          <svg
            width="280"
            height="32"
            viewBox="0 0 280 32"
            fill="none"
            aria-hidden="true"
            className="w-full max-w-[280px] h-[32px] overflow-visible"
          >
            <defs>
              <linearGradient id="eco-mobile-signal" x1="70" y1="0" x2="210" y2="32" gradientUnits="userSpaceOnUse">
                <stop stopColor="#1D4ED8" />
                <stop offset="0.5" stopColor="#06B6D4" />
                <stop offset="1" stopColor="#1D4ED8" />
              </linearGradient>
            </defs>
            <path
              d="M 140 0 C 140 15, 70 11, 70 32"
              stroke="#BFDBFE"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <path
              d="M 140 0 C 140 15, 210 11, 210 32"
              stroke="#BFDBFE"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <line x1="140" y1="0" x2="140" y2="32" stroke="#DBEAFE" strokeWidth="1.4" strokeDasharray="3 3" />
            {isLooping && (
              <>
                <motion.path
                  d="M 140 0 C 140 15, 70 11, 70 32"
                  stroke="url(#eco-mobile-signal)"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeDasharray="18 80"
                  initial={{ strokeDashoffset: 18, opacity: 0.25 }}
                  animate={{ strokeDashoffset: [18, -68], opacity: [0.35, 1, 0.35] }}
                  transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                />
                <motion.path
                  d="M 140 0 C 140 15, 210 11, 210 32"
                  stroke="url(#eco-mobile-signal)"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeDasharray="18 80"
                  initial={{ strokeDashoffset: 18, opacity: 0.25 }}
                  animate={{ strokeDashoffset: [18, -68], opacity: [0.35, 1, 0.35] }}
                  transition={{ duration: 2.2, delay: 1.1, repeat: Infinity, ease: 'easeInOut' }}
                />
              </>
            )}
            <circle cx="140" cy="4" r="3" fill="#1D4ED8" />
          </svg>
        </div>

        {/* Symmetrical 2-column tree with central animated spine */}
        <div className="relative">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-0 bottom-3 -translate-x-1/2 w-[2px] bg-gradient-to-b from-[#BFDBFE] via-[#DBEAFE] to-transparent z-0"
          />

          <div className="relative z-10 grid grid-cols-2 gap-3">
            {platforms.map((platform) => {
              const LogoMark = PLATFORM_LOGO_MAP[platform.id];
              const isSelected = activeId === platform.id;
              const cfg = DESKTOP_LAYOUT[platform.id];

              return (
                <button
                  key={`m-${platform.id}`}
                  type="button"
                  onClick={() => setSelectedId(platform.id)}
                  aria-pressed={isSelected}
                  className={[
                    'relative flex flex-col items-center justify-center gap-2 px-2.5 py-3 rounded-xl min-h-[96px] text-center transition-all duration-200 opacity-100',
                    'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]',
                    isSelected
                      ? 'bg-[#EFF6FF] border border-[#1D4ED8] shadow-[0_6px_16px_-8px_rgba(29,78,216,0.28)]'
                      : 'bg-[#FFFFFF] border border-[#E2E8F0] hover:border-[#93C5FD]',
                  ].join(' ')}
                >
                  {isLooping && cfg && (
                    <motion.span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-xl border-2 border-[#06B6D4]/45"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: [0, 0, 0.85, 0.45, 0, 0] }}
                      transition={{
                        duration: CYCLE_DURATION,
                        times: cfg.illuminateWindow,
                        repeat: Infinity,
                        ease: ECO_EASE,
                      }}
                    />
                  )}
                  <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                    {LogoMark && <LogoMark className="w-7 h-7 shrink-0" />}
                  </div>
                  <span
                    className={[
                      'text-[12px] font-semibold leading-snug break-words',
                      isSelected ? 'text-[#1D4ED8]' : 'text-[#0F172A]',
                    ].join(' ')}
                  >
                    {platform.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Integrated Platform Detail Panel (Smooth 350ms content transitions) */}
      <div className="relative z-20 mt-3.5 sm:mt-2 rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] px-4 py-3.5 sm:px-6 sm:py-5 shadow-[0_6px_20px_-10px_rgba(15,23,42,0.08)]">
        <AnimatePresence mode="wait">
          <motion.div
            key={activePlatform.id}
            initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: -6 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.35, ease: ECO_EASE }}
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="flex items-center gap-4 min-w-0">
              {ActiveLogo && <ActiveLogo className="w-10 h-10 shrink-0" />}
              <div className="min-w-0">
                <h3 className="font-heading text-base sm:text-lg font-bold text-[#0F172A] tracking-tight">
                  {activePlatform.name}
                </h3>
                <p className="mt-0.5 text-sm text-[#64748B] leading-relaxed">
                  {activePlatform.description}
                </p>
              </div>
            </div>

            {activePlatform.href && (
              <a
                href={activePlatform.href}
                className="group inline-flex items-center gap-1.5 text-sm font-semibold text-[#1D4ED8] hover:text-[#1E40AF] shrink-0 min-h-[44px] self-start sm:self-center"
              >
                <span>View capability</span>
                <ArrowRight
                  className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </a>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
