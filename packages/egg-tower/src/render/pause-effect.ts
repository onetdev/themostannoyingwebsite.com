/**
 * Frozen-frame pause effect: snapshots the WebGL frame into a 2D overlay
 * canvas and pixelates it from 1:1 up to `PAUSE_MAX_PIXEL_SIZE` CSS pixels
 * over `PAUSE_PIXEL_RAMP_MS`. On resume the same snapshot ramps back down to
 * 1:1 over the same duration before the overlay is hidden. The overlay is
 * pointer-events-none and sits between the WebGL canvas and the HTML HUD, so
 * HUD buttons stay crisp.
 */

export const PAUSE_PIXEL_RAMP_MS = 300;
export const PAUSE_MAX_PIXEL_SIZE = 15;

/**
 * Smooth symmetric S-curve (ease-in-out cubic) over 0..1. Gives the ramp a
 * gentle start and settle instead of a hard linear/fast-out step.
 */
export function easeInOutCubic(progress: number): number {
  const p = Math.min(1, Math.max(0, progress));
  return p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2;
}

/**
 * Geometric interpolation from 1 px to `maxPixelSize` px on the eased curve:
 * small blocks grow quickly at first, then the last few pixels arrive softly.
 */
function curvePixelSize(progress: number, maxPixelSize: number): number {
  const eased = easeInOutCubic(progress);
  const max = Math.max(1, maxPixelSize);
  return Math.max(1, max ** eased);
}

/** Eased ramp-in: 0 ms => 1 px, `rampMs` => `maxPixelSize` CSS px. */
export function computePausePixelSize(
  elapsedMs: number,
  maxPixelSize: number = PAUSE_MAX_PIXEL_SIZE,
  rampMs: number = PAUSE_PIXEL_RAMP_MS,
): number {
  if (elapsedMs <= 0 || rampMs <= 0) {
    return 1;
  }
  return curvePixelSize(elapsedMs / rampMs, maxPixelSize);
}

/** Eased ramp-out: 0 ms => `startCssSize`, `rampMs` => 1 CSS px. */
export function computePausePixelOutSize(
  elapsedMs: number,
  startCssSize: number,
  rampMs: number = PAUSE_PIXEL_RAMP_MS,
): number {
  const start = Math.max(1, startCssSize);
  if (elapsedMs <= 0 || rampMs <= 0) {
    return start;
  }
  if (elapsedMs >= rampMs) {
    return 1;
  }
  const progress = elapsedMs / rampMs;
  return Math.max(1, start ** (1 - easeInOutCubic(progress)));
}

/**
 * Mixes a device-pixel block size from the CSS-pixel ramp so the visible
 * block edge stays `cssSize` screen pixels regardless of devicePixelRatio.
 */
export function toDeviceBlockSize(
  cssSize: number,
  devicePixelRatio: number,
): number {
  return Math.max(1, Math.round(cssSize * Math.max(1, devicePixelRatio)));
}

export interface PauseEffect {
  /** Overlay canvas; mount next to the WebGL canvas. */
  readonly canvas: HTMLCanvasElement;
  /** Snapshots the source canvas and starts the pixel ramp-in. */
  capture(source: HTMLCanvasElement, now: number): void;
  /** Advances the ramp (in or out); call on each animation frame while active. */
  tick(now: number): void;
  /** Starts the ramp-out from the current pixel size back to 1:1. */
  release(now: number): void;
  /** True while the snapshot is still visible (ramping in, held or out). */
  isActive(): boolean;
  /** Hides the overlay immediately. */
  clear(): void;
  dispose(): void;
}

type PausePhase = 'idle' | 'in' | 'holding' | 'out';

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export function createPauseEffect(): PauseEffect {
  const canvas = document.createElement('canvas');
  canvas.className = 'pointer-events-none absolute inset-0 size-full';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.display = 'none';

  const snapshot = document.createElement('canvas');
  const blocks = document.createElement('canvas');
  const snapshotCtx = snapshot.getContext('2d');
  const blocksCtx = blocks.getContext('2d');
  const ctx = canvas.getContext('2d');

  let phase: PausePhase = 'idle';
  let phaseStart = 0;
  let outStartSize = 1;
  let pixelRatio = 1;
  let lastDeviceBlock = 0;
  let hasSnapshot = false;

  function currentCssSize(now: number): number {
    if (phase === 'in') {
      return computePausePixelSize(now - phaseStart);
    }
    if (phase === 'holding') {
      return PAUSE_MAX_PIXEL_SIZE;
    }
    if (phase === 'out') {
      return computePausePixelOutSize(now - phaseStart, outStartSize);
    }
    return 1;
  }

  function draw(now: number) {
    if (!ctx || !snapshotCtx || !blocksCtx || !hasSnapshot) {
      return;
    }
    const cssSize = currentCssSize(now);
    const deviceBlock = toDeviceBlockSize(cssSize, pixelRatio);
    if (deviceBlock === lastDeviceBlock) {
      return;
    }
    lastDeviceBlock = deviceBlock;
    const sw = snapshot.width;
    const sh = snapshot.height;
    const bw = Math.max(1, Math.ceil(sw / deviceBlock));
    const bh = Math.max(1, Math.ceil(sh / deviceBlock));
    blocks.width = bw;
    blocks.height = bh;
    blocksCtx.imageSmoothingEnabled = true;
    blocksCtx.clearRect(0, 0, bw, bh);
    blocksCtx.drawImage(snapshot, 0, 0, sw, sh, 0, 0, bw, bh);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, sw, sh);
    ctx.drawImage(blocks, 0, 0, bw, bh, 0, 0, sw, sh);
  }

  function clear() {
    hasSnapshot = false;
    phase = 'idle';
    lastDeviceBlock = 0;
    canvas.style.display = 'none';
  }

  return {
    canvas,
    capture(source, now) {
      const sw = source.width;
      const sh = source.height;
      if (sw <= 0 || sh <= 0) {
        return;
      }
      snapshot.width = sw;
      snapshot.height = sh;
      snapshotCtx?.clearRect(0, 0, sw, sh);
      snapshotCtx?.drawImage(source, 0, 0);
      canvas.width = sw;
      canvas.height = sh;
      canvas.style.display = 'block';
      const cssWidth = source.clientWidth || sw;
      pixelRatio = sw / cssWidth;
      const isReduced = prefersReducedMotion();
      phase = isReduced ? 'holding' : 'in';
      phaseStart = now;
      lastDeviceBlock = 0;
      hasSnapshot = true;
      draw(now);
    },
    tick(now) {
      if (!hasSnapshot) {
        return;
      }
      if (phase === 'in' && now - phaseStart >= PAUSE_PIXEL_RAMP_MS) {
        phase = 'holding';
      }
      if (phase === 'out' && now - phaseStart >= PAUSE_PIXEL_RAMP_MS) {
        clear();
        return;
      }
      draw(now);
    },
    release(now) {
      if (!hasSnapshot || phase === 'idle' || phase === 'out') {
        return;
      }
      const current = currentCssSize(now);
      if (current <= 1.001 || prefersReducedMotion()) {
        clear();
        return;
      }
      outStartSize = current;
      phase = 'out';
      phaseStart = now;
    },
    isActive() {
      return hasSnapshot && phase !== 'idle';
    },
    clear,
    dispose() {
      clear();
      snapshot.width = 0;
      snapshot.height = 0;
      blocks.width = 0;
      blocks.height = 0;
      canvas.width = 0;
      canvas.height = 0;
    },
  };
}
