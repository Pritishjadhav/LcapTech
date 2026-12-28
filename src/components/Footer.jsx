import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowUpRight, ChevronDown, Mail, MapPin, Phone } from 'lucide-react';
import { FOOTER_CONTENT, SITE_INFO } from '../data/content';
import { Logo } from './ui/Logo';
import { DeveloperCreditCard } from './DeveloperCreditCard';
import { getIcon } from './ui/icons';

function MobileFooterAccordion({ title, links, isOpen, onToggle, shouldReduceMotion }) {
  const panelId = `mobile-footer-${title.toLowerCase()}`;
  return (
    <div className="border-t border-[#CBD5E1]/80">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        aria-controls={panelId}
        className="flex w-full items-center justify-between py-3 text-left text-[11.5px] font-bold uppercase tracking-[0.14em] text-[#0B1F3A] hover:text-[#1D4ED8] transition-colors"
      >
        <span>{title}</span>
        <motion.span
          animate={{ rotate: isOpen ? 180 : 0 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="inline-flex items-center justify-center text-[#1D4ED8]"
          aria-hidden="true"
        >
          <ChevronDown className="w-4 h-4" />
        </motion.span>
      </button>

      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            id={panelId}
            initial={shouldReduceMotion ? { opacity: 1, height: 'auto' } : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <ul className="pb-3 pt-0.5 space-y-0.5">
              {links.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    className="flex items-center justify-between py-1.5 text-[13px] font-medium text-[#475569] hover:text-[#1D4ED8] transition-colors"
                  >
                    <span>{link.label}</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-[#94A3B8]" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function Footer() {
  const year = 2027;
  const { description, socials, serviceLinks, companyLinks } = FOOTER_CONTENT;
  const [openMobileSection, setOpenMobileSection] = useState(null);
  const shouldReduceMotion = useReducedMotion();

  const toggleMobileSection = (key) => {
    setOpenMobileSection((prev) => (prev === key ? null : key));
  };

  return (
    <footer className="bg-gradient-to-b from-[#F4F8FD] via-[#EBF2FA] to-[#E3ECF7] md:from-[#DCE5F0] md:to-[#E7EDF5] dark:from-[#0B1220] dark:via-[#111827] dark:to-[#162235] md:dark:from-[#0B1220] md:dark:via-[#111827] md:dark:to-[#162235] text-[#475569] dark:text-[#B4C2D4] border-t border-[#CBD5E1] dark:border-[#304158]">
      {/* Mobile Minimal Unified Corporate Footer (< 768px) */}
      <div className="md:hidden max-w-7xl mx-auto px-5 pt-7 pb-16">
        {/* Brand, Tagline, Description & Social Row */}
        <div className="pb-5">
          <a
            href="#home"
            aria-label={`${SITE_INFO.name} Home`}
            className="inline-flex items-center rounded-lg"
          >
            <Logo />
          </a>

          <p className="mt-2 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#1D4ED8]">
            {SITE_INFO.tagline}
          </p>

          <p className="mt-2 text-[13px] text-[#475569] leading-relaxed">{description}</p>

          <div className="mt-4 flex items-center gap-2">
            {socials.map((social) => {
              const Icon = getIcon(social.icon);
              return (
                <motion.a
                  key={`m-${social.label}`}
                  href={social.href}
                  aria-label={social.label}
                  whileHover={shouldReduceMotion ? undefined : { y: -1.5 }}
                  whileTap={shouldReduceMotion ? undefined : { scale: 0.94 }}
                  className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-white/85 border border-[#CBD5E1]/80 text-[#0B1F3A] hover:bg-[#1D4ED8] hover:text-white hover:border-[#1D4ED8] transition-colors"
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                </motion.a>
              );
            })}
          </div>
        </div>

        {/* Minimal Divider Accordions (Closed by Default) */}
        <div className="border-b border-[#CBD5E1]/80">
          <MobileFooterAccordion
            title="Services"
            links={serviceLinks}
            isOpen={openMobileSection === 'services'}
            onToggle={() => toggleMobileSection('services')}
            shouldReduceMotion={shouldReduceMotion}
          />
          <MobileFooterAccordion
            title="Company"
            links={companyLinks}
            isOpen={openMobileSection === 'company'}
            onToggle={() => toggleMobileSection('company')}
            shouldReduceMotion={shouldReduceMotion}
          />
        </div>

        {/* Minimal Borderless Contact Section */}
        <div className="py-5 space-y-2.5 text-[13px]">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#0B1F3A]">
            Contact
          </p>
          <div className="flex items-start gap-2.5 text-[#475569]">
            <MapPin className="w-4 h-4 text-[#1D4ED8] shrink-0 mt-0.5" aria-hidden="true" />
            <span className="leading-snug">{SITE_INFO.address}</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-0.5">
            <a
              href={SITE_INFO.phoneHref}
              className="inline-flex items-center gap-2 font-medium text-[#0B1F3A] hover:text-[#1D4ED8] transition-colors"
            >
              <Phone className="w-4 h-4 text-[#1D4ED8] shrink-0" aria-hidden="true" />
              <span>{SITE_INFO.phoneDisplay}</span>
            </a>
            <a
              href={`mailto:${SITE_INFO.email}`}
              className="inline-flex items-center gap-2 font-medium text-[#0B1F3A] hover:text-[#1D4ED8] transition-colors break-all"
            >
              <Mail className="w-4 h-4 text-[#1D4ED8] shrink-0" aria-hidden="true" />
              <span>{SITE_INFO.email}</span>
            </a>
          </div>
        </div>

        {/* Refined Bottom Copyright & Legal Bar */}
        <div className="pt-4 border-t border-[#CBD5E1]/80 flex flex-col items-center gap-3 text-center text-[11.5px] text-[#475569]">
          <div className="flex flex-col items-center gap-1.5">
            <p>
              &copy; {year}{' '}
              <span className="font-semibold text-[#0B1F3A]">{SITE_INFO.name}</span>. All rights
              reserved.
            </p>
            <div className="flex items-center gap-3.5">
              <a href="#privacy" className="hover:text-[#1D4ED8] font-medium py-0.5">
                Privacy Policy
              </a>
              <span className="h-3 w-px bg-[#CBD5E1]" aria-hidden="true" />
              <a href="#terms" className="hover:text-[#1D4ED8] font-medium py-0.5">
                Terms
              </a>
            </div>
          </div>

          <DeveloperCreditCard />
        </div>
      </div>

      {/* Desktop / Tablet Enterprise Footer (>= 768px) — Unchanged */}
      <div className="hidden md:block max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-10 md:pt-20 md:pb-12">
        {/* Top 4-column enterprise grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8">
          {/* Column 1: Brand & Socials */}
          <div className="lg:col-span-4 pr-0 lg:pr-6">
            <a
              href="#home"
              aria-label={`${SITE_INFO.name} Home`}
              className="inline-flex items-center min-h-[44px] rounded-lg"
            >
              <Logo />
            </a>

            <p className="mt-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#1D4ED8]">
              {SITE_INFO.tagline}
            </p>

            <p className="mt-3.5 text-sm sm:text-[15px] text-[#475569] leading-relaxed max-w-sm">
              {description}
            </p>

            <div className="mt-6 flex items-center gap-2.5">
              {socials.map((social) => {
                const Icon = getIcon(social.icon);
                return (
                  <a
                    key={social.label}
                    href={social.href}
                    aria-label={social.label}
                    className="inline-flex items-center justify-center w-11 h-11 rounded-lg bg-white/90 border border-[#D8E2F0] text-[#0B1F3A] shadow-xs transition-all duration-200 hover:bg-[#1D4ED8] hover:text-white hover:border-[#1D4ED8] motion-safe:hover:-translate-y-0.5"
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </a>
                );
              })}
            </div>
          </div>

          {/* Column 2: Services */}
          <div className="lg:col-span-3">
            <h2 className="font-heading text-xs font-bold uppercase tracking-[0.14em] text-[#0B1F3A] pb-3 border-b border-[#D8E2F0]/80 mb-4">
              Services
            </h2>
            <ul className="space-y-1.5">
              {serviceLinks.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    className="group inline-flex items-center justify-between gap-2 text-sm text-[#475569] hover:text-[#1D4ED8] transition-colors py-1 min-h-[34px]"
                  >
                    <span>{link.label}</span>
                    <ArrowUpRight
                      className="w-3.5 h-3.5 opacity-0 -translate-x-1 transition-all duration-150 group-hover:opacity-100 group-hover:translate-x-0 text-[#1D4ED8]"
                      aria-hidden="true"
                    />
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Company */}
          <div className="lg:col-span-2">
            <h2 className="font-heading text-xs font-bold uppercase tracking-[0.14em] text-[#0B1F3A] pb-3 border-b border-[#D8E2F0]/80 mb-4">
              Company
            </h2>
            <ul className="space-y-1.5">
              {companyLinks.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    className="group inline-flex items-center justify-between gap-2 text-sm text-[#475569] hover:text-[#1D4ED8] transition-colors py-1 min-h-[34px]"
                  >
                    <span>{link.label}</span>
                    <ArrowUpRight
                      className="w-3.5 h-3.5 opacity-0 -translate-x-1 transition-all duration-150 group-hover:opacity-100 group-hover:translate-x-0 text-[#1D4ED8]"
                      aria-hidden="true"
                    />
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 4: Contact */}
          <div className="lg:col-span-3">
            <h2 className="font-heading text-xs font-bold uppercase tracking-[0.14em] text-[#0B1F3A] pb-3 border-b border-[#D8E2F0]/80 mb-4">
              Contact
            </h2>
            <ul className="space-y-4 text-sm">
              <li className="flex items-start gap-3">
                <span className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-white/90 border border-[#D8E2F0] text-[#1D4ED8] shrink-0 mt-0.5 shadow-xs">
                  <MapPin className="w-4 h-4" aria-hidden="true" />
                </span>
                <span className="text-[#475569] leading-relaxed">{SITE_INFO.address}</span>
              </li>

              <li>
                <a
                  href={SITE_INFO.phoneHref}
                  className="group flex items-center gap-3 text-[#475569] hover:text-[#1D4ED8] transition-colors min-h-[44px]"
                >
                  <span className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-white/90 border border-[#D8E2F0] text-[#1D4ED8] shrink-0 shadow-xs transition-colors group-hover:bg-[#1D4ED8] group-hover:text-white group-hover:border-[#1D4ED8]">
                    <Phone className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="font-medium text-[#0B1F3A] group-hover:text-[#1D4ED8] transition-colors">
                    {SITE_INFO.phoneDisplay}
                  </span>
                </a>
              </li>

              <li>
                <a
                  href={`mailto:${SITE_INFO.email}`}
                  className="group flex items-center gap-3 text-[#475569] hover:text-[#1D4ED8] transition-colors min-h-[44px]"
                >
                  <span className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-white/90 border border-[#D8E2F0] text-[#1D4ED8] shrink-0 shadow-xs transition-colors group-hover:bg-[#1D4ED8] group-hover:text-white group-hover:border-[#1D4ED8]">
                    <Mail className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="font-medium text-[#0B1F3A] group-hover:text-[#1D4ED8] transition-colors break-all">
                    {SITE_INFO.email}
                  </span>
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Copyright & Legal Bar */}
        <div className="mt-14 pt-7 border-t border-[#CBD5E1]/80 flex flex-col lg:flex-row items-center justify-between gap-5 text-sm text-[#475569]">
          <div className="flex flex-col sm:flex-row items-center gap-3 sm:gap-5 text-center sm:text-left">
            <p>
              &copy; {year}{' '}
              <span className="font-semibold text-[#0B1F3A]">{SITE_INFO.name}</span>. All
              rights reserved.
            </p>

            <div className="flex items-center gap-5">
              <a
                href="#privacy"
                className="hover:text-[#1D4ED8] transition-colors min-h-[44px] inline-flex items-center font-medium"
              >
                Privacy Policy
              </a>
              <span className="h-3.5 w-px bg-[#CBD5E1]" aria-hidden="true" />
              <a
                href="#terms"
                className="hover:text-[#1D4ED8] transition-colors min-h-[44px] inline-flex items-center font-medium"
              >
                Terms
              </a>
            </div>
          </div>

          <DeveloperCreditCard className="shrink-0" />
        </div>
      </div>

      {/* Floating mobile call button */}
      <a
        href={SITE_INFO.phoneHref}
        aria-label={`Call ${SITE_INFO.name} at ${SITE_INFO.phoneDisplay}`}
        className="lg:hidden fixed bottom-4 left-4 z-30 inline-flex items-center justify-center w-10 h-10 rounded-full bg-[#1D4ED8]/95 backdrop-blur-xs text-white shadow-md hover:bg-brand-secondary transition-colors"
      >
        <Phone className="w-4 h-4" aria-hidden="true" />
      </a>
    </footer>
  );
}
