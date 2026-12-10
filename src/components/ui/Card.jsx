import React from 'react';

/**
 * Clean corporate surface card with crisp 1px border and subtle elevation.
 */
export function Card({ children, className = '', hover = false, ...props }) {
  return (
    <div
      className={[
        'rounded-xl bg-white border border-line shadow-xs p-6 sm:p-7',
        hover
          ? 'transition-all duration-200 hover:-translate-y-0.5 hover:shadow-card hover:border-brand-blue/40'
          : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {children}
    </div>
  );
}
