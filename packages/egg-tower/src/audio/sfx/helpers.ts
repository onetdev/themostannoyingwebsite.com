'use client';

import type { NoiseRow, ToneRow, Voice } from './types';

export function tones(voice: Voice, rows: readonly ToneRow[]): void {
  for (const row of rows) {
    voice.tone(row);
  }
}

export function noises(voice: Voice, rows: readonly NoiseRow[]): void {
  for (const row of rows) {
    voice.noise(row);
  }
}

export function chime(
  voice: Voice,
  notes: readonly number[],
  envelope: { dur?: number; gain?: number; step?: number } = {},
): void {
  const { dur = 0.25, gain = 0.18, step = 0.07 } = envelope;
  notes.forEach((frequency, index) => {
    voice.tone(['sine', frequency, null, dur, gain, index * step, 0.004]);
  });
}

export function unlockBuilding(voice: Voice, base: number): void {
  [0, 0.16].forEach((offset) => {
    voice.tone(['triangle', 220, 75, 0.07, 0.35, offset]);
    voice.noise([0.05, 'bandpass', 1800, 900, 2.5, 0.18, offset]);
  });
  [base, base * 1.25, base * 1.5, base * 2].forEach((frequency) => {
    voice.tone(['sine', frequency, null, 0.5, 0.1, 0.28, 0.12]);
  });
}
