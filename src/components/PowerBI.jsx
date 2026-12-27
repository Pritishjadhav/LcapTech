import React, { useRef } from 'react';
import { motion, useInView, useReducedMotion } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import { POWERBI_FABRIC_CONTENT } from '../data/content';
import { MicrosoftFabricLogo, PowerBILogo } from './ui/PlatformLogos';
import { DataTransformationStudio } from './powerbi/DataTransformationStudio';

const STUDIO_EASE = [0.22, 1, 0.36, 1];

export function PowerBI() {
  const { eyebrow, headingLine1, headingLine2, description, cta } = POWERBI_FABRIC_CONTENT;
  const sectionRef = useRef(null);
  const isInView = useInView(sectionRef, { amount: 0.12 });
  const shouldReduceMotion = useReducedMotion();

  return (
    <section
      id="powerbi"
      ref={sectionRef}
      aria-labelledby="powerbi-heading"
      className="bg-[#F8FAFC] py-16 md:py-24 border-y border-[#E2E8F0]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Asymmetric Editorial Header */}
        <motion.div
          initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.65, ease: STUDIO_EASE }}
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-end pb-10 md:pb-12"
        >
          <div className="lg:col-span-7">
            <div className="flex flex-wrap items-center gap-3 mb-4">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#1D4ED8]">
                {eyebrow}
              </p>

              {/* Official Power BI & Microsoft Fabric Logos */}
              <div className="inline-flex items-center gap-2.5 rounded-full border border-[#E2E8F0] bg-white px-3 py-1 shadow-2xs">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#0F172A]">
                  <PowerBILogo className="w-4 h-4" />
                  <span>Power BI</span>
                </span>
                <span className="h-3 w-px bg-[#E2E8F0]" aria-hidden="true" />
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#0F172A]">
                  <MicrosoftFabricLogo className="w-4 h-4" />
                  <span>Microsoft Fabric</span>
                </span>
              </div>
            </div>

            <h2
              id="powerbi-heading"
              className="font-heading text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-[#0F172A] leading-[1.15]"
            >
              <span>{headingLine1}</span>
              <span className="block text-[#1D4ED8] mt-1">{headingLine2}</span>
            </h2>
          </div>

          <div className="lg:col-span-5 lg:pb-1 flex flex-col items-start gap-6">
            <p className="text-base leading-relaxed text-[#64748B]">
              {description}
            </p>

            {/* Premium Pill CTA matching LCAPTECH CTA styling */}
            <a
              href={cta.href}
              className="group inline-flex items-center gap-3 rounded-full bg-gradient-to-r from-[#1D4ED8] to-[#2563EB] hover:from-[#1E40AF] hover:to-[#1D4ED8] pl-5 pr-2 py-2 text-sm font-semibold text-white shadow-sm shadow-[#1D4ED8]/20 transition-all duration-250 hover:-translate-y-0.5 active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-2"
            >
              <span>{cta.label}</span>
              <span
                aria-hidden="true"
                className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/15 transition-transform duration-250 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              >
                <ArrowUpRight className="w-4 h-4" />
              </span>
            </a>
          </div>
        </motion.div>

        {/* Signature Integrated Data Transformation Visualisation */}
        <motion.div
          initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.7, delay: shouldReduceMotion ? 0 : 0.1, ease: STUDIO_EASE }}
        >
          <DataTransformationStudio
            activeCapability={null}
            isInView={isInView}
            shouldReduceMotion={Boolean(shouldReduceMotion)}
          />
        </motion.div>
      </div>
    </section>
  );
}
