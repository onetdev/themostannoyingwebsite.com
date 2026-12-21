'use client';

import {
  BANK_PITCHES,
  BANK_TICK_COUNT,
  BANK_TICK_INTERVAL,
  buildVoice,
  DWELL_BUFFER_SECONDS,
  HUM_BASE_HZ,
  HUM_BUFFER_SECONDS,
  NOISE_SECONDS,
  SFX_EVENTS,
  type SfxBank,
  type SfxContext,
  type SfxEvent,
  type SfxLoopBuffers,
  SOUNDS,
  type Voice,
} from './sfx-definitions';

/** Number of loops rendered after the event variants (dwell, bank, hum). */
export const SFX_LOOP_COUNT = 3;

function buildNoiseBuffer(
  ctx: SfxContext,
  seconds = NOISE_SECONDS,
): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let index = 0; index < length; index += 1) {
    data[index] = Math.random() * 2 - 1;
  }
  return buffer;
}

function soundDuration(event: SfxEvent, variant: number): number {
  let maxEnd = 0.05;
  const voice: Voice = {
    tone: ([, , , dur, , offset = 0]) => {
      maxEnd = Math.max(maxEnd, offset + dur);
    },
    noise: ([dur, , , , , , offset = 0]) => {
      maxEnd = Math.max(maxEnd, offset + dur);
    },
  };
  SOUNDS[event](voice, variant);
  return maxEnd + 0.08;
}

type OfflineCtor = new (
  channels: number,
  length: number,
  sampleRate: number,
) => OfflineAudioContext;

export function getOfflineAudioContextCtor(): OfflineCtor | null {
  if (typeof window === 'undefined') {
    return null;
  }
  const scope = window as unknown as {
    OfflineAudioContext?: OfflineCtor;
    webkitOfflineAudioContext?: OfflineCtor;
  };
  return scope.OfflineAudioContext ?? scope.webkitOfflineAudioContext ?? null;
}

function renderOfflineBuffer(
  ctx: BaseAudioContext,
  duration: number,
  schedule: (voice: Voice, master: AudioNode, baseTime: number) => void,
  channels = 1,
): Promise<AudioBuffer> {
  const OfflineCtx = getOfflineAudioContextCtor();
  if (!OfflineCtx) {
    return Promise.reject(new Error('OfflineAudioContext is unavailable'));
  }
  const offline = new OfflineCtx(
    channels,
    Math.max(1, Math.ceil(duration * ctx.sampleRate)),
    ctx.sampleRate,
  );
  const master = offline.createGain();
  master.gain.value = 1;
  master.connect(offline.destination);
  const voice = buildVoice(offline, master, buildNoiseBuffer(offline), 0);
  schedule(voice, master, 0);
  return offline.startRendering();
}

/**
 * Renders every SFX recipe (and the pad dwell/bank loops) into reusable
 * buffers using an `OfflineAudioContext`. Runs before the game starts, so
 * runtime playback is pure buffer playback.
 */
export async function renderSfxBank(
  sampleRate = 48_000,
  variants = 3,
  onProgress?: (done: number, total: number) => void,
): Promise<{ bank: SfxBank; loops: SfxLoopBuffers }> {
  const OfflineCtx = getOfflineAudioContextCtor();
  if (!OfflineCtx) {
    throw new Error('OfflineAudioContext is unavailable');
  }
  const ctx = new OfflineCtx(1, 1, sampleRate);
  const bank: SfxBank = {};
  const total = SFX_EVENTS.length * variants + SFX_LOOP_COUNT;
  let done = 0;
  const tick = () => {
    done += 1;
    onProgress?.(done, total);
  };

  interface SfxJob {
    event: SfxEvent;
    variantIndex: number;
    variant: number;
  }
  const jobs: SfxJob[] = [];
  for (const event of SFX_EVENTS) {
    bank[event] = [];
    for (let variantIndex = 0; variantIndex < variants; variantIndex += 1) {
      // Variant 0 is a real recipe variant (e.g. `cheat-god` off,
      // `cheat-redpill` on), not a synonym for 1.
      jobs.push({
        event,
        variantIndex,
        variant: variantIndex,
      });
    }
  }
  // OfflineAudioContext renders are independent; run a bounded pool so the
  // loading screen fills quickly without spawning hundreds of contexts.
  const poolSize = 8;
  let cursor = 0;
  const workers = Array.from({ length: poolSize }, async () => {
    while (cursor < jobs.length) {
      const job = jobs[cursor];
      cursor += 1;
      if (!job) continue;
      const duration = soundDuration(job.event, job.variant);
      const buffer = await renderOfflineBuffer(ctx, duration, (voice) => {
        SOUNDS[job.event](voice, job.variant);
      });
      const buffers = bank[job.event];
      if (buffers) {
        buffers[job.variantIndex] = buffer;
      }
      tick();
    }
  });
  await Promise.all(workers);

  const dwellDuration = DWELL_BUFFER_SECONDS;
  const dwell = await renderOfflineBuffer(
    ctx,
    dwellDuration,
    (voice, _m, base) => {
      voice.tone(['triangle', 140, 420, dwellDuration, 0.14, base, 0.05]);
    },
  );
  tick();

  const bankDuration = BANK_TICK_INTERVAL * (BANK_TICK_COUNT + 1);
  const bankLoop = await renderOfflineBuffer(
    ctx,
    bankDuration,
    (voice, _m, base) => {
      for (let index = 0; index < BANK_TICK_COUNT; index += 1) {
        const p = BANK_PITCHES[index] ?? 1;
        voice.tone([
          'sine',
          780 * p,
          1080 * p,
          0.09,
          0.12,
          base + index * BANK_TICK_INTERVAL,
        ]);
      }
    },
  );
  tick();

  // Seamless low hum plus steady server-fan noise for the data center. Every
  // partial completes an integer number of cycles over the loop and the noise
  // bed is full-length (no fade), so repeating it produces no click.
  const hum = await renderOfflineBuffer(
    ctx,
    HUM_BUFFER_SECONDS,
    (voice, _m, base) => {
      voice.tone(['sine', HUM_BASE_HZ, null, HUM_BUFFER_SECONDS, 0.09, base]);
      voice.tone([
        'sine',
        HUM_BASE_HZ * 2,
        null,
        HUM_BUFFER_SECONDS,
        0.05,
        base,
      ]);
      voice.tone([
        'triangle',
        HUM_BASE_HZ * 3,
        null,
        HUM_BUFFER_SECONDS,
        0.02,
        base,
      ]);
      voice.noise([
        HUM_BUFFER_SECONDS,
        'bandpass',
        320,
        320,
        0.7,
        0.05,
        base,
        0.001,
      ]);
      voice.noise([
        HUM_BUFFER_SECONDS,
        'lowpass',
        180,
        180,
        0.5,
        0.035,
        base,
        0.001,
      ]);
    },
  );
  tick();

  return { bank, loops: { dwell: [dwell], bank: [bankLoop], hum: [hum] } };
}
