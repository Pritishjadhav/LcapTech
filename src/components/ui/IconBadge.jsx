import React from 'react';

const TONES = {
  blue: 'bg-brand-soft text-brand-blue border border-blue-200/70',
  subtle: 'bg-surface-alt text-ink-heading border border-line',
};

/**
 * Consistent corporate icon badge container for service, feature, and contact cards.
 */
export function IconBadge({ icon: Icon, tone = 'blue', size = 'md', className = '' }) {
  const sizeClass = size === 'sm' ? 'w-10 h-10 rounded-lg' : 'w-11 h-11 rounded-lg';
  const iconClass = size === 'sm' ? 'w-5 h-5' : 'w-5 h-5';

  return (
    <div
      className={[
        'inline-flex items-center justify-center shrink-0',
        sizeClass,
        TONES[tone] || TONES.blue,
        className,
      ].join(' ')}
      aria-hidden="true"
    >
      {Icon && <Icon className={iconClass} strokeWidth={1.85} />}
    </div>
  );
}
