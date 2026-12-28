'use client';

import { noises, tones } from '#/audio/sfx/helpers';

import type { SoundBuilder } from '#/audio/sfx/types';

export const CHEATS_RECIPES = {
  'cheat-god': (voice, variant) => {
    const notes =
      variant !== 0
        ? [330, 440, 554.37, 659.25, 880]
        : [440, 392, 329.63, 261.63];
    tones(
      voice,
      notes.map((frequency, index) => [
        'square',
        frequency,
        null,
        0.14,
        0.07,
        index * 0.065,
      ]),
    );
  },
  'cheat-toobigtofail': (voice) => {
    tones(voice, [
      ['triangle', 261.63, null, 0.45, 0.14],
      ['triangle', 329.63, null, 0.45, 0.14, 0.05],
      ['triangle', 392, null, 0.45, 0.14, 0.1],
      ['triangle', 523.25, null, 0.45, 0.14, 0.15],
      ['sine', 1046.5, null, 0.5, 0.12, 0.22],
    ]);
  },
  'cheat-redpill': (voice, variant) => {
    const isOn = variant !== 0;
    tones(voice, [['square', isOn ? 660 : 880, isOn ? 990 : 520, 0.09, 0.06]]);
  },
  'cheat-kaboomerang': (voice) => {
    tones(voice, [
      ['sine', 280, 52, 0.22, 0.36],
      ['triangle', 520, 140, 0.12, 0.16, 0.04],
    ]);
    noises(voice, [[0.24, 'lowpass', 1800, 260, 1.2, 0.28, 0.02]]);
  },
  'cheat-midnight': (voice, variant) => {
    const notes =
      variant !== 0
        ? [329.63, 261.63, 196, 130.81]
        : [130.81, 196, 261.63, 329.63];
    tones(
      voice,
      notes.map((frequency, index) => [
        'sine',
        frequency,
        null,
        0.42,
        0.16,
        index * 0.09,
      ]),
    );
  },
  'cheat-noon': (voice, variant) => {
    const notes =
      variant !== 0 ? [523.25, 659.25, 783.99] : [783.99, 659.25, 523.25];
    tones(
      voice,
      notes.map((frequency, index) => [
        'triangle',
        frequency,
        null,
        0.3,
        0.15,
        index * 0.08,
      ]),
    );
  },
  'cheat-cash': (voice) => {
    tones(voice, [
      ['square', 987.77, null, 0.08, 0.09],
      ['square', 1318.51, null, 0.28, 0.09, 0.08],
      ['triangle', 1975.53, null, 0.22, 0.1, 0.14],
    ]);
  },
} as const satisfies Record<string, SoundBuilder>;
