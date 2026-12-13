import React from 'react';
import { ArrowUpRight, Mail, MapPin, Phone } from 'lucide-react';
import { FOOTER_CONTENT, SITE_INFO } from '../data/content';
import { Logo } from './ui/Logo';
import { getIcon } from './ui/icons';

export function Footer({ showFloatingCall = true }) {
  const year = new Date().getFullYear();
  const { description, socials, serviceLinks, companyLinks } = FOOTER_CONTENT;

  return (
    <footer className="bg-gradient-to-b from-[#DCE5F0] to-[#E7EDF5] text-[#475569] border-t border-[#CBD5E1]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-10 md:pt-20 md:pb-12">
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
        <div className="mt-14 pt-7 border-t border-[#CBD5E1]/80 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-[#475569]">
          <p className="text-center sm:text-left">
            &copy; {year}{' '}
            <span className="font-semibold text-[#0B1F3A]">{SITE_INFO.name}</span>. All
            rights reserved.
          </p>

          <div className="flex items-center gap-6">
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
      </div>

      {/* Floating mobile call button */}
      {showFloatingCall && (
        <a
          href={SITE_INFO.phoneHref}
          aria-label={`Call ${SITE_INFO.name} at ${SITE_INFO.phoneDisplay}`}
          className="lg:hidden fixed bottom-5 left-5 z-30 inline-flex items-center justify-center w-12 h-12 rounded-full bg-[#1D4ED8] text-white shadow-card hover:bg-brand-secondary transition-colors"
        >
          <Phone className="w-5 h-5" aria-hidden="true" />
        </a>
      )}
    </footer>
  );
}
