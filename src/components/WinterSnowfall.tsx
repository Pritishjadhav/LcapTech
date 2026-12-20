import React, { useEffect, useRef, useState } from 'react';
import { useTheme } from '../context/ThemeContext';

const STORAGE_KEY = 'lcap_winter_snowfall';
const BIN_SIZE = 6;
const MAX_TRACKED_SURFACES = 28;
const SPRITE_VARIANTS = 8;

interface Flake {
  x: number;
  y: number;
  size: number; // diameter in CSS px (1..4)
  layer: 0 | 1 | 2; // 0 = 75% small (1-2px), 1 = 20% medium (2-3px), 2 = 5% larger (3-4px)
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

interface SurfaceState {
  bins: Float32Array;
  target: Float32Array;
  delay: Float32Array;
  cooldown: Float32Array;
}

interface SurfaceSnow extends SurfaceState {
  el: Element;
  isPriority: boolean;
  left: number;
  top: number;
  width: number;
  radiusLeft: number;
  radiusRight: number;
  maxDepth: number;
}

interface SnowSprite {
  canvas: HTMLCanvasElement;
  logicalSize: number;
}

/**
 * Pre-renders subtle, soft snow particles in soft white & icy-blue tones
 * with a gentle contrast edge so tiny 1-4px flakes remain comfortable to view
 * on both light and dark backgrounds without bright glare.
 */
function buildSnowSprites(dpr: number, darkMode: boolean): SnowSprite[] {
  const sprites: SnowSprite[] = [];

  for (let i = 0; i < SPRITE_VARIANTS; i++) {
    const pad = 4;
    const baseRadius = 8;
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
    const rx = baseRadius;
    const ry = baseRadius * (0.93 + (i % 4) * 0.02);

    sctx.save();
    sctx.shadowColor = darkMode
      ? 'rgba(186, 230, 253, 0.34)'
      : 'rgba(100, 116, 139, 0.24)';
    sctx.shadowBlur = i % 2 === 0 ? 2.2 : 1.4;
    sctx.shadowOffsetX = 0;
    sctx.shadowOffsetY = darkMode ? 0.3 : 0.8;

    const grad = sctx.createRadialGradient(cx, cy, 0, cx, cy, rx);
    grad.addColorStop(0, darkMode ? 'rgba(255, 255, 255, 1)' : 'rgba(255, 255, 255, 0.96)');
    grad.addColorStop(0.55, darkMode ? 'rgba(241, 245, 249, 0.92)' : 'rgba(239, 246, 255, 0.88)');
    grad.addColorStop(0.85, darkMode ? 'rgba(186, 230, 253, 0.55)' : 'rgba(219, 234, 254, 0.65)');
    grad.addColorStop(1, 'rgba(191, 219, 254, 0)');

    sctx.beginPath();
    sctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    sctx.fillStyle = grad;
    sctx.fill();
    sctx.restore();

    sprites.push({ canvas: c, logicalSize });
  }

  return sprites;
}

function createFlake(width: number, height: number, randomY: boolean): Flake {
  const roll = Math.random();
  // 75% small (1-2px), 20% medium (2-3px), 5% larger (3-4px), max 4px
  const layer: 0 | 1 | 2 = roll < 0.75 ? 0 : roll < 0.95 ? 1 : 2;

  const size =
    layer === 0
      ? 1.1 + Math.random() * 0.9 // 1.1 - 2.0px
      : layer === 1
        ? 2.0 + Math.random() * 1.0 // 2.0 - 3.0px
        : 3.0 + Math.random() * 1.0; // 3.0 - 4.0px

  // Slightly livelier natural downward falling speeds
  const vy =
    layer === 0
      ? 24 + Math.random() * 12
      : layer === 1
        ? 34 + Math.random() * 14
        : 46 + Math.random() * 16;

  // Variable opacity (0.42 - 0.84) for clear yet comfortable visibility on light & dark backgrounds
  const opacity =
    layer === 0
      ? 0.42 + Math.random() * 0.2
      : layer === 1
        ? 0.54 + Math.random() * 0.22
        : 0.66 + Math.random() * 0.18;

  return {
    x: Math.random() * width,
    y: randomY ? Math.random() * height : -8 - Math.random() * 30,
    size,
    layer,
    spriteIdx: Math.floor(Math.random() * SPRITE_VARIANTS),
    vy,
    vx: (Math.random() - 0.5) * 6,
    driftAmp: layer === 0 ? 6 + Math.random() * 6 : 9 + Math.random() * 10,
    driftFreq: 0.42 + Math.random() * 0.55,
    phase: Math.random() * Math.PI * 2,
    angle: Math.random() * Math.PI * 2,
    spin: (Math.random() - 0.5) * 0.25,
    opacity,
  };
}

function isEligibleSurface(el: Element, rect: DOMRect, vw: number, vh: number): boolean {
  const isPriority = el.getAttribute('data-snow-surface') === 'true';
  const tag = el.tagName;
  if (!isPriority) {
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'BUTTON') {
      return false;
    }
    if (el.closest('button') || el.closest('a.btn') || el.getAttribute('role') === 'button') {
      return false;
    }
    if (el.closest('form') && rect.height < 64) return false;
    if (rect.width < 130 || rect.height < 42) return false;
  } else {
    if (rect.width < 85 || rect.height < 34) return false;
  }
  if (rect.width > vw * 0.96 && rect.height > vh * 0.84) return false;
  if (rect.bottom < 0 || rect.top > vh || rect.right < 0 || rect.left > vw) return false;
  if (rect.top < 2 || rect.top > vh - 16) return false;

  const style = window.getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) {
    return false;
  }
  return true;
}

function createSurfaceState(binCount: number, maxDepth: number): SurfaceState {
  const bins = new Float32Array(binCount); // Always start at 0 — never pre-fill a white line
  const target = new Float32Array(binCount);
  const delay = new Float32Array(binCount);
  const cooldown = new Float32Array(binCount);

  const p1 = Math.random() * Math.PI * 2;
  const p2 = Math.random() * Math.PI * 2;
  const p3 = Math.random() * Math.PI * 2;

  for (let i = 0; i < binCount; i++) {
    const t = i / Math.max(1, binCount - 1);
    const wave =
      0.74 +
      Math.sin(t * Math.PI * 3 + p1) * 0.18 +
      Math.sin(t * Math.PI * 7 + p2) * 0.12;
    const edgeTaper = Math.min(1, Math.min(i, binCount - 1 - i) / 3.5);
    target[i] = Math.max(0.6, Math.min(maxDepth, maxDepth * 0.88 * wave * edgeTaper));

    // Clustered organic delays (0..4.5s) so 0-3s shows scattered particles,
    // 3-7s thin patches, 7-12s merging layers, and 12-20s full snow cover.
    const cluster = 0.5 + 0.5 * Math.sin(t * Math.PI * 5 + p3);
    delay[i] = cluster * 2.8 + Math.random() * 1.9;
  }

  return { bins, target, delay, cooldown };
}

export function WinterSnowfall() {
  const { isDark } = useTheme();
  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;

  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const surfaceCacheRef = useRef<WeakMap<Element, SurfaceState>>(new WeakMap());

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
    let lightSprites = buildSnowSprites(dpr, false);
    let darkSprites = buildSnowSprites(dpr, true);

    const resizeCanvas = () => {
      vw = window.innerWidth;
      vh = window.innerHeight;
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      if (nextDpr !== dpr) {
        dpr = nextDpr;
        lightSprites = buildSnowSprites(dpr, false);
        darkSprites = buildSnowSprites(dpr, true);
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

    const baseCount = isMobile ? 110 : isTablet ? 185 : 280;
    const targetFlakeCount = lowCores ? Math.round(baseCount * 0.82) : baseCount;
    const maxAccumDepth = isMobile ? 4.5 : 6.0;

    const flakes: Flake[] = Array.from({ length: targetFlakeCount }, () =>
      createFlake(vw, vh, true)
    );
    const displacedFlakes: Flake[] = [];
    let surfaces: SurfaceSnow[] = [];

    const scanSurfaces = () => {
      const priorityEls = Array.from(document.querySelectorAll('[data-snow-surface="true"]'));
      const generalSelector = [
        'header',
        'nav',
        'aside',
        '.rounded-3xl',
        '.rounded-2xl',
        '.rounded-xl',
        '.rounded-\\[18px\\]',
        '.rounded-\\[20px\\]',
      ].join(',');
      const generalEls = Array.from(document.querySelectorAll(generalSelector));
      const candidates = [...priorityEls, ...generalEls];
      const seen = new Set<Element>();
      const next: SurfaceSnow[] = [];

      for (const el of candidates) {
        if (seen.has(el)) continue;
        seen.add(el);
        if (el.getAttribute('data-snow-ignore') === 'true') continue;
        const rect = el.getBoundingClientRect();
        if (!isEligibleSurface(el, rect, vw, vh)) continue;

        const isPriority = el.getAttribute('data-snow-surface') === 'true';
        if (
          !isPriority &&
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
        const depth = isPriority
          ? isMobile
            ? 4.8
            : 5.8
          : Math.min(maxAccumDepth, Math.max(3.8, rect.height * 0.035));

        let state = surfaceCacheRef.current.get(el);
        if (!state || state.bins.length !== binCount) {
          const prev = state;
          state = createSurfaceState(binCount, depth);
          if (prev) {
            const copyLen = Math.min(prev.bins.length, binCount);
            for (let i = 0; i < copyLen; i++) {
              state.bins[i] = prev.bins[i];
              state.delay[i] = prev.delay[i];
              state.cooldown[i] = prev.cooldown[i];
            }
          }
          surfaceCacheRef.current.set(el, state);
        }

        next.push({
          el,
          isPriority,
          left: rect.left,
          top: rect.top,
          width: rect.width,
          radiusLeft: rL,
          radiusRight: rR,
          bins: state.bins,
          target: state.target,
          delay: state.delay,
          cooldown: state.cooldown,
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
      const dt = Math.max(6, now - (pointer.lastMoveMs || now - 16)) / 1000;
      if (pointer.active && !isStart) {
        const instVx = Math.max(-1600, Math.min(1600, (clientX - pointer.x) / dt));
        const instVy = Math.max(-1600, Math.min(1600, (clientY - pointer.y) / dt));
        pointer.vx = pointer.vx * 0.2 + instVx * 0.8;
        pointer.vy = pointer.vy * 0.2 + instVy * 0.8;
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
      const darkMode = isDarkRef.current;
      const sprite = (darkMode ? darkSprites : lightSprites)[f.spriteIdx];
      if (!sprite) return;
      const drawDim = (f.size / 19) * sprite.logicalSize;
      const half = drawDim * 0.5;

      ctx.save();
      ctx.globalAlpha = darkMode ? Math.min(0.9, f.opacity * 1.12) : f.opacity;
      ctx.translate(f.x, f.y);
      ctx.rotate(f.angle);
      ctx.drawImage(sprite.canvas, -half, -half, drawDim, drawDim);
      ctx.restore();
    };

    const brushAccumulatedSnow = (dt: number) => {
      if (!pointer.active) return;
      const speedMag = Math.hypot(pointer.vx, pointer.vy);
      const isHoveringWind = speedMag < 10;
      const brushRadius = isHoveringWind ? 42 : 55;
      const strength = isHoveringWind ? Math.min(0.45, dt * 3.2) : Math.min(1, 0.45 + speedMag / 680);

      for (const s of surfaces) {
        if (
          pointer.y < s.top - 58 ||
          pointer.y > s.top + 42 ||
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
          if (dist > brushRadius) continue;

          // Keep cleared/affected bins on cooldown while cursor is near so snow does not immediately return
          const falloff = 1 - dist / brushRadius;
          s.cooldown[b] = Math.max(s.cooldown[b], 0.55 + falloff * 0.75);
          if (s.bins[b] <= 0.12) {
            s.bins[b] = 0;
            continue;
          }

          const removed = isHoveringWind
            ? Math.min(s.bins[b], s.bins[b] * falloff * strength * 0.55)
            : Math.min(s.bins[b], s.bins[b] * falloff * strength * 0.82 + 0.38);
          if (removed <= 0.03) continue;
          const nextDepth = s.bins[b] - removed;
          s.bins[b] = nextDepth < 0.12 ? 0 : nextDepth;
          if (s.bins[b] === 0) {
            // Reset staggered regrowth delay so cleared area regrows naturally from scattered specks
            s.delay[b] = 0.7 + Math.random() * 2.4;
          }

          // Break accumulated snow into particles blown sideways/upward by cursor fan wind
          const spawnChance = isHoveringWind ? 0.28 * falloff : 0.72 * falloff;
          const spawnCount = !isHoveringWind && falloff > 0.5 ? 2 : 1;
          const outwardDir = binX >= pointer.x ? 1 : -1;
          for (let k = 0; k < spawnCount; k++) {
            if (displacedFlakes.length < 180 && Math.random() < spawnChance) {
              displacedFlakes.push({
                x: binX + (Math.random() - 0.5) * 6,
                y: s.top - s.bins[b] * 0.55 + (Math.random() - 0.5) * 2,
                size: 1.4 + Math.random() * 1.8,
                layer: 1,
                spriteIdx: Math.floor(Math.random() * SPRITE_VARIANTS),
                vy: isHoveringWind
                  ? -22 - Math.random() * 24
                  : pointer.vy * 0.45 - 24 - Math.random() * 32,
                vx: isHoveringWind
                  ? outwardDir * (35 + Math.random() * 45)
                  : pointer.vx * 0.62 + outwardDir * (30 + Math.random() * 35),
                driftAmp: 6,
                driftFreq: 1.0,
                phase: Math.random() * Math.PI * 2,
                angle: Math.random() * Math.PI * 2,
                spin: (Math.random() - 0.5) * 0.6,
                opacity: 0.6 + Math.random() * 0.25,
                displaced: true,
              });
            }
          }
        }
      }
    };

    const stepSurfaceAccumulation = (dt: number) => {
      for (const s of surfaces) {
        const len = s.bins.length;
        for (let i = 0; i < len; i++) {
          if (s.cooldown[i] > 0) {
            s.cooldown[i] = Math.max(0, s.cooldown[i] - dt);
            continue;
          }
          if (s.delay[i] > 0) {
            s.delay[i] = Math.max(0, s.delay[i] - dt);
            continue;
          }
          const goal = s.target[i];
          if (s.bins[i] < goal) {
            // Progressive 12-20s natural growth after initial scattered delay
            const growRate = (goal / 14.5) * dt;
            s.bins[i] = Math.min(goal, s.bins[i] + growRate);
          }
        }
      }
    };

    const drawSurfaces = () => {
      const darkMode = isDarkRef.current;

      for (const s of surfaces) {
        const len = s.bins.length;
        if (len < 3) continue;

        const startX = s.left + s.radiusLeft * 0.38;
        const endX = s.left + s.width - s.radiusRight * 0.38;
        if (endX <= startX + 10) continue;

        // Draw only contiguous patches with actual snow (> 0.12px),
        // never spanning a solid white line across empty/cleared bins.
        let i = 0;
        while (i < len) {
          if (s.bins[i] <= 0.12) {
            i++;
            continue;
          }

          const runStart = i;
          let runPeak = 0;
          while (i < len && s.bins[i] > 0.12) {
            if (s.bins[i] > runPeak) runPeak = s.bins[i];
            i++;
          }
          const runEnd = i - 1;

          const patchStartX = Math.min(
            endX,
            Math.max(startX, s.left + runStart * BIN_SIZE)
          );
          const patchEndX = Math.min(
            endX,
            Math.max(patchStartX + 2, s.left + (runEnd + 1) * BIN_SIZE)
          );

          const getBinXY = (idx: number) => {
            const bx = Math.min(endX, Math.max(startX, s.left + (idx + 0.5) * BIN_SIZE));
            const edgeFade =
              bx - startX < 14
                ? (bx - startX) / 14
                : endX - bx < 14
                  ? (endX - bx) / 14
                  : 1;
            const by = s.top - s.bins[idx] * Math.max(0, edgeFade);
            return { bx, by };
          };

          ctx.save();
          ctx.beginPath();
          ctx.moveTo(patchStartX, s.top + 0.5);

          for (let b = runStart; b <= runEnd; b++) {
            const { bx, by } = getBinXY(b);
            if (b === runStart) {
              ctx.quadraticCurveTo(patchStartX, by, bx, by);
            } else {
              const prev = getBinXY(b - 1);
              const midX = (prev.bx + bx) * 0.5;
              const midY = (prev.by + by) * 0.5;
              ctx.quadraticCurveTo(prev.bx, prev.by, midX, midY);
            }
          }

          const lastPt = getBinXY(runEnd);
          ctx.quadraticCurveTo(lastPt.bx, lastPt.by, patchEndX, s.top + 0.5);
          ctx.closePath();

          ctx.shadowColor = darkMode ? 'rgba(15, 23, 42, 0.45)' : 'rgba(148, 163, 184, 0.24)';
          ctx.shadowBlur = 3.2;
          ctx.shadowOffsetY = 1.2;

          const snowGrad = ctx.createLinearGradient(0, s.top - runPeak, 0, s.top + 0.5);
          snowGrad.addColorStop(
            0,
            darkMode ? 'rgba(248, 250, 252, 0.96)' : 'rgba(255, 255, 255, 0.94)'
          );
          snowGrad.addColorStop(
            0.6,
            darkMode ? 'rgba(226, 232, 240, 0.9)' : 'rgba(241, 245, 249, 0.88)'
          );
          snowGrad.addColorStop(
            1,
            darkMode ? 'rgba(186, 230, 253, 0.78)' : 'rgba(219, 234, 254, 0.82)'
          );

          ctx.fillStyle = snowGrad;
          ctx.fill();
          ctx.restore();
        }
      }
    };

    const stepFlake = (f: Flake, dt: number, isDisplaced: boolean) => {
      const prevY = f.y;
      const gentleWind = Math.sin(elapsedTotal * 0.28) * 10;
      const sway = Math.sin(elapsedTotal * f.driftFreq + f.phase) * f.driftAmp;

      // Invisible fan wind physics: directional cursor velocity + outward air pressure (105-140px)
      if (pointer.active) {
        const pointerSpeed = Math.hypot(pointer.vx, pointer.vy);
        const dx = f.x - pointer.x;
        const dy = f.y - pointer.y;
        const distSq = dx * dx + dy * dy;
        const interactR = f.layer === 2 ? 140 : f.layer === 1 ? 122 : 105;
        if (distSq < interactR * interactR && distSq > 0.5) {
          const dist = Math.sqrt(distSq);
          const falloff = Math.pow(1 - dist / interactR, 1.15);
          if (pointerSpeed > 6) {
            const blend = Math.min(1, falloff * 12 * dt);
            const pressure = falloff * (90 + Math.min(220, pointerSpeed * 0.25)) * dt;
            f.vx += (pointer.vx * 0.72 - f.vx) * blend + pointer.vx * falloff * 1.8 * dt + (dx / dist) * pressure;
            f.vy += (pointer.vy * 0.72 - f.vy) * blend + pointer.vy * falloff * 1.8 * dt + (dy / dist) * pressure * 0.45;
          } else {
            // Gentle continuous fan air pressure even when cursor rests near snow
            const gentlePush = falloff * 75 * dt;
            f.vx += (dx / dist) * gentlePush;
            f.vy += (dy / dist) * gentlePush * 0.45;
          }
        }
      }

      // Clamp extreme velocities for smooth, natural motion
      f.vx = Math.max(-680, Math.min(680, f.vx));
      f.vy = Math.max(-520, Math.min(680, f.vy));

      if (isDisplaced) {
        f.vy += 150 * dt;
      } else {
        const targetVy = f.layer === 0 ? 28 : f.layer === 1 ? 40 : 52;
        // Gravity gradually restores natural downward fall after upward/downward cursor impulses
        f.vy += (targetVy - f.vy) * Math.min(1, 2.4 * dt);
      }
      f.vx *= Math.pow(0.18, dt);

      f.x += (f.vx + sway * 0.45 + gentleWind * 0.35) * dt;
      f.y += f.vy * dt;
      f.angle += f.spin * dt;

      if (!isDisplaced && f.vy > 0) {
        for (const s of surfaces) {
          if (!s.isPriority && f.layer === 0) continue;
          if (f.x < s.left + 6 || f.x > s.left + s.width - 6) continue;
          const binIdx = Math.min(
            s.bins.length - 1,
            Math.max(0, Math.floor((f.x - s.left) / BIN_SIZE))
          );
          const surfaceY = s.top - s.bins[binIdx];
          if (prevY <= surfaceY + 4 && f.y >= surfaceY) {
            if (s.cooldown[binIdx] <= 0 && s.bins[binIdx] < s.maxDepth) {
              const deposit = 0.45 + f.size * 0.14;
              s.delay[binIdx] = 0;
              s.bins[binIdx] = Math.min(s.maxDepth, s.bins[binIdx] + deposit);
              if (binIdx > 0 && s.cooldown[binIdx - 1] <= 0) {
                s.bins[binIdx - 1] = Math.min(s.maxDepth, s.bins[binIdx - 1] + deposit * 0.32);
              }
              if (binIdx < s.bins.length - 1 && s.cooldown[binIdx + 1] <= 0) {
                s.bins[binIdx + 1] = Math.min(s.maxDepth, s.bins[binIdx + 1] + deposit * 0.32);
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

      for (const s of surfaces) {
        if (!s.isPriority) continue;
        const rect = s.el.getBoundingClientRect();
        s.left = rect.left;
        s.top = rect.top;
        s.width = rect.width;
      }

      brushAccumulatedSnow(dt);
      stepSurfaceAccumulation(dt);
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
