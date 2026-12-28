'use client';

import { jitter } from '#/audio/sfx/constants';
import { noises, tones } from '#/audio/sfx/helpers';

import type { SoundBuilder } from '#/audio/sfx/types';

export const CORE_RECIPES = {
  'egg-lay': (voice) => {
    const p = jitter(0.9, 1.15);
    tones(voice, [
      ['sine', 240 * p, 95 * p, 0.09, 0.35],
      ['triangle', 950 * p, 420 * p, 0.03, 0.12],
    ]);
    noises(voice, [[0.06, 'bandpass', 1800 * p, 900 * p, 2, 0.08]]);
  },
  'egg-collect': (voice) => {
    const p = jitter();
    tones(voice, [
      ['triangle', 520 * p, 640 * p, 0.08, 0.25],
      ['sine', 780 * p, 980 * p, 0.11, 0.22, 0.06],
    ]);
    noises(voice, [[0.14, 'highpass', 3200, 1800, 1, 0.06, 0.02]]);
  },
  'egg-transfer': (voice) => {
    noises(voice, [[0.18, 'bandpass', 500, 2200, 1.8, 0.14, 0, 0.04]]);
    tones(voice, [['sine', 1200, 1800, 0.08, 0.08, 0.08]]);
  },
  'egg-rot': (voice) => {
    tones(voice, [
      ['sine', 210, 130, 0.16, 0.12, 0, 0.01],
      ['triangle', 160, 100, 0.12, 0.08, 0.06],
    ]);
  },
  'kitchen-cook': (voice) => {
    noises(voice, [[0.48, 'bandpass', 2800, 4200, 0.8, 0.1, 0, 0.05]]);
    tones(voice, [
      ['sine', 1046.5, null, 0.28, 0.2, 0.42, 0.004],
      ['sine', 2093, null, 0.18, 0.07, 0.42, 0.004],
    ]);
  },
  'trash-dump': (voice) => {
    tones(voice, [
      ['triangle', 420, 180, 0.12, 0.18],
      ['sine', 120, 55, 0.14, 0.28, 0.06],
    ]);
    noises(voice, [[0.08, 'bandpass', 2600, 1200, 3.5, 0.14]]);
  },
  'wheat-cut': (voice) => {
    const p = jitter(0.92, 1.12);
    noises(voice, [
      [0.14, 'bandpass', 1800 * p, 600 * p, 1.8, 0.16, 0, 0.01],
      [0.05, 'highpass', 3600, 2200, 1, 0.08, 0.06],
    ]);
    tones(voice, [['triangle', 320 * p, 140 * p, 0.05, 0.2, 0.05]]);
  },
  'silo-deposit': (voice) => {
    [0, 0.06, 0.12].forEach((offset, index) => {
      const p = jitter(0.9, 1.15);
      voice.tone([
        'triangle',
        260 * p,
        180 * p,
        0.07,
        0.18 - index * 0.03,
        offset,
      ]);
    });
    noises(voice, [[0.22, 'bandpass', 900, 1600, 1.5, 0.1, 0.02]]);
  },
  'no-wheat-alert': (voice) => {
    tones(voice, [
      ['triangle', 240, 210, 0.16, 0.16],
      ['triangle', 185, 165, 0.22, 0.14, 0.14],
    ]);
  },
  'bakery-bake': (voice) => {
    noises(voice, [[0.32, 'lowpass', 1400, 600, 1.2, 0.12, 0, 0.04]]);
    tones(voice, [
      ['sine', 659.25, null, 0.24, 0.16, 0.26],
      ['sine', 987.77, null, 0.3, 0.18, 0.34],
    ]);
  },
  'milk-collect': (voice) => {
    const p = jitter();
    noises(voice, [[0.14, 'bandpass', 600 * p, 1400 * p, 2.5, 0.1, 0, 0.02]]);
    tones(voice, [['sine', 1120 * p, 980 * p, 0.09, 0.14, 0.06]]);
  },
  'dairy-churn': (voice) => {
    noises(voice, [
      [0.12, 'bandpass', 500, 1100, 2, 0.1, 0, 0.02],
      [0.12, 'bandpass', 650, 1300, 2, 0.1, 0.14, 0.02],
    ]);
    tones(voice, [['sine', 520, 780, 0.11, 0.18, 0.26]]);
  },
} as const satisfies Record<string, SoundBuilder>;
