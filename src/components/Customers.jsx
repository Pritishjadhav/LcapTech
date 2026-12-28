import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Building2, CheckCircle2 } from 'lucide-react';
import { CUSTOMERS_CONTENT } from '../data/content';

const CUST_EASE = [0.22, 1, 0.36, 1];

const BADGE_STYLES = {
  blue: 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8] dark:bg-[#1E3A5F]/60 dark:border-[#3B82F6]/40 dark:text-[#93C5FD]',
  purple:
    'bg-[#F5F3FF] border-[#DDD6FE] text-[#6D28D9] dark:bg-[#2E1065]/60 dark:border-[#8B5CF6]/40 dark:text-[#DDD6FE]',
  amber:
    'bg-[#FFFBEB] border-[#FDE68A] text-[#B45309] dark:bg-[#451A03]/60 dark:border-[#F59E0B]/40 dark:text-[#FDE68A]',
};

export function Customers() {
  const { eyebrow, heading, subtitle, items } = CUSTOMERS_CONTENT;
  const shouldReduceMotion = useReducedMotion();

  return (
    <section
      id="customers"
      aria-labelledby="customers-heading"
      className="bg-[#FFFFFF] dark:bg-[#0B1220] py-14 md:py-20 border-t border-[#E2E8F0] dark:border-[#1E293B]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.5, ease: CUST_EASE }}
          className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-8 md:pb-10"
        >
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#1D4ED8] dark:text-[#60A5FA] mb-2">
              {eyebrow}
            </p>
            <h2
              id="customers-heading"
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
          {items.map((customer, idx) => {
            const metricStyle = BADGE_STYLES[customer.accent] || BADGE_STYLES.blue;

            return (
              <motion.article
                key={customer.id}
                initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{
                  duration: shouldReduceMotion ? 0 : 0.45,
                  delay: shouldReduceMotion ? 0 : idx * 0.08,
                  ease: CUST_EASE,
                }}
                className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] dark:border-[#243247] bg-[#F8FAFC] dark:bg-[#131D2E] p-5 sm:p-6 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.1)]"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-[#64748B] dark:text-[#94A3B8] text-xs font-medium mb-1">
                        <Building2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">{customer.industry}</span>
                      </div>
                      <h3 className="font-heading text-lg font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                        {customer.name}
                      </h3>
                    </div>

                    <div
                      className={`shrink-0 rounded-xl border px-3 py-1.5 text-center ${metricStyle}`}
                    >
                      <p className="font-heading text-sm font-extrabold leading-none">
                        {customer.metric}
                      </p>
                      <p className="mt-1 text-[10px] font-medium leading-none opacity-85">
                        {customer.metricLabel}
                      </p>
                    </div>
                  </div>

                  <ul className="space-y-2 border-t border-[#E2E8F0] dark:border-[#243247] pt-3.5">
                    {customer.highlights.map((hl) => (
                      <li
                        key={hl}
                        className="flex items-start gap-2 text-[13px] text-[#334155] dark:text-[#CBD5E1] leading-snug"
                      >
                        <CheckCircle2
                          className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#60A5FA] shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>{hl}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-5 pt-3 border-t border-[#E2E8F0]/70 dark:border-[#243247] flex flex-wrap gap-1.5">
                  {customer.tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center rounded-md border border-[#E2E8F0] dark:border-[#304158] bg-[#FFFFFF] dark:bg-[#0F172A] px-2 py-0.5 text-[11px] font-medium text-[#475569] dark:text-[#CBD5E1]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
