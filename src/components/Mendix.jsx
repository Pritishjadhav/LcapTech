import React, { useRef } from 'react';
import { motion, useInView, useReducedMotion } from 'framer-motion';
import { MENDIX_CONTENT } from '../data/content';
import { MendixLogo } from './ui/PlatformLogos';
import { getIcon } from './ui/icons';

const MENDIX_EASE = [0.22, 1, 0.36, 1];

function MendixAppPreview({ active, shouldReduceMotion }) {
  const animateFloat = active && !shouldReduceMotion;

  return (
    <div
      className="relative mt-6 w-full max-w-[330px] h-[168px] select-none"
      aria-hidden="true"
    >
      {/* Desktop Application Frame */}
      <motion.div
        initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: shouldReduceMotion ? 0 : 0.5, ease: MENDIX_EASE }}
        className="w-[82%] rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] shadow-sm overflow-hidden"
      >
        <motion.div
          animate={animateFloat ? { y: [0, -2.5, 0] } : undefined}
          transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut' }}
        >
          {/* Browser header bar */}
          <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2">
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#CBD5E1]" />
              <span className="h-2 w-2 rounded-full bg-[#E2E8F0]" />
              <span className="ml-1 text-[10px] font-semibold text-[#0F172A]">
                Enterprise Portal
              </span>
            </div>
            <span className="rounded bg-[#EFF6FF] px-1.5 py-0.5 text-[9px] font-semibold text-[#0595DB]">
              Web UI
            </span>
          </div>

          {/* Interface blocks */}
          <div className="grid grid-cols-12 gap-2.5 p-3">
            {/* Compact left nav strip */}
            <div className="col-span-3 space-y-1.5 rounded-md bg-[#F8FAFC] p-1.5 border border-[#E2E8F0]/80">
              <div className="h-2 w-full rounded bg-[#0595DB]/85" />
              <div className="h-1.5 w-4/5 rounded bg-[#CBD5E1]" />
              <div className="h-1.5 w-3/4 rounded bg-[#E2E8F0]" />
              <div className="h-1.5 w-4/5 rounded bg-[#E2E8F0]" />
            </div>

            {/* Main workspace rows */}
            <div className="col-span-9 space-y-2">
              <motion.div
                initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, x: -6 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: shouldReduceMotion ? 0 : 0.45, delay: 0.15, ease: MENDIX_EASE }}
                className="flex items-center justify-between rounded-md bg-[#EFF6FF] border border-[#DBEAFE] px-2.5 py-1.5"
              >
                <div className="h-2 w-20 rounded bg-[#1D4ED8]/75" />
                <div className="h-3 w-8 rounded-full bg-[#0595DB]" />
              </motion.div>

              <div className="space-y-1.5">
                {[0, 1].map((row) => (
                  <motion.div
                    key={row}
                    initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, x: -6 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{
                      duration: shouldReduceMotion ? 0 : 0.45,
                      delay: 0.24 + row * 0.08,
                      ease: MENDIX_EASE,
                    }}
                    className="flex items-center justify-between rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-2.5 py-1.5"
                  >
                    <span className="h-1.5 w-24 rounded bg-[#CBD5E1]" />
                    <span className="h-1.5 w-8 rounded bg-[#93C5FD]" />
                  </motion.div>
                ))}
              </div>
            </div>
          </div>
        </motion.div>
      </motion.div>

      {/* Overlapping Mobile Application Frame */}
      <motion.div
        initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: shouldReduceMotion ? 0 : 0.55, delay: 0.14, ease: MENDIX_EASE }}
        className="absolute right-1 bottom-0 w-[96px] rounded-2xl border border-[#0595DB]/45 bg-[#FFFFFF] p-2 shadow-sm"
      >
        <motion.div
          animate={animateFloat ? { y: [0, 2.5, 0] } : undefined}
          transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut' }}
        >
          <div className="mx-auto mb-1.5 h-1 w-6 rounded-full bg-[#CBD5E1]" />
          <div className="rounded-lg bg-[#EFF6FF] p-2 mb-1.5">
            <div className="h-1.5 w-10 rounded bg-[#0595DB] mb-1" />
            <div className="h-1 w-12 rounded bg-[#93C5FD]" />
          </div>
          <div className="space-y-1.5 px-0.5">
            <div className="h-1.5 w-full rounded bg-[#E2E8F0]" />
            <div className="h-1.5 w-3/4 rounded bg-[#E2E8F0]" />
            <div className="mt-1.5 h-4 w-full rounded-md bg-[#1D4ED8]" />
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}

export function Mendix() {
  const { eyebrow, heading, description, cards } = MENDIX_CONTENT;
  const sectionRef = useRef(null);
  const isInView = useInView(sectionRef, { amount: 0.15 });
  const shouldReduceMotion = useReducedMotion();

  return (
    <section
      id="mendix"
      ref={sectionRef}
      aria-labelledby="mendix-heading"
      className="bg-[#FFFFFF] py-12 md:py-16 border-b border-[#E2E8F0]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-[4fr_6fr] gap-8 lg:gap-12 items-center">
          {/* Left Side — 40% Width: Branding, Heading, Short Description, Compact Preview */}
          <motion.div
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.5, ease: MENDIX_EASE }}
            className="flex flex-col items-start"
          >
            <div className="inline-flex items-center gap-2.5 mb-3.5">
              <MendixLogo className="w-7 h-7 shrink-0" />
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#0595DB]">
                {eyebrow}
              </p>
            </div>

            <h2
              id="mendix-heading"
              className="font-heading text-2xl sm:text-3xl lg:text-[34px] font-bold tracking-tight text-[#0F172A] leading-tight"
            >
              {heading}
            </h2>

            <p className="mt-3 text-sm sm:text-base text-[#64748B] leading-relaxed max-w-md">
              {description}
            </p>

            <MendixAppPreview
              active={isInView}
              shouldReduceMotion={Boolean(shouldReduceMotion)}
            />
          </motion.div>

          {/* Right Side — 60% Width: 2-Column x 3-Row Divider Showcase (No Cards) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 border-t border-[#E2E8F0]">
            {cards.map((card, index) => {
              const Icon = getIcon(card.icon);
              const isRightColumn = index % 2 === 1;

              return (
                <motion.div
                  key={card.title}
                  initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{
                    duration: shouldReduceMotion ? 0 : 0.45,
                    delay: shouldReduceMotion ? 0 : index * 0.06,
                    ease: MENDIX_EASE,
                  }}
                  className={`group py-4 sm:py-5 ${
                    isRightColumn ? 'sm:pl-7 sm:border-l sm:border-[#E2E8F0]' : 'sm:pr-7'
                  } border-b border-[#E2E8F0] transition-colors duration-300`}
                >
                  <div className="flex items-start gap-3.5">
                    <span
                      aria-hidden="true"
                      className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#0595DB] group-hover:bg-[#1D4ED8] group-hover:text-white transition-colors duration-300"
                    >
                      <Icon className="w-4 h-4" strokeWidth={1.9} />
                    </span>

                    <div className="min-w-0">
                      <h3 className="font-heading text-[15px] font-bold text-[#0F172A] group-hover:text-[#1D4ED8] transition-colors duration-300 leading-snug">
                        {card.title}
                      </h3>
                      <p className="mt-1 text-sm text-[#64748B] leading-relaxed line-clamp-3">
                        {card.description}
                      </p>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
