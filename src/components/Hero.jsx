import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { HERO_CONTENT } from '../data/content';
import { CapabilityStrip } from './hero/CapabilityStrip';
import { ConnectedEcosystem } from './hero/ConnectedEcosystem';

const HERO_EASE = [0.22, 1, 0.36, 1];

export function Hero() {
  const {
    eyebrow,
    headingLine1,
    headingLine2,
    headingLine3,
    description,
    primaryCta,
    secondaryCta,
    trustPoints,
    ecosystem,
    capabilities,
  } = HERO_CONTENT;

  const shouldReduceMotion = useReducedMotion();

  const fadeUp = (delay = 0, duration = 0.45) =>
    shouldReduceMotion
      ? {}
      : {
          initial: { opacity: 1, y: 10 },
          animate: { opacity: 1, y: 0 },
          transition: { duration, delay, ease: HERO_EASE },
        };

  return (
    <section
      id="home"
      aria-labelledby="hero-heading"
      className="relative overflow-hidden bg-hero-surface text-[#F8FAFC] pt-24 sm:pt-28 lg:pt-32"
    >
      {/* Restrained architectural curved hairlines (no prominent square grid) */}
      <svg
        viewBox="0 0 1440 720"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.08]"
      >
        <path
          d="M-80 540C320 420 680 180 1520 110"
          stroke="#BAE6FD"
          strokeWidth="1"
        />
        <path
          d="M-60 650C420 510 860 320 1500 260"
          stroke="#22D3EE"
          strokeWidth="0.8"
          strokeDasharray="4 8"
        />
        <line x1="0" y1="680" x2="1440" y2="680" stroke="#BAE6FD" strokeWidth="0.6" />
      </svg>

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-10 sm:pb-12 lg:pb-14">
        {/* Asymmetric Two-Column Editorial Composition */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)] gap-10 lg:gap-8 xl:gap-12 items-center">
          {/* Left — Typography-Driven Brand Message */}
          <div>
            <motion.p
              {...(shouldReduceMotion
                ? {}
                : {
                    initial: { opacity: 0 },
                    animate: { opacity: 1 },
                    transition: { duration: 0.55, ease: HERO_EASE },
                  })}
              className="inline-flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#BAE6FD] mb-6"
            >
              <span className="w-6 h-[1.5px] bg-[#22D3EE] shrink-0" aria-hidden="true" />
              <span>{eyebrow}</span>
            </motion.p>

            <h1
              id="hero-heading"
              className="font-heading text-[clamp(2.1rem,4.3vw,3.6rem)] font-bold tracking-[-0.025em] leading-[1.08] text-[#F8FAFC]"
            >
              <motion.span className="block" {...fadeUp(0.06, 0.6)}>
                {headingLine1}
              </motion.span>
              <motion.span className="block mt-1" {...fadeUp(0.14, 0.6)}>
                {headingLine2}
              </motion.span>
              <motion.span
                className="block mt-1 bg-gradient-to-r from-[#22D3EE] via-[#7DD3FC] to-[#BAE6FD] bg-clip-text text-transparent"
                {...fadeUp(0.22, 0.65)}
              >
                {headingLine3}
              </motion.span>
            </h1>

            <motion.p
              {...fadeUp(0.28, 0.6)}
              className="mt-6 text-[15.5px] sm:text-[16.5px] text-[#CBD5E1] leading-[1.72] max-w-[500px]"
            >
              {description}
            </motion.p>

            {/* Primary & Secondary CTAs */}
            <motion.div
              {...fadeUp(0.36, 0.55)}
              className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5"
            >
              <a
                href={primaryCta.href}
                className={[
                  'group inline-flex items-center justify-center gap-2.5 px-6 h-[46px] rounded-lg',
                  'bg-[#1D4ED8] hover:bg-[#2563EB] text-white text-[15px] font-semibold tracking-tight',
                  'shadow-[0_4px_14px_-3px_rgba(29,78,216,0.45)] transition-all duration-200',
                  'motion-safe:active:scale-[0.985]',
                  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22D3EE]',
                ].join(' ')}
              >
                <span>{primaryCta.label}</span>
                <ArrowRight
                  className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </a>

              <a
                href={secondaryCta.href}
                className={[
                  'inline-flex items-center justify-center px-5 h-[46px] rounded-lg',
                  'border border-white/20 text-[#F8FAFC] text-[15px] font-medium tracking-tight',
                  'hover:border-[#22D3EE]/50 hover:bg-white/[0.04] transition-colors duration-200',
                  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22D3EE]',
                ].join(' ')}
              >
                {secondaryCta.label}
              </a>
            </motion.div>

            {/* Minimal Consultation Note */}
            <motion.ul
              aria-label="Consultation guarantees"
              {...fadeUp(0.44, 0.55)}
              className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-[#94A3B8]"
            >
              {trustPoints.map((point) => (
                <li key={point} className="inline-flex items-center gap-1.5">
                  <CheckCircle2
                    className="w-3.5 h-3.5 text-[#22D3EE] shrink-0"
                    aria-hidden="true"
                  />
                  <span>{point}</span>
                </li>
              ))}
            </motion.ul>
          </div>

          {/* Right — Interactive Connected Intelligence Ecosystem */}
          <div>
            <ConnectedEcosystem ecosystem={ecosystem} />
          </div>
        </div>

        {/* Bottom — Integrated Capability Strip */}
        <CapabilityStrip items={capabilities} />
      </div>

      {/* Smooth architectural transition edge from dark Hero into white Stats section */}
      <div className="relative h-6 sm:h-8 bg-white rounded-t-2xl" aria-hidden="true" />
    </section>
  );
}
