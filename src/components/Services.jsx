import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView, useReducedMotion } from 'framer-motion';
import { ArrowDown, ArrowUpRight, Check, ChevronDown } from 'lucide-react';
import { SERVICES_CONTENT } from '../data/content';
import { getIcon } from './ui/icons';
import { SERVICE_ILLUSTRATION_MAP } from './services/ServiceIllustrations';

const CATALOGUE_EASE = [0.22, 1, 0.36, 1];

function ServiceRow({ service, index, isExpanded, onToggle, isSectionInView, shouldReduceMotion }) {
  const Icon = getIcon(service.icon);
  const Illustration = SERVICE_ILLUSTRATION_MAP[service.id];
  const numberLabel = String(index + 1).padStart(2, '0');
  const panelId = `service-panel-${service.id}`;
  const triggerId = `service-trigger-${service.id}`;

  return (
    <div className="border-b border-[#E2E8F0] scroll-mt-24">
      <button
        id={triggerId}
        type="button"
        aria-expanded={isExpanded}
        aria-controls={panelId}
        onClick={() => onToggle(service.id)}
        className={`group w-full text-left py-6 sm:py-7 px-3 sm:px-5 transition-colors duration-250 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-inset ${
          isExpanded ? 'bg-[#F8FAFC]' : 'bg-white hover:bg-[#F8FAFC]'
        }`}
      >
        <div className="flex items-start lg:items-center justify-between gap-4 sm:gap-6">
          {/* Left: Number + Icon + Title + Short summary */}
          <div className="flex items-start sm:items-center gap-4 sm:gap-6 min-w-0 flex-1">
            <span
              className={`font-heading text-sm sm:text-base font-semibold tracking-wider tabular-nums pt-0.5 sm:pt-0 transition-colors duration-250 ${
                isExpanded
                  ? 'text-[#1D4ED8]'
                  : 'text-[#94A3B8] group-hover:text-[#1D4ED8]'
              }`}
            >
              {numberLabel}
            </span>

            <span
              aria-hidden="true"
              className={`shrink-0 pt-0.5 sm:pt-0 transition-colors duration-250 ${
                isExpanded
                  ? 'text-[#1D4ED8]'
                  : 'text-[#475569] group-hover:text-[#1D4ED8]'
              }`}
            >
              <Icon className="w-5 h-5 sm:w-6 sm:h-6" strokeWidth={1.75} />
            </span>

            <div className="min-w-0 flex-1">
              <h3
                className={`font-heading text-lg sm:text-xl font-bold tracking-tight transition-colors duration-250 ${
                  isExpanded
                    ? 'text-[#1D4ED8]'
                    : 'text-[#0F172A] group-hover:text-[#1D4ED8]'
                }`}
              >
                {service.title}
              </h3>
              <p className="mt-1 text-sm text-[#64748B] leading-relaxed line-clamp-2 lg:line-clamp-1 max-w-2xl">
                {service.description}
              </p>
            </div>
          </div>

          {/* Right: Capability tags on wide desktop + Expand chevron */}
          <div className="flex items-center gap-5 shrink-0 pt-0.5 sm:pt-0">
            <div className="hidden xl:flex items-center gap-2">
              {service.bullets.slice(0, 2).map((bullet) => (
                <span
                  key={bullet}
                  className="inline-flex items-center rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 text-xs font-medium text-[#475569]"
                >
                  {bullet}
                </span>
              ))}
            </div>

            <span
              aria-hidden="true"
              className={`inline-flex h-9 w-9 items-center justify-center rounded-full border transition-colors duration-250 ${
                isExpanded
                  ? 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]'
                  : 'border-[#E2E8F0] bg-white text-[#475569] group-hover:border-[#BFDBFE] group-hover:text-[#1D4ED8]'
              }`}
            >
              <motion.span
                animate={{ rotate: isExpanded ? 180 : 0 }}
                transition={{
                  duration: shouldReduceMotion ? 0 : 0.3,
                  ease: CATALOGUE_EASE,
                }}
                className="inline-flex"
              >
                <ChevronDown className="w-4 h-4" />
              </motion.span>
            </span>
          </div>
        </div>
      </button>

      <AnimatePresence initial={false}>
        {isExpanded && (
          <motion.div
            id={panelId}
            role="region"
            aria-labelledby={triggerId}
            initial={
              shouldReduceMotion
                ? { opacity: 1, height: 'auto' }
                : { opacity: 0, height: 0 }
            }
            animate={{ opacity: 1, height: 'auto' }}
            exit={
              shouldReduceMotion
                ? { opacity: 0, height: 0 }
                : { opacity: 0, height: 0 }
            }
            transition={{
              duration: shouldReduceMotion ? 0 : 0.34,
              ease: CATALOGUE_EASE,
            }}
            className="overflow-hidden bg-[#F5F8FF]"
          >
            <div className="border-t border-[#E2E8F0]/90 px-4 py-7 sm:px-8 sm:py-9 lg:px-10 lg:py-10">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
                {/* Left Column: Description, Capabilities, Discuss CTA */}
                <motion.div
                  className="lg:col-span-6 flex flex-col"
                  initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: shouldReduceMotion ? 0 : 0.45,
                    delay: shouldReduceMotion ? 0 : 0.08,
                    ease: CATALOGUE_EASE,
                  }}
                >
                  <p className="text-base sm:text-[17px] leading-relaxed text-[#0F172A] font-medium">
                    {service.description}
                  </p>

                  <div className="mt-6">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#1D4ED8] mb-3.5">
                      Key Capabilities
                    </p>
                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
                      {service.bullets.map((bullet, bulletIdx) => (
                        <motion.li
                          key={bullet}
                          initial={
                            shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 8 }
                          }
                          animate={{ opacity: 1, y: 0 }}
                          transition={{
                            duration: shouldReduceMotion ? 0 : 0.42,
                            delay: shouldReduceMotion ? 0 : 0.1 + bulletIdx * 0.065,
                            ease: CATALOGUE_EASE,
                          }}
                          className="flex items-start gap-2.5 text-sm text-[#475569] leading-snug"
                        >
                          <span
                            aria-hidden="true"
                            className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] text-[#1D4ED8]"
                          >
                            <Check className="w-2.5 h-2.5" strokeWidth={2.75} />
                          </span>
                          <span>{bullet}</span>
                        </motion.li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-8">
                    <a
                      href="#contact"
                      className="inline-flex items-center gap-2.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors duration-250 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-2"
                    >
                      <span>Discuss Your Project</span>
                      <ArrowUpRight className="w-4 h-4" />
                    </a>
                  </div>
                </motion.div>

                {/* Right Column: Service-Specific Animated Illustration */}
                <motion.div
                  className="lg:col-span-6"
                  initial={
                    shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 12 }
                  }
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: shouldReduceMotion ? 0 : 0.7,
                    delay: shouldReduceMotion ? 0 : 0.12,
                    ease: CATALOGUE_EASE,
                  }}
                >
                  <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC]/90 p-3 sm:p-5 shadow-xs">
                    {Illustration ? (
                      <Illustration
                        active={isSectionInView && isExpanded}
                        shouldReduceMotion={Boolean(shouldReduceMotion)}
                      />
                    ) : null}
                  </div>
                </motion.div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function Services() {
  const { eyebrow, headingLine1, headingLine2, subtitle, ctaLabel, items } = SERVICES_CONTENT;
  const [expandedId, setExpandedId] = useState(items[0]?.id ?? 'power-bi');
  const sectionRef = useRef(null);
  const scrollTimerRef = useRef(null);
  const isSectionInView = useInView(sectionRef, { amount: 0.08 });
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    return () => {
      if (scrollTimerRef.current !== null) {
        window.clearTimeout(scrollTimerRef.current);
      }
    };
  }, []);

  const scrollToServiceHeader = (id) => {
    window.requestAnimationFrame(() => {
      const triggerEl = document.getElementById(`service-trigger-${id}`);
      if (!triggerEl) return;
      const headerEl = document.querySelector('header');
      const navbarHeight = headerEl ? headerEl.getBoundingClientRect().height : 72;
      const offset = 12; // 8–16px breathing room below fixed navbar
      const targetTop =
        triggerEl.getBoundingClientRect().top + window.scrollY - navbarHeight - offset;
      window.scrollTo({
        top: Math.max(0, targetTop),
        behavior: shouldReduceMotion ? 'auto' : 'smooth',
      });
    });
  };

  const handleToggle = (id) => {
    if (scrollTimerRef.current !== null) {
      window.clearTimeout(scrollTimerRef.current);
      scrollTimerRef.current = null;
    }

    if (expandedId === id) {
      setExpandedId(null);
      return;
    }

    const hadPreviousOpen = expandedId !== null;
    setExpandedId(id);

    // Wait for the previous accordion panel collapse + new panel layout update to settle
    const delayMs = shouldReduceMotion ? 16 : hadPreviousOpen ? 360 : 80;
    scrollTimerRef.current = window.setTimeout(() => {
      scrollTimerRef.current = null;
      scrollToServiceHeader(id);
    }, delayMs);
  };

  return (
    <section
      id="services"
      ref={sectionRef}
      aria-labelledby="services-heading"
      className="bg-white py-16 md:py-24 border-t border-[#E2E8F0]/70"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Asymmetric Editorial Header */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-end pb-12 md:pb-14">
          <div className="lg:col-span-7">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#1D4ED8] mb-3.5">
              {eyebrow}
            </p>
            <h2
              id="services-heading"
              className="font-heading text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-[#0F172A] leading-[1.15]"
            >
              <span>{headingLine1}</span>
              <span className="block text-[#1D4ED8] mt-1">{headingLine2}</span>
            </h2>
          </div>

          <div className="lg:col-span-5 lg:pb-1">
            <p className="text-base leading-relaxed text-[#64748B]">
              {subtitle}
            </p>
            <a
              href="#services-catalogue"
              className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#1D4ED8] hover:text-[#1E40AF] transition-colors duration-250 group"
            >
              <span>{ctaLabel}</span>
              <ArrowDown className="w-4 h-4 transition-transform duration-250 group-hover:translate-y-0.5" />
            </a>
          </div>
        </div>

        {/* Full-Width Interactive Services Catalogue */}
        <div
          id="services-catalogue"
          className="border-t border-[#E2E8F0] scroll-mt-24"
        >
          {items.map((service, index) => (
            <ServiceRow
              key={service.id}
              service={service}
              index={index}
              isExpanded={expandedId === service.id}
              onToggle={handleToggle}
              isSectionInView={isSectionInView}
              shouldReduceMotion={shouldReduceMotion}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
