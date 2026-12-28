'use client';

import { NOISE_SECONDS, type SfxContext } from './sfx-definitions';

/** Builds the shared white-noise buffer used by SFX noise rows. */
export function buildNoiseBuffer(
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
