import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView, useReducedMotion } from 'framer-motion';
import { ArrowRight, ArrowUpRight, Check, ChevronUp, Sparkles } from 'lucide-react';
import { SERVICES_CONTENT } from '../data/content';
import { getIcon } from './ui/icons';
import { PLATFORM_LOGO_MAP } from './ui/PlatformLogos';
import { SERVICE_ILLUSTRATION_MAP } from './services/ServiceIllustrations';

const CATALOGUE_EASE = [0.22, 1, 0.36, 1];

/**
 * Maps service IDs to official brand SVG marks where available,
 * falling back to Lucide icons for cross-platform capabilities.
 */
function ServiceBrandMark({ service, isExpanded }) {
  const OfficialLogo = PLATFORM_LOGO_MAP[service.id];
  const Icon = getIcon(service.icon);

  if (OfficialLogo) {
    return (
      <div
        className={`flex h-9 w-9 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl border transition-colors duration-200 ${
          isExpanded
            ? 'border-[#93C5FD] bg-white shadow-2xs'
            : 'border-[#E2E8F0] bg-[#F8FAFC] group-hover:border-[#BFDBFE] group-hover:bg-white'
        }`}
      >
        <OfficialLogo className="w-7 h-7" />
      </div>
    );
  }

  return (
    <div
      className={`flex h-9 w-9 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl border transition-colors duration-200 ${
        isExpanded
          ? 'border-[#93C5FD] bg-[#DBEAFE]/70 text-[#1D4ED8]'
          : 'border-[#DBEAFE] bg-[#EFF6FF] text-[#1D4ED8] group-hover:bg-[#DBEAFE]/70'
      }`}
    >
      <Icon className="w-[18px] h-[18px] sm:w-5 sm:h-5" strokeWidth={1.85} aria-hidden="true" />
    </div>
  );
}

function ServiceCard({
  service,
  index,
  isExpanded,
  onToggle,
  isSectionInView,
  shouldReduceMotion,
}) {
  const numberLabel = String(index + 1).padStart(2, '0');
  const panelId = `service-panel-${service.id}`;
  const triggerId = `service-trigger-${service.id}`;

  return (
    <motion.button
      id={triggerId}
      type="button"
      aria-expanded={isExpanded}
      aria-controls={panelId}
      onClick={() => onToggle(service.id)}
      initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 }}
      animate={isSectionInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 }}
      transition={{
        duration: shouldReduceMotion ? 0 : 0.4,
        delay: shouldReduceMotion ? 0 : Math.min(index * 0.045, 0.28),
        ease: CATALOGUE_EASE,
      }}
      whileHover={shouldReduceMotion ? undefined : { y: -3 }}
      whileTap={shouldReduceMotion ? undefined : { scale: 0.99 }}
      className={[
        'group relative flex h-full w-full flex-col justify-between overflow-hidden rounded-2xl border p-3 sm:p-5 text-left transition-colors duration-200 min-h-[106px] sm:min-h-0',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-2',
        isExpanded
          ? 'border-[#1D4ED8] bg-gradient-to-br from-[#EFF6FF] via-[#FFFFFF] to-[#F8FAFC] ring-2 ring-[#1D4ED8]/15 shadow-[0_14px_32px_-14px_rgba(29,78,216,0.24)]'
          : 'border-[#E2E8F0] bg-white hover:border-[#93C5FD] hover:shadow-[0_12px_28px_-14px_rgba(29,78,216,0.16)]',
      ].join(' ')}
    >
      {/* Subtle technology dot-grid corner pattern */}
      <svg
        aria-hidden="true"
        width="88"
        height="88"
        viewBox="0 0 88 88"
        fill="none"
        className="pointer-events-none absolute -right-2 -top-2 opacity-45 sm:opacity-60 transition-opacity duration-200 group-hover:opacity-90"
      >
        <pattern
          id={`svc-grid-${service.id}`}
          width="14"
          height="14"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="2" cy="2" r="1.15" fill={isExpanded ? '#93C5FD' : '#DBEAFE'} />
        </pattern>
        <rect width="88" height="88" fill={`url(#svc-grid-${service.id})`} />
      </svg>

      <div className="relative z-10 space-y-2.5 sm:space-y-3.5">
        {/* Top Row: Official Logo/Icon + Number + Animated Arrow */}
        <div className="flex items-start justify-between gap-2 sm:gap-3">
          <ServiceBrandMark service={service} isExpanded={isExpanded} />

          <div className="flex items-center gap-1.5 sm:gap-2">
            <span
              className={`font-heading text-[11px] sm:text-xs font-bold tracking-wider tabular-nums ${
                isExpanded ? 'text-[#1D4ED8]' : 'text-[#475569]'
              }`}
            >
              {numberLabel}
            </span>
            <span
              aria-hidden="true"
              className={`inline-flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-full border transition-all duration-200 ${
                isExpanded
                  ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white'
                  : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] group-hover:border-[#93C5FD] group-hover:bg-[#EFF6FF] group-hover:text-[#1D4ED8]'
              }`}
            >
              <ArrowUpRight
                className={`h-3 w-3 sm:h-3.5 sm:w-3.5 transition-transform duration-200 ${
                  isExpanded
                    ? 'rotate-90'
                    : 'motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5'
                }`}
              />
            </span>
          </div>
        </div>

        {/* Title & Full Readable Description (hidden on collapsed mobile cards for compact height) */}
        <div>
          <h3
            className={`font-heading text-[13.5px] sm:text-[16.5px] font-bold tracking-tight leading-snug break-words transition-colors duration-200 ${
              isExpanded ? 'text-[#1D4ED8]' : 'text-[#0F172A] group-hover:text-[#1D4ED8]'
            }`}
          >
            {service.title}
          </h3>
          <p className="hidden sm:block mt-1.5 text-[13px] leading-relaxed text-[#475569]">
            {service.description}
          </p>
        </div>
      </div>

      {/* Bottom Row: Two Key Capability Tags (desktop & tablet only) */}
      <div className="hidden sm:flex relative z-10 mt-4 pt-3 border-t border-[#F1F5F9] flex-wrap gap-1.5">
        {service.bullets.slice(0, 2).map((bullet) => (
          <span
            key={bullet}
            className={`inline-flex items-center rounded-lg border px-2 py-1 text-[11px] font-medium leading-tight ${
              isExpanded
                ? 'border-[#BFDBFE] bg-white/90 text-[#1E40AF]'
                : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]'
            }`}
          >
            {bullet}
          </span>
        ))}
      </div>
    </motion.button>
  );
}

function ServiceDetailPanel({
  service,
  index,
  onClose,
  isSectionInView,
  shouldReduceMotion,
}) {
  const Illustration =
    SERVICE_ILLUSTRATION_MAP[service.id] || SERVICE_ILLUSTRATION_MAP['microsoft-fabric'];
  const numberLabel = String(index + 1).padStart(2, '0');
  const panelId = `service-panel-${service.id}`;
  const triggerId = `service-trigger-${service.id}`;

  return (
    <motion.div
      id={panelId}
      role="region"
      aria-labelledby={triggerId}
      initial={shouldReduceMotion ? { opacity: 1, height: 'auto' } : { opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: shouldReduceMotion ? 0 : 0.34, ease: CATALOGUE_EASE }}
      className="overflow-hidden"
    >
      <div className="mt-4 rounded-2xl border border-[#BFDBFE] bg-gradient-to-br from-[#F8FAFF] via-[#FFFFFF] to-[#EFF6FF]/60 p-5 sm:p-7 lg:p-8 shadow-[0_14px_36px_-16px_rgba(29,78,216,0.18)]">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-5 mb-6 border-b border-[#E2E8F0]">
          <div className="flex items-center gap-3.5 min-w-0">
            <ServiceBrandMark service={service} isExpanded />
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#1D4ED8]">
                Capability {numberLabel}
              </p>
              <h4 className="font-heading text-lg sm:text-xl font-bold text-[#0F172A] leading-tight">
                {service.title}
              </h4>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#DBEAFE] bg-white hover:bg-[#EFF6FF] px-3.5 py-1.5 text-xs font-semibold text-[#1D4ED8] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]"
          >
            <span>Collapse</span>
            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 items-center">
          {/* Left Column: Complete Description, All Key Capabilities, Discuss CTA */}
          <div className="lg:col-span-6 flex flex-col">
            <p className="text-[15px] sm:text-base leading-relaxed text-[#0F172A] font-medium">
              {service.description}
            </p>

            <div className="mt-5">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#1D4ED8] mb-3">
                Key Capabilities
              </p>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-2.5">
                {service.bullets.map((bullet) => (
                  <li
                    key={bullet}
                    className="flex items-start gap-2.5 text-sm text-[#475569] leading-snug"
                  >
                    <span
                      aria-hidden="true"
                      className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8]"
                    >
                      <Check className="w-2.5 h-2.5" strokeWidth={2.75} />
                    </span>
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-7">
              <a
                href="#contact"
                className="group inline-flex items-center gap-2.5 rounded-full bg-gradient-to-r from-[#1D4ED8] to-[#2563EB] hover:from-[#1E40AF] hover:to-[#1D4ED8] px-5 py-3 text-sm font-semibold text-white shadow-sm shadow-[#1D4ED8]/20 transition-all duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-2"
              >
                <span>Discuss Your Project</span>
                <ArrowRight
                  className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </a>
            </div>
          </div>

          {/* Right Column: Service-Specific Interactive Illustration */}
          <div className="lg:col-span-6">
            <div
              data-theme-svg="true"
              className="rounded-2xl border border-[#DBEAFE] bg-[#F8FAFC] dark:bg-[#111827] dark:border-[#304158] p-3 sm:p-5 shadow-2xs"
            >
              {Illustration ? (
                <Illustration
                  active={isSectionInView}
                  shouldReduceMotion={Boolean(shouldReduceMotion)}
                />
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function useGridColumns() {
  const [cols, setCols] = useState(() => {
    if (typeof window === 'undefined') return 4;
    if (window.innerWidth >= 1024) return 4;
    if (window.innerWidth >= 340) return 2;
    return 1;
  });

  useEffect(() => {
    const update = () => {
      if (window.innerWidth >= 1024) setCols(4);
      else if (window.innerWidth >= 340) setCols(2);
      else setCols(1);
    };
    update();
    window.addEventListener('resize', update, { passive: true });
    return () => window.removeEventListener('resize', update);
  }, []);

  return cols;
}

export function Services() {
  const { eyebrow, headingLine1, headingLine2, subtitle, items } = SERVICES_CONTENT;
  const [expandedId, setExpandedId] = useState(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 640) {
      return null;
    }
    return items[0]?.id ?? 'power-bi';
  });
  const sectionRef = useRef(null);
  const scrollTimerRef = useRef(null);
  const isSectionInView = useInView(sectionRef, { amount: 0.05 });
  const shouldReduceMotion = useReducedMotion();
  const cols = useGridColumns();

  useEffect(() => {
    return () => {
      if (scrollTimerRef.current !== null) {
        window.clearTimeout(scrollTimerRef.current);
      }
    };
  }, []);

  const rows = useMemo(() => {
    const grouped = [];
    for (let i = 0; i < items.length; i += cols) {
      grouped.push(items.slice(i, i + cols));
    }
    return grouped;
  }, [items, cols]);

  const scrollToServiceCard = (id) => {
    window.requestAnimationFrame(() => {
      const triggerEl = document.getElementById(`service-trigger-${id}`);
      if (!triggerEl) return;
      const headerEl = document.querySelector('header');
      const navbarHeight = headerEl ? headerEl.getBoundingClientRect().height : 72;
      const offset = 12;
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

    const delayMs = shouldReduceMotion ? 16 : hadPreviousOpen ? 320 : 80;
    scrollTimerRef.current = window.setTimeout(() => {
      scrollTimerRef.current = null;
      scrollToServiceCard(id);
    }, delayMs);
  };

  return (
    <section
      id="services"
      ref={sectionRef}
      aria-labelledby="services-heading"
      className="relative bg-gradient-to-b from-[#FFFFFF] via-[#F8FAFF] to-[#FFFFFF] py-10 sm:py-16 md:py-24 border-t border-[#E2E8F0]/70 overflow-x-clip"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Redesigned Editorial Section Header */}
        <motion.div
          initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
          animate={isSectionInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.45, ease: CATALOGUE_EASE }}
          className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 lg:gap-12 items-end pb-6 sm:pb-10 md:pb-12"
        >
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-1 text-[10.5px] sm:text-[11px] font-bold uppercase tracking-[0.16em] text-[#1D4ED8] mb-3 sm:mb-4">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{eyebrow}</span>
            </div>
            <h2
              id="services-heading"
              className="font-heading text-[27px] sm:text-4xl lg:text-[44px] font-extrabold tracking-tight text-[#0F172A] leading-[1.12]"
            >
              <span>{headingLine1}</span>
              <span className="block mt-0.5 sm:mt-1 bg-gradient-to-r from-[#1D4ED8] to-[#2563EB] bg-clip-text text-transparent">
                {headingLine2}
              </span>
            </h2>
          </div>

          <div className="lg:col-span-5 lg:pb-1">
            <p className="text-sm sm:text-base leading-relaxed text-[#475569]">{subtitle}</p>
          </div>
        </motion.div>

        {/* Interactive Enterprise Service Card Grid with Row-Synced Details Panel */}
        <div id="services-catalogue" className="space-y-2.5 sm:space-y-5 scroll-mt-24">
          {rows.map((rowItems, rowIndex) => {
            const expandedInRow = rowItems.find((s) => s.id === expandedId) || null;
            const expandedGlobalIndex = expandedInRow
              ? items.findIndex((s) => s.id === expandedInRow.id)
              : -1;

            return (
              <div key={`svc-row-${rowIndex}`}>
                <div className="grid grid-cols-1 min-[340px]:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-5 items-stretch">
                  {rowItems.map((service) => {
                    const globalIdx = items.findIndex((s) => s.id === service.id);
                    return (
                      <ServiceCard
                        key={service.id}
                        service={service}
                        index={globalIdx}
                        isExpanded={expandedId === service.id}
                        onToggle={handleToggle}
                        isSectionInView={isSectionInView}
                        shouldReduceMotion={Boolean(shouldReduceMotion)}
                      />
                    );
                  })}
                </div>

                <AnimatePresence initial={false}>
                  {expandedInRow && (
                    <ServiceDetailPanel
                      key={`panel-${expandedInRow.id}`}
                      service={expandedInRow}
                      index={expandedGlobalIndex}
                      onClose={() => setExpandedId(null)}
                      isSectionInView={isSectionInView}
                      shouldReduceMotion={Boolean(shouldReduceMotion)}
                    />
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
