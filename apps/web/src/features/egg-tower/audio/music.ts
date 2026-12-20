'use client';

/**
 * Procedural Web Audio music engine for Egg Tower.
 *
 * Three seamless loopable tracks (warm jazz-farm `morning`, bouncy `bustle`,
 * dreamy night pads) are authored with Tone.js instruments and rendered once
 * during the loading screen via `Tone.Offline` into plain `AudioBuffer`s.
 * Runtime playback just loops those buffers through a native AudioContext, so
 * no synthesis or scheduling happens during gameplay.
 *
 * Tone.js is imported dynamically only when the preload runs; it never ships
 * in the initial route bundle.
 */

import type * as ToneModule from 'tone';
import { type DayPhase, getDayPhase } from '../game/day-cycle';

export type MusicTrack = 'morning' | 'bustle' | 'night';

export type MusicBuffers = Record<MusicTrack, AudioBuffer>;

const NATIVE_GAIN = 0.9;
const CROSSFADE_SECONDS = 0.35;
const FADE_TIME_CONSTANT = 0.08;
const MUSIC_SAMPLE_RATE = 24_000;
const RENDER_TAIL_SECONDS = 1.2;

/** Bass scale degree relative to the current bar's chord: 0 root, 1 third, 2 fifth, 3 octave. */
type BassDegree = 0 | 1 | 2 | 3;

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

const STEPS_PER_BAR = 16;
const LOOP_STEPS = 64;
const LOOP_BARS = 4;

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

export function getMusicTrackForPhase(phase: DayPhase): MusicTrack {
  if (phase === 'night') {
    return 'night';
  }
  if (phase === 'morning') {
    return 'morning';
  }
  return 'bustle';
}

export function getMusicTrackForElapsed(elapsed: number): MusicTrack {
  return getMusicTrackForPhase(getDayPhase(elapsed));
}

function midiToFrequency(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

/** Length of one 64-step loop for a track. */
export function getMusicLoopSeconds(track: MusicTrack): number {
  const data = MUSIC_TRACKS[track];
  return (LOOP_BARS * STEPS_PER_BAR * 60) / data.bpm / 4;
}

function bassMidi(chord: readonly number[], degree: BassDegree): number {
  const root = chord[0] ?? 48;
  if (degree === 0) return root - 12;
  if (degree === 3) return root;
  return (chord[degree] ?? root) - 12;
}

function swingOffset(
  step: number,
  data: MusicTrackData,
  baseDur: number,
): number {
  const isOdd = step % 2 === 1;
  return isOdd ? -data.swing * baseDur : data.swing * baseDur;
}

function stepTime(step: number, data: MusicTrackData, baseDur: number): number {
  let time = 0;
  for (let index = 0; index < step; index += 1) {
    time += baseDur + swingOffset(index, data, baseDur);
  }
  return time;
}

export interface MusicRenderProgress {
  track: MusicTrack;
  done: number;
  total: number;
}

function createTrackChain(Tone: typeof ToneModule, data: MusicTrackData) {
  const output = new Tone.Gain(1).toDestination();
  const reverb = data.padMode
    ? new Tone.Reverb({ decay: 2.4, preDelay: 0.02, wet: 0.38 }).connect(output)
    : new Tone.Reverb({ decay: 1.5, preDelay: 0.015, wet: 0.2 }).connect(
        output,
      );
  const delay = new Tone.FeedbackDelay({
    delayTime: data.padMode ? 0.44 : 0.32,
    feedback: data.padMode ? 0.32 : 0.22,
    wet: data.padMode ? 0.3 : 0.16,
  }).connect(output);

  const chordSynth = data.padMode
    ? new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'sawtooth' },
        envelope: { attack: 0.55, decay: 0.8, sustain: 0.62, release: 1.6 },
      })
    : new Tone.PolySynth(Tone.FMSynth, {
        harmonicity: 2,
        modulationIndex: 3.5,
        oscillator: { type: 'sine' },
        envelope: {
          attack: 0.015,
          decay: 0.9,
          sustain: 0.24,
          release: 1.1,
        },
        modulationEnvelope: {
          attack: 0.01,
          decay: 0.3,
          sustain: 0.1,
          release: 0.4,
        },
      });
  if (data.padMode) {
    chordSynth.volume.value = -8;
    chordSynth.connect(reverb);
    chordSynth.connect(delay);
  } else {
    chordSynth.volume.value = -13;
    chordSynth.connect(output);
    chordSynth.connect(reverb);
    chordSynth.connect(delay);
  }

  const melodySynth = new Tone.PolySynth(Tone.Synth, {
    oscillator: { type: data.padMode ? 'sine' : 'triangle' },
    envelope: data.padMode
      ? { attack: 0.02, decay: 1.2, sustain: 0.15, release: 1.4 }
      : { attack: 0.008, decay: 0.55, sustain: 0.12, release: 0.5 },
  });
  melodySynth.volume.value = data.padMode ? -11 : -10;
  melodySynth.connect(output);
  melodySynth.connect(delay);
  melodySynth.connect(reverb);

  const bass = new Tone.Synth({
    oscillator: { type: 'sine' },
    envelope: { attack: 0.012, decay: 0.5, sustain: 0.35, release: 0.4 },
  });
  bass.volume.value = data.padMode ? -5 : -3;
  bass.connect(output);

  const kick = data.drums
    ? new Tone.MembraneSynth({
        pitchDecay: 0.04,
        octaves: 2.8,
        oscillator: { type: 'sine' },
        envelope: { attack: 0.002, decay: 0.2, sustain: 0, release: 0.12 },
      })
    : null;
  if (kick) {
    kick.volume.value = -10;
    kick.connect(output);
  }

  const shaker = data.drums
    ? new Tone.NoiseSynth({
        noise: { type: 'white' },
        envelope: { attack: 0.002, decay: 0.055, sustain: 0, release: 0.02 },
      })
    : null;
  if (shaker) {
    shaker.volume.value = -21;
    shaker.connect(output);
  }

  return {
    reverb,
    delay,
    chordSynth,
    melodySynth,
    bass,
    kick,
    shaker,
  };
}

type TrackChain = ReturnType<typeof createTrackChain>;

function scheduleChords(
  chain: TrackChain,
  data: MusicTrackData,
  baseDur: number,
  startOffset: number,
): void {
  const barLengthSeconds =
    STEPS_PER_BAR * baseDur - Math.abs(data.swing) * baseDur;
  for (let bar = 0; bar < LOOP_BARS; bar += 1) {
    const chord = data.chords[bar];
    if (!chord) continue;
    const barStep = bar * STEPS_PER_BAR;
    const barTime = startOffset + stepTime(barStep, data, baseDur);
    chain.chordSynth.triggerAttackRelease(
      chord.map((note) => midiToFrequency(note)),
      barLengthSeconds * (data.padMode ? 1.04 : 0.86),
      barTime,
      data.padMode ? 0.85 : 0.72,
    );
    if (data.comping) {
      const compTime = startOffset + stepTime(barStep + 10, data, baseDur);
      chain.chordSynth.triggerAttackRelease(
        chord.slice(1).map((note) => midiToFrequency(note)),
        baseDur * 2.6,
        compTime,
        0.42,
      );
    }
  }
}

interface StepTiming {
  chain: TrackChain;
  data: MusicTrackData;
  step: number;
  time: number;
  baseDur: number;
}

function scheduleBassStep({
  chain,
  data,
  step,
  time,
  baseDur,
}: StepTiming): void {
  const degree = data.bass[step % data.bass.length];
  const bar = Math.floor(step / STEPS_PER_BAR) % data.chords.length;
  const chord = data.chords[bar];
  if (degree === null || degree === undefined || !chord) return;
  chain.bass.triggerAttackRelease(
    midiToFrequency(bassMidi(chord, degree)),
    data.padMode ? baseDur * 8 : baseDur * 3.2,
    time,
    data.padMode ? 0.55 : 0.72,
  );
}

function scheduleMelodyStep({
  chain,
  data,
  step,
  time,
  baseDur,
}: StepTiming): void {
  const melodyNote = data.melody[step % data.melody.length];
  if (melodyNote === null || melodyNote === undefined) return;
  chain.melodySynth.triggerAttackRelease(
    midiToFrequency(melodyNote),
    data.padMode ? baseDur * 6.5 : baseDur * 2.8,
    time,
    data.padMode ? 0.5 : 0.62,
  );
}

function scheduleDrumStep(
  chain: TrackChain,
  baseDur: number,
  stepInBar: number,
  time: number,
): void {
  if (!chain.kick || !chain.shaker) return;
  if (stepInBar % 4 === 0) {
    chain.kick.triggerAttackRelease(
      midiToFrequency(36),
      baseDur * 1.4,
      time,
      stepInBar === 0 ? 0.82 : 0.55,
    );
  }
  if (stepInBar % 2 === 0 || stepInBar % 4 === 3) {
    chain.shaker.triggerAttackRelease(
      baseDur * 0.6,
      time,
      stepInBar % 4 === 2 ? 0.5 : 0.28,
    );
  }
}

function scheduleOfflineTrack(
  Tone: typeof ToneModule,
  data: MusicTrackData,
  startOffset: number,
): Promise<void> {
  const baseDur = 60 / data.bpm / 4;
  const chain = createTrackChain(Tone, data);
  scheduleChords(chain, data, baseDur, startOffset);
  for (let step = 0; step < LOOP_STEPS; step += 1) {
    const time = startOffset + stepTime(step, data, baseDur);
    const timing: StepTiming = { chain, data, step, time, baseDur };
    scheduleBassStep(timing);
    scheduleMelodyStep(timing);
    if (data.drums) {
      scheduleDrumStep(chain, baseDur, step % STEPS_PER_BAR, time);
    }
  }
  return chain.reverb.ready;
}

/**
 * Copies the rendered loop into a new buffer, wrapping the effect tail that
 * rings past the loop end back onto the start so the loop is seamless.
 */
export function wrapRenderedLoop(
  rendered: AudioBuffer,
  loopFrames: number,
): AudioBuffer {
  const channels = rendered.numberOfChannels;
  const context = new OfflineAudioContext(1, 1, rendered.sampleRate);
  const output = context.createBuffer(
    channels,
    loopFrames,
    rendered.sampleRate,
  );
  const totalFrames = rendered.length;
  for (let channel = 0; channel < channels; channel += 1) {
    const input = rendered.getChannelData(channel);
    const target = output.getChannelData(channel);
    const copyFrames = Math.min(loopFrames, totalFrames);
    for (let index = 0; index < copyFrames; index += 1) {
      target[index] = input[index] ?? 0;
    }
    for (let index = loopFrames; index < totalFrames; index += 1) {
      const wrapped = (index - loopFrames) % loopFrames;
      target[wrapped] = (target[wrapped] ?? 0) + (input[index] ?? 0);
    }
  }
  return output;
}

/**
 * Renders all music tracks into `AudioBuffer`s using `Tone.Offline`. The
 * effect tail is wrapped back onto the loop start so buffers loop
 * seamlessly; Tone.js is loaded on demand here.
 */
export async function renderMusicBuffers(
  sampleRate = MUSIC_SAMPLE_RATE,
  onProgress?: (progress: MusicRenderProgress) => void,
): Promise<MusicBuffers> {
  const Tone = await import('tone');
  const tracks: MusicTrack[] = ['morning', 'bustle', 'night'];
  const result = {} as MusicBuffers;

  const renderOne = async (track: MusicTrack) => {
    const trackData = MUSIC_TRACKS[track];
    const loopDuration = getMusicLoopSeconds(track);
    const rendered = await Tone.Offline(
      async () => {
        await scheduleOfflineTrack(Tone, trackData, 0);
      },
      loopDuration + RENDER_TAIL_SECONDS,
      2,
      sampleRate,
    );
    const rawBuffer = rendered.get() as AudioBuffer;
    const loopFrames = Math.max(1, Math.round(loopDuration * sampleRate));
    result[track] = wrapRenderedLoop(rawBuffer, loopFrames);
  };

  let completed = 0;
  await Promise.all(
    tracks.map(async (track) => {
      await renderOne(track);
      completed += 1;
      onProgress?.({ track, done: completed, total: tracks.length });
    }),
  );

  return result;
}

interface PlayingTrack {
  source: AudioBufferSourceNode;
  gain: GainNode;
}

function createAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') {
    return null;
  }
  const AudioCtor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtor) {
    return null;
  }
  return new AudioCtor();
}

export class EggTowerMusic {
  private buffers: MusicBuffers | null = null;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private current: PlayingTrack | null = null;
  private currentTrack: MusicTrack | null = null;
  private desiredTrack: MusicTrack | null = null;
  private armed = false;
  private muted = false;
  private volume = NATIVE_GAIN;
  private fadeTimer: ReturnType<typeof setTimeout> | null = null;

  /** Installs pre-rendered music loops; callable before or after arming. */
  public setBuffers(buffers: MusicBuffers): void {
    this.buffers = buffers;
    if (this.armed) {
      this.syncPlayback();
    }
  }

  public get hasBuffers(): boolean {
    return this.buffers !== null;
  }

  public get isArmed(): boolean {
    return this.armed;
  }

  public get isMuted(): boolean {
    return this.muted;
  }

  public get activeTrack(): MusicTrack | null {
    return this.currentTrack;
  }

  /** Marks that the page has received a user gesture. */
  public arm(): void {
    this.armed = true;
    this.ensureContext();
    this.syncPlayback();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.syncPlayback();
  }

  public setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.master && this.ctx && !this.muted) {
      this.master.gain.setTargetAtTime(
        this.volume,
        this.ctx.currentTime,
        FADE_TIME_CONSTANT,
      );
    }
  }

  /** Sets the desired loop (`null` pauses and fades out the music). */
  public setTrack(track: MusicTrack | null): void {
    if (this.desiredTrack === track) {
      return;
    }
    this.desiredTrack = track;
    this.syncPlayback();
  }

  /** Stops playback and clears the desired track (used on unmount). */
  public stop(): void {
    this.desiredTrack = null;
    this.halt();
  }

  private ensureContext(): AudioContext | null {
    if (!this.ctx) {
      const ctx = createAudioContext();
      if (!ctx) {
        return null;
      }
      const master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);
      this.ctx = ctx;
      this.master = master;
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private syncPlayback(): void {
    const desired = this.desiredTrack;
    const shouldPlay =
      this.armed && !this.muted && desired !== null && this.buffers !== null;
    if (!shouldPlay || desired === null) {
      this.halt();
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx || !this.master) {
      return;
    }
    if (this.currentTrack === desired && this.current !== null) {
      return;
    }
    if (this.current !== null) {
      this.fadeOut(this.current, ctx.currentTime);
      this.current = null;
    }
    this.startTrack(desired, ctx);
  }

  private startTrack(track: MusicTrack, ctx: AudioContext): void {
    const buffer = this.buffers?.[track];
    if (!buffer || !this.master) {
      return;
    }
    const now = ctx.currentTime;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(1, now + CROSSFADE_SECONDS);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(gain);
    gain.connect(this.master);
    source.start(now);

    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(this.volume, now, FADE_TIME_CONSTANT);

    this.current = { source, gain };
    this.currentTrack = track;
  }

  private fadeOut(playing: PlayingTrack, now: number): void {
    const { source, gain } = playing;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0, now, FADE_TIME_CONSTANT);
    const timer = setTimeout(
      () => {
        try {
          source.stop();
        } catch {
          // Already stopped.
        }
        source.disconnect();
        gain.disconnect();
        if (this.fadeTimer === timer) {
          this.fadeTimer = null;
        }
      },
      CROSSFADE_SECONDS * 1000 + 120,
    );
    this.fadeTimer = timer;
  }

  private halt(): void {
    if (this.ctx && this.master) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(0, now, FADE_TIME_CONSTANT);
    }
    if (this.current) {
      this.current.source.stop();
      this.current.source.disconnect();
      this.current.gain.disconnect();
      this.current = null;
    }
    this.currentTrack = null;
  }
}

export const music = new EggTowerMusic();
