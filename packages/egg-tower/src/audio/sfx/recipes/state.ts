'use client';

import { chime, noises, tones } from '#/audio/sfx/helpers';

import type { SoundBuilder } from '#/audio/sfx/types';

export const STATE_RECIPES = {
  'achievement-unlock': (voice) => {
    chime(voice, [659.25, 880, 1046.5, 1318.5], {
      dur: 0.34,
      gain: 0.16,
      step: 0.075,
    });
  },
  'payroll-unpaid': (voice) => {
    tones(voice, [
      ['triangle', 220, 210, 0.18, 0.22],
      ['triangle', 174.61, 165, 0.22, 0.22, 0.18],
    ]);
  },
  'day-charge': (voice) => {
    noises(voice, [[0.05, 'lowpass', 900, 300, 1.5, 0.16]]);
    tones(voice, [['sine', 980, 820, 0.12, 0.14, 0.06]]);
  },
  'game-over': (voice) => {
    const motif = [392, 349.23, 329.63, 261.63];
    motif.forEach((frequency, index) => {
      voice.tone([
        'sine',
        frequency,
        null,
        index === 3 ? 0.9 : 0.36,
        0.2,
        index * 0.28,
        0.02,
      ]);
    });
    tones(voice, [['sine', 110, 48, 0.45, 0.28, 0.84]]);
  },
  'farm-reset': (voice) => {
    noises(voice, [[0.32, 'bandpass', 1800, 600, 1.2, 0.15, 0, 0.04]]);
    [783.99, 1046.5, 1318.5, 1567.98].forEach((frequency, index) => {
      voice.tone(['sine', frequency, null, 0.28, 0.14, 0.22 + index * 0.06]);
    });
  },
} as const satisfies Record<string, SoundBuilder>;
