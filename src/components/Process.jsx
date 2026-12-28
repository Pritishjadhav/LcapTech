import React, { useEffect, useRef, useState } from 'react';
import { motion, useInView, useReducedMotion } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import { PROCESS_CONTENT } from '../data/content';
import { PROCESS_ILLUSTRATION_MAP } from './process/ProcessIllustrations';

const PROCESS_EASE = [0.22, 1, 0.36, 1];

const PATH_SEGMENTS = [
  'M 100 24 C 165 8, 235 8, 300 24',
  'M 300 24 C 365 40, 435 40, 500 24',
  'M 500 24 C 565 8, 635 8, 700 24',
  'M 700 24 C 765 40, 835 40, 900 24',
];

const FULL_CURVE_PATH =
  'M 100 24 C 165 8, 235 8, 300 24 C 365 40, 435 40, 500 24 C 565 8, 635 8, 700 24 C 765 40, 835 40, 900 24';

export function Process() {
  const {
    eyebrow,
    headingPrefix,
    headingAccent,
    subtitle,
    quickWinTitle,
    quickWinDescription,
    quickWinCta,
    steps,
  } = PROCESS_CONTENT;
  const sectionRef = useRef(null);
  const isInView = useInView(sectionRef, { amount: 0.15 });
  const shouldReduceMotion = useReducedMotion();

  const [hoveredIndex, setHoveredIndex] = useState(null);
  const [flowStage, setFlowStage] = useState(0);

  const flowActive = isInView && !shouldReduceMotion;

  // Cycle the subtle pathway highlight pulse cleanly across stages 0..4 (~5.5s cycle)
  useEffect(() => {
    if (!flowActive) {
      return undefined;
    }

    const timer = window.setInterval(() => {
      setFlowStage((prev) => (prev + 1) % steps.length);
    }, 1100);

    return () => window.clearInterval(timer);
  }, [flowActive, steps.length]);

  return (
    <section
      id="process"
      ref={sectionRef}
      aria-labelledby="process-heading"
      className="bg-[#FFFFFF] py-11 md:py-14"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Compact Editorial Header */}
        <motion.div
          initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.5, ease: PROCESS_EASE }}
          className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-8 md:pb-10"
        >
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#1D4ED8] mb-2">
              {eyebrow}
            </p>
            <h2
              id="process-heading"
              className="font-heading text-2xl sm:text-3xl lg:text-[34px] font-bold tracking-tight text-[#0F172A] leading-tight"
            >
              <span>{headingPrefix} </span>
              <span className="text-[#1D4ED8]">{headingAccent}</span>
            </h2>
          </div>

          <p className="text-sm sm:text-base text-[#64748B] leading-relaxed max-w-lg lg:text-right">
            {subtitle}
          </p>
        </motion.div>

        {/* Continuous Delivery Journey */}
        <div className="relative">
          {/* Desktop & Tablet Curved Architectural Pathway */}
          <svg
            viewBox="0 0 1000 48"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="hidden md:block absolute top-1 lg:top-2 inset-x-0 w-full h-12 pointer-events-none"
          >
            <defs>
              <linearGradient id="process-flow-grad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#1D4ED8" />
                <stop offset="55%" stopColor="#2563EB" />
                <stop offset="100%" stopColor="#06B6D4" />
              </linearGradient>
            </defs>

            {/* Base light-blue curved track */}
            <path
              d={FULL_CURVE_PATH}
              fill="none"
              stroke="#BFDBFE"
              strokeWidth="1.75"
              strokeLinecap="round"
              opacity="0.75"
            />

            {/* Continuous travelling blue-to-cyan energy pulse along full path */}
            {flowActive && (
              <motion.path
                d={FULL_CURVE_PATH}
                fill="none"
                stroke="url(#process-flow-grad)"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeDasharray="165 880"
                animate={{ strokeDashoffset: [165, -880] }}
                transition={{ duration: 5.5, repeat: Infinity, ease: 'linear' }}
              />
            )}

            {/* Hovered segment emphasis */}
            {hoveredIndex !== null &&
              PATH_SEGMENTS.map((d, segIdx) => {
                const isEmphasized = hoveredIndex === segIdx || hoveredIndex === segIdx + 1;
                if (!isEmphasized) return null;
                return (
                  <path
                    key={d}
                    d={d}
                    fill="none"
                    stroke="url(#process-flow-grad)"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                );
              })}
          </svg>

          {/* Mobile Vertical Connecting Pathway + Gentle Vertical Energy Stream */}
          <div
            aria-hidden="true"
            className="md:hidden absolute top-7 bottom-7 left-[27px] w-px bg-[#BFDBFE] overflow-hidden"
          >
            {flowActive && (
              <motion.div
                className="w-full h-16"
                style={{
                  background: 'linear-gradient(to bottom, transparent, #1D4ED8, #06B6D4, transparent)',
                }}
                animate={{ y: ['-20%', '420%'] }}
                transition={{ duration: 4.8, repeat: Infinity, ease: 'linear' }}
              />
            )}
          </div>

          <ol className="relative grid grid-cols-1 md:grid-cols-5 gap-5 md:gap-3 lg:gap-5">
            {steps.map((step, index) => {
              const Illustration = PROCESS_ILLUSTRATION_MAP[step.id];
              const isHovered = hoveredIndex === index;
              const isFlowPass = flowActive && hoveredIndex === null && flowStage === index;
              const isHighlighted = isHovered || isFlowPass;

              return (
                <li
                  key={step.number}
                  onMouseEnter={() => setHoveredIndex(index)}
                  onMouseLeave={() => setHoveredIndex(null)}
                  onFocus={() => setHoveredIndex(index)}
                  onBlur={() => setHoveredIndex(null)}
                  tabIndex={0}
                  className="group relative flex md:flex-col items-start md:items-center md:text-center gap-4 md:gap-3.5 focus:outline-none"
                >
                  {/* Independently Animated Custom SVG Illustration */}
                  <div className="relative z-10 shrink-0 rounded-full bg-[#FFFFFF] transition-colors duration-300 group-focus-visible:ring-2 group-focus-visible:ring-[#1D4ED8] group-focus-visible:ring-offset-2">
                    {Illustration ? (
                      <Illustration
                        active={isInView}
                        highlighted={isHighlighted}
                        shouldReduceMotion={Boolean(shouldReduceMotion)}
                      />
                    ) : null}
                  </div>

                  {/* Stage Text Content — Always visible and compact */}
                  <div className="min-w-0 pt-0.5 md:pt-0 lg:px-1">
                    <div className="flex items-center md:justify-center gap-2 mb-1">
                      <span
                        className={`font-heading text-xs font-semibold tracking-wider tabular-nums transition-colors duration-250 ${
                          isHighlighted ? 'text-[#1D4ED8]' : 'text-[#64748B]'
                        }`}
                      >
                        {step.number}
                      </span>
                    </div>

                    <h3
                      className={`font-heading text-base font-bold leading-snug transition-colors duration-250 ${
                        isHighlighted ? 'text-[#1D4ED8]' : 'text-[#0F172A]'
                      }`}
                    >
                      {step.title}
                    </h3>

                    <p className="mt-1.5 text-sm text-[#64748B] leading-relaxed line-clamp-3">
                      {step.description}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>

        {/* Quick-Win Assessment CTA */}
        {quickWinTitle ? (
          <div className="mt-8 rounded-xl border border-[#BFDBFE]/80 dark:border-[#1E3A5F] bg-[#EFF6FF]/75 dark:bg-[#131D2E] px-5 py-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1D4ED8] dark:text-[#60A5FA]">
                {quickWinTitle}
              </p>
              <p className="mt-1 text-sm text-[#334155] dark:text-[#CBD5E1]">
                {quickWinDescription}
              </p>
            </div>
            <a
              href={quickWinCta?.href || '#contact'}
              className="group inline-flex shrink-0 items-center justify-center gap-2.5 rounded-full bg-gradient-to-r from-[#1D4ED8] to-[#2563EB] hover:from-[#1E40AF] hover:to-[#1D4ED8] pl-4 pr-2 py-2 text-xs sm:text-sm font-semibold text-white shadow-sm shadow-[#1D4ED8]/20 transition-all duration-200 hover:-translate-y-0.5"
            >
              <span>{quickWinCta?.label || 'Request Quick-Win Assessment'}</span>
              <span
                aria-hidden="true"
                className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-white/15 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              >
                <ArrowUpRight className="w-3.5 h-3.5" />
              </span>
            </a>
          </div>
        ) : null}
      </div>
    </section>
  );
}
