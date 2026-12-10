import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowUpRight, DoorOpen } from 'lucide-react';

interface SignOutButtonProps {
  onClick: () => void;
}

export function SignOutButton({ onClick }: SignOutButtonProps) {
  const [hovered, setHovered] = useState(false);
  const shouldReduceMotion = useReducedMotion();

  const transition = shouldReduceMotion
    ? { duration: 0 }
    : { duration: 0.26, ease: [0.22, 1, 0.36, 1] as const };

  return (
    <motion.button
      type="button"
      onClick={onClick}
      onHoverStart={() => setHovered(true)}
      onHoverEnd={() => setHovered(false)}
      whileHover={
        shouldReduceMotion
          ? undefined
          : {
              y: -1.5,
              backgroundColor: '#FFE8EC',
              boxShadow: '0 8px 18px -4px rgba(225, 29, 72, 0.14)',
            }
      }
      whileTap={shouldReduceMotion ? undefined : { scale: 0.985, y: 0 }}
      transition={transition}
      style={{
        backgroundColor: '#FFF5F6',
        borderColor: '#F5D0D6',
        boxShadow: '0 2px 6px -1px rgba(190, 18, 60, 0.06)',
      }}
      className="group flex w-full min-h-[62px] items-center justify-between gap-3 rounded-[14px] border px-3 py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48] focus-visible:ring-offset-2"
      aria-label="Sign Out — End secure session"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <motion.span
          animate={
            shouldReduceMotion
              ? undefined
              : hovered
                ? { rotate: -6, scale: 1.05 }
                : { rotate: 0, scale: 1 }
          }
          transition={transition}
          style={{ backgroundColor: '#FFE4E8', color: '#E11D48' }}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
          aria-hidden="true"
        >
          <DoorOpen className="w-4 h-4" />
        </motion.span>
        <div className="min-w-0">
          <p className="text-[13px] font-semibold leading-tight text-[#BE123C] truncate">
            Sign Out
          </p>
          <p className="mt-0.5 text-[11px] font-medium leading-tight text-[#9F6876] truncate">
            End secure session
          </p>
        </div>
      </div>

      <motion.span
        animate={
          shouldReduceMotion
            ? undefined
            : hovered
              ? { x: 2, y: -2 }
              : { x: 0, y: 0 }
        }
        transition={transition}
        style={{ backgroundColor: '#FFFFFF', borderColor: '#F5D0D6', color: '#BE123C' }}
        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border shadow-2xs"
        aria-hidden="true"
      >
        <ArrowUpRight className="w-3.5 h-3.5" />
      </motion.span>
    </motion.button>
  );
}
