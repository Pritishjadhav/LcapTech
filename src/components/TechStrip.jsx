import React, { useRef } from 'react';
import { motion, useInView, useReducedMotion } from 'framer-motion';
import { ArrowRight, Check } from 'lucide-react';
import { TECH_STRIP_CONTENT } from '../data/content';
import { EcosystemShowcase } from './ecosystem/EcosystemShowcase';

const ECO_EASE = [0.22, 1, 0.36, 1];

export function TechStrip() {
  const sectionRef = useRef(null);
  const shouldReduceMotion = useReducedMotion();

  const hasEntered = useInView(sectionRef, { once: true, amount: 'some' });
  const sectionActive = useInView(sectionRef, { once: false, amount: 'some' });
  const visible = shouldReduceMotion || hasEntered;

  const {
    eyebrow,
    headingLine1,
    headingLine2,
    description,
    capabilities,
    cta,
    platforms,
  } = TECH_STRIP_CONTENT;

  return (
    <section
      ref={sectionRef}
      aria-labelledby="technology-ecosystem-heading"
      className="bg-[#F8FAFC] py-10 sm:py-16 md:py-20 border-y border-[#E2E8F0] overflow-x-clip"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 sm:gap-10 xl:gap-12 items-center">
          {/* Left Side — Editorial Technology Ecosystem Introduction */}
          <motion.div
            initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 }}
            animate={visible ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.65, ease: ECO_EASE }}
            className="lg:col-span-5"
          >
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#1D4ED8] mb-3">
              {eyebrow}
            </p>

            <h2
              id="technology-ecosystem-heading"
              className="font-heading text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A] leading-[1.12]"
            >
              {headingLine1}
              <span className="block text-[#1D4ED8]">{headingLine2}</span>
            </h2>

            <p className="mt-4 text-base sm:text-[17px] text-[#64748B] leading-relaxed max-w-xl">
              {description}
            </p>

            {/* Compact Capability List */}
            <ul className="mt-6 space-y-2.5">
              {capabilities.map((item) => (
                <li
                  key={item}
                  className="flex items-center gap-2.5 text-sm sm:text-[15px] font-medium text-[#0F172A]"
                >
                  <span
                    aria-hidden="true"
                    className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] shrink-0"
                  >
                    <Check className="w-3 h-3" strokeWidth={2.5} />
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            {/* Elegant Text-Based CTA */}
            <div className="mt-7">
              <a
                href={cta.href}
                className="group inline-flex items-center gap-2 text-[15px] font-semibold text-[#1D4ED8] hover:text-[#1E40AF] min-h-[44px] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1D4ED8] rounded-sm"
              >
                <span className="border-b border-[#1D4ED8]/30 group-hover:border-[#1E40AF] pb-0.5 transition-colors">
                  {cta.label}
                </span>
                <ArrowRight
                  className="w-4 h-4 transition-transform duration-250 group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </a>
            </div>
          </motion.div>

          {/* Right Side — Interactive Connected Technology Showcase */}
          <div className="lg:col-span-7">
            <EcosystemShowcase
              platforms={platforms}
              visible={visible}
              sectionActive={sectionActive}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
