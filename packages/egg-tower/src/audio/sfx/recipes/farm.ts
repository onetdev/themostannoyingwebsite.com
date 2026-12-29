'use client';

import { jitter } from '#/audio/sfx/constants';
import { noises, tones } from '#/audio/sfx/helpers';
import type { SoundBuilder } from '#/audio/sfx/types';

export const FARM_RECIPES = {
  sale: (voice) => {
    const p = jitter(0.97, 1.04);
    tones(voice, [
      ['sine', 880 * p, null, 0.16, 0.22],
      ['sine', 1174.66 * p, null, 0.18, 0.22, 0.065],
      ['triangle', 1760 * p, null, 0.22, 0.12, 0.13],
    ]);
  },
  'star-sale': (voice) => {
    [880, 1108.73, 1318.5, 1760, 2217.46].forEach((frequency, index) => {
      voice.tone([
        index % 2 === 0 ? 'sine' : 'triangle',
        frequency,
        null,
        0.28,
        0.18,
        index * 0.055,
      ]);
    });
    noises(voice, [[0.25, 'highpass', 5500, 8000, 1, 0.05, 0.15]]);
  },
  'customer-angry': (voice) => {
    tones(voice, [
      ['sawtooth', 260, 110, 0.24, 0.1, 0, 0.02],
      ['triangle', 130, 60, 0.09, 0.25, 0.18],
    ]);
  },
  'customer-leaves': (voice) => {
    [0, 0.12, 0.24].forEach((offset, index) => {
      voice.noise([
        0.08,
        'lowpass',
        750,
        300,
        1.5,
        0.12 * (1 - index * 0.28),
        offset,
      ]);
    });
  },
  'weasel-alert': (voice) => {
    noises(voice, [[0.28, 'bandpass', 2200, 1200, 1.5, 0.12, 0, 0.03]]);
    tones(voice, [
      ['sine', 1350, 1900, 0.09, 0.14, 0.18],
      ['sine', 1800, 1100, 0.1, 0.12, 0.29],
    ]);
  },
  'weasel-eat': (voice) => {
    tones(voice, [
      ['sine', 420, 160, 0.09, 0.28],
      ['sine', 220, 520, 0.08, 0.25, 0.08],
    ]);
    noises(voice, [[0.18, 'bandpass', 1600, 900, 2, 0.1, 0.14]]);
  },
  'hen-lost': (voice) => {
    tones(voice, [
      ['triangle', 620, 340, 0.13, 0.2],
      ['triangle', 460, 220, 0.16, 0.18, 0.12],
    ]);
  },
  'ufo-arrive': (voice) => {
    // Eerie theremin glide as the saucer descends.
    tones(voice, [
      ['sine', 520, 880, 0.55, 0.08, 0, 0.12],
      ['triangle', 1040, 1320, 0.5, 0.05, 0.18, 0.1],
      ['sine', 260, 196, 0.6, 0.06, 0.4],
    ]);
    noises(voice, [[0.6, 'bandpass', 800, 1600, 3, 0.04, 0.1, 0.2]]);
  },
  'ufo-abduct': (voice) => {
    // Rising tractor-beam sweep, then a falling moo-like slide.
    tones(voice, [
      ['sawtooth', 180, 720, 0.45, 0.07, 0, 0.05],
      ['sine', 720, 900, 0.35, 0.06, 0.3],
      ['triangle', 330, 150, 0.45, 0.14, 0.72],
      ['sawtooth', 165, 110, 0.5, 0.08, 0.78, 0.04],
    ]);
    noises(voice, [[0.8, 'bandpass', 1200, 400, 2.5, 0.08, 0.1, 0.15]]);
  },
  'hen-bought': (voice) => {
    tones(voice, [
      ['triangle', 480, 760, 0.09, 0.22],
      ['sine', 700, 420, 0.07, 0.18, 0.08],
      ['sine', 300, 900, 0.08, 0.18, 0.16],
    ]);
  },
  sleep: (voice) => {
    tones(voice, [
      ['sine', 660, 440, 0.5, 0.14, 0, 0.25],
      ['sine', 440, 330, 0.6, 0.1, 0.4, 0.3],
      ['triangle', 220, 165, 0.7, 0.08, 0.6, 0.3],
    ]);
    noises(voice, [[0.9, 'lowpass', 900, 300, 1, 0.05, 0.2, 0.4]]);
  },
  'request-truck': (voice) => {
    tones(voice, [
      ['square', 392, 392, 0.14, 0.09, 0, 0.01],
      ['square', 392, 392, 0.16, 0.09, 0.2, 0.01],
    ]);
    noises(voice, [[0.3, 'lowpass', 900, 400, 1, 0.07, 0.02]]);
  },
  'cat-meow': (voice) => {
    const p = jitter(0.95, 1.1);
    tones(voice, [
      ['sawtooth', 620 * p, 900 * p, 0.14, 0.07, 0, 0.03],
      ['sawtooth', 900 * p, 520 * p, 0.2, 0.06, 0.14, 0.02],
    ]);
    noises(voice, [[0.12, 'bandpass', 1400, 800, 3, 0.05, 0.04]]);
  },
  'feeder-transfer': (voice) => {
    noises(voice, [
      [0.16, 'bandpass', 700, 1500, 2.2, 0.1, 0, 0.05],
      [0.18, 'bandpass', 900, 1800, 2.0, 0.08, 0.18, 0.05],
    ]);
    tones(voice, [['sine', 520, 660, 0.14, 0.1, 0.3]]);
  },
  'duck-bought': (voice) => {
    const p = jitter(0.92, 1.12);
    // Two nasal quacks followed by a small welcome splash.
    tones(voice, [
      ['sawtooth', 560 * p, 880 * p, 0.11, 0.1, 0, 0.02],
      ['sawtooth', 880 * p, 480 * p, 0.17, 0.09, 0.11, 0.02],
      ['sawtooth', 520 * p, 820 * p, 0.1, 0.09, 0.36, 0.02],
      ['sawtooth', 820 * p, 460 * p, 0.16, 0.08, 0.46, 0.02],
    ]);
    noises(voice, [
      [0.12, 'bandpass', 1400 * p, 760 * p, 3, 0.09, 0.04],
      [0.24, 'lowpass', 1500, 500, 1.4, 0.1, 0.62, 0.03],
    ]);
  },
  'fish-bought': (voice) => {
    // Bubbly rising blips over a soft water wash.
    noises(voice, [[0.32, 'bandpass', 900, 1800, 1.8, 0.08, 0, 0.05]]);
    [0, 0.09, 0.18, 0.27].forEach((offset, index) => {
      const p = jitter(0.95, 1.08);
      voice.tone([
        'sine',
        (520 + index * 140) * p,
        (760 + index * 160) * p,
        0.09,
        0.12,
        offset + 0.12,
      ]);
    });
  },
  'fish-feed': (voice) => {
    // A handful of crumbs hitting water: staggered plops over a low ripple.
    noises(voice, [[0.9, 'lowpass', 700, 280, 1.1, 0.06, 0.05, 0.12]]);
    [0, 0.22, 0.42, 0.68].forEach((offset, index) => {
      const p = jitter(0.9, 1.14);
      voice.noise([
        0.1,
        'bandpass',
        1200 * p,
        420 * p,
        2.4,
        0.12 - index * 0.015,
        offset,
        0.004,
      ]);
      voice.tone([
        'sine',
        (240 - index * 25) * p,
        (110 - index * 12) * p,
        0.11,
        0.16 - index * 0.02,
        offset + 0.01,
      ]);
    });
    // Fish nibbling below the surface.
    [0.36, 0.6, 0.88].forEach((offset, index) => {
      const p = jitter(0.95, 1.1);
      voice.tone([
        'sine',
        (680 + index * 90) * p,
        (900 + index * 90) * p,
        0.07,
        0.06,
        offset,
      ]);
    });
  },
} as const satisfies Record<string, SoundBuilder>;
