import { ArrowUpRight } from 'lucide-react';

interface DeveloperCreditCardProps {
  compact?: boolean;
  variant?: 'default' | 'compact' | 'portal';
  className?: string;
}

const PORTFOLIO_URL = 'https://www.pritishjadhav.in/';

export function DeveloperCreditCard({
  compact = false,
  variant,
  className = '',
}: DeveloperCreditCardProps) {
  const mode = variant ?? (compact ? 'compact' : 'default');
  const isPortal = mode === 'portal';
  const isCompact = mode === 'compact';

  return (
    <a
      href={PORTFOLIO_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Designed and Developed by Mr. Pritish Navanath Jadhav, Full Stack Developer — View Portfolio"
      className={[
        'group inline-flex max-w-full items-center rounded-full border transition-all duration-200',
        'bg-[#FFFFFF] border-[#FED7AA] shadow-[0_8px_24px_-12px_rgba(15,23,42,0.14)]',
        'hover:-translate-y-0.5 hover:border-[#F97316] hover:shadow-[0_12px_28px_-10px_rgba(234,88,12,0.24)]',
        'dark:bg-[#162235] dark:border-[#304158] dark:shadow-[0_10px_28px_-12px_rgba(2,6,23,0.65)]',
        'dark:hover:border-[#FB923C]/75',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C] focus-visible:ring-offset-2',
        'motion-reduce:transition-none motion-reduce:hover:translate-y-0',
        isPortal
          ? 'gap-2 px-2.5 py-1'
          : isCompact
            ? 'gap-2.5 px-3 py-1.5'
            : 'gap-3 px-3.5 py-2 sm:px-4 sm:py-2',
        className,
      ].join(' ')}
    >
      <img
        src="/pritishjadhav.jpeg"
        alt="Mr. Pritish Navanath Jadhav"
        loading="lazy"
        decoding="async"
        className={[
          'shrink-0 rounded-full object-cover object-top ring-2 ring-[#FDBA74]/90 dark:ring-[#FB923C]/50',
          isPortal
            ? 'h-8 w-8 sm:h-[34px] sm:w-[34px]'
            : isCompact
              ? 'h-9 w-9 sm:h-10 sm:w-10'
              : 'h-11 w-11 sm:h-12 sm:w-12',
        ].join(' ')}
      />

      <div className="min-w-0 flex flex-col text-left">
        <span
          style={{ color: '#EA580C' }}
          className={[
            'font-extrabold uppercase tracking-[0.12em] leading-none',
            isPortal
              ? 'text-[8.5px] sm:text-[9px]'
              : isCompact
                ? 'text-[9px] sm:text-[9.5px]'
                : 'text-[9.5px] sm:text-[10px]',
          ].join(' ')}
        >
          DESIGNED &amp; DEVELOPED BY
        </span>

        <span
          className={[
            'font-heading font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC] leading-tight truncate',
            isPortal
              ? 'mt-0.5 text-[11.5px] sm:text-[12.5px]'
              : isCompact
                ? 'mt-1 text-[12.5px] sm:text-[13.5px]'
                : 'mt-1 text-[13.5px] sm:text-[15px]',
          ].join(' ')}
        >
          Mr. Pritish Navanath Jadhav
        </span>

        <div
          className={[
            'flex flex-wrap items-center gap-x-1.5 gap-y-0.5',
            isPortal ? 'mt-[2px]' : 'mt-0.5 gap-x-2',
          ].join(' ')}
        >
          <span
            className={[
              'font-medium text-[#475569] dark:text-[#94A3B8] leading-tight',
              isPortal
                ? 'text-[10px] sm:text-[10.5px]'
                : isCompact
                  ? 'text-[11px]'
                  : 'text-[11.5px] sm:text-xs',
            ].join(' ')}
          >
            Full Stack Developer
          </span>

          <span
            style={{ color: '#EA580C' }}
            className={[
              'inline-flex items-center gap-0.5 font-bold leading-tight rounded-full transition-colors',
              'bg-[#FFF7ED] dark:bg-[#431407]/60 border border-[#FED7AA] dark:border-[#9A3412]/70',
              'group-hover:bg-[#FFEDD5] dark:group-hover:bg-[#7C2D12]/60',
              isPortal
                ? 'px-1.5 py-[1px] text-[9.5px] sm:text-[10px]'
                : isCompact
                  ? 'px-2 py-0.5 text-[10.5px]'
                  : 'px-2.5 py-0.5 text-[11px] sm:text-[11.5px]',
            ].join(' ')}
          >
            <span>View Portfolio</span>
            <ArrowUpRight
              className={[
                'shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5',
                isPortal ? 'h-2.5 w-2.5' : 'h-3 w-3',
              ].join(' ')}
              strokeWidth={2.4}
              aria-hidden="true"
            />
          </span>
        </div>
      </div>
    </a>
  );
}
