'use client';

import { DEFAULT_ATTACK, MIN_FREQUENCY } from './constants';

import type { NoiseRow, SfxContext, ToneRow, Voice } from './types';

export function buildVoice(
  ctx: SfxContext,
  master: AudioNode,
  noiseBuffer: AudioBuffer,
  baseTime = ctx.currentTime,
): Voice {
  const tone = ([
    type,
    freqStart,
    freqEnd,
    dur,
    gain,
    offset = 0,
    attack = DEFAULT_ATTACK,
  ]: ToneRow): void => {
    const start = baseTime + offset;
    const osc = ctx.createOscillator();
    const envelope = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, start);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(MIN_FREQUENCY, freqEnd),
        start + dur,
      );
    }
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.linearRampToValueAtTime(gain, start + attack);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(envelope);
    envelope.connect(master);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  };

  const noise = ([
    dur,
    filterType,
    freqStart,
    freqEnd,
    q,
    gain,
    offset = 0,
    attack = DEFAULT_ATTACK,
  ]: NoiseRow): void => {
    const start = baseTime + offset;
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(freqStart, start);
    if (freqEnd !== null) {
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(40, freqEnd),
        start + dur,
      );
    }
    const envelope = ctx.createGain();
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.linearRampToValueAtTime(gain, start + attack);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    source.connect(filter);
    filter.connect(envelope);
    envelope.connect(master);
    source.start(start, Math.random() * 0.5);
    source.stop(start + dur + 0.02);
  };

  return { tone, noise };
}
