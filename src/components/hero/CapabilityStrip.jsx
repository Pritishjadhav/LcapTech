import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { getIcon } from '../ui/icons';

const STRIP_EASE = [0.22, 1, 0.36, 1];

/**
 * Integrated Hero bottom capability strip with hairline dividers and subtle numbering.
 */
export function CapabilityStrip({ items }) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.div
      {...(shouldReduceMotion
        ? {}
        : {
            initial: { opacity: 0, y: 12 },
            animate: { opacity: 1, y: 0 },
            transition: { duration: 0.6, delay: 0.42, ease: STRIP_EASE },
          })}
      aria-label="Core capabilities"
      className="mt-10 sm:mt-12 lg:mt-14 pt-6 sm:pt-7 border-t border-white/[0.1]"
    >
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-y-5 gap-x-4 lg:gap-0 lg:divide-x lg:divide-white/[0.1]">
        {items.map((item, idx) => {
          const Icon = getIcon(item.icon);
          return (
            <div
              key={item.number}
              className={[
                'flex items-center gap-3',
                idx === 0 ? 'lg:pr-6' : idx === items.length - 1 ? 'lg:pl-6' : 'lg:px-6',
              ].join(' ')}
            >
              <span className="font-mono text-xs font-semibold text-[#22D3EE] tracking-wider shrink-0">
                {item.number}
              </span>
              <Icon
                className="w-4 h-4 text-[#BAE6FD]/85 shrink-0 hidden sm:block"
                strokeWidth={1.8}
                aria-hidden="true"
              />
              <span className="text-[13px] sm:text-sm font-medium text-[#F8FAFC] leading-snug">
                {item.title}
              </span>
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}

