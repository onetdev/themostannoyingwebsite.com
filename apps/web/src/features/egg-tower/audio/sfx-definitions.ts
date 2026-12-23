'use client';

export type SfxEvent =
  // Core egg & kitchen loop
  | 'egg-lay'
  | 'egg-collect'
  | 'egg-transfer'
  | 'egg-rot'
  | 'kitchen-cook'
  | 'trash-dump'
  // Wheat, silo, bakery & dairy
  | 'wheat-cut'
  | 'silo-deposit'
  | 'no-wheat-alert'
  | 'bakery-bake'
  | 'milk-collect'
  | 'dairy-churn'
  | 'sleep'
  | 'request-truck'
  | 'cat-meow'
  | 'feeder-transfer'
  | 'well-built'
  | 'trash-upgrade'
  | 'duck-bought'
  | 'fish-bought'
  | 'fish-feed'
  // Sales & customers
  | 'sale'
  | 'star-sale'
  | 'customer-angry'
  | 'customer-leaves'
  // Weasels & hens
  | 'weasel-alert'
  | 'weasel-eat'
  | 'hen-lost'
  | 'hen-bought'
  // Buildings, upgrades & staff
  | 'purchase-complete'
  | 'barn-build'
  | 'silo-unlock'
  | 'scythe-bought'
  | 'bakery-unlock'
  | 'dairy-unlock'
  | 'speed-upgrade'
  | 'employee-hired'
  | 'employee-fired'
  // Pickup truck
  | 'truck-arrive'
  | 'truck-load'
  | 'truck-sale'
  | 'truck-leave'
  // Tower & achievements
  | 'story-built'
  | 'tower-topped'
  | 'achievement-unlock'
  // Economy, day cycle & game state
  | 'payroll-unpaid'
  | 'day-charge'
  | 'game-over'
  | 'farm-reset'
  // Cheats
  | 'cheat-cash'
  | 'cheat-god'
  | 'cheat-toobigtofail'
  | 'cheat-redpill'
  | 'cheat-kaboomerang'
  | 'cheat-midnight'
  | 'cheat-noon';

export const MASTER_GAIN = 0.7;
export const NOISE_SECONDS = 2;
const MIN_FREQUENCY = 20;
const DEFAULT_ATTACK = 0.005;
export const DWELL_BUFFER_SECONDS = 0.68;
export const HUM_BUFFER_SECONDS = 3;
export const HUM_BASE_HZ = 55;
/** Data-center ambience builds with each purchased level (max level 5). */
export const HUM_MAX_LEVEL = 5;
/** Hum gain ramps from this floor at level 1 up to 1.0 at max level. */
export const HUM_BASE_GAIN = 0.38;
export const HUM_GAIN_PER_LEVEL = 0.12;
/** Pitch rises a little per level so a tall rack stack sounds denser. */
export const HUM_PITCH_PER_LEVEL = 0.07;
export const BANK_TICK_COUNT = 8;
export const BANK_TICK_INTERVAL = 0.17;
export const BANK_PITCHES = [0.94, 1.02, 0.98, 1.08, 0.92, 1.05, 0.96, 1];

export type SfxContext = BaseAudioContext;

/** `[type, startHz, endHz|null, durSeconds, gain, offsetSeconds?, attackSeconds?]` */
export type ToneRow = readonly [
  type: OscillatorType,
  freqStart: number,
  freqEnd: number | null,
  dur: number,
  gain: number,
  offset?: number,
  attack?: number,
];

/** `[durSeconds, filterType, startHz, endHz|null, Q, gain, offsetSeconds?, attackSeconds?]` */
export type NoiseRow = readonly [
  dur: number,
  filterType: BiquadFilterType,
  freqStart: number,
  freqEnd: number | null,
  q: number,
  gain: number,
  offset?: number,
  attack?: number,
];

export interface Voice {
  tone(row: ToneRow): void;
  noise(row: NoiseRow): void;
}

export type SoundBuilder = (voice: Voice, variant: number) => void;

export function jitter(min = 0.94, max = 1.08): number {
  return min + Math.random() * (max - min);
}

function tones(voice: Voice, rows: readonly ToneRow[]): void {
  for (const row of rows) {
    voice.tone(row);
  }
}

function noises(voice: Voice, rows: readonly NoiseRow[]): void {
  for (const row of rows) {
    voice.noise(row);
  }
}

function chime(
  voice: Voice,
  notes: readonly number[],
  envelope: { dur?: number; gain?: number; step?: number } = {},
): void {
  const { dur = 0.25, gain = 0.18, step = 0.07 } = envelope;
  notes.forEach((frequency, index) => {
    voice.tone(['sine', frequency, null, dur, gain, index * step, 0.004]);
  });
}

function unlockBuilding(voice: Voice, base: number): void {
  [0, 0.16].forEach((offset) => {
    voice.tone(['triangle', 220, 75, 0.07, 0.35, offset]);
    voice.noise([0.05, 'bandpass', 1800, 900, 2.5, 0.18, offset]);
  });
  [base, base * 1.25, base * 1.5, base * 2].forEach((frequency) => {
    voice.tone(['sine', frequency, null, 0.5, 0.1, 0.28, 0.12]);
  });
}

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

/** Sound recipes keyed by event name. */
export const SOUNDS: Record<SfxEvent, SoundBuilder> = {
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
  'hen-bought': (voice) => {
    tones(voice, [
      ['triangle', 480, 760, 0.09, 0.22],
      ['sine', 700, 420, 0.07, 0.18, 0.08],
      ['sine', 300, 900, 0.08, 0.18, 0.16],
    ]);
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
  'story-built': (voice) => {
    tones(voice, [
      ['sine', 130, 42, 0.22, 0.45],
      ['triangle', 880, 860, 0.28, 0.14, 0.34],
      ['sine', 1320, 1290, 0.24, 0.09, 0.36],
    ]);
    noises(voice, [[0.32, 'bandpass', 300, 1800, 1.4, 0.16, 0.08]]);
  },
  'tower-topped': (voice) => {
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
  'cheat-cash': (voice) => {
    tones(voice, [
      ['square', 987.77, null, 0.08, 0.09],
      ['square', 1318.51, null, 0.28, 0.09, 0.08],
      ['triangle', 1975.53, null, 0.22, 0.1, 0.14],
    ]);
  },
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
};

export const SFX_EVENTS = Object.keys(SOUNDS) as SfxEvent[];

/** Pre-rendered sound buffers, keyed by event and variant index. */
export type SfxBank = Partial<Record<SfxEvent, AudioBuffer[]>>;

export interface SfxLoopBuffers {
  dwell: AudioBuffer[];
  bank: AudioBuffer[];
  /** Low server-rack electrical hum loop for the data center. */
  hum: AudioBuffer[];
}
