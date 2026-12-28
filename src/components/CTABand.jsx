import React, { useRef } from 'react';
import { motion, useInView, useReducedMotion } from 'framer-motion';
import { ArrowUpRight, Check, Globe, Layers, Lightbulb, Mail, Phone, Rocket } from 'lucide-react';
import { CTA_BAND_CONTENT, SITE_INFO } from '../data/content';

const CTA_EASE = [0.22, 1, 0.36, 1];
const VIEWPORT_ONCE = { once: true, amount: 0.2 };

const ENGINE_CUBES = [
  {
    id: 'ideate',
    label: 'Ideate',
    cx: 88,
    cy: 136,
    shadowY: 182,
    tiltDeg: -3,
    floatDuration: 4.9,
    floatDelay: 0,
    icon: Lightbulb,
    // Active window within 7.2s cycle: 0.0 -> 0.32
    litOpacity: [0.35, 1, 1, 0.4, 0.35],
    litTimes: [0, 0.08, 0.26, 0.38, 1],
    sheenDelay: 0.2,
  },
  {
    id: 'build',
    label: 'Build',
    cx: 200,
    cy: 104,
    shadowY: 176,
    tiltDeg: 0,
    floatDuration: 5.5,
    floatDelay: 0.4,
    icon: Layers,
    // Active window: 0.28 -> 0.62
    litOpacity: [0.35, 0.35, 1, 1, 0.4, 0.35],
    litTimes: [0, 0.24, 0.33, 0.54, 0.66, 1],
    sheenDelay: 2.1,
  },
  {
    id: 'scale',
    label: 'Scale',
    cx: 312,
    cy: 70,
    shadowY: 172,
    tiltDeg: 3,
    floatDuration: 6.1,
    floatDelay: 0.8,
    icon: Rocket,
    // Active window: 0.56 -> 0.90
    litOpacity: [0.35, 0.35, 1, 1, 0.35],
    litTimes: [0, 0.52, 0.62, 0.86, 1],
    sheenDelay: 4.1,
  },
];

const ENERGY_LINKS = [
  {
    id: 'ideate-build',
    d: 'M 118 128 C 144 120, 152 112, 170 104',
    baseStroke: '#BFDBFE',
    times: [0.14, 0.2, 0.38, 0.44],
  },
  {
    id: 'build-scale',
    d: 'M 230 94 C 254 88, 264 78, 282 70',
    baseStroke: '#A5F3FC',
    times: [0.44, 0.5, 0.68, 0.74],
  },
];

/**
 * Isometric 3D Translucent Glass Cube with top, left, right faces,
 * moving surface specular reflection, ambient rim light, and crisp icon + label.
 */
function IsometricGlassCube({ cube, loop, shouldReduceMotion }) {
  const Icon = cube.icon;
  const { cx, cy, tiltDeg } = cube;

  // Isometric hexagon vertices centered at (cx, cy) with half-width 28, half-depth 14, side-height 24
  const topFace = `${cx},${cy - 26} ${cx + 28},${cy - 12} ${cx},${cy + 2} ${cx - 28},${cy - 12}`;
  const leftFace = `${cx - 28},${cy - 12} ${cx},${cy + 2} ${cx},${cy + 28} ${cx - 28},${cy + 14}`;
  const rightFace = `${cx},${cy + 2} ${cx + 28},${cy - 12} ${cx + 28},${cy + 14} ${cx},${cy + 28}`;

  return (
    <motion.g
      animate={loop ? { y: [0, -5, 0] } : { y: 0 }}
      transition={
        loop
          ? {
              duration: cube.floatDuration,
              delay: cube.floatDelay,
              repeat: Infinity,
              ease: 'easeInOut',
            }
          : undefined
      }
    >
      {/* Crisp non-overlapping label in open space cleanly above the cube */}
      <g transform={`translate(${cx}, ${cy - 40})`}>
        <rect
          x="-28"
          y="-10"
          width="56"
          height="19"
          rx="9.5"
          fill="#FFFFFF"
          fillOpacity="0.92"
          stroke="#DBEAFE"
          strokeWidth="1"
        />
        <text
          x="0"
          y="2.5"
          textAnchor="middle"
          fontSize="9.5"
          fontWeight="700"
          fill="#0F172A"
          fontFamily="Plus Jakarta Sans, sans-serif"
        >
          {cube.label}
        </text>
      </g>

      {/* Tilted Isometric Glass Cube Assembly */}
      <g transform={`rotate(${tiltDeg}, ${cx}, ${cy})`}>
        {/* Subtle inner glowing energy core when activated */}
        <motion.circle
          cx={cx}
          cy={cy + 2}
          r="16"
          fill="url(#cta-cube-core-glow)"
          animate={
            loop
              ? { opacity: cube.litOpacity }
              : { opacity: shouldReduceMotion ? 0.65 : 0.45 }
          }
          transition={
            loop
              ? { duration: 7.2, repeat: Infinity, ease: 'easeInOut', times: cube.litTimes }
              : undefined
          }
        />

        {/* Top translucent glass face */}
        <polygon
          points={topFace}
          fill="url(#cta-glass-top)"
          stroke="#FFFFFF"
          strokeWidth="1.25"
        />

        {/* Left glass face */}
        <polygon
          points={leftFace}
          fill="url(#cta-glass-left)"
          stroke="#BFDBFE"
          strokeWidth="1.05"
        />

        {/* Right glass face (cooler cyan tint for 3D depth separation) */}
        <polygon
          points={rightFace}
          fill="url(#cta-glass-right)"
          stroke="#93C5FD"
          strokeWidth="1.05"
        />

        {/* Illuminated rim highlight along upper edges when sequentially active */}
        <motion.path
          d={`M ${cx - 28} ${cy - 12} L ${cx} ${cy - 26} L ${cx + 28} ${cy - 12} L ${cx} ${cy + 2} Z`}
          fill="none"
          stroke="#06B6D4"
          strokeWidth="1.55"
          strokeLinejoin="round"
          animate={
            loop
              ? { opacity: cube.litOpacity }
              : { opacity: shouldReduceMotion ? 0.75 : 0.35 }
          }
          transition={
            loop
              ? { duration: 7.2, repeat: Infinity, ease: 'easeInOut', times: cube.litTimes }
              : undefined
          }
        />

        {/* Moving diagonal light reflection across glass prism surface */}
        {loop && (
          <motion.line
            x1={cx - 16}
            y1={cy - 18}
            x2={cx + 8}
            y2={cy - 4}
            stroke="#FFFFFF"
            strokeWidth="2.2"
            strokeLinecap="round"
            animate={{ opacity: [0, 0.85, 0], x: [-8, 12, -8] }}
            transition={{
              duration: 3.4,
              delay: cube.sheenDelay,
              repeat: Infinity,
              repeatDelay: 3.8,
              ease: 'easeInOut',
            }}
          />
        )}

        {/* Crisp centered icon badge */}
        <svg x={cx - 8} y={cy - 20} width="16" height="16" viewBox="0 0 24 24">
          <Icon className="w-6 h-6 text-[#1D4ED8]" strokeWidth={2.1} />
        </svg>
      </g>
    </motion.g>
  );
}

/**
 * 3D Digital Transformation Engine: Three interconnected translucent isometric
 * glass cubes (Ideate -> Build -> Scale) floating above a single illuminated platform.
 */
function Futuristic3DStack({ active, shouldReduceMotion }) {
  const loop = active && !shouldReduceMotion;

  return (
    <div
      aria-hidden="true"
      className="relative mx-auto flex h-[225px] sm:h-[245px] w-full max-w-[400px] items-center justify-center select-none overflow-visible"
    >
      <svg
        viewBox="0 0 400 245"
        className="h-full w-full overflow-visible"
      >
        <defs>
          {/* Floating platform gradients */}
          <linearGradient id="cta-platform-top" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.96" />
            <stop offset="55%" stopColor="#EFF6FF" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#E0F7FA" stopOpacity="0.9" />
          </linearGradient>
          <linearGradient id="cta-platform-edge" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#DBEAFE" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#A5F3FC" stopOpacity="0.75" />
          </linearGradient>

          {/* Translucent glass cube face gradients */}
          <linearGradient id="cta-glass-top" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#EFF6FF" stopOpacity="0.82" />
          </linearGradient>
          <linearGradient id="cta-glass-left" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#EFF6FF" stopOpacity="0.82" />
            <stop offset="100%" stopColor="#DBEAFE" stopOpacity="0.68" />
          </linearGradient>
          <linearGradient id="cta-glass-right" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#E0F7FA" stopOpacity="0.78" />
            <stop offset="100%" stopColor="#BAE6FD" stopOpacity="0.62" />
          </linearGradient>

          <radialGradient id="cta-cube-core-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#06B6D4" stopOpacity="0.45" />
            <stop offset="65%" stopColor="#1D4ED8" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </radialGradient>

          <linearGradient id="cta-pathway-grad" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stopColor="#1D4ED8" />
            <stop offset="100%" stopColor="#06B6D4" />
          </linearGradient>

          <radialGradient id="cta-platform-shadow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0.14" />
            <stop offset="65%" stopColor="#06B6D4" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Soft ambient shadow under the floating platform */}
        <ellipse cx="200" cy="212" rx="146" ry="26" fill="url(#cta-platform-shadow)" />

        {/* Single Elegant Floating Isometric Platform */}
        <motion.g
          animate={loop ? { y: [0, -2.5, 0] } : { y: 0 }}
          transition={loop ? { duration: 7.2, repeat: Infinity, ease: 'easeInOut' } : undefined}
        >
          {/* Extruded glass rim thickness */}
          <path
            d="M 46 178 L 200 226 L 354 178 L 354 185 L 200 233 L 46 185 Z"
            fill="url(#cta-platform-edge)"
            stroke="#93C5FD"
            strokeWidth="0.9"
          />
          {/* Top isometric slab */}
          <polygon
            points="200,130 354,178 200,226 46,178"
            fill="url(#cta-platform-top)"
            stroke="#BFDBFE"
            strokeWidth="1.2"
          />
          {/* Inner architectural perimeter trace */}
          <polygon
            points="200,141 328,178 200,215 72,178"
            fill="none"
            stroke="#06B6D4"
            strokeOpacity="0.28"
            strokeWidth="1"
          />

          {/* Projected soft drop shadows beneath each floating cube */}
          {ENGINE_CUBES.map((cube) => (
            <motion.ellipse
              key={`${cube.id}-shadow`}
              cx={cube.cx}
              cy={cube.shadowY}
              rx="22"
              ry="7.5"
              fill="#1D4ED8"
              initial={{ opacity: 0.09, rx: 21 }}
              animate={
                loop
                  ? { opacity: [0.11, 0.065, 0.11], rx: [22, 18.5, 22] }
                  : { opacity: 0.09, rx: 21 }
              }
              transition={
                loop
                  ? {
                      duration: cube.floatDuration,
                      delay: cube.floatDelay,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }
                  : undefined
              }
            />
          ))}
        </motion.g>

        {/* Illuminated Blue & Cyan Connecting Energy Pathways (Ideate -> Build -> Scale) */}
        <g>
          {ENERGY_LINKS.map((link) => (
            <g key={link.id}>
              <path
                d={link.d}
                fill="none"
                stroke={link.baseStroke}
                strokeWidth="1.4"
                strokeLinecap="round"
              />
              {loop && (
                <motion.path
                  d={link.d}
                  fill="none"
                  stroke="url(#cta-pathway-grad)"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeDasharray="24 96"
                  animate={{
                    strokeDashoffset: [24, 24, -82, -82],
                    opacity: [0, 1, 1, 0],
                  }}
                  transition={{
                    duration: 7.2,
                    repeat: Infinity,
                    ease: CTA_EASE,
                    times: link.times,
                  }}
                />
              )}
            </g>
          ))}
        </g>

        {/* Three Floating Isometric Translucent Glass Cubes */}
        {ENGINE_CUBES.map((cube) => (
          <IsometricGlassCube
            key={cube.id}
            cube={cube}
            loop={loop}
            shouldReduceMotion={shouldReduceMotion}
          />
        ))}
      </svg>
    </div>
  );
}

export function CTABand() {
  const {
    eyebrow,
    headingLine1,
    headingLine2Prefix,
    headingLine2Accent,
    subheading,
    trustItems,
    steps,
    contactPerson,
    websiteDisplay,
    buttonLabel,
    buttonHref,
  } = CTA_BAND_CONTENT;

  const sectionRef = useRef(null);
  const isInView = useInView(sectionRef, { amount: 0.15 });
  const shouldReduceMotion = useReducedMotion();
  const loop = isInView && !shouldReduceMotion;

  return (
    <section
      ref={sectionRef}
      aria-labelledby="cta-band-heading"
      className="relative overflow-hidden border-y border-[#E2E8F0] bg-gradient-to-br from-[#FFFFFF] via-[#F0F7FF] to-[#E0F7FA]/70 py-10 md:py-12"
    >
      {/* Flowing Translucent Background Ribbons */}
      <svg
        viewBox="0 0 1440 340"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full select-none opacity-85"
      >
        <defs>
          <linearGradient id="cta-ribbon-1" x1="0" y1="0" x2="1" y2="0.4">
            <stop offset="0%" stopColor="#EFF6FF" stopOpacity="0.1" />
            <stop offset="50%" stopColor="#DBEAFE" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#E0F7FA" stopOpacity="0.35" />
          </linearGradient>
          <linearGradient id="cta-ribbon-2" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.05" />
            <stop offset="55%" stopColor="#CFFAFE" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#DBEAFE" stopOpacity="0.3" />
          </linearGradient>
        </defs>

        <motion.path
          d="M -120 270 C 260 150, 560 320, 960 190 C 1200 110, 1360 140, 1560 70 L 1560 360 L -120 360 Z"
          fill="url(#cta-ribbon-1)"
          animate={loop ? { y: [0, -8, 0] } : undefined}
          transition={{ duration: 7.5, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.path
          d="M -80 310 C 320 220, 680 120, 1080 230 C 1280 285, 1410 210, 1540 165 L 1540 360 L -80 360 Z"
          fill="url(#cta-ribbon-2)"
          animate={loop ? { y: [0, 7, 0] } : undefined}
          transition={{ duration: 8.2, repeat: Infinity, ease: 'easeInOut' }}
        />
      </svg>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-[55fr_45fr] gap-8 lg:gap-10 items-center">
          {/* Left 55%: Bold Futuristic Editorial Content & CTA Arrangement */}
          <motion.div
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT_ONCE}
            transition={{ duration: shouldReduceMotion ? 0 : 0.5, ease: CTA_EASE }}
            className="text-center lg:text-left"
          >
            {/* Eyebrow with animated blue accent line */}
            <div className="inline-flex items-center justify-center lg:justify-start gap-3 mb-3">
              <motion.span
                aria-hidden="true"
                initial={shouldReduceMotion ? { width: 32 } : { width: 0 }}
                whileInView={{ width: 32 }}
                viewport={VIEWPORT_ONCE}
                transition={{ duration: shouldReduceMotion ? 0 : 0.55, delay: 0.1, ease: CTA_EASE }}
                className="h-[2px] rounded-full bg-gradient-to-r from-[#1D4ED8] to-[#06B6D4] inline-block shrink-0"
              />
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#1D4ED8]">
                {eyebrow}
              </p>
            </div>

            {/* Bold Editorial Headline + Animated Curved Underline */}
            <h2
              id="cta-band-heading"
              className="font-heading text-3xl sm:text-4xl lg:text-[44px] font-extrabold tracking-tight text-[#0F172A] leading-[1.12]"
            >
              <span className="block">{headingLine1}</span>

              <span className="block mt-1">
                <span>{headingLine2Prefix} </span>
                <span className="relative inline-block pb-1">
                  <span className="bg-gradient-to-r from-[#1D4ED8] via-[#2563EB] to-[#06B6D4] bg-clip-text text-transparent">
                    {headingLine2Accent}
                  </span>

                  {/* Custom animated curved underline beneath Extraordinary. */}
                  <svg
                    viewBox="0 0 220 14"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-1 left-0 w-full h-3 overflow-visible"
                  >
                    <defs>
                      <linearGradient id="cta-underline-grad" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#1D4ED8" />
                        <stop offset="55%" stopColor="#2563EB" />
                        <stop offset="100%" stopColor="#06B6D4" />
                      </linearGradient>
                    </defs>
                    <motion.path
                      d="M 2 10 Q 108 1.5, 218 7.5"
                      fill="none"
                      stroke="url(#cta-underline-grad)"
                      strokeWidth="2.6"
                      strokeLinecap="round"
                      initial={{ pathLength: shouldReduceMotion ? 1 : 0, opacity: shouldReduceMotion ? 1 : 0.2 }}
                      whileInView={{ pathLength: 1, opacity: 1 }}
                      viewport={VIEWPORT_ONCE}
                      transition={{
                        duration: shouldReduceMotion ? 0 : 0.75,
                        delay: shouldReduceMotion ? 0 : 0.2,
                        ease: CTA_EASE,
                      }}
                    />
                  </svg>
                </span>
              </span>
            </h2>

            {/* Supporting Description with Subtle Architectural Accent Bar */}
            <p className="mt-3.5 text-base sm:text-[17px] text-[#64748B] leading-relaxed max-w-lg mx-auto lg:mx-0 lg:border-l-2 lg:border-[#BFDBFE] lg:pl-4">
              {subheading}
            </p>

            {/* Three Simple Discovery Steps */}
            {Array.isArray(steps) && steps.length > 0 ? (
              <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-left">
                {steps.map((step) => (
                  <div
                    key={step.number}
                    className="rounded-xl border border-[#E2E8F0] dark:border-[#243247] bg-[#FFFFFF]/90 dark:bg-[#131D2E] px-3.5 py-2.5"
                  >
                    <p className="font-mono text-[10.5px] font-bold text-[#1D4ED8] dark:text-[#60A5FA]">
                      {step.number}
                    </p>
                    <p className="mt-0.5 text-[13px] font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                      {step.title}
                    </p>
                    <p className="mt-0.5 text-[11.5px] text-[#64748B] dark:text-[#94A3B8] leading-snug">
                      {step.description}
                    </p>
                  </div>
                ))}
              </div>
            ) : null}

            {/* Direct Contact Line */}
            <div className="mt-4 flex flex-wrap items-center justify-center lg:justify-start gap-x-4 gap-y-1.5 text-[12.5px] font-medium text-[#475569] dark:text-[#CBD5E1]">
              <a
                href={SITE_INFO.phoneHref}
                className="inline-flex items-center gap-1.5 hover:text-[#1D4ED8] transition-colors"
              >
                <Phone className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
                <span>{contactPerson}: {SITE_INFO.phoneDisplay}</span>
              </a>
              <a
                href={`mailto:${SITE_INFO.email}`}
                className="inline-flex items-center gap-1.5 hover:text-[#1D4ED8] transition-colors"
              >
                <Mail className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
                <span>{SITE_INFO.email}</span>
              </a>
              <a
                href={websiteDisplay}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 hover:text-[#1D4ED8] transition-colors"
              >
                <Globe className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
                <span>www.lcaptech.com</span>
              </a>
            </div>

            {/* Unique Stacked CTA Arrangement: Button Above Checkmark Indicators */}
            <div className="mt-6 flex flex-col items-center lg:items-start gap-3">
              <a
                href={buttonHref}
                className="group relative inline-flex items-center gap-3.5 overflow-hidden rounded-full bg-gradient-to-r from-[#1D4ED8] to-[#2563EB] hover:from-[#1E40AF] hover:to-[#1D4ED8] pl-6 pr-2.5 py-2.5 text-sm sm:text-[15px] font-semibold text-white shadow-md shadow-[#1D4ED8]/25 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-[#1D4ED8]/30 active:translate-y-0 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-2"
              >
                {/* Continuous light reflection sweep */}
                {loop && (
                  <motion.span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-0 w-16 -skew-x-12 bg-gradient-to-r from-transparent via-white/30 to-transparent"
                    animate={{ x: ['-140%', '420%'] }}
                    transition={{
                      duration: 2.2,
                      repeat: Infinity,
                      repeatDelay: 3.4,
                      ease: 'easeInOut',
                    }}
                  />
                )}

                <span className="relative z-10 whitespace-nowrap">{buttonLabel}</span>
                <span
                  aria-hidden="true"
                  className="relative z-10 inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#FFFFFF] text-[#1D4ED8] shadow-2xs transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                >
                  <ArrowUpRight className="w-4 h-4" strokeWidth={2.25} />
                </span>
              </a>

              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-x-5 gap-y-1.5">
                {trustItems.map((item, idx) => (
                  <span
                    key={item}
                    className="inline-flex items-center gap-1.5 text-xs sm:text-[13px] font-medium text-[#64748B]"
                  >
                    <Check
                      aria-hidden="true"
                      className={`w-3.5 h-3.5 shrink-0 ${
                        idx === 0 ? 'text-[#1D4ED8]' : 'text-[#06B6D4]'
                      }`}
                      strokeWidth={2.5}
                    />
                    <span>{item}</span>
                  </span>
                ))}
              </div>
            </div>
          </motion.div>

          {/* Right 45%: Animated 3D Glass Layers & Foundation */}
          <div className="flex items-center justify-center">
            <Futuristic3DStack
              active={isInView}
              shouldReduceMotion={Boolean(shouldReduceMotion)}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
