'use client';

/**
 * Offline audio preload for Egg Tower.
 *
 * Runs behind the game's loading screen: renders every SFX recipe into
 * buffers and renders the three music loops with Tone.js, then installs all
 * buffers on the runtime `sfx` and `music` singletons. If offline rendering
 * fails, the runtime engines keep their live-synthesis fallback.
 */

import { renderSfxBank, SFX_EVENTS, sfx } from './engine';
import { music, renderMusicBuffers } from './music';

export interface AudioPreloadProgress {
  stage: 'sfx' | 'music';
  done: number;
  total: number;
}

export interface AudioPreloadResult {
  ok: boolean;
  error?: unknown;
}

export const SFX_VARIANTS = 3;
export const SFX_PRELOAD_STEPS = SFX_EVENTS.length * SFX_VARIANTS + 2;
export const AUDIO_PRELOAD_TOTAL = SFX_PRELOAD_STEPS + 3;
const PRELOAD_SAMPLE_RATE = 48_000;

type ProgressListener = (progress: AudioPreloadProgress) => void;

let inFlight: Promise<AudioPreloadResult> | null = null;
let latestProgress: AudioPreloadProgress | null = null;
const listeners = new Set<ProgressListener>();

function broadcastProgress(progress: AudioPreloadProgress): void {
  latestProgress = progress;
  for (const listener of listeners) {
    listener(progress);
  }
}

/**
 * Renders all audio into buffers and installs them on the runtime engines.
 * Never throws; resolves `{ ok: false }` so the game can keep its live
 * synthesis fallback when offline rendering is unavailable. Concurrent
 * callers share the same in-flight preload, and every caller receives the
 * current progress snapshot plus subsequent updates.
 */
export async function preloadAudio(
  onProgress?: (progress: AudioPreloadProgress) => void,
): Promise<AudioPreloadResult> {
  if (onProgress) {
    listeners.add(onProgress);
    if (latestProgress) {
      onProgress(latestProgress);
    }
  }
  if (!inFlight) {
    latestProgress = null;
    inFlight = runPreload(broadcastProgress).finally(() => {
      listeners.clear();
    });
  }
  return inFlight;
}

async function runPreload(
  onProgress: (progress: AudioPreloadProgress) => void,
): Promise<AudioPreloadResult> {
  try {
    const { bank, loops } = await renderSfxBank(
      PRELOAD_SAMPLE_RATE,
      SFX_VARIANTS,
      (done) =>
        onProgress({
          stage: 'sfx',
          done: Math.min(done, SFX_PRELOAD_STEPS),
          total: AUDIO_PRELOAD_TOTAL,
        }),
    );
    sfx.setPreloaded(bank, loops);
    // `renderSfxBank` reports its own total (without the two pad loops already
    // added by `SFX_PRELOAD_STEPS`); emit the exact step so the percentage does
    // not sit slightly below the final SFX count before music starts.
    onProgress({
      stage: 'sfx',
      done: SFX_PRELOAD_STEPS,
      total: AUDIO_PRELOAD_TOTAL,
    });
  } catch (error) {
    return { ok: false, error };
  }

  try {
    const rendered = await renderMusicBuffers(
      PRELOAD_SAMPLE_RATE,
      (progress) => {
        onProgress({
          stage: 'music',
          done: SFX_PRELOAD_STEPS + progress.done,
          total: AUDIO_PRELOAD_TOTAL,
        });
      },
    );
    music.setBuffers(rendered);
  } catch (error) {
    return { ok: false, error };
  }
  return { ok: true };
}
