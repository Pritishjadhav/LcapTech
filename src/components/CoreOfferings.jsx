import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { CORE_OFFERINGS_CONTENT } from '../data/content';
import { getIcon } from './ui/icons';

const OFFERINGS_EASE = [0.22, 1, 0.36, 1];

const ACCENT_STYLES = {
  blue: {
    bar: 'bg-[#1D4ED8] dark:bg-[#3B82F6]',
    badge: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE] dark:bg-[#1E3A5F]/60 dark:text-[#60A5FA] dark:border-[#1D4ED8]/40',
    iconBox: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE] dark:bg-[#1E3A5F]/70 dark:text-[#60A5FA] dark:border-[#3B82F6]/35',
    hoverBorder: 'hover:border-[#93C5FD] dark:hover:border-[#3B82F6]/60',
    cta: 'text-[#1D4ED8] dark:text-[#60A5FA]',
    check: 'text-[#1D4ED8] dark:text-[#60A5FA]',
  },
  amber: {
    bar: 'bg-[#D97706] dark:bg-[#F59E0B]',
    badge: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A] dark:bg-[#451A03]/50 dark:text-[#FBBF24] dark:border-[#D97706]/40',
    iconBox: 'bg-[#FFFBEB] text-[#D97706] border-[#FDE68A] dark:bg-[#451A03]/60 dark:text-[#FBBF24] dark:border-[#F59E0B]/35',
    hoverBorder: 'hover:border-[#FCD34D] dark:hover:border-[#F59E0B]/60',
    cta: 'text-[#B45309] dark:text-[#FBBF24]',
    check: 'text-[#D97706] dark:text-[#FBBF24]',
  },
  purple: {
    bar: 'bg-[#7C3AED] dark:bg-[#A78BFA]',
    badge: 'bg-[#F5F3FF] text-[#6D28D9] border-[#DDD6FE] dark:bg-[#2E1065]/50 dark:text-[#C4B5FD] dark:border-[#7C3AED]/40',
    iconBox: 'bg-[#F5F3FF] text-[#7C3AED] border-[#DDD6FE] dark:bg-[#2E1065]/60 dark:text-[#C4B5FD] dark:border-[#8B5CF6]/35',
    hoverBorder: 'hover:border-[#C4B5FD] dark:hover:border-[#8B5CF6]/60',
    cta: 'text-[#6D28D9] dark:text-[#C4B5FD]',
    check: 'text-[#7C3AED] dark:text-[#A78BFA]',
  },
};

export function CoreOfferings() {
  const { eyebrow, heading, subtitle, items } = CORE_OFFERINGS_CONTENT;
  const shouldReduceMotion = useReducedMotion();

  return (
    <section
      id="offerings"
      aria-labelledby="offerings-heading"
      className="bg-[#FFFFFF] dark:bg-[#0B1220] py-12 md:py-16 border-b border-[#E2E8F0] dark:border-[#1E293B]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.5, ease: OFFERINGS_EASE }}
          className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-8 md:pb-10"
        >
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#1D4ED8] dark:text-[#60A5FA] mb-2">
              {eyebrow}
            </p>
            <h2
              id="offerings-heading"
              className="font-heading text-2xl sm:text-3xl lg:text-[34px] font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC] leading-tight"
            >
              {heading}
            </h2>
          </div>

          <p className="text-sm sm:text-base text-[#64748B] dark:text-[#94A3B8] leading-relaxed max-w-xl lg:text-right">
            {subtitle}
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 lg:gap-6">
          {items.map((item, idx) => {
            const Icon = getIcon(item.icon);
            const accent = ACCENT_STYLES[item.accent] || ACCENT_STYLES.blue;

            return (
              <motion.article
                key={item.id}
                initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{
                  duration: shouldReduceMotion ? 0 : 0.45,
                  delay: shouldReduceMotion ? 0 : idx * 0.08,
                  ease: OFFERINGS_EASE,
                }}
                className={[
                  'group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-[#E2E8F0] dark:border-[#243247]',
                  'bg-[#FFFFFF] dark:bg-[#131D2E] p-5 sm:p-6 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.12)]',
                  'transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_32px_-16px_rgba(15,23,42,0.16)]',
                  accent.hoverBorder,
                ].join(' ')}
              >
                {/* Top Accent Bar */}
                <span
                  className={`absolute inset-x-0 top-0 h-[3px] ${accent.bar}`}
                  aria-hidden="true"
                />

                <div>
                  <div className="flex items-center justify-between gap-3 mb-4">
                    <div
                      className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border ${accent.iconBox}`}
                    >
                      <Icon className="w-5 h-5" strokeWidth={1.9} aria-hidden="true" />
                    </div>
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-mono font-semibold ${accent.badge}`}
                    >
                      {item.number}
                    </span>
                  </div>

                  <h3 className="font-heading text-lg font-bold text-[#0F172A] dark:text-[#F8FAFC] leading-snug">
                    {item.title}
                  </h3>

                  <p className="mt-2.5 text-[13.5px] leading-relaxed text-[#475569] dark:text-[#CBD5E1]">
                    {item.description}
                  </p>

                  <ul className="mt-4 space-y-1.5 border-t border-[#F1F5F9] dark:border-[#1E293B] pt-3.5">
                    {item.highlights.map((hl) => (
                      <li
                        key={hl}
                        className="flex items-center gap-2 text-[12.5px] font-medium text-[#334155] dark:text-[#CBD5E1]"
                      >
                        <CheckCircle2
                          className={`w-3.5 h-3.5 shrink-0 ${accent.check}`}
                          aria-hidden="true"
                        />
                        <span>{hl}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-5 pt-2">
                  <a
                    href={item.href}
                    className={`inline-flex items-center gap-1.5 text-[13.5px] font-semibold ${accent.cta} transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] rounded`}
                  >
                    <span>{item.ctaLabel}</span>
                    <ArrowRight
                      className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1"
                      aria-hidden="true"
                    />
                  </a>
                </div>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
