import React, { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Pause, Play } from 'lucide-react';

const BENTO_EASE = [0.22, 1, 0.36, 1];

function GraphicPauseToggle({ paused, onToggle, label }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={paused ? `Play ${label} animation` : `Pause ${label} animation`}
      aria-pressed={paused}
      className="inline-flex items-center justify-center w-7 h-7 rounded-md border border-[#E2E8F0] bg-white/80 text-[#64748B] hover:text-[#2563EB] hover:border-[#93C5FD] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
    >
      {paused ? (
        <Play className="w-3 h-3" aria-hidden="true" />
      ) : (
        <Pause className="w-3 h-3" aria-hidden="true" />
      )}
    </button>
  );
}

/**
 * Module 01: Intelligent Deployment Timeline (Design -> Build -> Validate -> Deploy).
 * Sequential module activation, blue-to-cyan gradient connection flow, Build processing indicator,
 * Validate animated checkmark, Deploy launch icon, unified hold, and seamless 7.8s loop.
 */
export function AccelerationGraphic({ visible = true, active = true, hovered = false }) {
  const shouldReduceMotion = useReducedMotion();
  const [userPaused, setUserPaused] = useState(false);

  const isLooping = visible && active && !userPaused && !shouldReduceMotion;
  const cycleDuration = hovered ? 6.2 : 7.8;

  const stages = [
    { id: 'design', label: 'Design', x: 10, tOn: 0.02, tPeak: 0.12 },
    { id: 'build', label: 'Build', x: 100, tOn: 0.22, tPeak: 0.34 },
    { id: 'validate', label: 'Validate', x: 190, tOn: 0.42, tPeak: 0.54 },
    { id: 'deploy', label: 'Deploy', x: 280, tOn: 0.6, tPeak: 0.7 },
  ];

  const links = [
    { id: 'ac-l1', d: 'M 78 58 C 85 52, 93 52, 100 58', tOn: 0.1, tPeak: 0.24 },
    { id: 'ac-l2', d: 'M 168 58 C 175 52, 183 52, 190 58', tOn: 0.3, tPeak: 0.44 },
    { id: 'ac-l3', d: 'M 258 58 C 265 52, 273 52, 280 58', tOn: 0.48, tPeak: 0.62 },
  ];

  const renderStageIcon = (id, cx, cy, tOn, tPeak, barOffset = 13) => {
    switch (id) {
      case 'design':
        return (
          <g stroke="#1D4ED8" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
            <rect x={cx - 6} y={cy - 6} width="5" height="5" rx="1" />
            <rect x={cx + 1} y={cy - 6} width="5" height="5" rx="1" />
            <rect x={cx - 6} y={cy + 1} width="12" height="5" rx="1" />
          </g>
        );
      case 'build':
        return (
          <g>
            <path
              d={`M${cx - 3} ${cy - 4}L${cx - 7} ${cy}L${cx - 3} ${cy + 4}M${cx + 3} ${cy - 4}L${cx + 7} ${cy}L${cx + 3} ${cy + 4}`}
              stroke="#2563EB"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Subtle processing indicator bar */}
            <rect x={cx - 14} y={cy + barOffset} width="28" height="2.4" rx="1.2" fill="#DBEAFE" />
            <motion.rect
              x={cx - 14}
              y={cy + barOffset}
              width="28"
              height="2.4"
              rx="1.2"
              fill="#2563EB"
              initial={{ scaleX: 0 }}
              animate={
                isLooping
                  ? { scaleX: [0, 0, 1, 1, 0, 0] }
                  : { scaleX: visible ? 1 : 0 }
              }
              transition={
                isLooping
                  ? {
                      duration: cycleDuration,
                      times: [0, tOn, tPeak + 0.04, 0.86, 0.95, 1],
                      repeat: Infinity,
                      ease: BENTO_EASE,
                    }
                  : { duration: 0.4 }
              }
              style={{ transformOrigin: `${cx - 14}px ${cy + barOffset + 1}px` }}
            />
          </g>
        );
      case 'validate':
        return (
          <g>
            <circle cx={cx} cy={cy} r="7.5" fill="#EFF6FF" stroke="#93C5FD" strokeWidth="1.2" />
            <motion.path
              d={`M${cx - 3.5} ${cy}L${cx - 1} ${cy + 2.6}L${cx + 4} ${cy - 2.6}`}
              stroke="#06B6D4"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={shouldReduceMotion ? { pathLength: 1 } : { pathLength: 0 }}
              animate={
                isLooping
                  ? { pathLength: [0, 0, 1, 1, 0, 0] }
                  : { pathLength: visible ? 1 : 0 }
              }
              transition={
                isLooping
                  ? {
                      duration: cycleDuration,
                      times: [0, tOn, tPeak, 0.86, 0.95, 1],
                      repeat: Infinity,
                      ease: BENTO_EASE,
                    }
                  : { duration: 0.4 }
              }
            />
          </g>
        );
      case 'deploy':
        return (
          <g stroke="#1D4ED8" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d={`M${cx} ${cy + 5}V${cy - 5}`} />
            <path d={`M${cx - 4} ${cy - 1.5}L${cx} ${cy - 5.5}L${cx + 4} ${cy - 1.5}`} />
            <path d={`M${cx - 6} ${cy + 6}H${cx + 6}`} stroke="#06B6D4" />
          </g>
        );
      default:
        return null;
    }
  };

  const renderDesktopStage = (s) => (
    <g key={s.id}>
      {/* Dimensional backing plate */}
      <rect x={s.x + 1.5} y="34.5" width="68" height="48" rx="8" fill="#DBEAFE" fillOpacity="0.6" />
      {/* Base white module */}
      <rect x={s.x} y="33" width="68" height="48" rx="8" fill="#FFFFFF" stroke="#BFDBFE" strokeWidth="1.2" />

      {/* Animated activation highlight */}
      <motion.rect
        x={s.x}
        y="33"
        width="68"
        height="48"
        rx="8"
        fill="#EFF6FF"
        stroke="#2563EB"
        strokeWidth="1.5"
        initial={{ opacity: 0 }}
        animate={
          isLooping
            ? { opacity: [0, 0, 1, 0.9, 0, 0] }
            : { opacity: visible ? 0.65 : 0 }
        }
        transition={
          isLooping
            ? {
                duration: cycleDuration,
                times: [0, s.tOn, s.tPeak, 0.86, 0.96, 1],
                repeat: Infinity,
                ease: BENTO_EASE,
              }
            : { duration: 0.4 }
        }
      />

      {/* Completion dot indicator */}
      <motion.circle
        cx={s.x + 58}
        cy="42"
        r="2.6"
        fill="#06B6D4"
        initial={{ scale: 0.6, opacity: 0.25 }}
        animate={
          isLooping
            ? { scale: [0.6, 0.6, 1.1, 1, 0.6, 0.6], opacity: [0.25, 0.25, 1, 1, 0.25, 0.25] }
            : { scale: 1, opacity: visible ? 1 : 0.25 }
        }
        transition={
          isLooping
            ? {
                duration: cycleDuration,
                times: [0, s.tOn, s.tPeak, 0.86, 0.95, 1],
                repeat: Infinity,
                ease: BENTO_EASE,
              }
            : { duration: 0.35 }
        }
        style={{ transformOrigin: `${s.x + 58}px 42px` }}
      />

      {/* Stage Icon */}
      {renderStageIcon(s.id, s.x + 34, 46, s.tOn, s.tPeak, 12)}

      {/* Stage Label */}
      <text
        x={s.x + 34}
        y="74"
        textAnchor="middle"
        fill="#0F172A"
        fontSize="9.5"
        fontWeight="600"
        fontFamily="Inter, system-ui, sans-serif"
      >
        {s.label}
      </text>
    </g>
  );

  // Mobile 2x2 coordinates
  const mobileStages = [
    { ...stages[0], x: 18, y: 12 },
    { ...stages[1], x: 150, y: 12 },
    { ...stages[2], x: 18, y: 74 },
    { ...stages[3], x: 150, y: 74 },
  ];
  const mobileLinks = [
    { id: 'ac-m1', d: 'M 110 34 H 150', tOn: 0.1, tPeak: 0.24 },
    { id: 'ac-m2', d: 'M 196 56 C 196 68, 64 62, 64 74', tOn: 0.3, tPeak: 0.44 },
    { id: 'ac-m3', d: 'M 110 96 H 150', tOn: 0.48, tPeak: 0.62 },
  ];

  return (
    <div className="relative w-full">
      {!shouldReduceMotion && (
        <div className="absolute -top-1 right-0 z-10">
          <GraphicPauseToggle
            paused={userPaused}
            onToggle={() => setUserPaused((p) => !p)}
            label="accelerated delivery"
          />
        </div>
      )}

      {/* Desktop / Tablet Horizontal 4-Stage Pipeline (>= 640px) */}
      <svg
        viewBox="0 0 360 124"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="hidden sm:block w-full h-[124px]"
      >
        <defs>
          <linearGradient id="accel-flow-grad" x1="10" y1="58" x2="348" y2="58" gradientUnits="userSpaceOnUse">
            <stop stopColor="#1D4ED8" />
            <stop offset="0.55" stopColor="#2563EB" />
            <stop offset="1" stopColor="#06B6D4" />
          </linearGradient>
        </defs>

        {/* Subtle resting connection arcs */}
        {links.map((l) => (
          <path key={l.id} d={l.d} stroke="#DBEAFE" strokeWidth="1.6" strokeLinecap="round" />
        ))}

        {/* Smooth blue-to-cyan gradient flow connections */}
        {links.map((l) => (
          <motion.path
            key={`${l.id}-flow`}
            d={l.d}
            stroke="url(#accel-flow-grad)"
            strokeWidth="2.2"
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={
              isLooping
                ? { pathLength: [0, 0, 1, 1, 0, 0], opacity: [0, 0.2, 1, 0.9, 0, 0] }
                : { pathLength: visible ? 1 : 0, opacity: visible ? 0.9 : 0 }
            }
            transition={
              isLooping
                ? {
                    duration: cycleDuration,
                    times: [0, l.tOn, l.tPeak, 0.86, 0.95, 1],
                    repeat: Infinity,
                    ease: BENTO_EASE,
                  }
                : { duration: 0.45 }
            }
          />
        ))}

        {/* Four Stage Modules */}
        {stages.map(renderDesktopStage)}

        {/* Unified subtle bottom delivery progress rail */}
        <rect x="10" y="102" width="338" height="3.5" rx="1.75" fill="#DBEAFE" fillOpacity="0.7" />
        <motion.rect
          x="10"
          y="102"
          width="338"
          height="3.5"
          rx="1.75"
          fill="url(#accel-flow-grad)"
          initial={shouldReduceMotion ? { scaleX: 1, opacity: 1 } : { scaleX: 0, opacity: 0 }}
          animate={
            isLooping
              ? { scaleX: [0, 0, 1, 1, 0, 0], opacity: [0, 0.35, 1, 1, 0, 0] }
              : { scaleX: visible ? 1 : 0, opacity: visible ? 1 : 0 }
          }
          transition={
            isLooping
              ? {
                  duration: cycleDuration,
                  times: [0, 0.04, 0.7, 0.88, 0.96, 1],
                  repeat: Infinity,
                  ease: BENTO_EASE,
                }
              : { duration: 0.5 }
          }
          style={{ transformOrigin: '10px 103.75px' }}
        />
      </svg>

      {/* Mobile Compact 2x2 Deployment Pipeline (< 640px) */}
      <svg
        viewBox="0 0 260 128"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="sm:hidden w-full h-[126px]"
      >
        <defs>
          <linearGradient id="accel-m-grad" x1="18" y1="12" x2="242" y2="118" gradientUnits="userSpaceOnUse">
            <stop stopColor="#1D4ED8" />
            <stop offset="1" stopColor="#06B6D4" />
          </linearGradient>
        </defs>

        {mobileLinks.map((l) => (
          <g key={l.id}>
            <path d={l.d} stroke="#DBEAFE" strokeWidth="1.5" strokeLinecap="round" />
            <motion.path
              d={l.d}
              stroke="url(#accel-m-grad)"
              strokeWidth="2"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={
                isLooping
                  ? { pathLength: [0, 0, 1, 1, 0, 0], opacity: [0, 0.2, 1, 0.9, 0, 0] }
                  : { pathLength: visible ? 1 : 0, opacity: visible ? 0.9 : 0 }
              }
              transition={
                isLooping
                  ? {
                      duration: cycleDuration,
                      times: [0, l.tOn, l.tPeak, 0.86, 0.95, 1],
                      repeat: Infinity,
                      ease: BENTO_EASE,
                    }
                  : { duration: 0.4 }
              }
            />
          </g>
        ))}

        {mobileStages.map((s) => (
          <g key={`m-${s.id}`}>
            <rect x={s.x + 1.5} y={s.y + 1.5} width="92" height="44" rx="8" fill="#DBEAFE" fillOpacity="0.6" />
            <rect x={s.x} y={s.y} width="92" height="44" rx="8" fill="#FFFFFF" stroke="#BFDBFE" strokeWidth="1.2" />
            <motion.rect
              x={s.x}
              y={s.y}
              width="92"
              height="44"
              rx="8"
              fill="#EFF6FF"
              stroke="#2563EB"
              strokeWidth="1.5"
              initial={{ opacity: 0 }}
              animate={
                isLooping
                  ? { opacity: [0, 0, 1, 0.9, 0, 0] }
                  : { opacity: visible ? 0.65 : 0 }
              }
              transition={
                isLooping
                  ? {
                      duration: cycleDuration,
                      times: [0, s.tOn, s.tPeak, 0.86, 0.96, 1],
                      repeat: Infinity,
                      ease: BENTO_EASE,
                    }
                  : { duration: 0.4 }
              }
            />
            {renderStageIcon(s.id, s.x + 46, s.y + 13, s.tOn, s.tPeak, 10)}
            <text
              x={s.x + 46}
              y={s.y + 37}
              textAnchor="middle"
              fill="#0F172A"
              fontSize="10"
              fontWeight="600"
              fontFamily="Inter, system-ui, sans-serif"
            >
              {s.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

/**
 * Module 02: Premium Dynamic Financial Cost Efficiency Visualization.
 * Sequentially grows gradient-filled bars, reveals a smooth curved descending trend line
 * with translucent area fill, sweeps a luminous highlight along the curve, highlights the
 * final bar, holds briefly, and fades softly for a seamless 7.2s loop.
 */
export function EfficiencyGraphic({ visible = true, active = true, hovered = false }) {
  const shouldReduceMotion = useReducedMotion();
  const [userPaused, setUserPaused] = useState(false);

  const isLooping = visible && active && !userPaused && !shouldReduceMotion;
  const cycleDuration = hovered ? 5.8 : 7.2;

  const columns = [
    {
      x: 24,
      y: 20,
      h: 74,
      gradId: 'eff-bar-1',
      label: 'Legacy',
      tStart: 0.02,
      tEnd: 0.14,
    },
    {
      x: 86,
      y: 36,
      h: 58,
      gradId: 'eff-bar-2',
      label: 'Setup',
      tStart: 0.06,
      tEnd: 0.18,
    },
    {
      x: 148,
      y: 52,
      h: 42,
      gradId: 'eff-bar-3',
      label: 'Low-Code',
      tStart: 0.1,
      tEnd: 0.22,
    },
    {
      x: 210,
      y: 66,
      h: 28,
      gradId: 'eff-bar-4',
      label: 'Scale',
      tStart: 0.14,
      tEnd: 0.26,
    },
  ];

  // Smooth cubic descending curve across the 4 bar crests
  const curvePath = 'M 41 18 C 82 20, 114 38, 165 51 S 208 62, 227 65';
  const areaPath = `${curvePath} L 227 94 L 41 94 Z`;

  return (
    <div className="relative w-full">
      {!shouldReduceMotion && (
        <div className="absolute -top-1 right-0 z-10">
          <GraphicPauseToggle
            paused={userPaused}
            onToggle={() => setUserPaused((p) => !p)}
            label="cost efficiency"
          />
        </div>
      )}

      <svg
        viewBox="0 0 280 122"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="w-full h-[118px] sm:h-[128px]"
      >
        <defs>
          <linearGradient id="eff-bar-1" x1="0" y1="20" x2="0" y2="94" gradientUnits="userSpaceOnUse">
            <stop stopColor="#CBD5E1" />
            <stop offset="1" stopColor="#E2E8F0" />
          </linearGradient>
          <linearGradient id="eff-bar-2" x1="0" y1="36" x2="0" y2="94" gradientUnits="userSpaceOnUse">
            <stop stopColor="#93C5FD" />
            <stop offset="1" stopColor="#DBEAFE" />
          </linearGradient>
          <linearGradient id="eff-bar-3" x1="0" y1="52" x2="0" y2="94" gradientUnits="userSpaceOnUse">
            <stop stopColor="#60A5FA" />
            <stop offset="1" stopColor="#BFDBFE" />
          </linearGradient>
          <linearGradient id="eff-bar-4" x1="0" y1="66" x2="0" y2="94" gradientUnits="userSpaceOnUse">
            <stop stopColor="#2563EB" />
            <stop offset="1" stopColor="#60A5FA" />
          </linearGradient>
          <linearGradient id="eff-area-fill" x1="41" y1="18" x2="41" y2="94" gradientUnits="userSpaceOnUse">
            <stop stopColor="#2563EB" stopOpacity="0.16" />
            <stop offset="0.7" stopColor="#60A5FA" stopOpacity="0.06" />
            <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="eff-curve-highlight" x1="40" y1="18" x2="230" y2="66" gradientUnits="userSpaceOnUse">
            <stop stopColor="#60A5FA" />
            <stop offset="0.5" stopColor="#06B6D4" />
            <stop offset="1" stopColor="#2563EB" />
          </linearGradient>
          <clipPath id="eff-area-clip">
            <motion.rect
              x="41"
              y="10"
              width="190"
              height="86"
              initial={{ scaleX: 1 }}
              animate={
                isLooping
                  ? {
                      scaleX: [0, 0, 1, 1, 1, 0],
                    }
                  : { scaleX: visible ? 1 : 0 }
              }
              transition={
                isLooping
                  ? {
                      duration: cycleDuration,
                      times: [0, 0.22, 0.44, 0.85, 0.95, 1],
                      repeat: Infinity,
                      ease: BENTO_EASE,
                    }
                  : { duration: 0.4, ease: BENTO_EASE }
              }
              style={{ transformOrigin: '41px 0px' }}
            />
          </clipPath>
        </defs>

        {/* Minimal horizontal gridlines */}
        <line x1="14" y1="24" x2="266" y2="24" stroke="#F1F5F9" strokeWidth="1" />
        <line x1="14" y1="48" x2="266" y2="48" stroke="#F1F5F9" strokeWidth="1" />
        <line x1="14" y1="71" x2="266" y2="71" stroke="#F1F5F9" strokeWidth="1" />
        <line x1="14" y1="94" x2="266" y2="94" stroke="#E2E8F0" strokeWidth="1" />

        {/* Stationary chart labels */}
        {columns.map((col) => (
          <text
            key={`${col.label}-lbl`}
            x={col.x + 17}
            y="112"
            textAnchor="middle"
            fill="#64748B"
            fontSize="9"
            fontWeight="500"
            fontFamily="Inter, system-ui, sans-serif"
          >
            {col.label}
          </text>
        ))}

        {/* Translucent blue area beneath the trend curve */}
        <g clipPath="url(#eff-area-clip)">
          <motion.path
            d={areaPath}
            fill="url(#eff-area-fill)"
            initial={{ opacity: 0 }}
            animate={
              isLooping
                ? { opacity: [0, 0, 1, 1, 0, 0] }
                : { opacity: visible ? 1 : 0 }
            }
            transition={
              isLooping
                ? {
                    duration: cycleDuration,
                    times: [0, 0.22, 0.44, 0.85, 0.94, 1],
                    repeat: Infinity,
                    ease: BENTO_EASE,
                  }
                : { duration: 0.4, ease: BENTO_EASE }
            }
          />
        </g>

        {/* Four sequential gradient bars */}
        {columns.map((col) => (
          <motion.rect
            key={col.label}
            x={col.x}
            y={col.y}
            width="34"
            height={col.h}
            rx="6"
            fill={`url(#${col.gradId})`}
            initial={shouldReduceMotion ? { scaleY: 1, opacity: 1 } : { scaleY: 0, opacity: 0 }}
            animate={
              isLooping
                ? {
                    scaleY: [0, 0, 1, 1, 1, 0],
                    opacity: [0, 1, 1, 1, 0, 0],
                  }
                : {
                    scaleY: visible ? 1 : 0,
                    opacity: visible ? 1 : 0,
                  }
            }
            transition={
              isLooping
                ? {
                    duration: cycleDuration,
                    times: [0, col.tStart, col.tEnd, 0.85, 0.94, 1],
                    repeat: Infinity,
                    ease: BENTO_EASE,
                  }
                : { duration: 0.45, ease: BENTO_EASE }
            }
            style={{ transformOrigin: `${col.x + 17}px 94px` }}
          />
        ))}

        {/* Final bar subtle royal-blue & cyan highlight accent */}
        <motion.rect
          x="210"
          y="66"
          width="34"
          height="28"
          rx="6"
          fill="none"
          stroke="#06B6D4"
          strokeWidth="1.6"
          initial={{ opacity: 0 }}
          animate={
            isLooping
              ? { opacity: [0, 0, 0.9, 0.9, 0, 0] }
              : { opacity: visible ? 0.65 : 0 }
          }
          transition={
            isLooping
              ? {
                  duration: cycleDuration,
                  times: [0, 0.58, 0.68, 0.84, 0.93, 1],
                  repeat: Infinity,
                  ease: BENTO_EASE,
                }
              : { duration: 0.4 }
          }
        />

        {/* Smooth curved descending trend line */}
        <motion.path
          d={curvePath}
          stroke="#2563EB"
          strokeWidth="2"
          strokeLinecap="round"
          initial={shouldReduceMotion ? { pathLength: 1, opacity: 1 } : { pathLength: 0, opacity: 0 }}
          animate={
            isLooping
              ? {
                  pathLength: [0, 0, 1, 1, 1, 0],
                  opacity: [0, 0.2, 1, 1, 0, 0],
                }
              : {
                  pathLength: visible ? 1 : 0,
                  opacity: visible ? 1 : 0,
                }
          }
          transition={
            isLooping
              ? {
                  duration: cycleDuration,
                  times: [0, 0.22, 0.44, 0.85, 0.94, 1],
                  repeat: Infinity,
                  ease: BENTO_EASE,
                }
              : { duration: 0.5, ease: BENTO_EASE }
          }
        />

        {/* Gentle travelling highlight gliding smoothly along the curve */}
        {isLooping && (
          <motion.path
            d={curvePath}
            stroke="url(#eff-curve-highlight)"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeDasharray="46 240"
            initial={{ strokeDashoffset: 46, opacity: 0 }}
            animate={{
              strokeDashoffset: [46, 46, 10, -175, -200, 46],
              opacity: [0, 0, 0.95, 0.95, 0, 0],
            }}
            transition={{
              duration: cycleDuration,
              times: [0, 0.42, 0.46, 0.68, 0.74, 1],
              repeat: Infinity,
              ease: BENTO_EASE,
            }}
          />
        )}

        {/* Crisp curve end node */}
        <motion.circle
          cx="227"
          cy="65"
          r="3.5"
          fill="#FFFFFF"
          stroke="#2563EB"
          strokeWidth="2"
          initial={{ scale: 0, opacity: 0 }}
          animate={
            isLooping
              ? {
                  scale: [0, 0, 1, 1.15, 1, 0],
                  opacity: [0, 0, 1, 1, 0, 0],
                }
              : { scale: visible ? 1 : 0, opacity: visible ? 1 : 0 }
          }
          transition={
            isLooping
              ? {
                  duration: cycleDuration,
                  times: [0, 0.4, 0.46, 0.68, 0.93, 1],
                  repeat: Infinity,
                  ease: BENTO_EASE,
                }
              : { duration: 0.4 }
          }
          style={{ transformOrigin: '227px 65px' }}
        />
      </svg>
    </div>
  );
}

/**
 * Module 03: Intelligent Agent Orchestration (Incoming Request -> AI Orchestrator ->
 * Analysis / Decision / Execution Agents -> Automated Outcome).
 * Uses curved gradient path illumination, central expanding ring, sequential agent processing,
 * animated outcome checkmark, 1.5s completed hold, and seamless 8.2s loop.
 */
export function AgenticNodesGraphic({ visible = true, active = true, hovered = false }) {
  const shouldReduceMotion = useReducedMotion();
  const [userPaused, setUserPaused] = useState(false);

  const isLooping = visible && active && !userPaused && !shouldReduceMotion;
  const cycleDuration = hovered ? 6.6 : 8.2;

  const agents = [
    {
      id: 'analysis',
      label: 'Analysis Agent',
      y: 12,
      cy: 24,
      inPath: 'M 144 59 C 160 59, 162 24, 178 24',
      outPath: 'M 258 24 C 266 24, 266 56, 274 58',
      tOn: 0.36,
      tPeak: 0.46,
    },
    {
      id: 'decision',
      label: 'Decision Agent',
      y: 52,
      cy: 64,
      inPath: 'M 144 64 L 178 64',
      outPath: 'M 258 64 L 274 64',
      tOn: 0.4,
      tPeak: 0.5,
    },
    {
      id: 'execution',
      label: 'Execution Agent',
      y: 92,
      cy: 104,
      inPath: 'M 144 69 C 160 69, 162 104, 178 104',
      outPath: 'M 258 104 C 266 104, 266 72, 274 70',
      tOn: 0.44,
      tPeak: 0.54,
    },
  ];

  return (
    <div className="relative w-full">
      {!shouldReduceMotion && (
        <div className="absolute -top-1 right-0 z-10">
          <GraphicPauseToggle
            paused={userPaused}
            onToggle={() => setUserPaused((p) => !p)}
            label="agentic orchestration"
          />
        </div>
      )}

      {/* Desktop / Tablet Orchestration View (>= 640px) */}
      <svg
        viewBox="0 0 324 128"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="hidden sm:block w-full h-[126px]"
      >
        <defs>
          <linearGradient id="ai-flow-in" x1="66" y1="64" x2="104" y2="64" gradientUnits="userSpaceOnUse">
            <stop stopColor="#06B6D4" />
            <stop offset="1" stopColor="#2563EB" />
          </linearGradient>
          <linearGradient id="ai-flow-branch" x1="144" y1="64" x2="178" y2="64" gradientUnits="userSpaceOnUse">
            <stop stopColor="#2563EB" />
            <stop offset="1" stopColor="#06B6D4" />
          </linearGradient>
          <linearGradient id="ai-flow-out" x1="258" y1="64" x2="274" y2="64" gradientUnits="userSpaceOnUse">
            <stop stopColor="#06B6D4" />
            <stop offset="1" stopColor="#0D9488" />
          </linearGradient>
        </defs>

        {/* Resting path: Incoming Request -> AI Orchestrator */}
        <path d="M 66 64 L 104 64" stroke="#CFFAFE" strokeWidth="1.5" strokeLinecap="round" />
        <motion.path
          d="M 66 64 L 104 64"
          stroke="url(#ai-flow-in)"
          strokeWidth="2.1"
          strokeLinecap="round"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={
            isLooping
              ? { pathLength: [0, 0, 1, 1, 0, 0], opacity: [0, 0.2, 1, 0.9, 0, 0] }
              : { pathLength: visible ? 1 : 0, opacity: visible ? 0.9 : 0 }
          }
          transition={
            isLooping
              ? {
                  duration: cycleDuration,
                  times: [0, 0.08, 0.22, 0.88, 0.96, 1],
                  repeat: Infinity,
                  ease: BENTO_EASE,
                }
              : { duration: 0.4 }
          }
        />

        {/* Resting & animated paths for Specialist Agents */}
        {agents.map((ag) => (
          <g key={`${ag.id}-paths`}>
            <path d={ag.inPath} stroke="#CFFAFE" strokeWidth="1.4" strokeLinecap="round" />
            <motion.path
              d={ag.inPath}
              stroke="url(#ai-flow-branch)"
              strokeWidth="1.9"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={
                isLooping
                  ? { pathLength: [0, 0, 1, 1, 0, 0], opacity: [0, 0.2, 1, 0.88, 0, 0] }
                  : { pathLength: visible ? 1 : 0, opacity: visible ? 0.85 : 0 }
              }
              transition={
                isLooping
                  ? {
                      duration: cycleDuration,
                      times: [0, 0.26, 0.4, 0.88, 0.96, 1],
                      repeat: Infinity,
                      ease: BENTO_EASE,
                    }
                  : { duration: 0.4 }
              }
            />

            <path d={ag.outPath} stroke="#CCFBF1" strokeWidth="1.4" strokeLinecap="round" />
            <motion.path
              d={ag.outPath}
              stroke="url(#ai-flow-out)"
              strokeWidth="1.9"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={
                isLooping
                  ? { pathLength: [0, 0, 1, 1, 0, 0], opacity: [0, 0.2, 1, 0.88, 0, 0] }
                  : { pathLength: visible ? 1 : 0, opacity: visible ? 0.85 : 0 }
              }
              transition={
                isLooping
                  ? {
                      duration: cycleDuration,
                      times: [0, 0.52, 0.66, 0.88, 0.96, 1],
                      repeat: Infinity,
                      ease: BENTO_EASE,
                    }
                  : { duration: 0.4 }
              }
            />
          </g>
        ))}

        {/* 1. Incoming Request */}
        <g>
          <rect x="6" y="45" width="60" height="38" rx="8" fill="#FFFFFF" stroke="#A5F3FC" strokeWidth="1.25" />
          <motion.rect
            x="6"
            y="45"
            width="60"
            height="38"
            rx="8"
            fill="#ECFEFF"
            stroke="#06B6D4"
            strokeWidth="1.5"
            initial={{ opacity: 0 }}
            animate={
              isLooping
                ? { opacity: [0, 1, 1, 0.85, 0, 0] }
                : { opacity: visible ? 0.65 : 0 }
            }
            transition={
              isLooping
                ? {
                    duration: cycleDuration,
                    times: [0, 0.04, 0.14, 0.88, 0.96, 1],
                    repeat: Infinity,
                    ease: BENTO_EASE,
                  }
                : { duration: 0.4 }
            }
          />
          <circle cx="36" cy="56" r="3.5" fill="#06B6D4" />
          <text
            x="36"
            y="69"
            textAnchor="middle"
            fill="#0F172A"
            fontSize="8"
            fontWeight="600"
            fontFamily="Inter, system-ui, sans-serif"
          >
            Incoming
          </text>
          <text
            x="36"
            y="78"
            textAnchor="middle"
            fill="#475569"
            fontSize="7.5"
            fontWeight="500"
            fontFamily="Inter, system-ui, sans-serif"
          >
            Request
          </text>
        </g>

        {/* 2. Central AI Orchestrator (layered depth + subtle expanding ring) */}
        <g>
          {isLooping && (
            <motion.circle
              cx="124"
              cy="64"
              r="21"
              fill="none"
              stroke="#06B6D4"
              strokeWidth="1.4"
              initial={{ scale: 1, opacity: 0 }}
              animate={{
                scale: [1, 1, 1.24, 1.3, 1, 1],
                opacity: [0, 0, 0.5, 0, 0, 0],
              }}
              transition={{
                duration: cycleDuration,
                times: [0, 0.18, 0.28, 0.38, 0.9, 1],
                repeat: Infinity,
                ease: BENTO_EASE,
              }}
              style={{ transformOrigin: '124px 64px' }}
            />
          )}
          {/* Layered outer ring */}
          <circle cx="124" cy="64" r="22" fill="#ECFEFF" stroke="#A5F3FC" strokeWidth="1.1" />
          {/* Inner core */}
          <circle cx="124" cy="64" r="16" fill="#FFFFFF" stroke="#2563EB" strokeWidth="1.5" />
          <motion.circle
            cx="124"
            cy="64"
            r="16"
            fill="#EFF6FF"
            stroke="#1D4ED8"
            strokeWidth="1.6"
            initial={{ opacity: 0 }}
            animate={
              isLooping
                ? { opacity: [0, 0, 1, 0.9, 0, 0] }
                : { opacity: visible ? 0.65 : 0 }
            }
            transition={
              isLooping
                ? {
                    duration: cycleDuration,
                    times: [0, 0.18, 0.28, 0.88, 0.96, 1],
                    repeat: Infinity,
                    ease: BENTO_EASE,
                  }
                : { duration: 0.4 }
            }
          />
          {/* Minimal geometric AI node symbol */}
          <path
            d="M124 56L131 64L124 72L117 64L124 56Z"
            fill="#2563EB"
            fillOpacity="0.16"
            stroke="#1D4ED8"
            strokeWidth="1.35"
          />
          <circle cx="124" cy="64" r="2.3" fill="#06B6D4" />
          <text
            x="124"
            y="99"
            textAnchor="middle"
            fill="#0F172A"
            fontSize="8.2"
            fontWeight="600"
            fontFamily="Inter, system-ui, sans-serif"
          >
            AI Orchestrator
          </text>
        </g>

        {/* 3. Three Sequential Specialist Agents */}
        {agents.map((ag) => (
          <g key={ag.id}>
            <rect
              x="178"
              y={ag.y}
              width="80"
              height="24"
              rx="6"
              fill="#FFFFFF"
              stroke="#BFDBFE"
              strokeWidth="1.2"
            />
            <motion.rect
              x="178"
              y={ag.y}
              width="80"
              height="24"
              rx="6"
              fill="#EFF6FF"
              stroke="#2563EB"
              strokeWidth="1.45"
              initial={{ opacity: 0 }}
              animate={
                isLooping
                  ? { opacity: [0, 0, 1, 0.9, 0, 0] }
                  : { opacity: visible ? 0.65 : 0 }
              }
              transition={
                isLooping
                  ? {
                      duration: cycleDuration,
                      times: [0, ag.tOn, ag.tPeak, 0.88, 0.96, 1],
                      repeat: Infinity,
                      ease: BENTO_EASE,
                    }
                  : { duration: 0.4 }
              }
            />
            <circle cx="188" cy={ag.cy} r="2.5" fill="#06B6D4" />
            <text
              x="194"
              y={ag.cy + 3}
              fill="#0F172A"
              fontSize="8.2"
              fontWeight="600"
              fontFamily="Inter, system-ui, sans-serif"
            >
              {ag.label}
            </text>
            {/* Minimal processing micro-bar */}
            <motion.rect
              x="194"
              y={ag.y + 18.5}
              width="54"
              height="1.8"
              rx="0.9"
              fill="#06B6D4"
              initial={{ scaleX: 0 }}
              animate={
                isLooping
                  ? { scaleX: [0, 0, 1, 1, 0, 0] }
                  : { scaleX: visible ? 1 : 0 }
              }
              transition={
                isLooping
                  ? {
                      duration: cycleDuration,
                      times: [0, ag.tOn, ag.tPeak + 0.04, 0.88, 0.95, 1],
                      repeat: Infinity,
                      ease: BENTO_EASE,
                    }
                  : { duration: 0.4 }
              }
              style={{ transformOrigin: `194px ${ag.y + 19}px` }}
            />
          </g>
        ))}

        {/* 4. Automated Outcome + Animated Checkmark */}
        <g>
          <rect x="274" y="44" width="44" height="40" rx="10" fill="#FFFFFF" stroke="#99F6E4" strokeWidth="1.25" />
          <motion.rect
            x="274"
            y="44"
            width="44"
            height="40"
            rx="10"
            fill="#F0FDFA"
            stroke="#0D9488"
            strokeWidth="1.6"
            initial={{ opacity: 0 }}
            animate={
              isLooping
                ? { opacity: [0, 0, 1, 1, 0, 0] }
                : { opacity: visible ? 0.75 : 0 }
            }
            transition={
              isLooping
                ? {
                    duration: cycleDuration,
                    times: [0, 0.64, 0.74, 0.9, 0.97, 1],
                    repeat: Infinity,
                    ease: BENTO_EASE,
                  }
                : { duration: 0.4 }
            }
          />
          <circle cx="296" cy="64" r="10.5" fill="#CCFBF1" fillOpacity="0.65" />
          <motion.path
            d="M291 64.2L294.5 67.6L301.5 60.6"
            stroke="#0D9488"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={shouldReduceMotion ? { pathLength: 1 } : { pathLength: 0 }}
            animate={
              isLooping
                ? { pathLength: [0, 0, 1, 1, 0, 0] }
                : { pathLength: visible ? 1 : 0 }
            }
            transition={
              isLooping
                ? {
                    duration: cycleDuration,
                    times: [0, 0.65, 0.76, 0.9, 0.97, 1],
                    repeat: Infinity,
                    ease: BENTO_EASE,
                  }
                : { duration: 0.45 }
            }
          />
          <text
            x="296"
            y="96"
            textAnchor="middle"
            fill="#0F172A"
            fontSize="7.8"
            fontWeight="600"
            fontFamily="Inter, system-ui, sans-serif"
          >
            Automated
          </text>
          <text
            x="296"
            y="105"
            textAnchor="middle"
            fill="#0D9488"
            fontSize="7.8"
            fontWeight="600"
            fontFamily="Inter, system-ui, sans-serif"
          >
            Outcome
          </text>
        </g>
      </svg>

      {/* Mobile Compact Vertical Orchestration View (< 640px) */}
      <svg
        viewBox="0 0 260 132"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="sm:hidden w-full h-[132px]"
      >
        <defs>
          <linearGradient id="ai-m-flow" x1="130" y1="8" x2="130" y2="124" gradientUnits="userSpaceOnUse">
            <stop stopColor="#06B6D4" />
            <stop offset="0.55" stopColor="#2563EB" />
            <stop offset="1" stopColor="#0D9488" />
          </linearGradient>
        </defs>

        {/* Vertical stem & agent branches */}
        <path d="M 88 20 H 112" stroke="#CFFAFE" strokeWidth="1.5" />
        <path d="M 130 34 V 48 M 130 42 H 44 V 52 M 130 42 H 216 V 52" stroke="#CFFAFE" strokeWidth="1.4" />
        <path d="M 44 74 V 84 H 130 V 94 M 130 74 V 94 M 216 74 V 84 H 130" stroke="#CCFBF1" strokeWidth="1.4" />

        <motion.path
          d="M 130 34 V 94"
          stroke="url(#ai-m-flow)"
          strokeWidth="2"
          strokeLinecap="round"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={
            isLooping
              ? { pathLength: [0, 0, 1, 1, 0, 0], opacity: [0, 0.2, 1, 0.9, 0, 0] }
              : { pathLength: visible ? 1 : 0, opacity: visible ? 0.9 : 0 }
          }
          transition={
            isLooping
              ? { duration: cycleDuration, times: [0, 0.14, 0.66, 0.88, 0.96, 1], repeat: Infinity, ease: BENTO_EASE }
              : { duration: 0.45 }
          }
        />

        {/* Incoming Request */}
        <rect x="8" y="8" width="80" height="24" rx="6" fill="#ECFEFF" stroke="#06B6D4" strokeWidth="1.2" />
        <text x="48" y="23" textAnchor="middle" fill="#0F172A" fontSize="8.5" fontWeight="600" fontFamily="Inter, system-ui, sans-serif">
          Incoming Request
        </text>

        {/* AI Orchestrator */}
        <rect x="112" y="8" width="96" height="24" rx="6" fill="#EFF6FF" stroke="#2563EB" strokeWidth="1.4" />
        <text x="160" y="23" textAnchor="middle" fill="#1D4ED8" fontSize="8.5" fontWeight="600" fontFamily="Inter, system-ui, sans-serif">
          AI Orchestrator
        </text>

        {/* 3 Specialist Agents */}
        {[
          { x: 6, label: 'Analysis', tOn: 0.36, tPeak: 0.46 },
          { x: 92, label: 'Decision', tOn: 0.4, tPeak: 0.5 },
          { x: 178, label: 'Execution', tOn: 0.44, tPeak: 0.54 },
        ].map((m) => (
          <g key={`m-${m.label}`}>
            <rect x={m.x} y="52" width="76" height="22" rx="5" fill="#FFFFFF" stroke="#BFDBFE" strokeWidth="1.2" />
            <motion.rect
              x={m.x}
              y="52"
              width="76"
              height="22"
              rx="5"
              fill="#EFF6FF"
              stroke="#2563EB"
              strokeWidth="1.4"
              initial={{ opacity: 0 }}
              animate={
                isLooping
                  ? { opacity: [0, 0, 1, 0.9, 0, 0] }
                  : { opacity: visible ? 0.65 : 0 }
              }
              transition={
                isLooping
                  ? { duration: cycleDuration, times: [0, m.tOn, m.tPeak, 0.88, 0.96, 1], repeat: Infinity, ease: BENTO_EASE }
                  : { duration: 0.4 }
              }
            />
            <text x={m.x + 38} y="66" textAnchor="middle" fill="#0F172A" fontSize="8.5" fontWeight="600" fontFamily="Inter, system-ui, sans-serif">
              {m.label}
            </text>
          </g>
        ))}

        {/* Automated Outcome */}
        <rect x="66" y="96" width="128" height="26" rx="7" fill="#F0FDFA" stroke="#0D9488" strokeWidth="1.4" />
        <motion.path
          d="M84 109.2L87.2 112.2L93 106.4"
          stroke="#0D9488"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={shouldReduceMotion ? { pathLength: 1 } : { pathLength: 0 }}
          animate={
            isLooping
              ? { pathLength: [0, 0, 1, 1, 0, 0] }
              : { pathLength: visible ? 1 : 0 }
          }
          transition={
            isLooping
              ? { duration: cycleDuration, times: [0, 0.65, 0.76, 0.9, 0.97, 1], repeat: Infinity, ease: BENTO_EASE }
              : { duration: 0.4 }
          }
        />
        <text x="142" y="112" textAnchor="middle" fill="#0F172A" fontSize="9" fontWeight="600" fontFamily="Inter, system-ui, sans-serif">
          Automated Outcome
        </text>
      </svg>
    </div>
  );
}

/**
 * Module 04: Animated Layered Enterprise Cloud Architecture.
 * Sequentially activates Governance & Security -> gradient connection buses ->
 * APIs & Connectors / Workflow Engine -> Data Core / App Tier / Automation ->
 * unified architecture highlight -> seamless fade for a 7.6s repeating cycle.
 */
export function ScalableGridGraphic({ visible = true, active = true, hovered = false }) {
  const shouldReduceMotion = useReducedMotion();
  const [userPaused, setUserPaused] = useState(false);

  const isLooping = visible && active && !userPaused && !shouldReduceMotion;
  const cycleDuration = hovered ? 6.0 : 7.6;

  const upperPaths = [
    { id: 'sg-up-l', d: 'M 180 32 C 180 42, 98 38, 98 48' },
    { id: 'sg-up-r', d: 'M 180 32 C 180 42, 262 38, 262 48' },
  ];

  const lowerPaths = [
    { id: 'sg-lo-1', d: 'M 98 72 C 98 83, 64 81, 64 92' },
    { id: 'sg-lo-2', d: 'M 98 72 C 98 83, 165 81, 165 92' },
    { id: 'sg-lo-3', d: 'M 262 72 C 262 83, 195 81, 195 92' },
    { id: 'sg-lo-4', d: 'M 262 72 C 262 83, 296 81, 296 92' },
  ];

  const midModules = [
    { x: 30, w: 136, label: 'APIs & Connectors', tOn: 0.28, tPeak: 0.36 },
    { x: 194, w: 136, label: 'Workflow Engine', tOn: 0.32, tPeak: 0.4 },
  ];

  const bottomModules = [
    { x: 14, w: 100, label: 'Data Core', tOn: 0.48, tPeak: 0.56 },
    { x: 130, w: 100, label: 'App Tier', tOn: 0.52, tPeak: 0.6 },
    { x: 246, w: 100, label: 'Automation', tOn: 0.56, tPeak: 0.64 },
  ];

  const renderAnimatedModule = ({
    x,
    y,
    w,
    h,
    label,
    tOn,
    tPeak,
    hasDot = false,
  }) => (
    <g key={label}>
      {/* Dimensional light-blue backing plate */}
      <rect x={x + 2} y={y + 2} width={w} height={h} rx="6" fill="#DBEAFE" fillOpacity="0.65" />

      {/* Expanding subtle communication ripple */}
      {isLooping && (
        <motion.rect
          x={x}
          y={y}
          width={w}
          height={h}
          rx="6"
          fill="none"
          stroke="#60A5FA"
          strokeWidth="1.25"
          initial={{ scale: 1, opacity: 0 }}
          animate={{
            scale: [1, 1, 1.06, 1.08, 1.08, 1],
            opacity: [0, 0, 0.45, 0, 0, 0],
          }}
          transition={{
            duration: cycleDuration,
            times: [0, tOn, tPeak, tPeak + 0.08, 0.9, 1],
            repeat: Infinity,
            ease: BENTO_EASE,
          }}
          style={{ transformOrigin: `${x + w / 2}px ${y + h / 2}px` }}
        />
      )}

      {/* Base pure-white outlined module */}
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx="6"
        fill="#FFFFFF"
        stroke="#BFDBFE"
        strokeWidth="1.25"
      />

      {/* Sequential & unified activation highlight */}
      <motion.rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx="6"
        fill="#EFF6FF"
        stroke="#2563EB"
        strokeWidth="1.5"
        initial={{ opacity: 0 }}
        animate={
          isLooping
            ? { opacity: [0, 0, 1, 0.85, 1, 0] }
            : { opacity: visible ? 0.55 : 0 }
        }
        transition={
          isLooping
            ? {
                duration: cycleDuration,
                times: [0, tOn, tPeak, 0.72, 0.84, 0.97],
                repeat: Infinity,
                ease: BENTO_EASE,
              }
            : { duration: 0.4 }
        }
      />

      {hasDot && (
        <circle cx={x + 14} cy={y + h / 2} r="3" fill="#2563EB" />
      )}

      <text
        x={hasDot ? x + w / 2 + 5 : x + w / 2}
        y={y + h / 2 + 3.2}
        textAnchor="middle"
        fill="#0F172A"
        fontSize="9.2"
        fontWeight="600"
        fontFamily="Inter, system-ui, sans-serif"
      >
        {label}
      </text>
    </g>
  );

  return (
    <div className="relative w-full">
      {!shouldReduceMotion && (
        <div className="absolute -top-1 right-0 z-10">
          <GraphicPauseToggle
            paused={userPaused}
            onToggle={() => setUserPaused((p) => !p)}
            label="enterprise architecture"
          />
        </div>
      )}

      <svg
        viewBox="0 0 360 124"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="w-full h-[118px] sm:h-[128px]"
      >
        <defs>
          <linearGradient id="scale-conn-grad" x1="180" y1="30" x2="180" y2="96" gradientUnits="userSpaceOnUse">
            <stop stopColor="#2563EB" />
            <stop offset="0.55" stopColor="#06B6D4" />
            <stop offset="1" stopColor="#60A5FA" />
          </linearGradient>
          <linearGradient id="scale-bus-grad" x1="166" y1="60" x2="194" y2="60" gradientUnits="userSpaceOnUse">
            <stop stopColor="#60A5FA" />
            <stop offset="0.5" stopColor="#2563EB" />
            <stop offset="1" stopColor="#06B6D4" />
          </linearGradient>
        </defs>

        {/* Resting structural connectors */}
        {upperPaths.map((p) => (
          <path key={p.id} d={p.d} stroke="#DBEAFE" strokeWidth="1.4" strokeLinecap="round" />
        ))}
        <path d="M 166 60 L 194 60" stroke="#DBEAFE" strokeWidth="1.4" strokeLinecap="round" />
        {lowerPaths.map((p) => (
          <path key={p.id} d={p.d} stroke="#DBEAFE" strokeWidth="1.4" strokeLinecap="round" />
        ))}

        {/* Step 2: Upper gradient connection paths illuminate */}
        {upperPaths.map((p) => (
          <motion.path
            key={`${p.id}-anim`}
            d={p.d}
            stroke="url(#scale-conn-grad)"
            strokeWidth="2"
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={
              isLooping
                ? {
                    pathLength: [0, 0, 1, 1, 1, 0],
                    opacity: [0, 0.2, 1, 0.85, 0, 0],
                  }
                : { pathLength: visible ? 1 : 0, opacity: visible ? 0.8 : 0 }
            }
            transition={
              isLooping
                ? {
                    duration: cycleDuration,
                    times: [0, 0.14, 0.3, 0.82, 0.94, 1],
                    repeat: Infinity,
                    ease: BENTO_EASE,
                  }
                : { duration: 0.45 }
            }
          />
        ))}

        {/* Horizontal inter-service bus gradient pulse */}
        <motion.path
          d="M 166 60 L 194 60"
          stroke="url(#scale-bus-grad)"
          strokeWidth="2"
          strokeLinecap="round"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={
            isLooping
              ? {
                  pathLength: [0, 0, 1, 1, 1, 0],
                  opacity: [0, 0, 1, 0.85, 0, 0],
                }
              : { pathLength: visible ? 1 : 0, opacity: visible ? 0.7 : 0 }
          }
          transition={
            isLooping
              ? {
                  duration: cycleDuration,
                  times: [0, 0.32, 0.42, 0.82, 0.94, 1],
                  repeat: Infinity,
                  ease: BENTO_EASE,
                }
              : { duration: 0.45 }
          }
        />

        {/* Step 3 -> 4: Lower gradient connection paths illuminate */}
        {lowerPaths.map((p, idx) => (
          <motion.path
            key={`${p.id}-anim`}
            d={p.d}
            stroke="url(#scale-conn-grad)"
            strokeWidth="1.9"
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={
              isLooping
                ? {
                    pathLength: [0, 0, 1, 1, 1, 0],
                    opacity: [0, 0.15, 1, 0.85, 0, 0],
                  }
                : { pathLength: visible ? 1 : 0, opacity: visible ? 0.8 : 0 }
            }
            transition={
              isLooping
                ? {
                    duration: cycleDuration,
                    times: [0, 0.36 + idx * 0.02, 0.5 + idx * 0.02, 0.82, 0.94, 1],
                    repeat: Infinity,
                    ease: BENTO_EASE,
                  }
                : { duration: 0.45 }
            }
          />
        ))}

        {/* Tier 1: Governance & Security */}
        {renderAnimatedModule({
          x: 86,
          y: 8,
          w: 188,
          h: 24,
          label: 'Governance & Security',
          tOn: 0.02,
          tPeak: 0.14,
          hasDot: true,
        })}

        {/* Tier 2: APIs & Connectors and Workflow Engine */}
        {midModules.map((m) =>
          renderAnimatedModule({
            x: m.x,
            y: 48,
            w: m.w,
            h: 24,
            label: m.label,
            tOn: m.tOn,
            tPeak: m.tPeak,
          })
        )}

        {/* Tier 3: Data Core, App Tier, and Automation */}
        {bottomModules.map((b) =>
          renderAnimatedModule({
            x: b.x,
            y: 92,
            w: b.w,
            h: 24,
            label: b.label,
            tOn: b.tOn,
            tPeak: b.tPeak,
          })
        )}
      </svg>
    </div>
  );
}
