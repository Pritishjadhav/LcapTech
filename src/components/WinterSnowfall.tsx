import React, { useEffect, useRef, useState } from 'react';
import { Snowflake } from 'lucide-react';

const STORAGE_KEY = 'lcap_winter_snowfall';
const BIN_SIZE = 7;
const MAX_TRACKED_SURFACES = 24;

interface Flake {
  x: number;
  y: number;
  r: number;
  layer: 0 | 1 | 2; // 0 = far bg, 1 = mid, 2 = foreground crystal
  vy: number;
  vx: number;
  driftAmp: number;
  driftFreq: number;
  phase: number;
  angle: number;
  spin: number;
  opacity: number;
  isCrystal: boolean;
  sparklePhase: number;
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
  const roll = Math.random();
  const layer: 0 | 1 | 2 = roll < 0.36 ? 0 : roll < 0.82 ? 1 : 2;
  const r =
    layer === 0
      ? 1.5 + Math.random() * 1.1
      : layer === 1
        ? 2.6 + Math.random() * 1.8
        : 4.8 + Math.random() * 2.2;
  const vy =
    layer === 0
      ? 22 + Math.random() * 14
      : layer === 1
        ? 38 + Math.random() * 22
        : 52 + Math.random() * 26;
  const isCrystal = layer === 2 || (layer === 1 && Math.random() < 0.22);

  return {
    x: Math.random() * width,
    y: randomY ? Math.random() * height : -14 - Math.random() * 45,
    r,
    layer,
    vy,
    vx: (Math.random() - 0.5) * 12,
    driftAmp: layer === 0 ? 8 + Math.random() * 10 : 14 + Math.random() * 18,
    driftFreq: 0.65 + Math.random() * 0.85,
    phase: Math.random() * Math.PI * 2,
    angle: Math.random() * Math.PI * 2,
    spin: (Math.random() - 0.5) * (isCrystal ? 1.4 : 0.6),
    opacity:
      layer === 0
        ? 0.45 + Math.random() * 0.25
        : layer === 1
          ? 0.75 + Math.random() * 0.22
          : 0.86 + Math.random() * 0.14,
    isCrystal,
    sparklePhase: Math.random() * Math.PI * 2,
  };
}

function isEligibleSurface(el: Element, rect: DOMRect, vw: number, vh: number): boolean {
  const tag = el.tagName;
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'BUTTON') {
    return false;
  }
  if (el.closest('form') && rect.height < 64) return false;
  if (rect.width < 140 || rect.height < 42) return false;
  if (rect.width > vw * 0.96 && rect.height > vh * 0.84) return false;
  if (rect.bottom < 0 || rect.top > vh || rect.right < 0 || rect.left > vw) return false;
  if (rect.top < 2 || rect.top > vh - 16) return false;

  const style = window.getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) {
    return false;
  }
  return true;
}

function seedOrganicMounds(bins: Float32Array, maxDepth: number) {
  const base = maxDepth * 0.36;
  const p1 = Math.random() * Math.PI * 2;
  const p2 = Math.random() * Math.PI * 2;
  for (let i = 0; i < bins.length; i++) {
    const t = i / Math.max(1, bins.length - 1);
    const wave =
      Math.sin(t * Math.PI * 3 + p1) * 0.35 +
      Math.sin(t * Math.PI * 7 + p2) * 0.2 +
      0.55;
    const edgeTaper = Math.min(1, Math.min(i, bins.length - 1 - i) / 3);
    bins[i] = Math.max(0.4, Math.min(maxDepth * 0.72, base * wave * edgeTaper));
  }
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

    const baseCount = isMobile ? 38 : isTablet ? 68 : 110;
    const targetFlakeCount = lowCores ? Math.round(baseCount * 0.72) : baseCount;
    const maxAccumDepth = isMobile ? 6.5 : 9.5;

    const flakes: Flake[] = Array.from({ length: targetFlakeCount }, () =>
      createFlake(vw, vh, true)
    );
    const displacedFlakes: Flake[] = [];
    let surfaces: SurfaceSnow[] = [];

    const scanSurfaces = () => {
      const selector = [
        'header',
        'nav',
        'aside',
        '.rounded-2xl',
        '.rounded-xl',
        '.rounded-\\[18px\\]',
        '.rounded-\\[20px\\]',
      ].join(',');
      const candidates = Array.from(document.querySelectorAll(selector));
      const next: SurfaceSnow[] = [];

      for (const el of candidates) {
        if (el.getAttribute('data-snow-ignore') === 'true') continue;
        const rect = el.getBoundingClientRect();
        if (!isEligibleSurface(el, rect, vw, vh)) continue;

        if (
          next.some(
            (existing) =>
              Math.abs(existing.top - rect.top) < 8 &&
              rect.left >= existing.left - 6 &&
              rect.right <= existing.left + existing.width + 6
          )
        ) {
          continue;
        }

        const binCount = Math.max(6, Math.ceil(rect.width / BIN_SIZE));
        const style = window.getComputedStyle(el);
        const rL = Math.min(parseFloat(style.borderTopLeftRadius) || 0, rect.width * 0.25, 20);
        const rR = Math.min(parseFloat(style.borderTopRightRadius) || 0, rect.width * 0.25, 20);
        const depth = Math.min(maxAccumDepth, Math.max(4.5, rect.height * 0.055));

        let bins = surfaceCacheRef.current.get(el);
        if (!bins || bins.length !== binCount) {
          const prev = bins;
          bins = new Float32Array(binCount);
          if (prev) {
            const copyLen = Math.min(prev.length, binCount);
            for (let i = 0; i < copyLen; i++) bins[i] = prev[i];
          } else {
            seedOrganicMounds(bins, depth);
          }
          surfaceCacheRef.current.set(el, bins);
        }

        next.push({
          el,
          left: rect.left,
          top: rect.top,
          width: rect.width,
          radiusLeft: rL,
          radiusRight: rR,
          bins,
          maxDepth: depth,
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
        pointer.vx = Math.max(-1100, Math.min(1100, (clientX - pointer.x) / dt));
        pointer.vy = Math.max(-1100, Math.min(1100, (clientY - pointer.y) / dt));
      }
      pointer.x = clientX;
      pointer.y = clientY;
      pointer.active = true;
      pointer.lastMoveMs = now;
    };

    const onPointerMove = (e: PointerEvent) => updatePointer(e.clientX, e.clientY);
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches[0]) updatePointer(e.touches[0].clientX, e.touches[0].clientY);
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
    const mo = typeof MutationObserver !== 'undefined' ? new MutationObserver(scheduleScan) : null;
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

    const drawCrystal = (f: Flake, sparkle: number) => {
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.angle);

      const alpha = Math.min(1, f.opacity * (0.85 + sparkle * 0.25));
      ctx.shadowColor = `rgba(96, 165, 250, ${0.42 * alpha})`;
      ctx.shadowBlur = 5;
      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(1, f.r * 0.22);

      const arm = f.r;
      const branchPos = arm * 0.56;
      const branchLen = arm * 0.34;

      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        const cos = Math.cos(a);
        const sin = Math.sin(a);
        ctx.moveTo(0, 0);
        ctx.lineTo(cos * arm, sin * arm);

        const bx = cos * branchPos;
        const by = sin * branchPos;
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(a + 0.55) * branchLen, by + Math.sin(a + 0.55) * branchLen);
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(a - 0.55) * branchLen, by + Math.sin(a - 0.55) * branchLen);
      }
      ctx.stroke();

      // Crisp bright center
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(0.9, f.r * 0.2), 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.fill();
      ctx.restore();
    };

    const drawFlake = (f: Flake) => {
      const sparkle = 0.5 + 0.5 * Math.sin(elapsedTotal * 3.2 + f.sparklePhase);
      if (f.isCrystal) {
        drawCrystal(f, sparkle);
        return;
      }

      ctx.save();
      const alpha = Math.min(1, f.opacity * (0.88 + sparkle * 0.14));
      ctx.shadowColor =
        f.layer === 0
          ? `rgba(148, 163, 184, ${0.28 * alpha})`
          : `rgba(100, 149, 237, ${0.38 * alpha})`;
      ctx.shadowBlur = f.layer === 0 ? 3 : 5;

      const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r);
      grad.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
      grad.addColorStop(0.6, `rgba(248, 250, 252, ${alpha * 0.92})`);
      grad.addColorStop(1, `rgba(224, 242, 254, 0)`);

      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.restore();
    };

    const brushAccumulatedSnow = () => {
      if (!pointer.active) return;
      const brushRadius = 30;
      const speedMag = Math.hypot(pointer.vx, pointer.vy);
      const strength = Math.min(1, 0.4 + speedMag / 800);

      for (const s of surfaces) {
        if (
          pointer.y < s.top - 22 ||
          pointer.y > s.top + 24 ||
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
          const removed = Math.min(s.bins[b], s.bins[b] * falloff * strength * 0.8 + 0.35);
          s.bins[b] = Math.max(0, s.bins[b] - removed);

          if (displacedFlakes.length < 110 && Math.random() < 0.45 * falloff) {
            displacedFlakes.push({
              x: binX + (Math.random() - 0.5) * 5,
              y: s.top - s.bins[b] * 0.5,
              r: 1.8 + Math.random() * 2.0,
              layer: 1,
              vy: 42 + Math.random() * 65 + Math.max(0, pointer.vy * 0.16),
              vx: pointer.vx * 0.25 + (Math.random() - 0.5) * 85,
              driftAmp: 7,
              driftFreq: 1.3,
              phase: Math.random() * Math.PI * 2,
              angle: Math.random() * Math.PI * 2,
              spin: (Math.random() - 0.5) * 3.5,
              opacity: 0.9,
              isCrystal: Math.random() < 0.25,
              sparklePhase: Math.random() * Math.PI * 2,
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

        for (let i = 1; i < len - 1; i++) {
          const avg = (s.bins[i - 1] + s.bins[i] * 2 + s.bins[i + 1]) * 0.25;
          s.bins[i] = s.bins[i] * 0.93 + avg * 0.07;
        }

        let peak = 0;
        for (let i = 0; i < len; i++) {
          if (s.bins[i] > peak) peak = s.bins[i];
        }
        if (peak <= 0.35) continue;

        const startX = s.left + s.radiusLeft * 0.42;
        const endX = s.left + s.width - s.radiusRight * 0.42;
        if (endX <= startX + 10) continue;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(startX, s.top + 1.5);

        for (let i = 0; i < len; i++) {
          const bx = Math.min(endX, Math.max(startX, s.left + (i + 0.5) * BIN_SIZE));
          const edgeFade =
            bx - startX < 12
              ? (bx - startX) / 12
              : endX - bx < 12
                ? (endX - bx) / 12
                : 1;
          const by = s.top - s.bins[i] * Math.max(0, edgeFade);
          if (i === 0) {
            ctx.lineTo(bx, by);
          } else {
            const prevX = Math.min(endX, Math.max(startX, s.left + (i - 0.5) * BIN_SIZE));
            const midX = (prevX + bx) * 0.5;
            const prevFade =
              prevX - startX < 12
                ? (prevX - startX) / 12
                : endX - prevX < 12
                  ? (endX - prevX) / 12
                  : 1;
            const prevY = s.top - s.bins[i - 1] * Math.max(0, prevFade);
            ctx.quadraticCurveTo(prevX, prevY, midX, (prevY + by) * 0.5);
          }
        }

        ctx.lineTo(endX, s.top + 1.5);
        ctx.closePath();

        // Soft icy-blue ambient drop shadow so white snow mounds pop off white cards
        ctx.shadowColor = 'rgba(148, 163, 184, 0.38)';
        ctx.shadowBlur = 5;
        ctx.shadowOffsetY = 2;

        const snowGrad = ctx.createLinearGradient(0, s.top - peak, 0, s.top + 2);
        snowGrad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
        snowGrad.addColorStop(0.65, 'rgba(248, 250, 252, 0.95)');
        snowGrad.addColorStop(1, 'rgba(224, 242, 254, 0.9)');

        ctx.fillStyle = snowGrad;
        ctx.fill();
        ctx.restore();
      }
    };

    const stepFlake = (f: Flake, dt: number, isDisplaced: boolean) => {
      const prevY = f.y;
      const sway = Math.sin(elapsedTotal * f.driftFreq + f.phase) * f.driftAmp;

      if (pointer.active) {
        const dx = f.x - pointer.x;
        const dy = f.y - pointer.y;
        const distSq = dx * dx + dy * dy;
        const repelR = f.layer === 2 ? 125 : 105;
        if (distSq < repelR * repelR && distSq > 1) {
          const dist = Math.sqrt(distSq);
          const force = (1 - dist / repelR) * 320;
          f.vx += (dx / dist) * force * dt + pointer.vx * 0.1 * dt;
          f.vy += (dy / dist) * force * 0.5 * dt;
        }
      }

      if (isDisplaced) {
        f.vy += 165 * dt;
      } else {
        const targetVy =
          f.layer === 0 ? 26 : f.layer === 1 ? 42 : 56;
        f.vy = f.vy * 0.985 + targetVy * 0.015;
      }
      f.vx *= 0.955;

      f.x += (f.vx + sway * 0.42) * dt;
      f.y += f.vy * dt;
      f.angle += f.spin * dt;

      if (!isDisplaced && f.vy > 0 && f.layer >= 1) {
        for (const s of surfaces) {
          if (f.x < s.left + 6 || f.x > s.left + s.width - 6) continue;
          const binIdx = Math.min(
            s.bins.length - 1,
            Math.max(0, Math.floor((f.x - s.left) / BIN_SIZE))
          );
          const surfaceY = s.top - s.bins[binIdx];
          if (prevY <= surfaceY + 4 && f.y >= surfaceY) {
            if (s.bins[binIdx] < s.maxDepth) {
              const deposit = 0.45 + f.r * 0.16;
              s.bins[binIdx] = Math.min(s.maxDepth, s.bins[binIdx] + deposit);
              if (binIdx > 0) {
                s.bins[binIdx - 1] = Math.min(s.maxDepth, s.bins[binIdx - 1] + deposit * 0.5);
              }
              if (binIdx < s.bins.length - 1) {
                s.bins[binIdx + 1] = Math.min(s.maxDepth, s.bins[binIdx + 1] + deposit * 0.5);
              }
            }
            Object.assign(f, createFlake(vw, vh, false));
            return true;
          }
        }
      }

      if (f.x < -25) f.x = vw + 20;
      if (f.x > vw + 25) f.x = -20;

      if (f.y > vh + 20) {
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
        pointer.vx *= 0.84;
        pointer.vy *= 0.84;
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
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-30 transition-opacity duration-500 ${
          enabled ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          background:
            'linear-gradient(180deg, rgba(224,242,254,0.16) 0%, rgba(240,249,255,0.06) 40%, rgba(255,255,255,0) 100%)',
        }}
      />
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
            ? 'border-[#BFDBFE] bg-white/95 text-[#2563EB] hover:bg-[#EFF6FF] hover:scale-105'
            : 'border-[#E2E8F0] bg-white/85 text-[#94A3B8] hover:text-[#475569] hover:scale-105'
        }`}
      >
        <Snowflake
          className={`h-4 w-4 transition-opacity duration-300 ${
            enabled ? 'animate-[spin_10s_linear_infinite]' : 'opacity-70'
          }`}
        />
      </button>
    </>
  );
}
