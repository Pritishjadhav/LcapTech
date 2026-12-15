import React from 'react';
import { motion } from 'framer-motion';

const EASE = [0.22, 1, 0.36, 1];

/**
 * 01 — Discovery: Magnifying glass smoothly scans a document while lines reveal
 * sequentially and discovered insight highlights seamlessly in a ~5s loop.
 */
function DiscoveryIllustration({ active, highlighted, shouldReduceMotion }) {
  const loop = active && !shouldReduceMotion;

  return (
    <svg viewBox="0 0 68 68" className="w-14 h-14 lg:w-16 lg:h-16 select-none" aria-hidden="true">
      <circle
        cx="34"
        cy="34"
        r="31"
        fill={highlighted ? '#EFF6FF' : '#F8FAFC'}
        stroke={highlighted ? '#60A5FA' : '#E2E8F0'}
        strokeWidth="1.25"
      />

      {/* Document frame */}
      <rect
        x="17.5"
        y="16.5"
        width="25"
        height="33"
        rx="3.5"
        fill="#FFFFFF"
        stroke={highlighted ? '#1D4ED8' : '#0F172A'}
        strokeWidth="1.65"
      />

      {/* Highlighted discovered insight band behind line 2 */}
      <motion.rect
        x="20.5"
        y="28.5"
        width="19"
        height="5.5"
        rx="1.5"
        fill="#ECFEFF"
        animate={
          loop
            ? { opacity: [0, 0, 1, 1, 0] }
            : { opacity: shouldReduceMotion ? 0.9 : 0.45 }
        }
        transition={
          loop
            ? { duration: 5, repeat: Infinity, ease: EASE, times: [0, 0.3, 0.48, 0.78, 1] }
            : undefined
        }
      />

      {/* Sequential revealed document lines */}
      {[
        { y: 24, w: 14, color: '#93C5FD', start: 0.06, end: 0.22 },
        { y: 31, w: 15, color: '#1D4ED8', start: 0.16, end: 0.34 },
        { y: 38, w: 11, color: '#CBD5E1', start: 0.26, end: 0.44 },
      ].map((line) => (
        <motion.line
          key={line.y}
          x1="22.5"
          y1={line.y}
          x2={22.5 + line.w}
          y2={line.y}
          stroke={line.color}
          strokeWidth="1.75"
          strokeLinecap="round"
          animate={
            loop
              ? { opacity: [0.25, 0.25, 1, 1, 0.25] }
              : { opacity: 1 }
          }
          transition={
            loop
              ? {
                  duration: 5,
                  repeat: Infinity,
                  ease: EASE,
                  times: [0, line.start, line.end, 0.8, 1],
                }
              : undefined
          }
        />
      ))}

      {/* Smoothly scanning magnifying glass */}
      <motion.g
        animate={
          loop
            ? { x: [0, 3, -2, 2, 0], y: [0, -7, -2, 1, 0] }
            : { x: 0, y: 0 }
        }
        transition={
          loop
            ? { duration: 5, repeat: Infinity, ease: 'easeInOut', times: [0, 0.25, 0.5, 0.75, 1] }
            : undefined
        }
      >
        <circle cx="42" cy="40" r="8" fill="#EFF6FF" fillOpacity="0.9" stroke="#1D4ED8" strokeWidth="1.75" />
        <line x1="47.5" y1="45.5" x2="52.5" y2="50.5" stroke="#1D4ED8" strokeWidth="2" strokeLinecap="round" />
      </motion.g>
    </svg>
  );
}

/**
 * 02 — Architecture: Structural layers assemble sequentially with drawing technical
 * connection lines into a unified blueprint in a ~5.2s seamless loop.
 */
function ArchitectureIllustration({ active, highlighted, shouldReduceMotion }) {
  const loop = active && !shouldReduceMotion;

  return (
    <svg viewBox="0 0 68 68" className="w-14 h-14 lg:w-16 lg:h-16 select-none" aria-hidden="true">
      <circle
        cx="34"
        cy="34"
        r="31"
        fill={highlighted ? '#EFF6FF' : '#F8FAFC'}
        stroke={highlighted ? '#60A5FA' : '#E2E8F0'}
        strokeWidth="1.25"
      />

      {/* Vertical technical connection lines between tiers */}
      {[25, 43].map((cx) => (
        <motion.line
          key={cx}
          x1={cx}
          y1="25"
          x2={cx}
          y2="42"
          stroke="#06B6D4"
          strokeWidth="1.5"
          strokeLinecap="round"
          animate={
            loop
              ? { pathLength: [0, 0, 1, 1, 0], opacity: [0.15, 0.15, 1, 1, 0.15] }
              : { pathLength: 1, opacity: 0.9 }
          }
          transition={
            loop
              ? { duration: 5.2, repeat: Infinity, ease: EASE, times: [0, 0.36, 0.62, 0.82, 1] }
              : undefined
          }
        />
      ))}

      {/* Three assembling architectural blueprint tiers */}
      {[
        { y: 17.5, fill: '#ECFEFF', stroke: '#06B6D4', tStart: 0.04, tEnd: 0.2 },
        { y: 29.5, fill: '#EFF6FF', stroke: '#1D4ED8', tStart: 0.16, tEnd: 0.32 },
        { y: 41.5, fill: '#FFFFFF', stroke: '#0F172A', tStart: 0.28, tEnd: 0.44 },
      ].map((tier, idx) => (
        <motion.g
          key={tier.y}
          animate={
            loop
              ? { y: [4, 4, 0, 0, 4], opacity: [0.28, 0.28, 1, 1, 0.28] }
              : { y: 0, opacity: 1 }
          }
          transition={
            loop
              ? {
                  duration: 5.2,
                  repeat: Infinity,
                  ease: EASE,
                  times: [0, tier.tStart, tier.tEnd, 0.82, 1],
                }
              : undefined
          }
        >
          <rect
            x="17"
            y={tier.y}
            width="34"
            height="8.5"
            rx="2.5"
            fill={tier.fill}
            stroke={tier.stroke}
            strokeWidth="1.55"
          />
          <circle cx="22.5" cy={tier.y + 4.25} r="1.2" fill={idx === 0 ? '#06B6D4' : '#1D4ED8'} />
          <line x1="27" y1={tier.y + 4.25} x2="45" y2={tier.y + 4.25} stroke="#93C5FD" strokeWidth="1.3" strokeLinecap="round" />
        </motion.g>
      ))}
    </svg>
  );
}

/**
 * 03 — Build & Test: Miniature browser window with assembling UI modules,
 * subtle build progress strip, and sequential validation checkmark in ~5.4s loop.
 */
function BuildTestIllustration({ active, highlighted, shouldReduceMotion }) {
  const loop = active && !shouldReduceMotion;

  return (
    <svg viewBox="0 0 68 68" className="w-14 h-14 lg:w-16 lg:h-16 select-none" aria-hidden="true">
      <circle
        cx="34"
        cy="34"
        r="31"
        fill={highlighted ? '#EFF6FF' : '#F8FAFC'}
        stroke={highlighted ? '#60A5FA' : '#E2E8F0'}
        strokeWidth="1.25"
      />

      {/* Mini Browser Window */}
      <rect x="16.5" y="17.5" width="35" height="30" rx="4" fill="#FFFFFF" stroke="#0F172A" strokeWidth="1.6" />
      <line x1="16.5" y1="23.5" x2="51.5" y2="23.5" stroke="#E2E8F0" strokeWidth="1.1" />
      {/* Development progress indicator along top bar */}
      <motion.rect
        x="18.5"
        y="20"
        width="31"
        height="1.6"
        rx="0.8"
        fill="#06B6D4"
        initial={{ width: 2 }}
        animate={
          loop
            ? { width: [2, 16, 31, 31, 2] }
            : { width: 31 }
        }
        transition={
          loop
            ? { duration: 5.4, repeat: Infinity, ease: EASE, times: [0, 0.25, 0.56, 0.84, 1] }
            : undefined
        }
      />

      {/* Header bar module */}
      <motion.rect
        x="20.5"
        y="26.5"
        width="27"
        height="5"
        rx="1.5"
        fill="#EFF6FF"
        stroke="#93C5FD"
        strokeWidth="1"
        animate={
          loop
            ? { opacity: [0.2, 1, 1, 0.2], x: [-3, 0, 0, -3] }
            : { opacity: 1, x: 0 }
        }
        transition={
          loop
            ? { duration: 5.4, repeat: Infinity, ease: EASE, times: [0, 0.16, 0.84, 1] }
            : undefined
        }
      />

      {/* Left card module */}
      <motion.rect
        x="20.5"
        y="34"
        width="12.5"
        height="10"
        rx="1.8"
        fill="#EFF6FF"
        stroke="#1D4ED8"
        strokeWidth="1.15"
        animate={
          loop
            ? { opacity: [0.2, 0.2, 1, 1, 0.2], y: [3, 3, 0, 0, 3] }
            : { opacity: 1, y: 0 }
        }
        transition={
          loop
            ? { duration: 5.4, repeat: Infinity, ease: EASE, times: [0, 0.14, 0.32, 0.84, 1] }
            : undefined
        }
      />

      {/* Right card module */}
      <motion.rect
        x="35"
        y="34"
        width="12.5"
        height="10"
        rx="1.8"
        fill="#ECFEFF"
        stroke="#06B6D4"
        strokeWidth="1.15"
        animate={
          loop
            ? { opacity: [0.2, 0.2, 1, 1, 0.2], y: [3, 3, 0, 0, 3] }
            : { opacity: 1, y: 0 }
        }
        transition={
          loop
            ? { duration: 5.4, repeat: Infinity, ease: EASE, times: [0, 0.26, 0.44, 0.84, 1] }
            : undefined
        }
      />

      {/* Validation Checkmark Badge */}
      <circle cx="48.5" cy="46.5" r="8" fill="#1D4ED8" stroke="#FFFFFF" strokeWidth="1.5" />
      <motion.path
        d="M45 46.5 L47.4 48.9 L52 44"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        animate={
          loop
            ? { pathLength: [0, 0, 1, 1, 0], opacity: [0.3, 0.3, 1, 1, 0.3] }
            : { pathLength: 1, opacity: 1 }
        }
        transition={
          loop
            ? { duration: 5.4, repeat: Infinity, ease: EASE, times: [0, 0.46, 0.64, 0.86, 1] }
            : undefined
        }
      />
    </svg>
  );
}

/**
 * 04 — Deploy: Data package rises cleanly into cloud contour alongside
 * deployment progress strip and completion checkmark in a ~5s loop.
 */
function DeployIllustration({ active, highlighted, shouldReduceMotion }) {
  const loop = active && !shouldReduceMotion;

  return (
    <svg viewBox="0 0 68 68" className="w-14 h-14 lg:w-16 lg:h-16 select-none" aria-hidden="true">
      <circle
        cx="34"
        cy="34"
        r="31"
        fill={highlighted ? '#EFF6FF' : '#F8FAFC'}
        stroke={highlighted ? '#60A5FA' : '#E2E8F0'}
        strokeWidth="1.25"
      />

      {/* Cloud contour */}
      <path
        d="M22.5 41.5H45.5C49 41.5 51.5 38.8 51.5 35.6C51.5 32.6 49.3 30.2 46.3 29.8C45.3 24.5 40.7 20.8 35.1 20.8C29.7 20.8 25.2 24.4 23.9 29.5C20.5 30 18 32.8 18 36.1C18 39.2 20 41.5 22.5 41.5Z"
        fill="#FFFFFF"
        stroke={highlighted ? '#1D4ED8' : '#0F172A'}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />

      {/* Smooth travelling data package rising into the cloud */}
      <motion.g
        animate={
          loop
            ? { y: [12, 12, -2, -2, 12], opacity: [0, 1, 1, 0, 0] }
            : { y: 0, opacity: 1 }
        }
        transition={
          loop
            ? { duration: 5, repeat: Infinity, ease: EASE, times: [0, 0.14, 0.48, 0.6, 1] }
            : undefined
        }
      >
        <rect x="29.5" y="34" width="9" height="9" rx="2" fill="#EFF6FF" stroke="#1D4ED8" strokeWidth="1.4" />
        <line x1="34" y1="36.5" x2="34" y2="40.5" stroke="#1D4ED8" strokeWidth="1.4" strokeLinecap="round" />
        <path d="M32 38 L34 36 L36 38" fill="none" stroke="#1D4ED8" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      </motion.g>

      {/* Deployment progress track below cloud */}
      <rect x="22" y="47" width="24" height="3" rx="1.5" fill="#E2E8F0" />
      <motion.rect
        x="22"
        y="47"
        width="24"
        height="3"
        rx="1.5"
        fill="#1D4ED8"
        initial={{ width: 2 }}
        animate={
          loop
            ? { width: [2, 10, 24, 24, 2] }
            : { width: 24 }
        }
        transition={
          loop
            ? { duration: 5, repeat: Infinity, ease: EASE, times: [0, 0.25, 0.62, 0.85, 1] }
            : undefined
        }
      />

      {/* Verified deployment checkmark pill */}
      <circle cx="46.5" cy="22.5" r="6" fill="#06B6D4" stroke="#FFFFFF" strokeWidth="1.3" />
      <motion.path
        d="M44 22.5 L45.8 24.3 L49.2 20.8"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        animate={
          loop
            ? { pathLength: [0, 0, 1, 1, 0], opacity: [0.25, 0.25, 1, 1, 0.25] }
            : { pathLength: 1, opacity: 1 }
        }
        transition={
          loop
            ? { duration: 5, repeat: Infinity, ease: EASE, times: [0, 0.5, 0.68, 0.86, 1] }
            : undefined
        }
      />
    </svg>
  );
}

/**
 * 05 — Support & Grow: Progressive growing bars, ascending spline trendline,
 * and calm endpoint pulse in a ~5.2s seamless loop.
 */
function SupportGrowIllustration({ active, highlighted, shouldReduceMotion }) {
  const loop = active && !shouldReduceMotion;
  const bars = [
    { x: 20, h: 10, delayEnd: 0.24 },
    { x: 29, h: 15, delayEnd: 0.34 },
    { x: 38, h: 20, delayEnd: 0.44 },
  ];

  return (
    <svg viewBox="0 0 68 68" className="w-14 h-14 lg:w-16 lg:h-16 select-none" aria-hidden="true">
      <circle
        cx="34"
        cy="34"
        r="31"
        fill={highlighted ? '#EFF6FF' : '#F8FAFC'}
        stroke={highlighted ? '#60A5FA' : '#E2E8F0'}
        strokeWidth="1.25"
      />

      {/* Baseline guide */}
      <line x1="17" y1="47" x2="51" y2="47" stroke="#CBD5E1" strokeWidth="1.4" strokeLinecap="round" />

      {/* Progressively growing bars */}
      {bars.map((bar, idx) => (
        <motion.rect
          key={bar.x}
          x={bar.x}
          y={47 - bar.h}
          width="5.5"
          height={bar.h}
          rx="1.5"
          fill={idx === 2 ? '#60A5FA' : '#BFDBFE'}
          initial={{ y: 47 - bar.h, height: bar.h }}
          animate={
            loop
              ? {
                  y: [45, 47 - bar.h, 47 - bar.h, 45],
                  height: [2, bar.h, bar.h, 2],
                }
              : { y: 47 - bar.h, height: bar.h }
          }
          transition={
            loop
              ? { duration: 5.2, repeat: Infinity, ease: EASE, times: [0, bar.delayEnd, 0.84, 1] }
              : undefined
          }
        />
      ))}

      {/* Smooth ascending curve */}
      <motion.path
        d="M19.5 42 C26 40, 32 33, 38.5 29 C43 26, 46 22.5, 49 19.5"
        fill="none"
        stroke="#1D4ED8"
        strokeWidth="2"
        strokeLinecap="round"
        animate={
          loop
            ? { pathLength: [0, 0, 1, 1, 0] }
            : { pathLength: 1 }
        }
        transition={
          loop
            ? { duration: 5.2, repeat: Infinity, ease: EASE, times: [0, 0.14, 0.58, 0.84, 1] }
            : undefined
        }
      />

      {/* Endpoint node & calm expanding pulse */}
      <motion.circle
        cx="49"
        cy="19.5"
        r="3"
        fill="#ECFEFF"
        stroke="#06B6D4"
        strokeWidth="1"
        initial={{ r: 3, opacity: 0 }}
        animate={
          loop
            ? { r: [3, 3, 7, 5.5, 3], opacity: [0, 0, 0.85, 0, 0] }
            : { r: 6, opacity: 0.7 }
        }
        transition={
          loop
            ? { duration: 5.2, repeat: Infinity, ease: EASE, times: [0, 0.52, 0.72, 0.88, 1] }
            : undefined
        }
      />
      <motion.circle
        cx="49"
        cy="19.5"
        r="3"
        fill="#06B6D4"
        initial={{ r: 0 }}
        animate={
          loop
            ? { r: [0, 0, 3, 3, 0] }
            : { r: 3 }
        }
        transition={
          loop
            ? { duration: 5.2, repeat: Infinity, ease: EASE, times: [0, 0.5, 0.62, 0.84, 1] }
            : undefined
        }
      />
    </svg>
  );
}

export const PROCESS_ILLUSTRATION_MAP = {
  'discovery': DiscoveryIllustration,
  'architecture': ArchitectureIllustration,
  'build-test': BuildTestIllustration,
  'deploy': DeployIllustration,
  'support-grow': SupportGrowIllustration,
};
