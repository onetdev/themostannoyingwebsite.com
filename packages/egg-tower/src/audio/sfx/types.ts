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
  // UFO cow abduction
  | 'ufo-arrive'
  | 'ufo-abduct'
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
  | 'datacenter-block-built'
  | 'datacenter-complete'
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
