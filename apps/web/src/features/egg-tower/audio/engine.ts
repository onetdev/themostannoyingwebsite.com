'use client';

/**
 * Procedural Web Audio SFX engine for Egg Tower.
 *
 * Sounds are described as compact tone/noise rows in `sfx-definitions.ts`.
 * During the game's loading screen every recipe is rendered once into
 * `AudioBuffer`s with an `OfflineAudioContext` (`sfx-render.ts`), so runtime
 * playback only starts buffer sources and never synthesizes oscillators. The
 * runtime player lives in `sfx-runtime.ts`.
 */

export * from './sfx-definitions';
export * from './sfx-render';
export * from './sfx-runtime';
