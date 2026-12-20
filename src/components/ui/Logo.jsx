import React from 'react';
import { motion } from 'framer-motion';

/**
 * LCAPTECH geometric hexagon-bracket emblem and dual-tone wordmark.
 * Supports optional Framer Motion MotionValues via `motionColors` for frame-synced transitions.
 */
export function Logo({ inverted = false, compact = false, motionColors = null, className = '' }) {
  const iconSize = compact ? 29 : 34;

  return (
    <span className={`inline-flex items-center gap-2 select-none ${className}`}>
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        {motionColors ? (
          <motion.path
            d="M18 2.5L31.5 10.25V25.75L18 33.5L4.5 25.75V10.25L18 2.5Z"
            style={{ fill: motionColors.hexFill, stroke: motionColors.hexStroke }}
            strokeWidth="2"
          />
        ) : (
          <path
            d="M18 2.5L31.5 10.25V25.75L18 33.5L4.5 25.75V10.25L18 2.5Z"
            fill={inverted ? '#122C50' : '#0B1F3A'}
            stroke={inverted ? '#06B6D4' : '#1D4ED8'}
            strokeWidth="2"
          />
        )}
        <path
          d="M14.5 13.5L10.5 18L14.5 22.5M21.5 13.5L25.5 18L21.5 22.5"
          stroke="#06B6D4"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      <span
        className={[
          'font-heading font-extrabold tracking-tight leading-none',
          compact ? 'text-[18.5px]' : 'text-xl',
        ].join(' ')}
      >
        {motionColors ? (
          <>
            <motion.span style={{ color: motionColors.lcapColor }}>LCAP</motion.span>
            <motion.span style={{ color: motionColors.techColor }}>TECH</motion.span>
          </>
        ) : (
          <>
            <span className={inverted ? 'text-white' : 'text-navy dark:text-[#F1F5F9]'}>LCAP</span>
            <span className={inverted ? 'text-brand-cyan' : 'text-brand-blue dark:text-[#60A5FA]'}>TECH</span>
          </>
        )}
      </span>
    </span>
  );
}
