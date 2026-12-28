'use client';

import { jitter } from '#/audio/sfx/constants';
import { noises, tones, unlockBuilding } from '#/audio/sfx/helpers';

import type { SoundBuilder, ToneRow } from '#/audio/sfx/types';

export const BUILDINGS_RECIPES = {
  'well-built': (voice) => {
    noises(voice, [[0.45, 'lowpass', 1400, 400, 1.2, 0.12, 0, 0.06]]);
    tones(voice, [
      ['sine', 880, 320, 0.18, 0.14, 0.04],
      ['sine', 660, 240, 0.22, 0.1, 0.2],
    ]);
  },
  'trash-upgrade': (voice) => {
    tones(voice, [
      ['triangle', 240, 120, 0.08, 0.22],
      ['triangle', 200, 90, 0.1, 0.18, 0.09],
      ['square', 160, 80, 0.07, 0.1, 0.18],
    ]);
    noises(voice, [[0.12, 'bandpass', 2200, 900, 2.4, 0.08, 0.02]]);
  },
  'employee-fired': (voice) => {
    tones(voice, [
      ['triangle', 392, 310, 0.16, 0.16],
      ['sine', 261.63, 210, 0.22, 0.14, 0.12],
    ]);
  },
  'truck-arrive': (voice) => {
    tones(voice, [
      ['sawtooth', 120, 150, 0.28, 0.07, 0, 0.03],
      ['square', 392, 523.25, 0.12, 0.08, 0.3],
      ['square', 392, 523.25, 0.16, 0.08, 0.46],
    ]);
    noises(voice, [[0.5, 'lowpass', 700, 260, 1, 0.08, 0, 0.04]]);
  },
  'truck-load': (voice) => {
    const p = jitter(0.94, 1.08);
    tones(voice, [
      ['triangle', 320 * p, 190 * p, 0.06, 0.18],
      ['triangle', 280 * p, 170 * p, 0.06, 0.14, 0.055],
    ]);
    noises(voice, [[0.08, 'bandpass', 1600, 900, 2, 0.08, 0.01]]);
  },
  'truck-sale': (voice) => {
    [523.25, 659.25, 783.99, 1046.5].forEach((frequency, index) => {
      voice.tone(['sine', frequency, null, 0.3, 0.16, index * 0.06]);
    });
    tones(voice, [['square', 1760, null, 0.08, 0.05, 0.26]]);
  },
  'truck-leave': (voice) => {
    tones(voice, [
      ['sawtooth', 130, 90, 0.42, 0.07, 0, 0.03],
      ['triangle', 330, 220, 0.14, 0.1, 0.04],
    ]);
    noises(voice, [[0.5, 'lowpass', 650, 200, 1, 0.08, 0.04, 0.04]]);
  },
  'datacenter-block-built': (voice) => {
    tones(voice, [
      ['sine', 130, 42, 0.22, 0.45],
      ['triangle', 880, 860, 0.28, 0.14, 0.34],
      ['sine', 1320, 1290, 0.24, 0.09, 0.36],
    ]);
    noises(voice, [[0.32, 'bandpass', 300, 1800, 1.4, 0.16, 0.08]]);
  },
  'datacenter-complete': (voice) => {
    const sequence: readonly ToneRow[] = [
      ['triangle', 523.25, null, 0.18, 0.2, 0, 0.015],
      ['triangle', 659.25, null, 0.18, 0.2, 0.14, 0.015],
      ['triangle', 783.99, null, 0.2, 0.2, 0.28, 0.015],
      ['triangle', 1046.5, null, 0.5, 0.2, 0.44, 0.015],
      ['triangle', 783.99, null, 0.18, 0.2, 0.72, 0.015],
      ['triangle', 1046.5, null, 1.0, 0.2, 0.9, 0.015],
      ['sine', 523.25, null, 1.1, 0.1, 0.9, 0.08],
      ['sine', 659.25, null, 1.1, 0.1, 0.9, 0.08],
      ['sine', 783.99, null, 1.1, 0.1, 0.9, 0.08],
    ];
    tones(voice, sequence);
  },
  'purchase-complete': (voice) => {
    tones(voice, [
      ['triangle', 190, 80, 0.06, 0.35],
      ['sine', 523.25, null, 0.22, 0.2, 0.08],
      ['sine', 659.25, null, 0.24, 0.2, 0.18],
      ['sine', 783.99, null, 0.32, 0.22, 0.28],
    ]);
    noises(voice, [[0.04, 'bandpass', 1200, 600, 2, 0.15]]);
  },
  'barn-build': (voice) => {
    [0, 0.14, 0.28].forEach((offset) => {
      voice.tone(['triangle', 180, 65, 0.09, 0.38, offset]);
      voice.noise([0.06, 'bandpass', 1400, 700, 2, 0.18, offset]);
    });
    [261.63, 329.63, 392, 523.25].forEach((frequency) => {
      voice.tone(['sine', frequency, null, 0.65, 0.12, 0.38, 0.08]);
    });
  },
  'silo-unlock': (voice) => unlockBuilding(voice, 329.63),
  'bakery-unlock': (voice) => unlockBuilding(voice, 349.23),
  'dairy-unlock': (voice) => unlockBuilding(voice, 440),
  'scythe-bought': (voice) => {
    tones(voice, [
      ['triangle', 190, 80, 0.05, 0.28],
      ['sine', 1567.98, 1520, 0.36, 0.14, 0.08],
    ]);
    noises(voice, [[0.16, 'highpass', 3800, 1800, 1.5, 0.12, 0.04]]);
  },
  'speed-upgrade': (voice) => {
    tones(voice, [
      ['sawtooth', 180, 920, 0.26, 0.08, 0, 0.02],
      ['sine', 1318.5, null, 0.22, 0.2, 0.24],
    ]);
    noises(voice, [[0.24, 'bandpass', 600, 3200, 2, 0.1]]);
  },
  'employee-hired': (voice) => {
    tones(voice, [
      ['sine', 523.25, null, 0.16, 0.18],
      ['sine', 659.25, null, 0.2, 0.18, 0.09],
      ['triangle', 783.99, null, 0.26, 0.16, 0.18],
    ]);
  },
} as const satisfies Record<string, SoundBuilder>;
