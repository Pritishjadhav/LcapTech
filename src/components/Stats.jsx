import React, { useRef, useState } from 'react';
import { motion, useInView, useReducedMotion } from 'framer-motion';
import { STATS_CONTENT } from '../data/content';
import {
  AccelerationGraphic,
  AgenticNodesGraphic,
  EfficiencyGraphic,
  ScalableGridGraphic,
} from './impact/ImpactVisuals';

const IMPACT_EASE = [0.22, 1, 0.36, 1];

const MODULE_VISUALS = {
  'accelerated-delivery': AccelerationGraphic,
  'cost-efficiency': EfficiencyGraphic,
  'agentic-ai': AgenticNodesGraphic,
  'built-to-scale': ScalableGridGraphic,
};

const MODULE_THEMES = {
  'accelerated-delivery': {
    span: 'lg:col-span-7',
    surface:
      'bg-[#F0F6FF] hover:bg-[#E8F1FE] border-[#DCE7F9] hover:border-[#93C5FD] dark:bg-[#162235] dark:hover:bg-[#1C2B40] dark:border-[#304158] dark:hover:border-[#60A5FA]/60',
    pill: 'bg-white/90 border-[#BFDBFE] text-[#1D4ED8] dark:bg-[#1C2B40] dark:border-[#304158] dark:text-[#60A5FA]',
  },
  'cost-efficiency': {
    span: 'lg:col-span-5',
    surface:
      'bg-[#FFFFFF] hover:bg-[#FAFBFD] border-[#E2E8F0] hover:border-[#93C5FD] dark:bg-[#162235] dark:hover:bg-[#1C2B40] dark:border-[#304158] dark:hover:border-[#60A5FA]/60',
    pill: 'bg-[#F8FAFC] border-[#E2E8F0] text-[#0F172A] dark:bg-[#1C2B40] dark:border-[#304158] dark:text-[#F1F5F9]',
  },
  'agentic-ai': {
    span: 'lg:col-span-5',
    surface:
      'bg-[#ECFEFF]/70 hover:bg-[#E2F9FC]/90 border-[#CFFAFE] hover:border-[#67E8F9] dark:bg-[#162235] dark:hover:bg-[#1C2B40] dark:border-[#304158] dark:hover:border-[#22D3EE]/60',
    pill: 'bg-white/90 border-[#A5F3FC] text-[#0E7490] dark:bg-[#1C2B40] dark:border-[#304158] dark:text-[#22D3EE]',
  },
  'built-to-scale': {
    span: 'lg:col-span-7',
    surface:
      'bg-[#F8FAFC] hover:bg-[#F2F6FC] border-[#E2E8F0] hover:border-[#93C5FD] dark:bg-[#162235] dark:hover:bg-[#1C2B40] dark:border-[#304158] dark:hover:border-[#60A5FA]/60',
    pill: 'bg-white border-[#E2E8F0] text-[#1D4ED8] dark:bg-[#1C2B40] dark:border-[#304158] dark:text-[#60A5FA]',
  },
};

function BentoCard({ mod, index, sectionActive, shouldReduceMotion }) {
  const cardRef = useRef(null);
  const [hovered, setHovered] = useState(false);

  // Trigger entrance once when card enters viewport; never replay on scroll back
  const hasEntered = useInView(cardRef, { once: true, amount: 0.18 });
  const visible = shouldReduceMotion || hasEntered;

  const theme = MODULE_THEMES[mod.id] || MODULE_THEMES['cost-efficiency'];
  const Graphic = MODULE_VISUALS[mod.id];

  return (
    <motion.article
      ref={cardRef}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 }}
      animate={visible ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 }}
      transition={{
        duration: shouldReduceMotion ? 0 : 0.6,
        delay: shouldReduceMotion ? 0 : index * 0.12,
        ease: IMPACT_EASE,
      }}
      className={[
        theme.span,
        theme.surface,
        'rounded-[18px] border p-6 sm:p-7 flex flex-col justify-between gap-5',
        'shadow-[0_1px_2px_rgba(15,23,42,0.03)]',
        'transition-[transform,border-color,background-color,box-shadow] duration-300 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)]',
        'motion-safe:hover:-translate-y-[3px] hover:shadow-[0_14px_30px_-10px_rgba(29,78,216,0.14)]',
      ].join(' ')}
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="font-mono text-xs font-semibold tracking-wider text-[#475569]">
            {mod.number} &mdash; {mod.tag.toUpperCase()}
          </span>
          <span
            className={[
              'inline-flex items-center px-2.5 py-1 rounded-md border text-xs font-semibold',
              theme.pill,
            ].join(' ')}
          >
            {mod.highlight}
          </span>
        </div>

        <h3 className="mt-4 font-heading text-xl sm:text-2xl font-bold tracking-tight text-[#0F172A]">
          {mod.title}
        </h3>

        <p className="mt-2.5 text-sm sm:text-[15.5px] text-[#475569] leading-relaxed max-w-xl">
          {mod.description}
        </p>
      </div>

      {Graphic && (
        <div data-theme-svg="true" className="pt-4 border-t border-[#E2E8F0]/80 dark:border-[#304158]">
          <Graphic visible={visible} active={sectionActive} hovered={hovered} />
        </div>
      )}
    </motion.article>
  );
}

export function Stats() {
  const sectionRef = useRef(null);
  const { eyebrow, headingLine1, headingLine2, description, modules } = STATS_CONTENT;
  const shouldReduceMotion = useReducedMotion();

  // Pause continuous Bento animations whenever section leaves the viewport
  const sectionActive = useInView(sectionRef, { once: false, amount: 0.05 });

  return (
    <section
      ref={sectionRef}
      aria-labelledby="business-impact-heading"
      className="bg-[#FFFFFF] pt-10 pb-16 sm:pt-14 sm:pb-20 md:pt-16 md:pb-24"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Introductory Editorial Header */}
        <motion.div
          {...(shouldReduceMotion
            ? {}
            : {
                initial: { opacity: 0, y: 14 },
                whileInView: { opacity: 1, y: 0 },
                viewport: { once: true, amount: 0.2 },
                transition: { duration: 0.55, ease: IMPACT_EASE },
              })}
          className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-end mb-10 sm:mb-12"
        >
          <div className="lg:col-span-7">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#1D4ED8] mb-3">
              {eyebrow}
            </p>
            <h2
              id="business-impact-heading"
              className="font-heading text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A] leading-[1.12]"
            >
              {headingLine1}
              <span className="block text-[#1D4ED8]">{headingLine2}</span>
            </h2>
          </div>
          <div className="lg:col-span-5">
            <p className="text-base sm:text-[17px] text-[#64748B] leading-relaxed">
              {description}
            </p>
          </div>
        </motion.div>

        {/* Asymmetric Bento Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-5">
          {modules.map((mod, idx) => (
            <BentoCard
              key={mod.id}
              mod={mod}
              index={idx}
              sectionActive={sectionActive}
              shouldReduceMotion={shouldReduceMotion}
            />
          ))}
        </div>

        <p className="mt-5 text-[11.5px] text-[#64748B] dark:text-[#94A3B8]">
          *Benchmarks such as 10&times; faster application delivery and up to 70% cost reduction vs. traditional custom development vary by engagement scope and complexity.
        </p>
      </div>
    </section>
  );
}
