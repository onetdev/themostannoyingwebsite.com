'use client';

import { BUILDINGS_RECIPES } from './recipes/buildings';
import { CHEATS_RECIPES } from './recipes/cheats';
import { CORE_RECIPES } from './recipes/core';
import { FARM_RECIPES } from './recipes/farm';
import { STATE_RECIPES } from './recipes/state';

import type { SoundBuilder } from './types';

/** Sound recipes keyed by event name. */
export const SOUNDS = {
  ...CORE_RECIPES,
  ...FARM_RECIPES,
  ...BUILDINGS_RECIPES,
  ...STATE_RECIPES,
  ...CHEATS_RECIPES,
} as Record<import('./types').SfxEvent, SoundBuilder>;

export const SFX_EVENTS = Object.keys(SOUNDS) as import('./types').SfxEvent[];

/** Pre-rendered sound buffers, keyed by event and variant index. */
export type SfxBank = Partial<
  Record<import('./types').SfxEvent, AudioBuffer[]>
>;

export interface SfxLoopBuffers {
  dwell: AudioBuffer[];
  bank: AudioBuffer[];
  /** Low server-rack electrical hum loop for the data center. */
  hum: AudioBuffer[];
}

export * from './constants';
export * from './helpers';
export * from './types';
export { buildVoice } from './voice';
