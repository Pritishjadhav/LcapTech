import React from 'react';
import { motion } from 'framer-motion';

const EASE = [0.22, 1, 0.36, 1];

/**
 * Heroic Header Showcase: Animated 3D frosted-glass envelope with a floating origami
 * paper plane and a continuous circular/elliptical cyan-to-blue light trail.
 */
export function HeaderEnvelope3DShowcase({ active, shouldReduceMotion }) {
  const loop = active && !shouldReduceMotion;

  return (
    <div
      aria-hidden="true"
      className="relative mx-auto flex h-[175px] sm:h-[190px] w-full max-w-[340px] items-center justify-center select-none"
    >
      <svg viewBox="0 0 340 190" className="h-full w-full overflow-visible">
        <defs>
          <linearGradient id="hdr-trail-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#1D4ED8" />
            <stop offset="55%" stopColor="#2563EB" />
            <stop offset="100%" stopColor="#06B6D4" />
          </linearGradient>
          <linearGradient id="hdr-env-glass" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
            <stop offset="55%" stopColor="#EFF6FF" stopOpacity="0.86" />
            <stop offset="100%" stopColor="#E0F7FA" stopOpacity="0.82" />
          </linearGradient>
          <linearGradient id="hdr-env-flap" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#DBEAFE" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.96" />
          </linearGradient>
          <linearGradient id="hdr-plane-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#1D4ED8" />
            <stop offset="100%" stopColor="#06B6D4" />
          </linearGradient>
          <radialGradient id="hdr-ambient" cx="50%" cy="55%" r="50%">
            <stop offset="0%" stopColor="#06B6D4" stopOpacity="0.18" />
            <stop offset="65%" stopColor="#1D4ED8" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Soft ambient floor illumination */}
        <ellipse cx="170" cy="142" rx="126" ry="32" fill="url(#hdr-ambient)" />

        {/* Resting Circular/Orbital Light Track */}
        <ellipse
          cx="170"
          cy="104"
          rx="124"
          ry="58"
          transform="rotate(-8, 170, 104)"
          fill="none"
          stroke="#DBEAFE"
          strokeWidth="1.25"
          opacity="0.85"
        />

        {/* Smooth Continuous Circular Light Trail */}
        {loop && (
          <motion.ellipse
            cx="170"
            cy="104"
            rx="124"
            ry="58"
            transform="rotate(-8, 170, 104)"
            fill="none"
            stroke="url(#hdr-trail-grad)"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeDasharray="125 490"
            animate={{ strokeDashoffset: [125, -490] }}
            transition={{ duration: 6.4, repeat: Infinity, ease: 'linear' }}
          />
        )}

        {/* 3D Frosted Glass Envelope floating smoothly */}
        <motion.g
          animate={loop ? { y: [0, -5, 0] } : { y: 0 }}
          transition={loop ? { duration: 5.6, repeat: Infinity, ease: 'easeInOut' } : undefined}
        >
          {/* Subtle glass extrusion depth shadow */}
          <rect
            x="92"
            y="84"
            width="156"
            height="84"
            rx="14"
            fill="#93C5FD"
            fillOpacity="0.22"
          />
          {/* Main glass envelope body */}
          <rect
            x="95"
            y="78"
            width="156"
            height="84"
            rx="14"
            fill="url(#hdr-env-glass)"
            stroke="#FFFFFF"
            strokeWidth="1.6"
          />
          <rect
            x="95"
            y="78"
            width="156"
            height="84"
            rx="14"
            fill="none"
            stroke="#93C5FD"
            strokeOpacity="0.7"
            strokeWidth="1"
          />

          {/* Open back flap peeking upward */}
          <path
            d="M 99 80 L 173 46 L 247 80 Z"
            fill="url(#hdr-env-flap)"
            stroke="#BFDBFE"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />

          {/* Inner correspondence sheet gently rising */}
          <rect
            x="116"
            y="58"
            width="114"
            height="48"
            rx="8"
            fill="#FFFFFF"
            stroke="#DBEAFE"
            strokeWidth="1.1"
          />
          <line x1="130" y1="73" x2="188" y2="73" stroke="#1D4ED8" strokeWidth="2.2" strokeLinecap="round" opacity="0.85" />
          <line x1="130" y1="84" x2="210" y2="84" stroke="#93C5FD" strokeWidth="1.8" strokeLinecap="round" />

          {/* Lower front V-pocket fold lines */}
          <path
            d="M 97 82 L 173 128 L 249 82"
            fill="none"
            stroke="#BFDBFE"
            strokeWidth="1.35"
            strokeLinejoin="round"
          />
          <path
            d="M 98 158 L 146 116 M 248 158 L 200 116"
            fill="none"
            stroke="#DBEAFE"
            strokeWidth="1.1"
          />

          {/* Specular glass diagonal sheen */}
          <path
            d="M 110 80 L 145 80 L 112 160 L 97 160 Z"
            fill="#FFFFFF"
            fillOpacity="0.35"
          />
        </motion.g>

        {/* Floating 3D Origami Paper Plane Ascending Upper-Right */}
        <motion.g
          animate={
            loop
              ? { y: [0, -7, 0], x: [0, 4, 0], rotate: [0, -2, 0] }
              : { y: 0, x: 0 }
          }
          transition={
            loop
              ? { duration: 4.8, delay: 0.3, repeat: Infinity, ease: 'easeInOut' }
              : undefined
          }
          style={{ transformOrigin: '248px 54px' }}
        >
          {/* Delicate plane ribbon trail */}
          <path
            d="M 188 68 C 204 64, 214 57, 224 52"
            fill="none"
            stroke="#06B6D4"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeDasharray="3 4"
          />
          <polygon
            points="220,44 274,24 240,56"
            fill="#FFFFFF"
            stroke="#93C5FD"
            strokeWidth="1.15"
            strokeLinejoin="round"
          />
          <polygon
            points="240,56 274,24 259,70"
            fill="#EFF6FF"
            stroke="#BFDBFE"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          <polygon
            points="240,56 274,24 246,66"
            fill="url(#hdr-plane-grad)"
          />
        </motion.g>
      </svg>
    </div>
  );
}

/**
 * Large Sculptural 3D Blue Telephone Icon with Gentle Ringing Acoustic Waves.
 */
export function Phone3DIcon({ active, shouldReduceMotion }) {
  const loop = active && !shouldReduceMotion;

  return (
    <svg viewBox="0 0 64 64" className="w-14 h-14 select-none shrink-0" aria-hidden="true">
      <defs>
        <linearGradient id="c3d-phone-pad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55%" stopColor="#EFF6FF" />
          <stop offset="100%" stopColor="#DBEAFE" />
        </linearGradient>
        <linearGradient id="c3d-phone-body" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#2563EB" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>
      </defs>

      {/* Translucent 3D base cushion */}
      <rect x="4" y="8" width="52" height="52" rx="18" fill="#93C5FD" opacity="0.24" />
      <rect
        x="7"
        y="5"
        width="52"
        height="52"
        rx="18"
        fill="url(#c3d-phone-pad)"
        stroke="#FFFFFF"
        strokeWidth="1.4"
      />
      <rect x="7" y="5" width="52" height="52" rx="18" fill="none" stroke="#BFDBFE" strokeWidth="1" />

      {/* Ringing waves */}
      <motion.path
        d="M 38 18 C 43 19.5, 45.5 22.5, 46.5 27.5"
        fill="none"
        stroke="#06B6D4"
        strokeWidth="2"
        strokeLinecap="round"
        animate={loop ? { opacity: [0.25, 1, 0.25] } : { opacity: 0.75 }}
        transition={loop ? { duration: 2.2, repeat: Infinity, ease: 'easeInOut' } : undefined}
      />
      <motion.path
        d="M 40.5 13 C 47.5 15, 51 19.5, 52 26.5"
        fill="none"
        stroke="#1D4ED8"
        strokeWidth="1.75"
        strokeLinecap="round"
        animate={loop ? { opacity: [0.15, 0.85, 0.15] } : { opacity: 0.5 }}
        transition={loop ? { duration: 2.2, delay: 0.35, repeat: Infinity, ease: 'easeInOut' } : undefined}
      />

      {/* Glossy 3D Telephone Silhouette */}
      <motion.g
        animate={loop ? { rotate: [0, -3.5, 3.5, -2, 0] } : undefined}
        transition={loop ? { duration: 3.2, repeat: Infinity, repeatDelay: 1.6, ease: 'easeInOut' } : undefined}
        style={{ transformOrigin: '31px 33px' }}
      >
        <path
          d="M 22.8 19.5 C 20.8 19.5 19.4 21 19.2 23 C 18.8 33.4 29.6 44.2 40 43.8 C 42 43.6 43.5 42.2 43.5 40.2 V 36.4 C 43.5 35.2 42.7 34.2 41.5 34 L 37 33.1 C 36.1 32.9 35.1 33.3 34.5 34.1 L 33 36.2 C 30.1 34.8 28.2 32.9 26.8 30 L 28.9 28.5 C 29.7 27.9 30.1 26.9 29.9 26 L 29 21.5 C 28.8 20.3 27.8 19.5 26.6 19.5 Z"
          fill="url(#c3d-phone-body)"
          stroke="#FFFFFF"
          strokeWidth="1"
        />
      </motion.g>
    </svg>
  );
}

/**
 * Large Sculptural 3D Envelope Icon whose top flap opens & closes smoothly
 * gently on idle cadence and crisply on hover/focus.
 */
export function Envelope3DIcon({ hovered, active, shouldReduceMotion }) {
  const loop = active && !shouldReduceMotion;

  return (
    <svg viewBox="0 0 64 64" className="w-14 h-14 select-none shrink-0" aria-hidden="true">
      <defs>
        <linearGradient id="c3d-mail-pad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55%" stopColor="#EFF6FF" />
          <stop offset="100%" stopColor="#E0F7FA" />
        </linearGradient>
        <linearGradient id="c3d-mail-body" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#2563EB" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>
      </defs>

      <rect x="4" y="8" width="52" height="52" rx="18" fill="#93C5FD" opacity="0.24" />
      <rect x="7" y="5" width="52" height="52" rx="18" fill="url(#c3d-mail-pad)" stroke="#FFFFFF" strokeWidth="1.4" />
      <rect x="7" y="5" width="52" height="52" rx="18" fill="none" stroke="#BFDBFE" strokeWidth="1" />

      {/* Inner sheet rising when flap opens */}
      <motion.rect
        x="20.5"
        width="25"
        height="15"
        rx="2.5"
        fill="#FFFFFF"
        stroke="#06B6D4"
        strokeWidth="1.3"
        animate={
          shouldReduceMotion
            ? { y: hovered ? 14 : 21, opacity: 1 }
            : hovered
              ? { y: 14, opacity: 1 }
              : loop
                ? { y: [22, 15, 22], opacity: [0.55, 1, 0.55] }
                : { y: 21, opacity: 0.7 }
        }
        transition={
          hovered || shouldReduceMotion
            ? { duration: 0.28, ease: EASE }
            : { duration: 4.8, repeat: Infinity, ease: 'easeInOut' }
        }
      />

      {/* Envelope body */}
      <rect x="16.5" y="21" width="33" height="22.5" rx="4" fill="url(#c3d-mail-body)" stroke="#FFFFFF" strokeWidth="1" />
      <path d="M 17 23 L 33 34.5 L 49 23" fill="none" stroke="#93C5FD" strokeWidth="1.5" strokeLinejoin="round" />

      {/* Smoothly Opening & Closing Flap */}
      <motion.path
        d="M 17 21.5 L 33 33 L 49 21.5 Z"
        fill={hovered ? '#60A5FA' : '#2563EB'}
        stroke="#FFFFFF"
        strokeWidth="0.95"
        strokeLinejoin="round"
        initial={{ d: 'M 17 21.5 L 33 33 L 49 21.5 Z' }}
        animate={
          shouldReduceMotion
            ? {
                d: hovered
                  ? 'M 17 21.5 L 33 11.5 L 49 21.5 Z'
                  : 'M 17 21.5 L 33 33 L 49 21.5 Z',
              }
            : hovered
              ? { d: 'M 17 21.5 L 33 11.5 L 49 21.5 Z' }
              : loop
                ? {
                    d: [
                      'M 17 21.5 L 33 33 L 49 21.5 Z',
                      'M 17 21.5 L 33 12 L 49 21.5 Z',
                      'M 17 21.5 L 33 33 L 49 21.5 Z',
                    ],
                  }
                : { d: 'M 17 21.5 L 33 33 L 49 21.5 Z' }
        }
        transition={
          hovered || shouldReduceMotion
            ? { duration: 0.3, ease: EASE }
            : { duration: 4.8, repeat: Infinity, ease: 'easeInOut' }
        }
      />
    </svg>
  );
}

/**
 * Large Sculptural Official Green WhatsApp 3D Icon with Soft Communication Pulse.
 */
export function WhatsAppOfficialIcon({ active, shouldReduceMotion }) {
  const loop = active && !shouldReduceMotion;

  return (
    <div className="relative w-14 h-14 flex items-center justify-center shrink-0" aria-hidden="true">
      {loop && (
        <motion.span
          className="absolute inset-0 rounded-[18px] bg-[#25D366]/22"
          animate={{ scale: [0.95, 1.14, 0.95], opacity: [0.55, 0, 0.55] }}
          transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
        />
      )}
      <svg viewBox="0 0 64 64" className="relative z-10 w-14 h-14 select-none">
        <defs>
          <linearGradient id="c3d-wa-pad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#DCFCE7" />
          </linearGradient>
        </defs>
        <rect x="4" y="8" width="52" height="52" rx="18" fill="#86EFAC" opacity="0.28" />
        <rect x="7" y="5" width="52" height="52" rx="18" fill="url(#c3d-wa-pad)" stroke="#FFFFFF" strokeWidth="1.4" />
        <rect x="7" y="5" width="52" height="52" rx="18" fill="none" stroke="#BBF7D0" strokeWidth="1" />

        <path
          d="M33 15.5C24.44 15.5 17.5 22.44 17.5 31C17.5 33.81 18.26 36.54 19.69 38.92L17.85 45.62L24.72 43.82C27.02 45.09 29.97 45.78 33 45.78C41.56 45.78 48.5 38.84 48.5 30.28C48.5 21.72 41.56 15.5 33 15.5Z"
          fill="#25D366"
        />
        <path
          d="M40.83 35.63C40.4 35.42 38.29 34.38 37.9 34.24C37.5 34.09 37.22 34.02 36.93 34.45C36.64 34.88 35.82 35.85 35.57 36.13C35.32 36.42 35.07 36.45 34.64 36.24C34.21 36.02 32.83 35.57 31.18 34.1C29.9 32.97 29.03 31.56 28.78 31.13C28.53 30.7 28.76 30.46 28.97 30.25C29.16 30.06 29.4 29.75 29.62 29.5C29.83 29.25 29.9 29.07 30.05 28.78C30.19 28.49 30.12 28.24 30.01 28.03C29.9 27.81 29.04 25.7 28.69 24.84C28.34 24.01 27.98 24.12 27.72 24.11H26.89C26.61 24.11 26.14 24.21 25.75 24.64C25.35 25.07 24.25 26.11 24.25 28.22C24.25 30.33 25.79 32.37 26 32.66C26.22 32.94 29.02 37.26 33.31 39.11C34.34 39.55 35.14 39.81 35.76 40.01C36.79 40.34 37.72 40.29 38.46 40.18C39.28 40.06 41 39.14 41.36 38.14C41.72 37.14 41.72 36.28 41.61 36.1C41.5 35.92 41.25 35.85 40.83 35.63Z"
          fill="#FFFFFF"
        />
      </svg>
    </div>
  );
}

/**
 * Floating 3D Origami Paper Plane that launches smoothly on verified form submission.
 */
export function PaperPlane3DIcon({ active, launched, shouldReduceMotion }) {
  const loop = active && !shouldReduceMotion && !launched;

  return (
    <motion.div
      aria-hidden="true"
      animate={
        launched && !shouldReduceMotion
          ? { x: [0, 34, 0], y: [0, -24, 0], opacity: [1, 0, 1], scale: [1, 0.85, 1] }
          : loop
            ? { y: [0, -4.5, 0], x: [0, 2, 0] }
            : { x: 0, y: 0, opacity: 1 }
      }
      transition={
        launched && !shouldReduceMotion
          ? { duration: 0.95, ease: EASE }
          : { duration: 4.8, repeat: Infinity, ease: 'easeInOut' }
      }
      className="select-none shrink-0"
    >
      <svg viewBox="0 0 64 56" className="w-14 h-12">
        <defs>
          <linearGradient id="c-plane-wing" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#DBEAFE" />
          </linearGradient>
          <linearGradient id="c-plane-fold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#1D4ED8" />
            <stop offset="100%" stopColor="#06B6D4" />
          </linearGradient>
        </defs>
        <motion.path
          d="M 4 44 C 12 42, 18 37, 23 33"
          fill="none"
          stroke="#93C5FD"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeDasharray="3 4"
          animate={loop ? { opacity: [0.35, 0.9, 0.35] } : { opacity: 0.6 }}
          transition={loop ? { duration: 3.2, repeat: Infinity, ease: 'easeInOut' } : undefined}
        />
        <polygon points="10,24 54,10 26,33" fill="url(#c-plane-wing)" stroke="#93C5FD" strokeWidth="1" strokeLinejoin="round" />
        <polygon points="26,33 54,10 42,46" fill="#EFF6FF" stroke="#BFDBFE" strokeWidth="1" strokeLinejoin="round" />
        <polygon points="26,33 54,10 31,42" fill="url(#c-plane-fold)" />
      </svg>
    </motion.div>
  );
}

/**
 * Animated Location Marker Icon with calm radar pulse.
 */
export function AnimatedPinIcon({ active, shouldReduceMotion }) {
  const loop = active && !shouldReduceMotion;

  return (
    <div className="relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#EFF6FF] to-[#E0F7FA] border border-[#BFDBFE]" aria-hidden="true">
      {loop && (
        <motion.span
          className="absolute bottom-1.5 h-2 w-4 rounded-full bg-[#06B6D4]/30"
          animate={{ scale: [0.85, 1.35, 0.85], opacity: [0.65, 0.15, 0.65] }}
          transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
        />
      )}
      <motion.svg
        viewBox="0 0 24 24"
        className="relative z-10 w-5 h-5 text-[#1D4ED8]"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ d: 'M 17 21.5 L 33 33 L 49 21.5 Z' }}
        animate={loop ? { y: [0, -2.5, 0] } : undefined}
        transition={loop ? { duration: 2.8, repeat: Infinity, ease: 'easeInOut' } : undefined}
      >
        <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
        <circle cx="12" cy="10" r="3" />
      </motion.svg>
    </div>
  );
}

/**
 * Gently animated Clock icon marking 24-hour response SLA.
 */
export function AnimatedClockIcon({ active, shouldReduceMotion }) {
  const loop = active && !shouldReduceMotion;

  return (
    <div className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#ECFEFF] border border-[#A5F3FC]" aria-hidden="true">
      <svg
        viewBox="0 0 24 24"
        className="w-4 h-4 text-[#0E7490]"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="12" cy="12" r="9" />
        <line x1="12" y1="7" x2="12" y2="12" />
        <motion.line
          x1="12"
          y1="12"
          x2="16"
          y2="14"
          animate={loop ? { rotate: [0, 360] } : undefined}
          transition={loop ? { duration: 10, repeat: Infinity, ease: 'linear' } : undefined}
          style={{ transformOrigin: '12px 12px' }}
        />
      </svg>
    </div>
  );
}
