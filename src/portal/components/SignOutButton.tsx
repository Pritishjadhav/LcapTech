import { motion, useReducedMotion } from 'framer-motion';
import './SignOutButton.css';

interface SignOutButtonProps {
  onClick: () => void;
}

export function SignOutButton({ onClick }: SignOutButtonProps) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileHover={
        shouldReduceMotion
          ? undefined
          : {
              y: -1,
              backgroundColor: '#FFE4E6',
              boxShadow: '0 6px 16px -4px rgba(190, 18, 60, 0.16)',
            }
      }
      whileTap={shouldReduceMotion ? undefined : { scale: 0.985, y: 0 }}
      transition={{ duration: shouldReduceMotion ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] }}
      style={{
        backgroundColor: '#FFF1F2',
        borderColor: '#FDA4AF',
        color: '#BE123C',
        boxShadow: '0 1px 3px rgba(190, 18, 60, 0.08)',
      }}
      className="group flex w-full min-h-[42px] items-center justify-center gap-2.5 rounded-[12px] border px-3 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48] focus-visible:ring-offset-2"
      aria-label="Sign Out"
    >
      <span
        style={{ backgroundColor: '#FFFFFF', borderColor: '#FDA4AF' }}
        className="inline-flex h-[30px] w-[46px] shrink-0 items-center justify-center overflow-hidden rounded-lg border shadow-2xs"
        aria-hidden="true"
      >
        <svg
          width="40"
          height="24"
          viewBox="0 0 44 26"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Soft pastel rose doorway interior glow when door opens */}
          <rect
            x="27.5"
            y="3.6"
            width="11"
            height="19.4"
            rx="1"
            fill="#FFE4E8"
            className={shouldReduceMotion ? 'opacity-45' : 'lcap-door-glow'}
          />

          {/* Doorframe */}
          <path
            d="M27.2 23V4.3C27.2 3.8 27.6 3.4 28.1 3.4H38.1C38.6 3.4 39 3.8 39 4.3V23"
            stroke="#BE123C"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Ground path line */}
          <path
            d="M3 23H41"
            stroke="#E11D48"
            strokeOpacity="0.4"
            strokeWidth="1.35"
            strokeLinecap="round"
          />

          {/* Hinged door leaf (opens as person approaches, closes after exit) */}
          <g className={shouldReduceMotion ? '' : 'lcap-door-leaf'}>
            <rect
              x="27.9"
              y="4.1"
              width="10.4"
              height="18.3"
              rx="0.8"
              fill="#FFF5F6"
              stroke="#E11D48"
              strokeWidth="1.45"
            />
            <circle cx="29.9" cy="13.5" r="0.95" fill="#BE123C" />
          </g>

          {/* Clearly visible animated person walking from left into the open doorway */}
          <g className={shouldReduceMotion ? '' : 'lcap-signout-person'}>
            {/* Back arm */}
            <g className={shouldReduceMotion ? '' : 'lcap-arm-back'}>
              <path
                d="M6 11.2L4.2 14.8"
                stroke="#E11D48"
                strokeWidth="1.65"
                strokeLinecap="round"
              />
            </g>

            {/* Back leg */}
            <g className={shouldReduceMotion ? '' : 'lcap-leg-back'}>
              <path
                d="M6 15.8L4.1 22.3"
                stroke="#E11D48"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </g>

            {/* Head */}
            <circle cx="6" cy="7.5" r="2.1" fill="#BE123C" />

            {/* Torso / Body */}
            <path
              d="M6 10.1V16"
              stroke="#BE123C"
              strokeWidth="2.1"
              strokeLinecap="round"
            />

            {/* Front leg */}
            <g className={shouldReduceMotion ? '' : 'lcap-leg-front'}>
              <path
                d="M6 15.8L8.1 22.3"
                stroke="#BE123C"
                strokeWidth="1.85"
                strokeLinecap="round"
              />
            </g>

            {/* Front arm */}
            <g className={shouldReduceMotion ? '' : 'lcap-arm-front'}>
              <path
                d="M6 11.2L8 14.8"
                stroke="#BE123C"
                strokeWidth="1.65"
                strokeLinecap="round"
              />
            </g>
          </g>
        </svg>
      </span>

      <span
        style={{ color: '#BE123C', opacity: 1 }}
        className="text-[13px] font-bold tracking-[-0.01em] select-none"
      >
        Sign Out
      </span>
    </motion.button>
  );
}
