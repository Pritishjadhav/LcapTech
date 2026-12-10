import React from 'react';

/**
 * Consistent light-theme section header with uppercase eyebrow, h2, and optional subtitle.
 */
export function SectionHeading({
  id,
  eyebrow,
  title,
  subtitle,
  align = 'center',
  className = '',
}) {
  const isCentered = align === 'center';

  return (
    <div
      className={[
        isCentered ? 'mx-auto max-w-3xl text-center' : 'max-w-2xl text-left',
        className,
      ].join(' ')}
    >
      {eyebrow && (
        <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-brand-blue mb-3">
          {eyebrow}
        </p>
      )}
      <h2
        id={id}
        className="font-heading text-2xl sm:text-3xl md:text-[2.25rem] font-bold tracking-tight leading-tight text-ink-heading"
      >
        {title}
      </h2>
      {subtitle && (
        <p className="mt-3.5 text-base sm:text-lg leading-relaxed text-ink-body">
          {subtitle}
        </p>
      )}
    </div>
  );
}
