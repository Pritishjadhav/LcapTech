import React, { useEffect, useRef, useState } from 'react';

const STORAGE_KEY = 'lcap_winter_snowfall';
const BIN_SIZE = 6;
const MAX_TRACKED_SURFACES = 28;
const SPRITE_VARIANTS = 8;

interface Flake {
  x: number;
  y: number;
  size: number; // diameter in CSS px (3..12)
  layer: 0 | 1 | 2; // 0 = small (3-5px), 1 = medium (6-8px), 2 = large (9-12px)
  spriteIdx: number;
  vy: number;
  vx: number;
  driftAmp: number;
  driftFreq: number;
  phase: number;
  angle: number;
  spin: number;
  opacity: number;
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

interface SnowSprite {
  canvas: HTMLCanvasElement;
  logicalSize: number;
}

/**
 * Pre-renders soft, round natural snow particles with:
 * - Snow colour: #FFFFFF
 * - Snow outline: #94A3B8
 * - Snow shadow: rgba(71, 85, 105, 0.35)
 * Baking into offscreen sprites keeps 240+ particles at a smooth 60 FPS.
 */
function buildSnowSprites(dpr: number): SnowSprite[] {
  const sprites: SnowSprite[] = [];

  for (let i = 0; i < SPRITE_VARIANTS; i++) {
    const pad = 6;
    const baseRadius = 10;
    const logicalSize = (baseRadius + pad) * 2;
    const c = document.createElement('canvas');
    c.width = Math.ceil(logicalSize * dpr);
    c.height = Math.ceil(logicalSize * dpr);
    const sctx = c.getContext('2d');
    if (!sctx) {
      sprites.push({ canvas: c, logicalSize });
      continue;
    }

    sctx.scale(dpr, dpr);
    const cx = logicalSize / 2;
    const cy = logicalSize / 2;
    // Slight natural roundness variation (0.94..1.0) without flower shapes
    const rx = baseRadius;
    const ry = baseRadius * (0.92 + (i % 4) * 0.025);

    sctx.save();
    sctx.shadowColor = 'rgba(71, 85, 105, 0.35)';
    sctx.shadowBlur = 3;
    sctx.shadowOffsetX = 0;
    sctx.shadowOffsetY = 1.5;

    const grad = sctx.createRadialGradient(
      cx - rx * 0.22,
      cy - ry * 0.22,
      rx * 0.1,
      cx,
      cy,
      rx
    );
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.78, '#FFFFFF');
    grad.addColorStop(1, '#F1F5F9');

    sctx.beginPath();
    sctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    sctx.fillStyle = grad;
    sctx.fill();
    sctx.restore();

    // Crisp #94A3B8 snow outline for clear visibility on pure white cards
    sctx.save();
    sctx.beginPath();
    sctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    sctx.strokeStyle = '#94A3B8';
    sctx.lineWidth = 0.85;
    sctx.stroke();
    sctx.restore();

    sprites.push({ canvas: c, logicalSize });
  }

  return sprites;
}

function createFlake(width: number, height: number, randomY: boolean): Flake {
  const roll = Math.random();
  const layer: 0 | 1 | 2 = roll < 0.38 ? 0 : roll < 0.82 ? 1 : 2;

  // Small: 3-5px, Medium: 6-8px, Large: 9-12px
  const size =
    layer === 0
      ? 3.0 + Math.random() * 2.0 // 3 - 5px
      : layer === 1
        ? 6.0 + Math.random() * 2.0 // 6 - 8px
        : 9.0 + Math.random() * 3.0; // 9 - 12px

  const vy =
    layer === 0
      ? 30 + Math.random() * 18
      : layer === 1
        ? 48 + Math.random() * 24
        : 70 + Math.random() * 30;

  // Particle opacity: 0.9 - 1.0
  const opacity = 0.9 + Math.random() * 0.1;

  return {
    x: Math.random() * width,
    y: randomY ? Math.random() * height : -12 - Math.random() * 40,
    size,
    layer,
    spriteIdx: Math.floor(Math.random() * SPRITE_VARIANTS),
    vy,
    vx: (Math.random() - 0.5) * 14,
    driftAmp: layer === 0 ? 10 + Math.random() * 12 : 16 + Math.random() * 20,
    driftFreq: 0.55 + Math.random() * 0.8,
    phase: Math.random() * Math.PI * 2,
    angle: Math.random() * Math.PI * 2,
    spin: (Math.random() - 0.5) * 0.7,
    opacity,
  };
}

function isEligibleSurface(el: Element, rect: DOMRect, vw: number, vh: number): boolean {
  const tag = el.tagName;
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'BUTTON') {
    return false;
  }
  if (el.closest('button') || el.closest('a.btn') || el.getAttribute('role') === 'button') {
    return false;
  }
  if (el.closest('form') && rect.height < 64) return false;
  if (rect.width < 130 || rect.height < 42) return false;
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
  // Seed visible 8-12px fluffy snow mounds that can accumulate up to 18px
  const base = Math.max(8.0, maxDepth * 0.65);
  const p1 = Math.random() * Math.PI * 2;
  const p2 = Math.random() * Math.PI * 2;
  for (let i = 0; i < bins.length; i++) {
    const t = i / Math.max(1, bins.length - 1);
    const wave =
      0.74 +
      Math.sin(t * Math.PI * 3 + p1) * 0.2 +
      Math.sin(t * Math.PI * 7 + p2) * 0.14;
    const edgeTaper = Math.min(1, Math.min(i, bins.length - 1 - i) / 3.5);
    bins[i] = Math.max(1.0, Math.min(maxDepth * 0.85, base * wave * edgeTaper));
  }
}

export function WinterSnowfall() {
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const surfaceCacheRef = useRef<WeakMap<Element, Float32Array>>(new WeakMap());

  useEffect(() => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage restrictions
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  useEffect(() => {
    if (reducedMotion || typeof window === 'undefined') {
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
    let sprites = buildSnowSprites(dpr);

    const resizeCanvas = () => {
      vw = window.innerWidth;
      vh = window.innerHeight;
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      if (nextDpr !== dpr) {
        dpr = nextDpr;
        sprites = buildSnowSprites(dpr);
      }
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

    const baseCount = isMobile ? 100 : isTablet ? 160 : 240;
    const targetFlakeCount = lowCores ? Math.round(baseCount * 0.82) : baseCount;
    const maxAccumDepth = isMobile ? 12.0 : 18.0;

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
        '[data-snow-surface="true"]',
        '.rounded-3xl',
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

        const binCount = Math.max(8, Math.ceil(rect.width / BIN_SIZE));
        const style = window.getComputedStyle(el);
        const rL = Math.min(parseFloat(style.borderTopLeftRadius) || 0, rect.width * 0.25, 22);
        const rR = Math.min(parseFloat(style.borderTopRightRadius) || 0, rect.width * 0.25, 22);
        const depth = Math.min(maxAccumDepth, Math.max(6.5, rect.height * 0.065));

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

    const updatePointer = (clientX: number, clientY: number, isStart = false) => {
      const now = performance.now();
      const dt = Math.max(8, now - (pointer.lastMoveMs || now - 16)) / 1000;
      if (pointer.active && !isStart) {
        const instVx = Math.max(-1400, Math.min(1400, (clientX - pointer.x) / dt));
        const instVy = Math.max(-1400, Math.min(1400, (clientY - pointer.y) / dt));
        pointer.vx = pointer.vx * 0.35 + instVx * 0.65;
        pointer.vy = pointer.vy * 0.35 + instVy * 0.65;
      } else if (isStart) {
        pointer.vx = 0;
        pointer.vy = 0;
      }
      pointer.x = clientX;
      pointer.y = clientY;
      pointer.active = true;
      pointer.lastMoveMs = now;
    };

    const onPointerMove = (e: PointerEvent) => updatePointer(e.clientX, e.clientY);
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches[0]) updatePointer(e.touches[0].clientX, e.touches[0].clientY, true);
    };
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
      }, 260);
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
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onPointerLeave, { passive: true });
    window.addEventListener('touchcancel', onPointerLeave, { passive: true });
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
      const sprite = sprites[f.spriteIdx];
      if (!sprite) return;
      // Scale 20px base snow diameter in sprite to target flake size (2..8px)
      const drawDim = (f.size / 19) * sprite.logicalSize;
      const half = drawDim * 0.5;

      ctx.save();
      ctx.globalAlpha = f.opacity;
      ctx.translate(f.x, f.y);
      ctx.rotate(f.angle);
      ctx.drawImage(sprite.canvas, -half, -half, drawDim, drawDim);
      ctx.restore();
    };

    const brushAccumulatedSnow = () => {
      if (!pointer.active) return;
      const speedMag = Math.hypot(pointer.vx, pointer.vy);
      if (speedMag < 10) return;

      const brushRadius = 30;
      const strength = Math.min(1, 0.35 + speedMag / 750);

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
          if (dist > brushRadius || s.bins[b] <= 0.3) continue;

          const falloff = 1 - dist / brushRadius;
          const removed = Math.min(s.bins[b], s.bins[b] * falloff * strength * 0.72 + 0.35);
          s.bins[b] = Math.max(0, s.bins[b] - removed);

          // Spawn small snow particles moving in the cursor's direction, then falling under gravity
          const spawnCount = falloff > 0.55 ? 2 : 1;
          for (let k = 0; k < spawnCount; k++) {
            if (displacedFlakes.length < 160 && Math.random() < 0.65 * falloff) {
              displacedFlakes.push({
                x: binX + (Math.random() - 0.5) * 6,
                y: s.top - s.bins[b] * 0.5 + (Math.random() - 0.5) * 2,
                size: 2.6 + Math.random() * 3.0,
                layer: 1,
                spriteIdx: Math.floor(Math.random() * SPRITE_VARIANTS),
                vy: pointer.vy * 0.38 + 20 + Math.random() * 35,
                vx: pointer.vx * 0.45 + (Math.random() - 0.5) * 28,
                driftAmp: 8,
                driftFreq: 1.2,
                phase: Math.random() * Math.PI * 2,
                angle: Math.random() * Math.PI * 2,
                spin: (Math.random() - 0.5) * 2.5,
                opacity: 0.9 + Math.random() * 0.1,
                displaced: true,
              });
            }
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
          s.bins[i] = s.bins[i] * 0.94 + avg * 0.06;
        }

        let peak = 0;
        for (let i = 0; i < len; i++) {
          if (s.bins[i] > peak) peak = s.bins[i];
        }
        if (peak <= 0.4) continue;

        const startX = s.left + s.radiusLeft * 0.38;
        const endX = s.left + s.width - s.radiusRight * 0.38;
        if (endX <= startX + 10) continue;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(startX, s.top + 2);

        for (let i = 0; i < len; i++) {
          const bx = Math.min(endX, Math.max(startX, s.left + (i + 0.5) * BIN_SIZE));
          const edgeFade =
            bx - startX < 14
              ? (bx - startX) / 14
              : endX - bx < 14
                ? (endX - bx) / 14
                : 1;
          const by = s.top - s.bins[i] * Math.max(0, edgeFade);
          if (i === 0) {
            ctx.lineTo(bx, by);
          } else {
            const prevX = Math.min(endX, Math.max(startX, s.left + (i - 0.5) * BIN_SIZE));
            const midX = (prevX + bx) * 0.5;
            const prevFade =
              prevX - startX < 14
                ? (prevX - startX) / 14
                : endX - prevX < 14
                  ? (endX - prevX) / 14
                  : 1;
            const prevY = s.top - s.bins[i - 1] * Math.max(0, prevFade);
            ctx.quadraticCurveTo(prevX, prevY, midX, (prevY + by) * 0.5);
          }
        }

        ctx.lineTo(endX, s.top + 2);
        ctx.closePath();

        // Visible soft shadow so fluffy white snow stands out clearly on white cards
        ctx.shadowColor = 'rgba(71, 85, 105, 0.35)';
        ctx.shadowBlur = 5.5;
        ctx.shadowOffsetY = 2.5;

        const snowGrad = ctx.createLinearGradient(0, s.top - peak, 0, s.top + 2);
        snowGrad.addColorStop(0, '#FFFFFF');
        snowGrad.addColorStop(0.65, '#F8FAFC');
        snowGrad.addColorStop(1, '#E2E8F0');

        ctx.fillStyle = snowGrad;
        ctx.fill();

        // Crisp #94A3B8 snow-crust outline for natural rooftop definition
        ctx.shadowColor = 'transparent';
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 0.9;
        ctx.stroke();

        ctx.restore();
      }
    };

    const stepFlake = (f: Flake, dt: number, isDisplaced: boolean) => {
      const prevY = f.y;
      const gentleWind = Math.sin(elapsedTotal * 0.28) * 10;
      const sway = Math.sin(elapsedTotal * f.driftFreq + f.phase) * f.driftAmp;

      // Direction-based cursor/finger wind physics (radius 90-120px)
      if (pointer.active) {
        const pointerSpeed = Math.hypot(pointer.vx, pointer.vy);
        if (pointerSpeed > 8) {
          const dx = f.x - pointer.x;
          const dy = f.y - pointer.y;
          const distSq = dx * dx + dy * dy;
          const interactR = f.layer === 2 ? 120 : f.layer === 1 ? 105 : 90;
          if (distSq < interactR * interactR) {
            const dist = Math.sqrt(distSq);
            const falloff = Math.pow(1 - dist / interactR, 1.25);
            const accel = falloff * 2.6 * dt;
            f.vx += pointer.vx * accel;
            f.vy += pointer.vy * accel;
          }
        }
      }

      // Clamp extreme velocities for smooth, natural motion
      f.vx = Math.max(-620, Math.min(620, f.vx));
      f.vy = Math.max(-460, Math.min(620, f.vy));

      if (isDisplaced) {
        f.vy += 210 * dt;
      } else {
        const targetVy = f.layer === 0 ? 30 : f.layer === 1 ? 48 : 66;
        // Gravity gradually restores natural downward fall after upward/downward cursor impulses
        f.vy += (targetVy - f.vy) * Math.min(1, 2.8 * dt);
      }
      f.vx *= Math.pow(0.18, dt);

      f.x += (f.vx + sway * 0.45 + gentleWind * 0.35) * dt;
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
              const deposit = 0.45 + f.size * 0.1;
              s.bins[binIdx] = Math.min(s.maxDepth, s.bins[binIdx] + deposit);
              if (binIdx > 0) {
                s.bins[binIdx - 1] = Math.min(s.maxDepth, s.bins[binIdx - 1] + deposit * 0.52);
              }
              if (binIdx < s.bins.length - 1) {
                s.bins[binIdx + 1] = Math.min(s.maxDepth, s.bins[binIdx + 1] + deposit * 0.52);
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
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onPointerLeave);
      window.removeEventListener('touchcancel', onPointerLeave);
      window.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onScroll, true);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [reducedMotion]);

  if (reducedMotion) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{ width: '100%', height: '100%', mixBlendMode: 'normal' }}
      className="pointer-events-none fixed inset-0 z-40 h-full w-full opacity-100"
    />
  );
}
