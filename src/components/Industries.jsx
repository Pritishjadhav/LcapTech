import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Check } from 'lucide-react';
import { INDUSTRIES_CONTENT } from '../data/content';
import { getIcon } from './ui/icons';
import { INDUSTRY_VISUAL_MAP } from './industries/IndustryVisuals';

const INDUSTRY_EASE = [0.22, 1, 0.36, 1];

export function Industries() {
  const { eyebrow, headingLine1, headingLine2, subtitle, items } = INDUSTRIES_CONTENT;
  const [selectedId, setSelectedId] = useState(items[0]?.id ?? 'manufacturing');
  const shouldReduceMotion = useReducedMotion();

  const activeIndustry = items.find((item) => item.id === selectedId) ?? items[0];
  const ActiveVisual = INDUSTRY_VISUAL_MAP[activeIndustry.id];
  const ActiveIcon = getIcon(activeIndustry.icon);

  return (
    <section
      id="industries"
      aria-labelledby="industries-heading"
      className="bg-[#FFFFFF] py-12 md:py-16"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Compact Asymmetric Section Introduction */}
        <motion.div
          initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.5, ease: INDUSTRY_EASE }}
          className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-7 md:pb-8"
        >
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#1D4ED8] mb-2">
              {eyebrow}
            </p>
            <h2
              id="industries-heading"
              className="font-heading text-2xl sm:text-3xl lg:text-[34px] font-bold tracking-tight text-[#0F172A] leading-tight"
            >
              <span>{headingLine1} </span>
              <span className="text-[#1D4ED8]">{headingLine2}</span>
            </h2>
          </div>

          <p className="text-sm sm:text-base text-[#64748B] leading-relaxed max-w-md lg:text-right">
            {subtitle}
          </p>
        </motion.div>

        {/* Unified Interactive Industry Explorer */}
        <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-[35fr_65fr]">
            {/* Mobile & Tablet Horizontal Selector */}
            <div
              role="tablist"
              aria-label="Industries navigation"
              className="flex lg:hidden items-center gap-1.5 overflow-x-auto border-b border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5"
            >
              {items.map((sector) => {
                const SectorIcon = getIcon(sector.icon);
                const isActive = sector.id === activeIndustry.id;
                return (
                  <button
                    key={sector.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-controls={`industry-panel-${sector.id}`}
                    onClick={() => setSelectedId(sector.id)}
                    className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-colors duration-250 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] ${
                      isActive
                        ? 'bg-[#EFF6FF] text-[#1D4ED8] dark:bg-[#1C2B40] dark:text-[#60A5FA]'
                        : 'text-[#475569] hover:text-[#0F172A] hover:bg-white/80 dark:text-[#B4C2D4] dark:hover:text-[#F1F5F9] dark:hover:bg-[#1C2B40]/60'
                    }`}
                  >
                    <SectorIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="whitespace-nowrap">{sector.title}</span>
                  </button>
                );
              })}
            </div>

            {/* Desktop Vertical Navigation List (35%) */}
            <div
              role="tablist"
              aria-label="Industries navigation"
              className="hidden lg:flex flex-col justify-between border-r border-[#E2E8F0] bg-[#F8FAFC]/75 dark:bg-[#111827] dark:border-[#304158] p-2.5"
            >
              {items.map((sector) => {
                const SectorIcon = getIcon(sector.icon);
                const isActive = sector.id === activeIndustry.id;
                return (
                  <button
                    key={sector.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-controls={`industry-panel-${sector.id}`}
                    onClick={() => setSelectedId(sector.id)}
                    className={`group relative flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-left transition-colors duration-250 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] ${
                      isActive ? 'text-[#1D4ED8]' : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="industry-active-nav"
                        transition={{
                          duration: shouldReduceMotion ? 0 : 0.4,
                          ease: INDUSTRY_EASE,
                        }}
                        className="absolute inset-0 rounded-xl bg-[#EFF6FF] dark:bg-[#1C2B40]"
                        aria-hidden="true"
                      />
                    )}
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute left-0 top-2.5 bottom-2.5 w-1 rounded-r-full bg-[#1D4ED8]"
                      />
                    )}

                    <span className="relative z-10 flex items-center gap-3 min-w-0">
                      <SectorIcon
                        className={`w-4 h-4 shrink-0 transition-colors duration-250 ${
                          isActive
                            ? 'text-[#1D4ED8]'
                            : 'text-[#64748B] group-hover:text-[#1D4ED8]'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="font-heading text-sm font-bold truncate">
                        {sector.title}
                      </span>
                    </span>

                    <ArrowRight
                      aria-hidden="true"
                      className={`relative z-10 w-4 h-4 shrink-0 transition-all duration-250 ${
                        isActive
                          ? 'text-[#1D4ED8] translate-x-0 opacity-100'
                          : 'text-[#94A3B8] -translate-x-1 opacity-0 group-hover:opacity-100 group-hover:translate-x-0'
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            {/* Right Visual Showcase Panel (65%) */}
            <div
              id={`industry-panel-${activeIndustry.id}`}
              role="tabpanel"
              className="p-5 sm:p-7 lg:p-8 flex items-center min-h-[280px] lg:min-h-[304px] bg-[#FFFFFF]"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={activeIndustry.id}
                  initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                  transition={{
                    duration: shouldReduceMotion ? 0 : 0.42,
                    ease: INDUSTRY_EASE,
                  }}
                  className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center w-full"
                >
                  {/* Industry Narrative & Solutions */}
                  <div className="md:col-span-6">
                    <div className="inline-flex items-center gap-2 rounded-full bg-[#EFF6FF] px-3 py-1 text-xs font-semibold text-[#1D4ED8] mb-3">
                      <ActiveIcon className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Sector Focus</span>
                    </div>

                    <h3 className="font-heading text-xl sm:text-2xl font-bold text-[#0F172A] leading-snug">
                      {activeIndustry.title}
                    </h3>

                    <p className="mt-2 text-sm sm:text-[15px] text-[#64748B] leading-relaxed">
                      {activeIndustry.description}
                    </p>

                    <ul className="mt-4 space-y-2">
                      {activeIndustry.solutions.map((solution, idx) => (
                        <motion.li
                          key={solution}
                          initial={
                            shouldReduceMotion ? { opacity: 1 } : { opacity: 0, x: -6 }
                          }
                          animate={{ opacity: 1, x: 0 }}
                          transition={{
                            duration: shouldReduceMotion ? 0 : 0.35,
                            delay: shouldReduceMotion ? 0 : 0.08 + idx * 0.06,
                            ease: INDUSTRY_EASE,
                          }}
                          className="flex items-center gap-2.5 text-sm font-medium text-[#0F172A]"
                        >
                          <span
                            aria-hidden="true"
                            className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#ECFEFF] text-[#0E7490]"
                          >
                            <Check className="w-2.5 h-2.5" strokeWidth={2.75} />
                          </span>
                          <span>{solution}</span>
                        </motion.li>
                      ))}
                    </ul>
                  </div>

                  {/* Bright Industry Illustration */}
                  <div className="md:col-span-6">
                    <div
                      data-theme-svg="true"
                      className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] dark:bg-[#111827] dark:border-[#304158] p-2.5"
                    >
                      {ActiveVisual ? (
                        <ActiveVisual shouldReduceMotion={Boolean(shouldReduceMotion)} />
                      ) : null}
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
