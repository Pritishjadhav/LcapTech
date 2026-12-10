import { useEffect, useRef, useState } from 'react';

/**
 * Animates a numeric count-up once when the target element scrolls into view.
 * Respects `prefers-reduced-motion: reduce` by showing the final value immediately.
 *
 * @param {number} target - Final numeric value to count up to.
 * @param {number} duration - Animation duration in milliseconds.
 * @returns {{ ref: React.RefObject, count: number }}
 */
export function useCountUp(target, duration = 1200) {
  const ref = useRef(null);
  const [count, setCount] = useState(target);
  const hasAnimatedRef = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof target !== 'number') return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      setCount(target);
      return;
    }

    // Start at 0 only if IntersectionObserver is available and hasn't run yet
    if (!hasAnimatedRef.current) {
      setCount(0);
    }

    let rafId = 0;

    const observer = new IntersectionObserver(
      (entries) => {
        const [entry] = entries;
        if (!entry.isIntersecting || hasAnimatedRef.current) return;
        hasAnimatedRef.current = true;
        observer.disconnect();

        const start = performance.now();

        const tick = (now) => {
          const elapsed = now - start;
          const progress = Math.min(elapsed / duration, 1);
          // Ease-out cubic
          const eased = 1 - Math.pow(1 - progress, 3);
          setCount(Math.round(eased * target));

          if (progress < 1) {
            rafId = requestAnimationFrame(tick);
          } else {
            setCount(target);
          }
        };

        rafId = requestAnimationFrame(tick);
      },
      { threshold: 0.25 }
    );

    observer.observe(el);

    return () => {
      observer.disconnect();
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [target, duration]);

  return { ref, count };
}

