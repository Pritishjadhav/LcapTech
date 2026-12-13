import { SITE_INFO } from '../../data/content';

export function PortalFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="shrink-0 w-full border-t border-[#E2E8F0] bg-[#FFFFFF]/95 px-3 sm:px-6 lg:px-8 pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto flex min-h-[46px] max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2 text-[11.5px] text-[#64748B]">
        <p className="font-medium">
          &copy; {year}{' '}
          <span className="font-semibold text-[#0F172A]">{SITE_INFO.name}</span>. All rights
          reserved.
        </p>

        <nav aria-label="Portal Footer Links" className="flex items-center gap-4">
          <a
            href="#privacy"
            className="font-medium text-[#64748B] transition-colors hover:text-[#1D4ED8]"
          >
            Privacy Policy
          </a>
          <span className="h-3 w-px bg-[#E2E8F0]" aria-hidden="true" />
          <a
            href="#terms"
            className="font-medium text-[#64748B] transition-colors hover:text-[#1D4ED8]"
          >
            Terms
          </a>
          <span className="h-3 w-px bg-[#E2E8F0]" aria-hidden="true" />
          <a
            href={`mailto:${SITE_INFO.email}`}
            className="font-medium text-[#64748B] transition-colors hover:text-[#1D4ED8]"
          >
            Support
          </a>
        </nav>
      </div>
    </footer>
  );
}
