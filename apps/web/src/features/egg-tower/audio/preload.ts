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

let inFlight: Promise<AudioPreloadResult> | null = null;

/**
 * Renders all audio into buffers and installs them on the runtime engines.
 * Never throws; resolves `{ ok: false }` so the game can keep its live
 * synthesis fallback when offline rendering is unavailable. Concurrent
 * callers share the same in-flight preload.
 */
export async function preloadAudio(
  onProgress?: (progress: AudioPreloadProgress) => void,
): Promise<AudioPreloadResult> {
  if (inFlight) {
    return inFlight;
  }
  inFlight = runPreload(onProgress);
  return inFlight;
}

async function runPreload(
  onProgress?: (progress: AudioPreloadProgress) => void,
): Promise<AudioPreloadResult> {
  try {
    const { bank, loops } = await renderSfxBank(
      PRELOAD_SAMPLE_RATE,
      SFX_VARIANTS,
      (done) =>
        onProgress?.({
          stage: 'sfx',
          done,
          total: AUDIO_PRELOAD_TOTAL,
        }),
    );
    sfx.setPreloaded(bank, loops);
  } catch (error) {
    return { ok: false, error };
  }

  try {
    const rendered = await renderMusicBuffers(
      PRELOAD_SAMPLE_RATE,
      (progress) => {
        onProgress?.({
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
