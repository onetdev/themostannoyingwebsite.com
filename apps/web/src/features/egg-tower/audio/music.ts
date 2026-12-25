'use client';

/**
 * Procedural Web Audio music engine for Egg Tower.
 *
 * Three seamless tracks (warm jazz-farm `morning`, bouncy `bustle`, dreamy
 * night pads) are authored in `music-tracks.ts` and rendered once during the
 * loading screen via `Tone.Offline` (`music-render.ts`) into plain
 * `AudioBuffer`s. Runtime playback (`music-player.ts`) plays them back-to-back
 * as a looping OST playlist through a native AudioContext, so no synthesis
 * happens during gameplay. Tone.js is imported dynamically only when the
 * preload runs; it never ships in the initial route bundle.
 */

export { EggTowerMusic, music } from './music-player';
export type { MusicRenderProgress } from './music-render';
export {
  MUSIC_SAMPLE_RATE,
  renderMusicBuffers,
  wrapRenderedLoop,
} from './music-render';
export * from './music-tracks';
