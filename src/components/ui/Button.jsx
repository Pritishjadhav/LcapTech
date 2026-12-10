import React from 'react';

const VARIANT_CLASSES = {
  primary:
    'bg-brand-blue text-white hover:bg-brand-secondary active:bg-brand-blue-hover shadow-xs border border-transparent',
  outline:
    'bg-white text-ink-heading border border-line hover:border-brand-blue hover:text-brand-blue hover:bg-brand-soft/60',
  'outline-dark':
    'bg-white/5 text-white border border-white/25 hover:bg-white/10 hover:border-white/45',
  white:
    'bg-white text-ink-heading hover:bg-surface-subtle shadow-soft border border-line',
};

const SIZE_CLASSES = {
  md: 'px-4 py-2.5 text-sm min-h-[44px]',
  lg: 'px-6 py-3 text-sm sm:text-base min-h-[48px]',
};

/**
 * Reusable enterprise CTA button/link with consistent tap targets and focus states.
 */
export function Button({
  children,
  variant = 'primary',
  size = 'lg',
  href,
  className = '',
  type = 'button',
  ...props
}) {
  const classes = [
    'inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-all duration-150',
    'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue',
    'disabled:opacity-60 disabled:cursor-not-allowed',
    VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary,
    SIZE_CLASSES[size] || SIZE_CLASSES.lg,
    className,
  ]
    .filter(Boolean)
    .join(' ');

  if (href) {
    return (
      <a href={href} className={classes} {...props}>
        {children}
      </a>
    );
  }

  return (
    <button type={type} className={classes} {...props}>
      {children}
    </button>
  );
}
