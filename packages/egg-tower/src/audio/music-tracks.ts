'use client';

/**
 * Authored procedural OST data for Egg Tower: three 4-bar loops written as
 * MIDI note arrays. Kept free of Tone.js so the player bundle and tests can
 * read track metadata without pulling the synth.
 */

export type MusicTrack = 'morning' | 'bustle' | 'night';

export type MusicBuffers = Record<MusicTrack, AudioBuffer>;

/** OST playback order; wraps from the last track back to the first. */
export const MUSIC_PLAYLIST: readonly MusicTrack[] = [
  'morning',
  'bustle',
  'night',
];

/** Bass scale degree relative to the current bar's chord: 0 root, 1 third, 2 fifth, 3 octave. */
export type BassDegree = 0 | 1 | 2 | 3;

export interface MusicTrackData {
  bpm: number;
  /** Fraction of a 16th note that delays off-beat steps (0 = straight). */
  swing: number;
  padMode: boolean;
  drums: boolean;
  /** Sparse off-beat chord comping on step 10 of each bar. */
  comping: boolean;
  /** Root-position chords (lowest note first), one per bar. */
  chords: readonly (readonly number[])[];
  /** 16-step bass rhythm per bar, expressed as chord degrees. */
  bass: readonly (BassDegree | null)[];
  /** 64-step melody over the four-bar progression. */
  melody: readonly (number | null)[];
}

export const STEPS_PER_BAR = 16;
export const LOOP_STEPS = 64;
export const LOOP_BARS = 4;

export const MUSIC_TRACKS: Record<MusicTrack, MusicTrackData> = {
  // 1. Morning / Farm Day — warm jazzy Maj9/Min9 loop (100 BPM).
  // Fmaj9 | Dm9 | Bbmaj7 | C13
  morning: {
    bpm: 100,
    swing: 0.12,
    padMode: false,
    drums: true,
    comping: false,
    chords: [
      [53, 57, 60, 64, 67],
      [50, 53, 57, 60, 64],
      [46, 50, 53, 57, 60],
      [48, 52, 55, 58, 62],
    ],
    bass: [
      0,
      null,
      null,
      null,
      0,
      null,
      2,
      null,
      0,
      null,
      null,
      null,
      0,
      null,
      2,
      null,
    ],
    melody: [
      72,
      null,
      null,
      74,
      null,
      null,
      76,
      null,
      null,
      72,
      null,
      null,
      69,
      null,
      null,
      null,
      74,
      null,
      null,
      72,
      null,
      69,
      null,
      null,
      67,
      null,
      69,
      null,
      72,
      null,
      null,
      null,
    ],
  },

  // 2. Bustle / Rush Hour — upbeat bouncy city-builder groove (118 BPM).
  // Cmaj9 | Am11 | Fmaj9 | G9sus4
  bustle: {
    bpm: 118,
    swing: 0.16,
    padMode: false,
    drums: true,
    comping: true,
    chords: [
      [48, 52, 55, 59, 62],
      [45, 48, 52, 55, 62],
      [41, 45, 48, 52, 55],
      [43, 48, 50, 53, 57],
    ],
    bass: [
      0,
      null,
      0,
      null,
      1,
      null,
      2,
      null,
      0,
      null,
      0,
      null,
      1,
      null,
      2,
      null,
    ],
    melody: [
      76,
      null,
      74,
      null,
      72,
      null,
      null,
      79,
      null,
      76,
      null,
      74,
      null,
      null,
      72,
      null,
      77,
      null,
      76,
      null,
      72,
      null,
      null,
      69,
      71,
      null,
      72,
      null,
      74,
      null,
      79,
      null,
    ],
  },

  // 3. Night — lush, slow detuned synth & floating arp (74 BPM).
  // Emaj7 | C#m9 | Amaj9 | Badd9
  night: {
    bpm: 74,
    swing: 0,
    padMode: true,
    drums: false,
    comping: false,
    chords: [
      [52, 56, 59, 63, 66],
      [49, 52, 56, 59, 63],
      [45, 49, 52, 56, 59],
      [47, 51, 54, 59, 61],
    ],
    bass: [
      0,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
    ],
    melody: [
      76,
      null,
      79,
      null,
      83,
      null,
      76,
      null,
      75,
      null,
      78,
      null,
      83,
      null,
      75,
      null,
      73,
      null,
      76,
      null,
      80,
      null,
      73,
      null,
      71,
      null,
      75,
      null,
      78,
      null,
      83,
      null,
    ],
  },
};

export function midiToFrequency(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

/** Length of one 64-step loop for a track. */
export function getMusicLoopSeconds(track: MusicTrack): number {
  const data = MUSIC_TRACKS[track];
  return (LOOP_BARS * STEPS_PER_BAR * 60) / data.bpm / 4;
}
