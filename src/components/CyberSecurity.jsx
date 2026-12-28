import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowUpRight,
  Award,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { CYBER_SECURITY_CONTENT } from '../data/content';

const SEC_EASE = [0.22, 1, 0.36, 1];

export function CyberSecurity() {
  const {
    eyebrow,
    headingLine1,
    headingLine2,
    description,
    whyTitle,
    risks,
    standardsTitle,
    standards,
    processTitle,
    steps,
    deliverablesTitle,
    deliverables,
    advisorNote,
    certificationDisclaimer,
    cta,
  } = CYBER_SECURITY_CONTENT;
  const shouldReduceMotion = useReducedMotion();

  return (
    <section
      id="cyber-security"
      aria-labelledby="cyber-security-heading"
      className="bg-[#FFFFFF] dark:bg-[#0B1220] py-14 md:py-20 border-t border-[#E2E8F0] dark:border-[#1E293B]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <motion.div
          initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.5, ease: SEC_EASE }}
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-end pb-8 md:pb-10 border-b border-[#E2E8F0] dark:border-[#1E293B]"
        >
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#FDE68A] dark:border-[#D97706]/40 bg-[#FFFBEB] dark:bg-[#451A03]/40 px-3 py-1 mb-3">
              <ShieldCheck className="w-3.5 h-3.5 text-[#D97706] dark:text-[#FBBF24]" aria-hidden="true" />
              <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#B45309] dark:text-[#FBBF24]">
                {eyebrow}
              </span>
            </div>
            <h2
              id="cyber-security-heading"
              className="font-heading text-3xl sm:text-4xl lg:text-[40px] font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC] leading-[1.12]"
            >
              <span>{headingLine1} </span>
              <span className="text-[#D97706] dark:text-[#FBBF24]">{headingLine2}</span>
            </h2>
          </div>

          <div className="lg:col-span-5 flex flex-col items-start lg:items-end gap-4">
            <p className="text-sm sm:text-base text-[#475569] dark:text-[#CBD5E1] leading-relaxed lg:text-right">
              {description}
            </p>
            <a
              href={cta.href}
              className="group inline-flex items-center gap-2.5 rounded-full bg-[#D97706] hover:bg-[#B45309] text-white pl-4 pr-2 py-2 text-xs sm:text-sm font-semibold shadow-sm shadow-[#D97706]/25 transition-all duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D97706] focus-visible:ring-offset-2"
            >
              <span>{cta.label}</span>
              <span
                aria-hidden="true"
                className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-white/20 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              >
                <ArrowUpRight className="w-3.5 h-3.5" />
              </span>
            </a>
          </div>
        </motion.div>

        {/* Why Cyber Safety Matters */}
        <div className="pt-8">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#B45309] dark:text-[#FBBF24] mb-4 flex items-center gap-2">
            <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{whyTitle}</span>
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {risks.map((risk) => (
              <div
                key={risk.number}
                className="rounded-xl border border-[#FDE68A]/80 dark:border-[#78350F]/60 bg-[#FFFBEB]/60 dark:bg-[#131D2E] p-4 sm:p-5"
              >
                <div className="flex items-center gap-2 mb-2">
                  <span className="font-mono text-xs font-bold text-[#D97706] dark:text-[#FBBF24]">
                    {risk.number}
                  </span>
                  <h3 className="font-heading text-[15px] font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                    {risk.title}
                  </h3>
                </div>
                <p className="text-[13px] leading-relaxed text-[#475569] dark:text-[#CBD5E1]">
                  {risk.description}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Four-Step Security Process */}
        <div className="mt-8 rounded-2xl border border-[#E2E8F0] dark:border-[#243247] bg-[#F8FAFC] dark:bg-[#101827] p-5 sm:p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#0F172A] dark:text-[#F8FAFC] mb-4">
            {processTitle}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {steps.map((step) => (
              <div
                key={step.number}
                className="relative rounded-xl border border-[#E2E8F0] dark:border-[#243247] bg-[#FFFFFF] dark:bg-[#162235] p-4"
              >
                <div className="flex items-center gap-2 mb-2">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#D97706] text-[11px] font-bold text-white">
                    {step.number}
                  </span>
                  <h3 className="font-heading text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                    {step.title}
                  </h3>
                </div>
                <p className="text-[12.5px] leading-relaxed text-[#475569] dark:text-[#CBD5E1]">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Standards Coverage & Customer Deliverables */}
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Standards */}
          <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#243247] bg-[#FFFFFF] dark:bg-[#131D2E] p-5 sm:p-6">
            <div className="flex items-center gap-2 mb-4">
              <ShieldAlert className="w-4 h-4 text-[#D97706] dark:text-[#FBBF24]" aria-hidden="true" />
              <h3 className="font-heading text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                {standardsTitle}
              </h3>
            </div>
            <div className="space-y-3">
              {standards.map((item) => (
                <div
                  key={item.title}
                  className="rounded-xl border border-[#F1F5F9] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0F172A] p-3.5"
                >
                  <p className="text-[13.5px] font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                    {item.title}
                  </p>
                  <p className="mt-1 text-[12.5px] text-[#475569] dark:text-[#CBD5E1] leading-relaxed">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Deliverables */}
          <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#243247] bg-[#FFFFFF] dark:bg-[#131D2E] p-5 sm:p-6">
            <div className="flex items-center gap-2 mb-4">
              <ClipboardCheck className="w-4 h-4 text-[#D97706] dark:text-[#FBBF24]" aria-hidden="true" />
              <h3 className="font-heading text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                {deliverablesTitle}
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {deliverables.map((del) => (
                <div
                  key={del.title}
                  className="rounded-xl border border-[#F1F5F9] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0F172A] p-3.5"
                >
                  <div className="flex items-start gap-2">
                    <CheckCircle2
                      className="w-4 h-4 text-[#D97706] dark:text-[#FBBF24] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="text-[13px] font-semibold text-[#0F172A] dark:text-[#F8FAFC] leading-snug">
                        {del.title}
                      </p>
                      <p className="mt-1 text-[12px] text-[#475569] dark:text-[#CBD5E1] leading-relaxed">
                        {del.description}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* CISM Advisor & Accredited Certification Disclaimer */}
        <div className="mt-6 rounded-xl border border-[#FDE68A] dark:border-[#78350F]/60 bg-[#FFFBEB]/80 dark:bg-[#162235] px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="flex items-center gap-2 text-[13px] font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
              <Award className="w-4 h-4 text-[#D97706] dark:text-[#FBBF24] shrink-0" aria-hidden="true" />
              <span>{advisorNote}</span>
            </p>
            <p className="flex items-center gap-2 text-[12px] text-[#475569] dark:text-[#CBD5E1]">
              <FileCheck2 className="w-3.5 h-3.5 text-[#64748B] shrink-0" aria-hidden="true" />
              <span>{certificationDisclaimer}</span>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
