'use client';

/**
 * Procedural Web Audio SFX engine for Egg Tower.
 *
 * Sounds are described as compact tone/noise rows. During the game's loading
 * screen every recipe is rendered once into `AudioBuffer`s with an
 * `OfflineAudioContext` (see `preload.ts`), so runtime playback only starts
 * buffer sources and never synthesizes oscillators. If offline pre-rendering
 * is unavailable the engine falls back to live synthesis.
 */

export type SfxEvent =
  // Core egg & kitchen loop
  | 'egg-lay'
  | 'egg-collect'
  | 'egg-transfer'
  | 'egg-rot'
  | 'kitchen-cook'
  | 'trash-dump'
  // Corn, silo, bakery & dairy
  | 'corn-cut'
  | 'silo-deposit'
  | 'no-corn-alert'
  | 'bakery-bake'
  | 'milk-collect'
  | 'dairy-churn'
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
  | 'coop-unlock'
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
  | 'cheat-kaboomerang';

const MASTER_GAIN = 0.7;
const NOISE_SECONDS = 2;
const MIN_FREQUENCY = 20;
const DEFAULT_ATTACK = 0.005;
const DWELL_BUFFER_SECONDS = 0.68;
const HUM_BUFFER_SECONDS = 3;
const HUM_BASE_HZ = 55;
/** Data-center ambience builds with each purchased level (max level 5). */
const HUM_MAX_LEVEL = 5;
/** Hum gain ramps from this floor at level 1 up to 1.0 at max level. */
const HUM_BASE_GAIN = 0.38;
const HUM_GAIN_PER_LEVEL = 0.12;
/** Pitch rises a little per level so a tall rack stack sounds denser. */
const HUM_PITCH_PER_LEVEL = 0.07;
const BANK_TICK_COUNT = 8;
const BANK_TICK_INTERVAL = 0.17;
const BANK_PITCHES = [0.94, 1.02, 0.98, 1.08, 0.92, 1.05, 0.96, 1];

type SfxContext = BaseAudioContext;

/** `[type, startHz, endHz|null, durSeconds, gain, offsetSeconds?, attackSeconds?]` */
type ToneRow = readonly [
  type: OscillatorType,
  freqStart: number,
  freqEnd: number | null,
  dur: number,
  gain: number,
  offset?: number,
  attack?: number,
];

/** `[durSeconds, filterType, startHz, endHz|null, Q, gain, offsetSeconds?, attackSeconds?]` */
type NoiseRow = readonly [
  dur: number,
  filterType: BiquadFilterType,
  freqStart: number,
  freqEnd: number | null,
  q: number,
  gain: number,
  offset?: number,
  attack?: number,
];

interface Voice {
  tone(row: ToneRow): void;
  noise(row: NoiseRow): void;
}

type SoundBuilder = (voice: Voice, variant: number) => void;

function jitter(min = 0.94, max = 1.08): number {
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

function buildVoice(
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
const SOUNDS: Record<SfxEvent, SoundBuilder> = {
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
  'corn-cut': (voice) => {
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
  'no-corn-alert': (voice) => {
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
  'coop-unlock': (voice) => unlockBuilding(voice, 392),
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

/** How long a sound recipe needs to ring out (plus a short tail). */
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
  const total = SFX_EVENTS.length * variants + 2;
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

export class EggTowerSfx {
  private ctx: SfxContext | null = null;
  private master: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private bank: SfxBank = {};
  private loops: SfxLoopBuffers | null = null;
  private muted = false;
  private armed = false;
  private volume = MASTER_GAIN;
  private dwellStop: (() => void) | null = null;
  private bankStop: (() => void) | null = null;
  private humStop: (() => void) | null = null;
  private humLevel = 0;
  private humSource: AudioBufferSourceNode | null = null;
  private humGainValue = 0;

  /**
   * Starts, retunes or stops the continuous data-center ambience. The engine
   * keeps the requested level even before the first user gesture, so the hum
   * fades in as soon as audio is armed/unmuted. It gets louder and slightly
   * higher-pitched per built level up to `HUM_MAX_LEVEL`.
   */
  public syncDataCenterHum(level: number): void {
    const target = Math.max(0, Math.min(HUM_MAX_LEVEL, Math.round(level)));
    this.humLevel = target;
    if (target <= 0) {
      this.stopDataCenterHum();
      return;
    }
    if (this.humStop) {
      this.applyHumLevel();
      return;
    }
    if (this.muted || !this.armed) {
      return;
    }
    this.startHumSource();
  }

  /** Current level-scaled data-center ambience gain (0 while silent). */
  public get dataCenterHumGain(): number {
    return this.humLevel <= 0 ? 0 : this.humGainValue;
  }

  /** Current level-scaled data-center ambience playback rate. */
  public get dataCenterHumRate(): number {
    return 1 + Math.max(0, this.humLevel - 1) * HUM_PITCH_PER_LEVEL;
  }

  private humGainForLevel(level: number): number {
    return Math.min(1, HUM_BASE_GAIN + level * HUM_GAIN_PER_LEVEL);
  }

  public stopDataCenterHum(): void {
    this.humLevel = 0;
    this.humGainValue = 0;
    this.humSource = null;
    this.humStop?.();
    this.humStop = null;
  }

  public get isDataCenterHumActive(): boolean {
    return this.humStop !== null;
  }

  private applyHumLevel(): void {
    const ctx = this.ctx;
    if (!ctx || !this.humStop) {
      return;
    }
    this.humGainValue = this.humGainForLevel(this.humLevel);
    const gain = this.ctxHumGain;
    if (gain) {
      gain.gain.setTargetAtTime(this.humGainValue, ctx.currentTime, 0.2);
    }
    if (this.humSource) {
      this.humSource.playbackRate.setTargetAtTime(
        this.dataCenterHumRate,
        ctx.currentTime,
        0.2,
      );
    }
  }

  private ctxHumGain: GainNode | null = null;

  private startHumSource(): void {
    const ctx = this.unlock();
    if (!ctx || !this.master || this.humStop) {
      return;
    }
    const gain = ctx.createGain();
    this.humGainValue = this.humGainForLevel(this.humLevel);
    gain.gain.value = this.humGainValue;
    gain.connect(this.master);
    const humBuffer = this.loops?.hum[0];
    if (humBuffer) {
      const source = ctx.createBufferSource();
      source.buffer = humBuffer;
      source.loop = true;
      source.playbackRate.value = this.dataCenterHumRate;
      source.connect(gain);
      source.start();
      this.humSource = source;
      const stop = () => {
        try {
          source.stop(ctx.currentTime + 0.03);
        } catch {
          // Already stopped.
        }
        source.disconnect();
        gain.disconnect();
        if (this.humStop === stop) {
          this.humStop = null;
          this.ctxHumGain = null;
          this.humSource = null;
        }
      };
      this.humStop = stop;
      this.ctxHumGain = gain;
      return;
    }
    // Live fallback when the offline bank is unavailable: two low oscillators.
    const base = ctx.createOscillator();
    base.type = 'sine';
    base.frequency.setValueAtTime(HUM_BASE_HZ, ctx.currentTime);
    const overtone = ctx.createOscillator();
    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(HUM_BASE_HZ * 2, ctx.currentTime);
    const overtoneGain = ctx.createGain();
    overtoneGain.gain.value = 0.35;
    base.connect(gain);
    overtone.connect(overtoneGain);
    overtoneGain.connect(gain);
    base.start();
    overtone.start();
    const stop = () => {
      try {
        base.stop(ctx.currentTime + 0.05);
        overtone.stop(ctx.currentTime + 0.05);
      } catch {
        // Already stopped.
      }
      base.disconnect();
      overtone.disconnect();
      overtoneGain.disconnect();
      gain.disconnect();
      if (this.humStop === stop) {
        this.humStop = null;
        this.ctxHumGain = null;
        this.humSource = null;
      }
    };
    this.humStop = stop;
    this.ctxHumGain = gain;
  }

  /** Installs pre-rendered SFX buffers; runtime playback uses these first. */
  public setPreloaded(bank: SfxBank, loops?: SfxLoopBuffers): void {
    this.bank = bank;
    this.loops = loops ?? null;
  }

  public get hasPreloaded(): boolean {
    return Object.keys(this.bank).length > 0;
  }

  /**
   * Marks that the page has received a user gesture, then creates/resumes the
   * audio context. Browsers block audio until a gesture; simulation-driven
   * sounds are dropped until `arm()` has been called from one.
   */
  public arm(): void {
    this.armed = true;
    this.unlock();
    if (this.humLevel > 0 && !this.humStop) {
      this.startHumSource();
    }
  }

  /**
   * Renders every SFX recipe + the pad loops into buffers so runtime playback
   * never synthesizes. Resolves whether preload succeeded.
   */
  public async preload(sampleRate = 48_000, variants = 3): Promise<boolean> {
    try {
      const { bank, loops } = await renderSfxBank(sampleRate, variants);
      this.setPreloaded(bank, loops);
      return true;
    } catch {
      return false;
    }
  }

  public get isArmed(): boolean {
    return this.armed;
  }

  public unlock(): SfxContext | null {
    if (typeof window === 'undefined') {
      return null;
    }
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) {
        return null;
      }
      const ctx = new AudioCtx();
      // Pre-rendered buffers already carry their own envelope/normalization,
      // so the shared compressor is only needed for live synthesis.
      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : this.volume;
      if (this.hasPreloaded) {
        master.connect(ctx.destination);
      } else {
        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -6;
        compressor.knee.value = 12;
        compressor.ratio.value = 4;
        compressor.attack.value = 0.003;
        compressor.release.value = 0.1;
        compressor.connect(master);
        master.connect(ctx.destination);
      }

      const length = Math.floor(ctx.sampleRate * NOISE_SECONDS);
      const noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let index = 0; index < length; index += 1) {
        data[index] = Math.random() * 2 - 1;
      }

      this.ctx = ctx;
      this.master = master;
      this.noiseBuffer = noiseBuffer;
    }
    if (this.ctx instanceof AudioContext && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public get isUnlocked(): boolean {
    return this.ctx !== null;
  }

  public get isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(
        muted ? 0 : this.volume,
        this.ctx.currentTime,
        0.02,
      );
    }
    if (muted) {
      this.stopLoops();
    } else if (this.humLevel > 0 && !this.humStop) {
      this.startHumSource();
    }
  }

  public setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.master && this.ctx && !this.muted) {
      this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
    }
  }

  /**
   * Plays a one-shot sound. With an explicit `variant` the matching pre-rendered
   * take is used (switch recipes such as `cheat-god`/`cheat-redpill` use 0/1);
   * without one a random take is picked for variety.
   */
  public play(event: SfxEvent, variant?: number): void {
    const buffer = this.pickBuffer(event, variant);
    if (buffer) {
      this.playBuffer(buffer);
      return;
    }
    const recipe = SOUNDS[event];
    if (!recipe) {
      return;
    }
    const liveVariant = variant ?? 1;
    this.playLive((voice) => recipe(voice, liveVariant));
  }

  private pickBuffer(
    event: SfxEvent,
    variant: number | undefined,
  ): AudioBuffer | null {
    const buffers = this.bank[event];
    if (!buffers || buffers.length === 0) {
      return null;
    }
    // Bank indices match the render variant indices: 0 = off, 1 = on for
    // switch recipes and 3 jittered takes for ordinary one-shots.
    if (variant !== undefined) {
      const index = Math.max(0, Math.min(buffers.length - 1, variant));
      return buffers[index] ?? null;
    }
    return buffers[Math.floor(Math.random() * buffers.length)] ?? null;
  }

  private playBuffer(buffer: AudioBuffer): void {
    if (this.muted || !this.armed) {
      return;
    }
    const ctx = this.unlock();
    if (!ctx || !this.master) {
      return;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(this.master);
    source.start();
  }

  private playLive(schedule: (voice: Voice) => void): void {
    if (this.muted || !this.armed) {
      return;
    }
    const ctx = this.unlock();
    if (!ctx || !this.master || !this.noiseBuffer) {
      return;
    }
    schedule(buildVoice(ctx, this.master, this.noiseBuffer));
  }

  /**
   * Rising soft ticking hum over `durationMs` (default 666 ms =
   * PURCHASE_DWELL_SECONDS). Returns a stop handle.
   */
  public startPadDwell(durationMs = 666): () => void {
    this.stopPadDwell();
    if (this.muted || !this.armed) {
      return () => {};
    }
    const ctx = this.unlock();
    if (!ctx || !this.master) {
      return () => {};
    }
    const start = ctx.currentTime;
    const duration = durationMs / 1000;
    const dwellBuffer = this.loops?.dwell[0];
    if (dwellBuffer) {
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      source.buffer = dwellBuffer;
      source.playbackRate.value = Math.max(
        0.6,
        Math.min(2.5, DWELL_BUFFER_SECONDS / duration),
      );
      gain.gain.value = 1;
      source.connect(gain);
      gain.connect(this.master);
      const stopAt = ctx.currentTime + duration;
      source.start();
      source.stop(stopAt + 0.02);
      const stop = () => {
        const now = ctx.currentTime;
        gain.gain.cancelScheduledValues(now);
        gain.gain.setTargetAtTime(0, now, 0.02);
        try {
          source.stop(now + 0.06);
        } catch {
          // Source already stopped (dwell finished naturally).
        }
        if (this.dwellStop === stop) {
          this.dwellStop = null;
        }
      };
      this.dwellStop = stop;
      return stop;
    }
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, start);
    osc.frequency.exponentialRampToValueAtTime(420, start + duration);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(0.14, start + 0.05);
    gain.gain.setValueAtTime(0.14, start + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(start);

    const stop = () => {
      const now = ctx.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0.0001, now, 0.02);
      osc.stop(now + 0.08);
      if (this.dwellStop === stop) {
        this.dwellStop = null;
      }
    };
    this.dwellStop = stop;
    return stop;
  }

  public stopPadDwell(): void {
    this.dwellStop?.();
  }

  /** Gentle coin-drop bubbling loop while banking. Returns a stop handle. */
  public startPadBank(): () => void {
    this.stopPadBank();
    if (this.muted || !this.armed || typeof window === 'undefined') {
      return () => {};
    }
    const ctx = this.unlock();
    if (!ctx || !this.master) {
      return () => {};
    }
    const bankBuffer = this.loops?.bank[0];
    if (bankBuffer) {
      const source = ctx.createBufferSource();
      source.buffer = bankBuffer;
      source.loop = true;
      source.connect(this.master);
      source.start();
      const stop = () => {
        try {
          source.stop(ctx.currentTime + 0.02);
        } catch {
          // Already stopped.
        }
        source.disconnect();
        if (this.bankStop === stop) {
          this.bankStop = null;
        }
      };
      this.bankStop = stop;
      return stop;
    }
    if (!this.noiseBuffer) {
      return () => {};
    }
    const master = this.master;
    const noiseBuffer = this.noiseBuffer;
    const timer = window.setInterval(() => {
      const p = jitter(0.92, 1.12);
      const voice = buildVoice(ctx, master, noiseBuffer);
      voice.tone(['sine', 780 * p, 1080 * p, 0.09, 0.12]);
    }, 170);
    const stop = () => {
      window.clearInterval(timer);
      if (this.bankStop === stop) {
        this.bankStop = null;
      }
    };
    this.bankStop = stop;
    return stop;
  }

  public stopPadBank(): void {
    this.bankStop?.();
  }

  /** Stops pad-related loops only (dwell/bank), keeping the data-center hum. */
  public stopPadLoops(): void {
    this.stopPadDwell();
    this.stopPadBank();
  }

  /** Stops all looped effects. Call when the scene unmounts or the game resets. */
  public stopLoops(): void {
    this.stopPadDwell();
    this.stopPadBank();
    this.stopDataCenterHum();
  }
}

export const sfx = new EggTowerSfx();
