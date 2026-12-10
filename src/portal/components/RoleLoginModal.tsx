import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Briefcase, ShieldCheck, UserCheck, X } from 'lucide-react';
import { Logo } from '../../components/ui/Logo';

interface RoleLoginModalProps {
  open: boolean;
  onClose: () => void;
}

const ROLES = [
  {
    title: 'Employee Login',
    subtitle: 'Submit daily work hours, track approvals, download salary receipts & manage profile.',
    to: '/employee/login',
    icon: UserCheck,
    accent: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
  },
  {
    title: 'Manager Login',
    subtitle: 'Review assigned team work logs, approve or reject submissions, and view team summaries.',
    to: '/manager/login',
    icon: Briefcase,
    accent: 'bg-[#ECFEFF] text-[#0E7490] border-[#A5F3FC]',
  },
  {
    title: 'Admin Login',
    subtitle: 'Manage employees, managers, hourly rates, payroll calculations, and PDF receipts.',
    to: '/admin/login',
    icon: ShieldCheck,
    accent: 'bg-[#F8FAFC] text-[#0F172A] border-[#CBD5E1]',
  },
];

export function RoleLoginModal({ open, onClose }: RoleLoginModalProps) {
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#0F172A]/45 backdrop-blur-[2px]"
            aria-hidden="true"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="role-login-heading"
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-lg rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 sm:p-7 shadow-[0_24px_60px_-16px_rgba(15,23,42,0.22)]"
          >
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#E2E8F0]">
              <div>
                <Logo compact />
                <h2
                  id="role-login-heading"
                  className="mt-3 font-heading text-xl font-bold text-[#0F172A]"
                >
                  Select Portal Login
                </h2>
                <p className="mt-1 text-sm text-[#64748B]">
                  Choose your role to access the LCAPTECH Employee &amp; Payroll System.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close role selection"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E8F0] text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-5 space-y-3">
              {ROLES.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={onClose}
                    className="group flex items-center justify-between gap-4 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] hover:border-[#1D4ED8]/50 hover:bg-[#F8FAFC] p-4 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <span
                        className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${item.accent}`}
                      >
                        <Icon className="w-5 h-5" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-heading text-sm sm:text-base font-bold text-[#0F172A] group-hover:text-[#1D4ED8] transition-colors">
                          {item.title}
                        </p>
                        <p className="mt-0.5 text-xs sm:text-sm text-[#64748B] leading-snug">
                          {item.subtitle}
                        </p>
                      </div>
                    </div>

                    <ArrowRight className="w-4 h-4 shrink-0 text-[#94A3B8] group-hover:text-[#1D4ED8] group-hover:translate-x-0.5 transition-all" />
                  </Link>
                );
              })}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}

