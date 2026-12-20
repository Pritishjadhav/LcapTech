import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

type ThemeToggleVariant = 'navbar-dark' | 'navbar-light' | 'portal' | 'auth';

interface ThemeToggleProps {
  variant?: ThemeToggleVariant;
  className?: string;
}

const INITIAL_DELAY_MS = 2500;
const CYCLE_DURATION_S = 1.5;
const ATTENTION_DURATION_MS = 6000;

// Module-level flags reset on every full page load / refresh,
// preventing duplicate triggers across desktop/mobile twins or SPA route changes.
let attentionStartedThisLoad = false;
let userInteractedThisLoad = false;

export function ThemeToggle({ variant = 'portal', className = '' }: ThemeToggleProps) {
  const { isDark, toggleTheme } = useTheme();
  const shouldReduceMotion = useReducedMotion();
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const [showAttention, setShowAttention] = useState(false);

  // Always show the opposite theme that the user will switch to next
  const nextLabel = isDark ? 'Light Mode' : 'Dark Mode';
  const ariaTooltip = isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode';
  const attentionTooltip = isDark
    ? 'Experience LCAPTECH in Light Mode'
    : 'Experience LCAPTECH in Dark Mode';

  // Trigger a 6s attention animation 2.5s after every full page load (Light or Dark Mode)
  useEffect(() => {
    if (shouldReduceMotion || typeof window === 'undefined') {
      setShowAttention(false);
      return undefined;
    }
    if (attentionStartedThisLoad || userInteractedThisLoad) {
      return undefined;
    }

    let hideTimer: number | null = null;
    const startTimer = window.setTimeout(() => {
      if (attentionStartedThisLoad || userInteractedThisLoad) return;

      // Only activate on the currently visible toggle instance (desktop vs mobile twin)
      const el = wrapperRef.current;
      if (!el || el.offsetParent === null) return;

      attentionStartedThisLoad = true;
      setShowAttention(true);

      hideTimer = window.setTimeout(() => {
        setShowAttention(false);
      }, ATTENTION_DURATION_MS);
    }, INITIAL_DELAY_MS);

    return () => {
      window.clearTimeout(startTimer);
      if (hideTimer !== null) window.clearTimeout(hideTimer);
    };
  }, [shouldReduceMotion]);

  const handleToggle = () => {
    userInteractedThisLoad = true;
    attentionStartedThisLoad = true;
    setShowAttention(false);
    toggleTheme();
  };

  const variantClasses: Record<ThemeToggleVariant, string> = {
    'navbar-dark': isDark
      ? 'border-[#334155] bg-[#162133]/95 text-[#F8FAFC] hover:bg-[#1E293B] hover:border-[#60A5FA] focus-visible:outline-[#22D3EE]'
      : 'border-white/50 bg-white/95 text-[#0B1F3A] hover:bg-white hover:border-[#93C5FD] focus-visible:outline-[#22D3EE]',
    'navbar-light':
      'border-[#CBD5E1] bg-[#FFFFFF] text-[#0F172A] hover:border-[#1D4ED8] hover:text-[#1D4ED8] dark:border-[#334155] dark:bg-[#162133] dark:text-[#F8FAFC] dark:hover:border-[#60A5FA] dark:hover:text-[#93C5FD] focus-visible:outline-[#1D4ED8]',
    portal:
      'border-[#E2E8F0] bg-[#FFFFFF] text-[#0F172A] hover:bg-[#EFF6FF] hover:border-[#93C5FD] hover:text-[#1D4ED8] dark:border-[#334155] dark:bg-[#162133] dark:text-[#F8FAFC] dark:hover:bg-[#1E293B] dark:hover:border-[#60A5FA] dark:hover:text-[#93C5FD]',
    auth:
      'border-[#CBD5E1] bg-[#FFFFFF]/95 text-[#0F172A] hover:bg-[#EFF6FF] hover:border-[#93C5FD] hover:text-[#1D4ED8] dark:border-[#334155] dark:bg-[#162133]/95 dark:text-[#F8FAFC] dark:hover:bg-[#1E293B] dark:hover:border-[#60A5FA]',
  };

  const attentionActive = showAttention && !shouldReduceMotion;

  return (
    <div ref={wrapperRef} className="relative inline-flex shrink-0 items-center">
      {/* Expanding soft glow rings, breathing aura, travelling border light & sparkle particles */}
      <AnimatePresence>
        {attentionActive && (
          <motion.div
            key="nudge-aura"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-[3px] rounded-full"
          >
            {/* Expanding glow ring 1 */}
            <motion.span
              animate={{ scale: [1, 1.32], opacity: [0.75, 0] }}
              transition={{ duration: CYCLE_DURATION_S, repeat: Infinity, ease: 'easeOut' }}
              className="absolute inset-0 rounded-full border-2 border-[#22D3EE]/80 shadow-[0_0_14px_rgba(34,211,238,0.55)]"
            />

            {/* Expanding glow ring 2 (staggered) */}
            <motion.span
              animate={{ scale: [1, 1.42], opacity: [0.6, 0] }}
              transition={{
                duration: CYCLE_DURATION_S,
                repeat: Infinity,
                delay: CYCLE_DURATION_S / 2,
                ease: 'easeOut',
              }}
              className="absolute inset-0 rounded-full border border-[#3B82F6]/75"
            />

            {/* Smooth blinking & breathing blue-cyan glow */}
            <motion.span
              animate={{ opacity: [0.55, 1, 0.55], scale: [1, 1.08, 1] }}
              transition={{ duration: CYCLE_DURATION_S, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute inset-0 rounded-full shadow-[0_0_22px_4px_rgba(34,211,238,0.6),0_0_12px_2px_rgba(59,130,246,0.55)]"
            />

            {/* Travelling light around the entire button border */}
            <span className="absolute inset-0 rounded-full overflow-hidden p-[2px]">
              <motion.span
                animate={{ rotate: 360 }}
                transition={{ duration: CYCLE_DURATION_S, repeat: Infinity, ease: 'linear' }}
                className="absolute left-1/2 top-1/2 h-[260%] w-[260%] -translate-x-1/2 -translate-y-1/2"
                style={{
                  background:
                    'conic-gradient(from 0deg, transparent 0deg, rgba(59,130,246,0.95) 45deg, rgba(34,211,238,1) 95deg, rgba(147,197,253,0.9) 130deg, transparent 190deg)',
                }}
              />
            </span>

            {/* Animated 4-point sparkle particles around the button */}
            {[
              { pos: '-top-2 left-2', delay: 0, size: 'h-3 w-3' },
              { pos: '-top-1.5 right-1', delay: 0.38, size: 'h-2.5 w-2.5' },
              { pos: '-bottom-2 left-3.5', delay: 0.75, size: 'h-2.5 w-2.5' },
              { pos: '-bottom-1.5 right-3', delay: 1.12, size: 'h-3 w-3' },
            ].map((sp, i) => (
              <motion.svg
                key={i}
                viewBox="0 0 12 12"
                className={`absolute ${sp.pos} ${sp.size} text-[#22D3EE] drop-shadow-[0_0_6px_rgba(34,211,238,0.95)]`}
                animate={{
                  scale: [0.35, 1.25, 0.35],
                  opacity: [0.25, 1, 0.25],
                  rotate: [0, 45, 0],
                }}
                transition={{
                  duration: CYCLE_DURATION_S,
                  repeat: Infinity,
                  delay: sp.delay,
                  ease: 'easeInOut',
                }}
              >
                <path
                  d="M6 0L7.3 4.7L12 6L7.3 7.3L6 12L4.7 7.3L0 6L4.7 4.7Z"
                  fill="currentColor"
                />
              </motion.svg>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        type="button"
        onClick={handleToggle}
        title={ariaTooltip}
        aria-label={ariaTooltip}
        aria-pressed={isDark}
        animate={attentionActive ? { scale: [1, 1.08, 1] } : { scale: 1 }}
        transition={
          attentionActive
            ? { duration: CYCLE_DURATION_S, repeat: Infinity, ease: 'easeInOut' }
            : { duration: 0.2 }
        }
        whileHover={shouldReduceMotion ? undefined : { scale: 1.04 }}
        whileTap={shouldReduceMotion ? undefined : { scale: 0.95 }}
        className={`relative z-10 inline-flex h-9 sm:h-10 w-9 sm:w-auto sm:px-3.5 shrink-0 items-center justify-center gap-2 overflow-hidden rounded-full border text-xs sm:text-[13px] font-semibold shadow-xs transition-colors duration-300 whitespace-nowrap ${
          attentionActive ? 'border-[#38BDF8]' : ''
        } ${variantClasses[variant]} ${className}`}
      >
        {/* Premium animated gradient background inside button during attention state */}
        <AnimatePresence>
          {attentionActive && (
            <motion.span
              key="attention-gradient-bg"
              initial={{ opacity: 0 }}
              animate={{
                opacity: 1,
                backgroundPosition: ['0% 50%', '100% 50%', '0% 50%'],
              }}
              exit={{ opacity: 0 }}
              transition={{
                opacity: { duration: 0.3 },
                backgroundPosition: {
                  duration: CYCLE_DURATION_S,
                  repeat: Infinity,
                  ease: 'easeInOut',
                },
              }}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-full"
              style={{
                backgroundSize: '200% 200%',
                backgroundImage: isDark
                  ? 'linear-gradient(120deg, rgba(15,23,42,0.95), rgba(30,64,175,0.85), rgba(8,145,178,0.85), rgba(15,23,42,0.95))'
                  : 'linear-gradient(120deg, #FFFFFF, #DBEAFE, #CFFAFE, #FFFFFF)',
              }}
            />
          )}
        </AnimatePresence>

        <span className="relative z-10 inline-flex items-center justify-center gap-2">
          <AnimatePresence mode="wait" initial={false}>
            {isDark ? (
              <motion.span
                key="to-light-sun"
                initial={
                  shouldReduceMotion ? { opacity: 1 } : { rotate: -80, scale: 0.65, opacity: 0 }
                }
                animate={
                  attentionActive
                    ? { rotate: [0, 180, 360], scale: 1, opacity: 1 }
                    : { rotate: 0, scale: 1, opacity: 1 }
                }
                exit={
                  shouldReduceMotion ? { opacity: 0 } : { rotate: 80, scale: 0.65, opacity: 0 }
                }
                transition={
                  attentionActive
                    ? {
                        rotate: { duration: CYCLE_DURATION_S * 2, repeat: Infinity, ease: 'linear' },
                        scale: { duration: 0.3 },
                        opacity: { duration: 0.3 },
                      }
                    : { duration: shouldReduceMotion ? 0 : 0.32, ease: [0.22, 1, 0.36, 1] }
                }
                className="inline-flex items-center justify-center text-amber-400"
              >
                <Sun className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
              </motion.span>
            ) : (
              <motion.span
                key="to-dark-moon"
                initial={
                  shouldReduceMotion ? { opacity: 1 } : { rotate: 80, scale: 0.65, opacity: 0 }
                }
                animate={
                  attentionActive
                    ? { rotate: [0, -22, 16, 0], scale: 1, opacity: 1 }
                    : { rotate: 0, scale: 1, opacity: 1 }
                }
                exit={
                  shouldReduceMotion ? { opacity: 0 } : { rotate: -80, scale: 0.65, opacity: 0 }
                }
                transition={
                  attentionActive
                    ? {
                        rotate: {
                          duration: CYCLE_DURATION_S,
                          repeat: Infinity,
                          ease: 'easeInOut',
                        },
                        scale: { duration: 0.3 },
                        opacity: { duration: 0.3 },
                      }
                    : { duration: shouldReduceMotion ? 0 : 0.32, ease: [0.22, 1, 0.36, 1] }
                }
                className="inline-flex items-center justify-center text-[#1E3A8A]"
              >
                <Moon className="h-4 w-4" strokeWidth={2.15} aria-hidden="true" />
              </motion.span>
            )}
          </AnimatePresence>
          <span className="hidden sm:inline">{nextLabel}</span>
        </span>
      </motion.button>

      {/* Floating suggestion tooltip below the button */}
      <AnimatePresence>
        {attentionActive && (
          <motion.div
            key="theme-suggestion-tooltip"
            role="status"
            initial={{ opacity: 0, y: -6, scale: 0.94 }}
            animate={{ opacity: 1, y: [0, -4, 0], scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.94 }}
            transition={{
              opacity: { duration: 0.3 },
              scale: { duration: 0.3 },
              y: { duration: CYCLE_DURATION_S, repeat: Infinity, ease: 'easeInOut' },
            }}
            className={`pointer-events-none absolute right-0 top-full mt-3 z-50 w-max max-w-[240px] rounded-xl border px-3.5 py-2 text-[11.5px] font-semibold backdrop-blur-md ${
              isDark
                ? 'border-[#38BDF8]/60 bg-[#0F172A]/95 text-[#F8FAFC] shadow-[0_12px_30px_-6px_rgba(34,211,238,0.35)]'
                : 'border-[#93C5FD] bg-white/95 text-[#0F172A] shadow-[0_12px_30px_-6px_rgba(37,99,235,0.3)]'
            }`}
          >
            {/* Top pointer arrow */}
            <span
              aria-hidden="true"
              className={`absolute -top-1.5 right-4 h-3 w-3 rotate-45 border-l border-t ${
                isDark
                  ? 'border-[#38BDF8]/60 bg-[#0F172A]/95'
                  : 'border-[#93C5FD] bg-white/95'
              }`}
            />
            <span className="relative inline-flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-gradient-to-r from-[#3B82F6] to-[#22D3EE] shadow-[0_0_8px_rgba(34,211,238,0.8)] shrink-0" />
              <span>{attentionTooltip}</span>
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
