import React, { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { getIcon } from '../ui/icons';

const ECO_EASE = [0.22, 1, 0.36, 1];

// Desktop coordinate layout inside a 540x430 architectural SVG space
const DESKTOP_NODES = {
  'power-platform': {
    x: 270,
    y: 52,
    left: '50%',
    top: '12.1%',
    path: 'M 270 215 Q 246 134 270 52',
    dur: '3.4s',
    begin: '0s',
  },
  'power-bi': {
    x: 432,
    y: 152,
    left: '80%',
    top: '35.3%',
    path: 'M 270 215 Q 352 162 432 152',
    dur: '3.8s',
    begin: '0.6s',
  },
  'microsoft-fabric': {
    x: 388,
    y: 354,
    left: '71.8%',
    top: '82.3%',
    path: 'M 270 215 Q 354 272 388 354',
    dur: '4.1s',
    begin: '1.1s',
  },
  mendix: {
    x: 152,
    y: 354,
    left: '28.2%',
    top: '82.3%',
    path: 'M 270 215 Q 186 272 152 354',
    dur: '3.9s',
    begin: '0.4s',
  },
  'agentic-ai': {
    x: 108,
    y: 152,
    left: '20%',
    top: '35.3%',
    path: 'M 270 215 Q 188 162 108 152',
    dur: '3.6s',
    begin: '0.9s',
  },
};

function CentralHexCore({ shouldReduceMotion }) {
  return (
    <div className="relative flex flex-col items-center justify-center select-none pointer-events-none">
      {/* Gentle central brand illumination */}
      <motion.div
        aria-hidden="true"
        {...(shouldReduceMotion
          ? {}
          : {
              animate: { opacity: [0.28, 0.55, 0.28] },
              transition: { duration: 4.5, repeat: Infinity, ease: 'easeInOut' },
            })}
        className="absolute w-24 h-24 rounded-full bg-[radial-gradient(circle,rgba(34,211,238,0.28)_0%,rgba(29,78,216,0.14)_50%,transparent_75%)]"
      />
      <svg
        width="84"
        height="84"
        viewBox="0 0 84 84"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="relative"
      >
        {/* Outer precision hexagon */}
        <path
          d="M42 4L74.9 23V61L42 80L9.1 61V23L42 4Z"
          fill="#0B1F3A"
          stroke="rgba(34, 211, 238, 0.45)"
          strokeWidth="1.25"
        />
        {/* Inner structural hexagon */}
        <path
          d="M42 11L68.8 26.5V57.5L42 73L15.2 57.5V26.5L42 11Z"
          fill="#071321"
          stroke="rgba(29, 78, 216, 0.75)"
          strokeWidth="1.25"
        />
        {/* LCAPTECH bracket emblem */}
        <path
          d="M34 33L25 42L34 51M50 33L59 42L50 51"
          stroke="#22D3EE"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="42" cy="42" r="2.5" fill="#BAE6FD" />
      </svg>
    </div>
  );
}

/**
 * Interactive Connected Intelligence architecture illustration.
 * Renders a progressive SVG node network on tablet/desktop and a simplified hub grid on mobile.
 */
export function ConnectedEcosystem({ ecosystem }) {
  const [activeId, setActiveId] = useState(null);
  const shouldReduceMotion = useReducedMotion();
  const { coreLabel, coreSub, modules } = ecosystem;

  const activeModule = modules.find((m) => m.id === activeId);

  return (
    <motion.div
      {...(shouldReduceMotion
        ? {}
        : {
            initial: { opacity: 0 },
            animate: { opacity: 1 },
            transition: { duration: 0.65, delay: 0.15, ease: ECO_EASE },
          })}
      aria-label="LCAPTECH connected technology ecosystem integrating Power Platform, Power BI, Microsoft Fabric, Mendix, and Agentic AI"
      className="relative w-full"
    >
      {/* Desktop / Tablet Interactive Constellation (>= 640px) */}
      <div className="hidden sm:block relative w-full max-w-[540px] mx-auto">
        <div className="relative w-full aspect-[540/430]">
          {/* Architectural SVG Layer */}
          <svg
            viewBox="0 0 540 430"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
            className="absolute inset-0 w-full h-full overflow-visible"
          >
            {/* Restrained concentric structural rings */}
            <circle
              cx="270"
              cy="215"
              r="98"
              stroke="rgba(186, 230, 253, 0.1)"
              strokeWidth="1"
              strokeDasharray="3 6"
            />
            <circle
              cx="270"
              cy="215"
              r="172"
              stroke="rgba(186, 230, 253, 0.08)"
              strokeWidth="1"
            />

            {/* Subtle horizontal & vertical datum hairlines */}
            <line
              x1="40"
              y1="215"
              x2="500"
              y2="215"
              stroke="rgba(186, 230, 253, 0.06)"
              strokeWidth="1"
            />
            <line
              x1="270"
              y1="24"
              x2="270"
              y2="404"
              stroke="rgba(186, 230, 253, 0.06)"
              strokeWidth="1"
            />

            {/* Curved connection paths + animated data signals */}
            {modules.map((mod, idx) => {
              const cfg = DESKTOP_NODES[mod.id];
              if (!cfg) return null;
              const isHighlighted = activeId === mod.id;
              const pathId = `eco-path-${mod.id}`;

              return (
                <g key={mod.id}>
                  <motion.path
                    id={pathId}
                    d={cfg.path}
                    stroke={isHighlighted ? '#22D3EE' : 'rgba(186, 230, 253, 0.24)'}
                    strokeWidth={isHighlighted ? 1.75 : 1.15}
                    strokeLinecap="round"
                    {...(shouldReduceMotion
                      ? {}
                      : {
                          initial: { pathLength: 0, opacity: 0 },
                          animate: { pathLength: 1, opacity: 1 },
                          transition: {
                            pathLength: { duration: 0.85, delay: 0.25 + idx * 0.08, ease: ECO_EASE },
                            opacity: { duration: 0.4, delay: 0.25 + idx * 0.08 },
                          },
                        })}
                    style={{ transition: 'stroke 250ms ease, stroke-width 250ms ease' }}
                  />

                  {/* Small connection anchor dot at module junction */}
                  <circle
                    cx={cfg.x}
                    cy={cfg.y}
                    r={isHighlighted ? 3.5 : 2.5}
                    fill={isHighlighted ? '#22D3EE' : '#38BDF8'}
                    opacity={isHighlighted ? 1 : 0.65}
                  />

                  {/* Subtle animated data signal travelling along path */}
                  {!shouldReduceMotion && (
                    <g>
                      <circle r="2.5" fill="#22D3EE" opacity="0.9">
                        <animateMotion
                          dur={cfg.dur}
                          begin={cfg.begin}
                          repeatCount="indefinite"
                          keyPoints="0;1"
                          keyTimes="0;1"
                          calcMode="spline"
                          keySplines="0.42 0 0.58 1"
                        >
                          <mpath href={`#${pathId}`} />
                        </animateMotion>
                      </circle>
                      <circle r="5" fill="#22D3EE" opacity="0.18">
                        <animateMotion
                          dur={cfg.dur}
                          begin={cfg.begin}
                          repeatCount="indefinite"
                          keyPoints="0;1"
                          keyTimes="0;1"
                          calcMode="spline"
                          keySplines="0.42 0 0.58 1"
                        >
                          <mpath href={`#${pathId}`} />
                        </animateMotion>
                      </circle>
                    </g>
                  )}
                </g>
              );
            })}
          </svg>

          {/* Central Hexagonal LCAPTECH Hub */}
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10">
            <motion.div
              {...(shouldReduceMotion
                ? {}
                : {
                    initial: { opacity: 0, scale: 0.92 },
                    animate: { opacity: 1, scale: 1 },
                    transition: { duration: 0.6, delay: 0.18, ease: ECO_EASE },
                  })}
              className="flex flex-col items-center"
            >
              <CentralHexCore shouldReduceMotion={shouldReduceMotion} />
              <span className="mt-1.5 text-[10px] font-heading font-bold uppercase tracking-[0.2em] text-[#BAE6FD]">
                {coreLabel}
              </span>
            </motion.div>
          </div>

          {/* 5 Interactive Technology Module Nodes */}
          {modules.map((mod, idx) => {
            const cfg = DESKTOP_NODES[mod.id];
            if (!cfg) return null;
            const Icon = getIcon(mod.icon);
            const isHighlighted = activeId === mod.id;

            return (
              <div
                key={mod.id}
                style={{ left: cfg.left, top: cfg.top }}
                className="absolute -translate-x-1/2 -translate-y-1/2 z-20"
              >
                <motion.button
                  type="button"
                  data-snow-surface="true"
                  onMouseEnter={() => setActiveId(mod.id)}
                  onMouseLeave={() => setActiveId(null)}
                  onFocus={() => setActiveId(mod.id)}
                  onBlur={() => setActiveId(null)}
                  onClick={() => setActiveId((prev) => (prev === mod.id ? null : mod.id))}
                  aria-pressed={isHighlighted}
                  {...(shouldReduceMotion
                    ? {}
                    : {
                        initial: { opacity: 0, y: 8 },
                        animate: { opacity: 1, y: 0 },
                        transition: {
                          duration: 0.5,
                          delay: 0.38 + idx * 0.07,
                          ease: ECO_EASE,
                        },
                      })}
                  className={[
                    'inline-flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg min-h-[44px]',
                    'bg-[#0B1F3A]/90 backdrop-blur-md border transition-all duration-200',
                    'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22D3EE]',
                    isHighlighted
                      ? 'border-[#22D3EE]/70 bg-[#102B46] shadow-[0_8px_24px_-6px_rgba(34,211,238,0.22)]'
                      : 'border-white/[0.14] hover:border-[#22D3EE]/50',
                  ].join(' ')}
                >
                  <span
                    className={[
                      'inline-flex items-center justify-center w-7 h-7 rounded-md border transition-colors shrink-0',
                      isHighlighted
                        ? 'bg-[#22D3EE]/15 border-[#22D3EE]/40 text-[#22D3EE]'
                        : 'bg-white/[0.05] border-white/10 text-[#BAE6FD]',
                    ].join(' ')}
                  >
                    <Icon className="w-4 h-4" strokeWidth={1.85} aria-hidden="true" />
                  </span>
                  <span className="text-[13px] font-semibold text-[#F8FAFC] whitespace-nowrap">
                    {mod.name}
                  </span>
                </motion.button>
              </div>
            );
          })}
        </div>

        {/* Subtle Architectural Readout */}
        <div className="mt-2 text-center min-h-[24px] px-4">
          <p className="text-xs text-[#BAE6FD]/90 tracking-wide transition-opacity duration-200">
            {activeModule ? (
              <>
                <span className="font-semibold text-[#22D3EE]">{activeModule.name}</span>
                <span className="mx-2 text-white/30">&mdash;</span>
                <span className="text-[#CBD5E1]">{activeModule.role}</span>
              </>
            ) : (
              <>
                <span className="font-semibold text-[#BAE6FD]">{coreSub}</span>
                <span className="mx-2 text-white/30">&bull;</span>
                <span className="text-[#94A3B8]">
                  Apps, Data, Automation &amp; AI Unified
                </span>
              </>
            )}
          </p>
        </div>
      </div>

      {/* Mobile Simplified Architecture View (< 640px) */}
      <div className="sm:hidden pt-2">
        <div className="flex flex-col items-center">
          <CentralHexCore shouldReduceMotion={shouldReduceMotion} />
          <p className="mt-1.5 text-[10px] font-heading font-bold uppercase tracking-[0.2em] text-[#BAE6FD]">
            {coreLabel} &bull; {coreSub}
          </p>
          {/* Minimal SVG connector stem */}
          <svg
            width="220"
            height="28"
            viewBox="0 0 220 28"
            fill="none"
            aria-hidden="true"
            className="mt-1"
          >
            <line x1="110" y1="0" x2="110" y2="14" stroke="rgba(34,211,238,0.45)" strokeWidth="1.2" />
            <line x1="32" y1="14" x2="188" y2="14" stroke="rgba(186,230,253,0.22)" strokeWidth="1" />
            <line x1="32" y1="14" x2="32" y2="28" stroke="rgba(186,230,253,0.22)" strokeWidth="1" />
            <line x1="188" y1="14" x2="188" y2="28" stroke="rgba(186,230,253,0.22)" strokeWidth="1" />
            <circle cx="110" cy="14" r="2.5" fill="#22D3EE" />
          </svg>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {modules.map((mod, idx) => {
            const Icon = getIcon(mod.icon);
            const isHighlighted = activeId === mod.id;
            const isLastOdd = idx === modules.length - 1;

            return (
              <button
                key={mod.id}
                type="button"
                data-snow-surface="true"
                onClick={() => setActiveId((prev) => (prev === mod.id ? null : mod.id))}
                aria-pressed={isHighlighted}
                className={[
                  'flex items-center gap-2.5 px-3 py-2.5 rounded-lg min-h-[44px] text-left',
                  'bg-[#0B1F3A]/85 border transition-colors',
                  isLastOdd ? 'col-span-2 justify-center' : '',
                  isHighlighted
                    ? 'border-[#22D3EE]/70 bg-[#102B46]'
                    : 'border-white/[0.14]',
                ].join(' ')}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isHighlighted ? 'text-[#22D3EE]' : 'text-[#BAE6FD]'
                  }`}
                  strokeWidth={1.85}
                  aria-hidden="true"
                />
                <span className="text-[13px] font-semibold text-[#F8FAFC] truncate">
                  {mod.name}
                </span>
              </button>
            );
          })}
        </div>

        {activeModule && (
          <p className="mt-3 text-center text-xs text-[#CBD5E1]">
            <span className="font-semibold text-[#22D3EE]">{activeModule.name}:</span>{' '}
            {activeModule.role}
          </p>
        )}
      </div>
    </motion.div>
  );
}
