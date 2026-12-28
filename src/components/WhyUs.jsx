import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import { SITE_INFO, WHY_US_CONTENT } from '../data/content';
import { getIcon } from './ui/icons';

const WHY_EASE = [0.22, 1, 0.36, 1];

/**
 * Abstract hexagonal architectural SVG backdrop paired with the LCAPTECH brand statement.
 * Pure light surfaces, fine geometric lines, and calm entrance reveals without spinning.
 */
function SignatureBrandStatement({ line1, line2, shouldReduceMotion }) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] px-6 py-6 sm:px-7 sm:py-7">
      {/* Subtle architectural hexagonal geometry */}
      <svg
        viewBox="0 0 220 140"
        aria-hidden="true"
        className="pointer-events-none absolute right-0 top-0 h-full w-auto opacity-95 select-none"
      >
        <motion.path
          d="M150 10 L195 36 V88 L150 114 L105 88 V36 Z"
          className="fill-[#EFF6FF] stroke-[#BFDBFE] dark:fill-[#1C2B40] dark:stroke-[#304158]"
          strokeWidth="1"
          initial={{ opacity: shouldReduceMotion ? 1 : 0, scale: shouldReduceMotion ? 1 : 0.94 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.65, ease: WHY_EASE }}
        />
        <motion.path
          d="M174 28 L208 48 V88 L174 108 L140 88 V48 Z"
          className="fill-[#ECFEFF] stroke-[#67E8F9] dark:fill-[#162235] dark:stroke-[#22D3EE]/45"
          fillOpacity="0.65"
          strokeWidth="0.9"
          initial={{ opacity: shouldReduceMotion ? 1 : 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.75, delay: 0.12, ease: WHY_EASE }}
        />
        <motion.path
          d="M84 62 L150 24 L214 62"
          fill="none"
          className="stroke-[#CBD5E1] dark:stroke-[#304158]"
          strokeWidth="0.9"
          initial={{ pathLength: shouldReduceMotion ? 1 : 0 }}
          whileInView={{ pathLength: 1 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.85, ease: WHY_EASE }}
        />
        <line x1="150" y1="6" x2="150" y2="128" className="stroke-[#E2E8F0] dark:stroke-[#304158]" strokeWidth="0.8" />
      </svg>

      <div className="relative z-10 max-w-xs">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#0E7490] mb-2">
          Brand Mandate
        </p>
        <p className="font-heading text-2xl sm:text-[26px] font-extrabold tracking-tight text-[#0F172A] leading-[1.15]">
          <span className="block">{line1}</span>
          <span className="block text-[#1D4ED8] mt-0.5">{line2}</span>
        </p>
      </div>
    </div>
  );
}

export function WhyUs() {
  const {
    eyebrow,
    headingLine1,
    headingLine2,
    description,
    statementLine1,
    statementLine2,
    benchmarkNote,
    cards,
  } = WHY_US_CONTENT;
  const shouldReduceMotion = useReducedMotion();

  return (
    <section
      id="about"
      aria-labelledby="about-heading"
      className="bg-[#F8FAFC] py-12 md:py-16 border-y border-[#E2E8F0]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Top Editorial Header + Signature Hexagonal Statement */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 items-center pb-8 border-b border-[#E2E8F0]">
          <motion.div
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.5, ease: WHY_EASE }}
            className="lg:col-span-7"
          >
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#1D4ED8] mb-2.5">
              {eyebrow}
            </p>
            <h2
              id="about-heading"
              className="font-heading text-2xl sm:text-3xl lg:text-[34px] font-bold tracking-tight text-[#0F172A] leading-tight"
            >
              <span>{headingLine1}</span>
              <span className="block text-[#1D4ED8] mt-0.5">{headingLine2}</span>
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[#64748B] leading-relaxed max-w-xl">
              {description}
            </p>
          </motion.div>

          <div className="lg:col-span-5">
            <SignatureBrandStatement
              line1={statementLine1}
              line2={statementLine2}
              shouldReduceMotion={Boolean(shouldReduceMotion)}
            />
          </div>
        </div>

        {/* Six Brand Principles — Two Horizontal Editorial Rows (3 per row, No Cards) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 border-b border-[#E2E8F0]">
          {cards.map((principle, index) => {
            const Icon = getIcon(principle.icon);

            return (
              <motion.div
                key={principle.number}
                initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{
                  duration: shouldReduceMotion ? 0 : 0.45,
                  delay: shouldReduceMotion ? 0 : index * 0.05,
                  ease: WHY_EASE,
                }}
                className={[
                  'py-5 px-1 sm:px-5 border-[#E2E8F0]',
                  index < 5 ? 'border-b' : 'border-b-0',
                  index < 4 ? 'sm:border-b' : 'sm:border-b-0',
                  index < 3 ? 'lg:border-b' : 'lg:border-b-0',
                  index % 2 === 1 ? 'sm:border-l' : 'sm:border-l-0',
                  index % 3 !== 0 ? 'lg:border-l lg:pl-6' : 'lg:border-l-0 lg:pl-0',
                ].join(' ')}
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#EFF6FF] text-[#1D4ED8]"
                    >
                      <Icon className="w-3.5 h-3.5" strokeWidth={1.9} />
                    </span>
                    <span className="font-heading text-xs font-semibold tracking-wider text-[#64748B] tabular-nums">
                      {principle.number}
                    </span>
                  </div>
                </div>

                <h3 className="font-heading text-[15px] font-bold text-[#0F172A] leading-snug">
                  {principle.title}
                </h3>

                <p className="mt-1.5 text-sm text-[#64748B] leading-relaxed">
                  {principle.description}
                </p>
              </motion.div>
            );
          })}
        </div>

        {/* Integrated Horizontal Consultation Strip */}
        <div className="mt-6 rounded-xl border border-[#BFDBFE]/80 bg-[#EFF6FF]/75 px-5 py-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="font-heading text-base font-bold text-[#0F172A]">
              Built around your business.
            </p>
            <p className="mt-0.5 text-sm text-[#475569]">
              Based in {SITE_INFO.location}. Delivering enterprise technology solutions worldwide.
            </p>
            {benchmarkNote ? (
              <p className="mt-1.5 text-[11.5px] text-[#64748B]">
                {benchmarkNote}
              </p>
            ) : null}
          </div>

          <a
            href="#contact"
            className="group inline-flex shrink-0 items-center justify-center gap-3 rounded-full bg-gradient-to-r from-[#1D4ED8] to-[#2563EB] hover:from-[#1E40AF] hover:to-[#1D4ED8] pl-5 pr-2 py-2 text-sm font-semibold text-white shadow-sm shadow-[#1D4ED8]/20 transition-all duration-250 hover:-translate-y-0.5 active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-2"
          >
            <span>Schedule a Consultation</span>
            <span
              aria-hidden="true"
              className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/15 transition-transform duration-250 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            >
              <ArrowUpRight className="w-4 h-4" />
            </span>
          </a>
        </div>
      </div>
    </section>
  );
}
