'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

const SAMPLE_INTERVAL_MS = 500;

function measureFps(frames: number, elapsedMs: number): number {
  if (elapsedMs <= 0) {
    return 0;
  }
  return Math.round((frames * 1000) / elapsedMs);
}

/**
 * Lightweight FPS readout shown in the corner while the `redpill` debug
 * overlay is active. Samples once every half second so the number is stable.
 */
export function DebugFps() {
  const t = useTranslations('eggTower');
  const [fps, setFps] = useState(0);

  useEffect(() => {
    let rafId = 0;
    let frames = 0;
    let lastSample = performance.now();

    const sample = (now: number) => {
      frames += 1;
      const elapsed = now - lastSample;
      if (elapsed >= SAMPLE_INTERVAL_MS) {
        setFps(measureFps(frames, elapsed));
        frames = 0;
        lastSample = now;
      }
      rafId = requestAnimationFrame(sample);
    };

    rafId = requestAnimationFrame(sample);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div
      className="pointer-events-none absolute bottom-2 left-2 rounded bg-black/70 px-1.5 py-0.5 font-mono text-[10px] text-lime-300"
      data-testid="egg-tower-debug-fps"
    >
      {t('debug.fps', { fps })}
    </div>
  );
}
