import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

type ThemeToggleVariant = 'navbar-dark' | 'navbar-light' | 'portal' | 'auth';

interface ThemeToggleProps {
  variant?: ThemeToggleVariant;
  className?: string;
}

export function ThemeToggle({ variant = 'portal', className = '' }: ThemeToggleProps) {
  const { isDark, toggleTheme } = useTheme();
  const shouldReduceMotion = useReducedMotion();

  // Always show the opposite theme that the user will switch to next
  const nextLabel = isDark ? 'Light Mode' : 'Dark Mode';
  const tooltip = isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode';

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

  return (
    <motion.button
      type="button"
      onClick={toggleTheme}
      title={tooltip}
      aria-label={tooltip}
      aria-pressed={isDark}
      whileHover={shouldReduceMotion ? undefined : { scale: 1.03 }}
      whileTap={shouldReduceMotion ? undefined : { scale: 0.95 }}
      className={`relative inline-flex h-9 sm:h-10 w-9 sm:w-auto sm:px-3.5 shrink-0 items-center justify-center gap-2 rounded-full border text-xs sm:text-[13px] font-semibold shadow-xs transition-colors duration-200 whitespace-nowrap ${variantClasses[variant]} ${className}`}
    >
      <AnimatePresence mode="wait" initial={false}>
        {isDark ? (
          <motion.span
            key="to-light-sun"
            initial={shouldReduceMotion ? { opacity: 1 } : { rotate: -75, scale: 0.65, opacity: 0 }}
            animate={{ rotate: 0, scale: 1, opacity: 1 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { rotate: 75, scale: 0.65, opacity: 0 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="inline-flex items-center justify-center text-amber-400"
          >
            <Sun className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
          </motion.span>
        ) : (
          <motion.span
            key="to-dark-moon"
            initial={shouldReduceMotion ? { opacity: 1 } : { rotate: 75, scale: 0.65, opacity: 0 }}
            animate={{ rotate: 0, scale: 1, opacity: 1 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { rotate: -75, scale: 0.65, opacity: 0 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="inline-flex items-center justify-center text-[#1E3A8A]"
          >
            <Moon className="h-4 w-4" strokeWidth={2.15} aria-hidden="true" />
          </motion.span>
        )}
      </AnimatePresence>
      <span className="hidden sm:inline">{nextLabel}</span>
    </motion.button>
  );
}
