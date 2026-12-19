import React, { useEffect, useRef, useState } from 'react';
import { Snowflake } from 'lucide-react';

const STORAGE_KEY = 'lcap_winter_snowfall';
const BIN_SIZE = 6;
const MAX_TRACKED_SURFACES = 28;

interface Flake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  driftAmp: number;
  driftFreq: number;
  phase: number;
  opacity: number;
  tint: 'white' | 'ice' | 'frost';
  displaced?: boolean;
}

interface SurfaceSnow {
  el: Element;
  left: number;
  top: number;
  width: number;
  radiusLeft: number;
  radiusRight: number;
  bins: Float32Array;
  maxDepth: number;
}

function createFlake(width: number, height: number, randomY: boolean): Flake {
  const tier = Math.random();
  const r = tier < 0.55 ? 1.5 + Math.random() * 1.0 : tier < 0.88 ? 2.6 + Math.random() * 1.2 : 3.9 + Math.random() * 1.3;
  const vy = 26 + r * 11 + Math.random() * 14;
  const tint: Flake['tint'] =
    tier < 0.45 ? 'ice' : tier < 0.8 ? 'white' : 'frost';

  return {
    x: Math.random() * width,
    y: randomY ? Math.random() * height : -10 - Math.random() * 40,
    r,
    vy,
    vx: (Math.random() - 0.5) * 10,
    driftAmp: 10 + Math.random() * 16,
    driftFreq: 0.7 + Math.random() * 0.9,
    phase: Math.random() * Math.PI * 2,
    opacity: 0.55 + Math.random() * 0.4,
    tint,
  };
}

function isElementVisible(el: Element, rect: DOMRect, vw: number, vh: number): boolean {
  if (rect.width < 56 || rect.height < 26) return false;
  if (rect.width > vw * 0.95 && rect.height > vh * 0.82) return false;
  if (rect.bottom < 0 || rect.top > vh || rect.right < 0 || rect.left > vw) return false;
  if (rect.top < 4 || rect.top > vh - 12) return false;

  const style = window.getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) {
    return false;
  }
  return true;
}

export function WinterSnowfall() {
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );

  const [enabled, setEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === 'off') return false;
      if (saved === 'on') return true;
    } catch {
      // Ignore storage restrictions
    }
    return !reducedMotion;
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const surfaceCacheRef = useRef<WeakMap<Element, Float32Array>>(new WeakMap());

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  const toggleSnowfall = () => {
    setEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(STORAGE_KEY, next ? 'on' : 'off');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    if (!enabled || reducedMotion || typeof window === 'undefined') {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        ctx?.clearRect(0, 0, canvas.width, canvas.height);
      }
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let vw = window.innerWidth;
    let vh = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resizeCanvas = () => {
      vw = window.innerWidth;
      vh = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(vw * dpr);
      canvas.height = Math.floor(vh * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resizeCanvas();

    const isMobile = vw < 640;
    const isTablet = vw >= 640 && vw < 1024;
    const lowCores =
      typeof navigator !== 'undefined' &&
      typeof navigator.hardwareConcurrency === 'number' &&
      navigator.hardwareConcurrency <= 4;

    const baseCount = isMobile ? 28 : isTablet ? 48 : 80;
    const targetFlakeCount = lowCores ? Math.round(baseCount * 0.7) : baseCount;
    const maxAccumDepth = isMobile ? 5.5 : 8;

    const flakes: Flake[] = Array.from({ length: targetFlakeCount }, () =>
      createFlake(vw, vh, true)
    );
    const displacedFlakes: Flake[] = [];

    let surfaces: SurfaceSnow[] = [];

    const scanSurfaces = () => {
      const selector = [
        'header',
        'nav',
        '.rounded-2xl',
        '.rounded-xl',
        '.rounded-\\[18px\\]',
        '.rounded-\\[20px\\]',
        'button',
      ].join(',');
      const candidates = Array.from(document.querySelectorAll(selector));
      const next: SurfaceSnow[] = [];

      for (const el of candidates) {
        if (el.getAttribute('data-snow-ignore') === 'true') continue;
        const rect = el.getBoundingClientRect();
        if (!isElementVisible(el, rect, vw, vh)) continue;

        // Avoid stacking snow on nested elements whose top edge coincides with a parent card
        if (
          next.some(
            (existing) =>
              Math.abs(existing.top - rect.top) < 6 &&
              rect.left >= existing.left - 4 &&
              rect.right <= existing.left + existing.width + 4
          )
        ) {
          continue;
        }

        const binCount = Math.max(4, Math.ceil(rect.width / BIN_SIZE));
        let bins = surfaceCacheRef.current.get(el);
        if (!bins || bins.length !== binCount) {
          const prev = bins;
          bins = new Float32Array(binCount);
          if (prev) {
            const copyLen = Math.min(prev.length, binCount);
            for (let i = 0; i < copyLen; i++) bins[i] = prev[i];
          }
          surfaceCacheRef.current.set(el, bins);
        }

        const style = window.getComputedStyle(el);
        const rL = Math.min(parseFloat(style.borderTopLeftRadius) || 0, rect.width * 0.25, 18);
        const rR = Math.min(parseFloat(style.borderTopRightRadius) || 0, rect.width * 0.25, 18);

        next.push({
          el,
          left: rect.left,
          top: rect.top,
          width: rect.width,
          radiusLeft: rL,
          radiusRight: rR,
          bins,
          maxDepth: el.tagName === 'BUTTON' ? Math.min(4.5, maxAccumDepth) : maxAccumDepth,
        });

        if (next.length >= MAX_TRACKED_SURFACES) break;
      }

      surfaces = next;
    };

    const syncSurfacePositions = () => {
      for (const s of surfaces) {
        const rect = s.el.getBoundingClientRect();
        s.left = rect.left;
        s.top = rect.top;
        s.width = rect.width;
      }
    };

    scanSurfaces();

    const pointer = {
      x: -9999,
      y: -9999,
      vx: 0,
      vy: 0,
      active: false,
      lastMoveMs: 0,
    };

    const updatePointer = (clientX: number, clientY: number) => {
      const now = performance.now();
      const dt = Math.max(8, now - (pointer.lastMoveMs || now - 16)) / 1000;
      if (pointer.active) {
        pointer.vx = Math.max(-900, Math.min(900, (clientX - pointer.x) / dt));
        pointer.vy = Math.max(-900, Math.min(900, (clientY - pointer.y) / dt));
      }
      pointer.x = clientX;
      pointer.y = clientY;
      pointer.active = true;
      pointer.lastMoveMs = now;
    };

    const onPointerMove = (e: PointerEvent) => updatePointer(e.clientX, e.clientY);
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches[0]) {
        updatePointer(e.touches[0].clientX, e.touches[0].clientY);
      }
    };
    const onPointerLeave = () => {
      pointer.active = false;
      pointer.vx = 0;
      pointer.vy = 0;
    };

    let scanTimer: number | null = null;
    const scheduleScan = () => {
      if (scanTimer !== null) return;
      scanTimer = window.setTimeout(() => {
        scanTimer = null;
        scanSurfaces();
      }, 280);
    };

    const onResize = () => {
      resizeCanvas();
      scheduleScan();
    };
    const onScroll = () => {
      syncSurfacePositions();
      scheduleScan();
    };

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(scheduleScan) : null;
    ro?.observe(document.body);

    const mo =
      typeof MutationObserver !== 'undefined'
        ? new MutationObserver(scheduleScan)
        : null;
    mo?.observe(document.body, { childList: true, subtree: true });

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true, capture: true });

    let rafId = 0;
    let lastTime = performance.now();
    let elapsedTotal = 0;
    let hidden = document.visibilityState !== 'visible';

    const onVisibilityChange = () => {
      hidden = document.visibilityState !== 'visible';
      if (!hidden) {
        lastTime = performance.now();
        scanSurfaces();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const drawFlake = (f: Flake) => {
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      if (f.tint === 'ice') {
        ctx.fillStyle = `rgba(224, 242, 254, ${f.opacity})`;
        ctx.strokeStyle = `rgba(147, 197, 253, ${f.opacity * 0.65})`;
      } else if (f.tint === 'frost') {
        ctx.fillStyle = `rgba(241, 245, 249, ${f.opacity})`;
        ctx.strokeStyle = `rgba(148, 163, 184, ${f.opacity * 0.45})`;
      } else {
        ctx.fillStyle = `rgba(255, 255, 255, ${f.opacity})`;
        ctx.strokeStyle = `rgba(186, 230, 253, ${f.opacity * 0.55})`;
      }
      ctx.lineWidth = 0.7;
      ctx.fill();
      ctx.stroke();
    };

    const brushAccumulatedSnow = () => {
      if (!pointer.active) return;
      const brushRadius = 26;
      const speedMag = Math.hypot(pointer.vx, pointer.vy);
      const strength = Math.min(1, 0.35 + speedMag / 900);

      for (const s of surfaces) {
        if (
          pointer.y < s.top - 20 ||
          pointer.y > s.top + 22 ||
          pointer.x < s.left - brushRadius ||
          pointer.x > s.left + s.width + brushRadius
        ) {
          continue;
        }

        const relX = pointer.x - s.left;
        const startBin = Math.max(0, Math.floor((relX - brushRadius) / BIN_SIZE));
        const endBin = Math.min(s.bins.length - 1, Math.ceil((relX + brushRadius) / BIN_SIZE));

        for (let b = startBin; b <= endBin; b++) {
          const binX = s.left + b * BIN_SIZE + BIN_SIZE * 0.5;
          const dist = Math.abs(binX - pointer.x);
          if (dist > brushRadius || s.bins[b] <= 0.25) continue;

          const falloff = 1 - dist / brushRadius;
          const removed = Math.min(s.bins[b], s.bins[b] * falloff * strength * 0.75 + 0.3);
          s.bins[b] = Math.max(0, s.bins[b] - removed);

          if (displacedFlakes.length < 90 && Math.random() < 0.38 * falloff) {
            displacedFlakes.push({
              x: binX + (Math.random() - 0.5) * 4,
              y: s.top - s.bins[b] * 0.5,
              r: 1.4 + Math.random() * 1.4,
              vy: 45 + Math.random() * 55 + Math.max(0, pointer.vy * 0.15),
              vx: pointer.vx * 0.22 + (Math.random() - 0.5) * 65,
              driftAmp: 6,
              driftFreq: 1.2,
              phase: Math.random() * Math.PI * 2,
              opacity: 0.85,
              tint: 'ice',
              displaced: true,
            });
          }
        }
      }
    };

    const drawSurfaces = () => {
      for (const s of surfaces) {
        const len = s.bins.length;
        if (len < 3) continue;

        // Smooth neighboring bins slightly for organic drifts
        for (let i = 1; i < len - 1; i++) {
          const avg = (s.bins[i - 1] + s.bins[i] * 2 + s.bins[i + 1]) * 0.25;
          s.bins[i] = s.bins[i] * 0.92 + avg * 0.08;
        }

        let hasSnow = false;
        for (let i = 0; i < len; i++) {
          if (s.bins[i] > 0.35) {
            hasSnow = true;
            break;
          }
        }
        if (!hasSnow) continue;

        const startX = s.left + s.radiusLeft * 0.45;
        const endX = s.left + s.width - s.radiusRight * 0.45;
        if (endX <= startX + 8) continue;

        ctx.beginPath();
        ctx.moveTo(startX, s.top + 1);

        for (let i = 0; i < len; i++) {
          const bx = Math.min(endX, Math.max(startX, s.left + (i + 0.5) * BIN_SIZE));
          const edgeFade =
            bx - startX < 10
              ? (bx - startX) / 10
              : endX - bx < 10
                ? (endX - bx) / 10
                : 1;
          const by = s.top - s.bins[i] * Math.max(0, edgeFade);
          if (i === 0) {
            ctx.lineTo(bx, by);
          } else {
            const prevX = Math.min(endX, Math.max(startX, s.left + (i - 0.5) * BIN_SIZE));
            const midX = (prevX + bx) * 0.5;
            const prevFade =
              prevX - startX < 10
                ? (prevX - startX) / 10
                : endX - prevX < 10
                  ? (endX - prevX) / 10
                  : 1;
            const prevY = s.top - s.bins[i - 1] * Math.max(0, prevFade);
            ctx.quadraticCurveTo(prevX, prevY, midX, (prevY + by) * 0.5);
          }
        }

        ctx.lineTo(endX, s.top + 1);
        ctx.closePath();

        ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(147, 197, 253, 0.5)';
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }
    };

    const stepFlake = (f: Flake, dt: number, isDisplaced: boolean) => {
      const prevY = f.y;
      const sway = Math.sin(elapsedTotal * f.driftFreq + f.phase) * f.driftAmp;

      // Cursor wind & repulsion
      if (pointer.active) {
        const dx = f.x - pointer.x;
        const dy = f.y - pointer.y;
        const distSq = dx * dx + dy * dy;
        const repelR = 96;
        if (distSq < repelR * repelR && distSq > 1) {
          const dist = Math.sqrt(distSq);
          const force = (1 - dist / repelR) * 260;
          f.vx += (dx / dist) * force * dt + pointer.vx * 0.08 * dt;
          f.vy += (dy / dist) * force * 0.45 * dt;
        }
      }

      // Apply gravity & air damping
      const baseVy = isDisplaced ? f.vy + 140 * dt : f.vy;
      f.vy = isDisplaced ? baseVy : f.vy * 0.99 + (28 + f.r * 11) * 0.01;
      f.vx *= 0.96;

      f.x += (f.vx + sway * 0.4) * dt;
      f.y += f.vy * dt;

      // Surface collision & accumulation
      if (!isDisplaced && f.vy > 0) {
        for (const s of surfaces) {
          if (f.x < s.left + 4 || f.x > s.left + s.width - 4) continue;
          const binIdx = Math.min(
            s.bins.length - 1,
            Math.max(0, Math.floor((f.x - s.left) / BIN_SIZE))
          );
          const surfaceY = s.top - s.bins[binIdx];
          if (prevY <= surfaceY + 3 && f.y >= surfaceY) {
            if (s.bins[binIdx] < s.maxDepth) {
              const deposit = 0.55 + f.r * 0.18;
              s.bins[binIdx] = Math.min(s.maxDepth, s.bins[binIdx] + deposit);
              if (binIdx > 0) s.bins[binIdx - 1] = Math.min(s.maxDepth, s.bins[binIdx - 1] + deposit * 0.45);
              if (binIdx < s.bins.length - 1) {
                s.bins[binIdx + 1] = Math.min(s.maxDepth, s.bins[binIdx + 1] + deposit * 0.45);
              }
            }
            // Recycle flake to top
            Object.assign(f, createFlake(vw, vh, false));
            return true;
          }
        }
      }

      if (f.x < -20) f.x = vw + 15;
      if (f.x > vw + 20) f.x = -15;

      if (f.y > vh + 15) {
        if (isDisplaced) return false;
        Object.assign(f, createFlake(vw, vh, false));
      }
      return true;
    };

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      if (hidden) return;

      const dt = Math.min(0.05, Math.max(0.004, (now - lastTime) / 1000));
      lastTime = now;
      elapsedTotal += dt;

      if (now - pointer.lastMoveMs > 120) {
        pointer.vx *= 0.85;
        pointer.vy *= 0.85;
      }

      ctx.clearRect(0, 0, vw, vh);

      brushAccumulatedSnow();
      drawSurfaces();

      for (const f of flakes) {
        stepFlake(f, dt, false);
        drawFlake(f);
      }

      for (let i = displacedFlakes.length - 1; i >= 0; i--) {
        const keep = stepFlake(displacedFlakes[i], dt, true);
        if (!keep) {
          displacedFlakes.splice(i, 1);
        } else {
          drawFlake(displacedFlakes[i]);
        }
      }
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      if (scanTimer !== null) window.clearTimeout(scanTimer);
      ro?.disconnect();
      mo?.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onScroll, true);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [enabled, reducedMotion]);

  if (reducedMotion) return null;

  return (
    <>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-40 transition-opacity duration-300 ${
          enabled ? 'opacity-100' : 'opacity-0'
        }`}
      />
      <button
        type="button"
        data-snow-ignore="true"
        onClick={toggleSnowfall}
        aria-label={enabled ? 'Pause Winter Snowfall' : 'Enable Winter Snowfall'}
        title={enabled ? 'Pause Winter Snowfall' : 'Enable Winter Snowfall'}
        className={`fixed bottom-4 left-4 z-50 inline-flex h-9 w-9 items-center justify-center rounded-full border shadow-sm backdrop-blur-md transition-all duration-200 ${
          enabled
            ? 'border-[#BFDBFE] bg-white/90 text-[#2563EB] hover:bg-[#EFF6FF] hover:scale-105'
            : 'border-[#E2E8F0] bg-white/85 text-[#94A3B8] hover:text-[#475569] hover:scale-105'
        }`}
      >
        <Snowflake
          className={`h-4 w-4 transition-transform duration-500 ${
            enabled ? 'rotate-45' : 'rotate-0 opacity-70'
          }`}
        />
      </button>
    </>
  );
}
