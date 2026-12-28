import { SITE_INFO } from '../../data/content';
import { DeveloperCreditCard } from '../../components/DeveloperCreditCard';

export function PortalFooter() {
  const year = 2027;

  return (
    <footer className="shrink-0 z-30 w-full border-t border-[#E2E8F0] bg-[#FFFFFF]/95 backdrop-blur-md dark:border-[#304158] dark:bg-[#0F172A]/95 px-3 sm:px-6 lg:px-8 pb-[max(0.25rem,env(safe-area-inset-bottom))]">
      <div className="mx-auto flex min-h-[56px] md:h-[62px] max-w-7xl flex-col md:flex-row items-center justify-between gap-1.5 md:gap-4 py-1.5 md:py-0 text-[11px] sm:text-[11.5px] text-[#64748B] dark:text-[#94A3B8]">
        <div className="flex flex-wrap items-center justify-center md:justify-start gap-x-3.5 gap-y-0.5 min-w-0">
          <p className="font-medium leading-tight">
            &copy; {year}{' '}
            <span className="font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
              {SITE_INFO.name}
            </span>
            . All rights reserved.
          </p>

          <nav aria-label="Portal Footer Links" className="flex items-center gap-2.5 sm:gap-3.5">
            <a
              href="#privacy"
              className="font-medium text-[#64748B] dark:text-[#94A3B8] transition-colors hover:text-[#1D4ED8] dark:hover:text-[#60A5FA]"
            >
              Privacy Policy
            </a>
            <span className="h-3 w-px bg-[#E2E8F0] dark:bg-[#304158]" aria-hidden="true" />
            <a
              href="#terms"
              className="font-medium text-[#64748B] dark:text-[#94A3B8] transition-colors hover:text-[#1D4ED8] dark:hover:text-[#60A5FA]"
            >
              Terms
            </a>
            <span className="h-3 w-px bg-[#E2E8F0] dark:bg-[#304158]" aria-hidden="true" />
            <a
              href={`mailto:${SITE_INFO.email}`}
              className="font-medium text-[#64748B] dark:text-[#94A3B8] transition-colors hover:text-[#1D4ED8] dark:hover:text-[#60A5FA]"
            >
              Support
            </a>
          </nav>
        </div>

        <DeveloperCreditCard variant="portal" className="shrink-0" />
      </div>
    </footer>
  );
}
