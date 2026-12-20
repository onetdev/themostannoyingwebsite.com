'use client';

/**
 * Procedural Web Audio music engine for Egg Tower.
 *
 * Three seamless loopable tracks (warm jazz-farm `morning`, bouncy `bustle`,
 * dreamy night pads) are synthesized at runtime with oscillators and a short
 * noise buffer, so no audio assets are needed. Playback follows the shared
 * browser-autoplay rules: it stays silent until `arm()` is called from a user
 * gesture, shares the global sound preference via `setMuted()`, and follows
 * the day/night cycle via `setTrack()`.
 */

import { type DayPhase, getDayPhase } from '../game/day-cycle';

export type MusicTrack = 'morning' | 'bustle' | 'night';

const SCHEDULER_INTERVAL_MS = 25;
const LOOKAHEAD_SECONDS = 0.12;
const LOOKAHEAD_RESET_SECONDS = 0.25;
const TRACK_BUS_FADE_SECONDS = 0.12;
const LOOP_STEPS = 64;
const STEPS_PER_BAR = 16;
const MASTER_VOLUME = 0.24;
const NOISE_SECONDS = 0.5;

/** Bass scale degree relative to the current bar's chord: 0 root, 1 third, 2 fifth, 3 octave. */
type BassDegree = 0 | 1 | 2 | 3;

interface MusicTrackData {
  bpm: number;
  /** Fraction of a 16th note that delays off-beat steps (0 = straight). */
  swing: number;
  padMode: boolean;
  drums: boolean;
  /** Sparse off-beat chord comping on step 10 of each bar. */
  comping: boolean;
  /** Root-position chords (lowest note first) rotated one per bar. */
  chords: readonly (readonly number[])[];
  /** 16-step bass rhythm per bar, expressed as chord degrees. */
  bass: readonly (BassDegree | null)[];
  /** 64-step melody over the four-bar progression. */
  melody: readonly (number | null)[];
}

const TRACKS: Record<MusicTrack, MusicTrackData> = {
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

function jitter(): number {
  return 0.94 + Math.random() * 0.12;
}

interface MusicGraph {
  ctx: AudioContext;
  master: GainNode;
  input: AudioNode;
  delay: DelayNode;
  noiseBuffer: AudioBuffer;
}

interface NoteTiming {
  time: number;
  duration: number;
  gain: number;
}

function createNoiseBuffer(ctx: AudioContext): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * NOISE_SECONDS);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let index = 0; index < length; index += 1) {
    data[index] = Math.random() * 2 - 1;
  }
  return buffer;
}

function createGraph(): MusicGraph | null {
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
  const ctx = new AudioCtor();

  // Master bus with gentle low-pass so music stays warm behind crisp SFX.
  const lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.value = 3200;

  const master = ctx.createGain();
  master.gain.value = 0;
  lowpass.connect(master);
  master.connect(ctx.destination);

  // Subtle tape-style echo for jazz/Rhodes space.
  const delay = ctx.createDelay(1.0);
  delay.delayTime.value = 0.34;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.26;
  const delayFilter = ctx.createBiquadFilter();
  delayFilter.type = 'lowpass';
  delayFilter.frequency.value = 1800;
  delay.connect(delayFilter);
  delayFilter.connect(feedback);
  feedback.connect(delay);
  delayFilter.connect(lowpass);

  return {
    ctx,
    master,
    input: lowpass,
    delay,
    noiseBuffer: createNoiseBuffer(ctx),
  };
}

function rampGain(
  param: AudioParam,
  value: number,
  now: number,
  timeConstant: number,
): void {
  param.cancelScheduledValues(now);
  param.setTargetAtTime(value, now, timeConstant);
}

function playRhodesChord(
  graph: MusicGraph,
  bus: AudioNode,
  notes: readonly number[],
  timing: NoteTiming,
): void {
  const { ctx } = graph;
  notes.forEach((note, index) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = index % 2 === 0 ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(midiToFrequency(note), timing.time);
    osc.detune.setValueAtTime((index - 2) * 2.5, timing.time);

    const start = timing.time;
    const attack = start + 0.025 + index * 0.012;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(timing.gain, attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + timing.duration);

    osc.connect(gain);
    gain.connect(bus);
    osc.start(start);
    osc.stop(start + timing.duration + 0.05);
  });
}

function playPadChord(
  graph: MusicGraph,
  bus: AudioNode,
  notes: readonly number[],
  timing: NoteTiming,
): void {
  const { ctx } = graph;
  notes.forEach((note) => {
    for (const detune of [-7, 7]) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(midiToFrequency(note), timing.time);
      osc.detune.setValueAtTime(detune, timing.time);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, timing.time);
      filter.frequency.exponentialRampToValueAtTime(
        1100,
        timing.time + timing.duration * 0.45,
      );
      filter.frequency.exponentialRampToValueAtTime(
        400,
        timing.time + timing.duration,
      );

      gain.gain.setValueAtTime(0.0001, timing.time);
      gain.gain.linearRampToValueAtTime(
        0.032,
        timing.time + timing.duration * 0.35,
      );
      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        timing.time + timing.duration,
      );

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(bus);
      osc.start(timing.time);
      osc.stop(timing.time + timing.duration + 0.1);
    }
  });
}

function playBass(
  graph: MusicGraph,
  bus: AudioNode,
  frequency: number,
  timing: NoteTiming,
): void {
  const { ctx } = graph;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(frequency, timing.time);

  gain.gain.setValueAtTime(0.0001, timing.time);
  gain.gain.linearRampToValueAtTime(0.22, timing.time + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, timing.time + timing.duration);

  osc.connect(gain);
  gain.connect(bus);
  osc.start(timing.time);
  osc.stop(timing.time + timing.duration + 0.05);
}

function playMelodyNote({
  graph,
  bus,
  frequency,
  timing,
  bellMode,
}: {
  graph: MusicGraph;
  bus: AudioNode;
  frequency: number;
  timing: NoteTiming;
  bellMode: boolean;
}): void {
  const { ctx } = graph;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = bellMode ? 'sine' : 'triangle';
  osc.frequency.setValueAtTime(frequency, timing.time);

  gain.gain.setValueAtTime(0.0001, timing.time);
  gain.gain.linearRampToValueAtTime(timing.gain, timing.time + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, timing.time + timing.duration);

  osc.connect(gain);
  gain.connect(bus);
  osc.start(timing.time);
  osc.stop(timing.time + timing.duration + 0.05);
}

function playBrushKick(
  graph: MusicGraph,
  bus: AudioNode,
  time: number,
  volume: number,
): void {
  const { ctx } = graph;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(110, time);
  osc.frequency.exponentialRampToValueAtTime(42, time + 0.12);

  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.linearRampToValueAtTime(volume, time + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.16);

  osc.connect(gain);
  gain.connect(bus);
  osc.start(time);
  osc.stop(time + 0.18);
}

function playShaker(
  graph: MusicGraph,
  bus: AudioNode,
  time: number,
  volume: number,
): void {
  const { ctx, noiseBuffer } = graph;
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.value = 5200;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.linearRampToValueAtTime(volume, time + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.05);

  source.connect(filter);
  filter.connect(gain);
  gain.connect(bus);
  source.start(time, Math.random() * 0.2);
  source.stop(time + 0.06);
}

interface StepContext {
  track: MusicTrackData;
  step: number;
  time: number;
  graph: MusicGraph;
  bus: AudioNode;
}

function bassMidi(chord: readonly number[], degree: BassDegree): number {
  const root = chord[0] ?? 48;
  if (degree === 0) return root - 12;
  if (degree === 3) return root;
  return (chord[degree] ?? root) - 12;
}

function scheduleChordStep({
  track,
  step,
  time,
  graph,
  bus,
}: StepContext): void {
  const bar = Math.floor(step / STEPS_PER_BAR) % track.chords.length;
  const stepInBar = step % STEPS_PER_BAR;
  const isBarStart = stepInBar === 0;
  const isComp = track.comping && stepInBar === 10;
  if (!isBarStart && !isComp) {
    return;
  }
  const chord = track.chords[bar];
  if (!chord) {
    return;
  }
  const beats = 60 / track.bpm;
  const duration = track.padMode
    ? beats * 4.4
    : beats * (isBarStart ? 3.2 : 1.1);
  const notes = track.padMode ? chord.slice(0, 4) : chord;
  const timing: NoteTiming = {
    time,
    duration,
    gain: isBarStart ? 0.085 : 0.055,
  };
  if (track.padMode) {
    playPadChord(graph, bus, notes, timing);
  } else {
    playRhodesChord(graph, bus, notes, timing);
  }
}

function scheduleBassStep({
  track,
  step,
  time,
  graph,
  bus,
}: StepContext): void {
  const degree = track.bass[step % track.bass.length];
  if (degree === null || degree === undefined) {
    return;
  }
  const bar = Math.floor(step / STEPS_PER_BAR) % track.chords.length;
  const chord = track.chords[bar];
  if (!chord) {
    return;
  }
  const beats = 60 / track.bpm;
  const duration = beats * (track.padMode ? 3.6 : 0.9);
  playBass(graph, bus, midiToFrequency(bassMidi(chord, degree)), {
    time,
    duration,
    gain: 0.22,
  });
}

function scheduleMelodyStep({
  track,
  step,
  time,
  graph,
  bus,
}: StepContext): void {
  const note = track.melody[step % track.melody.length];
  if (note === null || note === undefined) {
    return;
  }
  const beats = 60 / track.bpm;
  playMelodyNote({
    graph,
    bus,
    frequency: midiToFrequency(note),
    timing: {
      time,
      duration: beats * (track.padMode ? 1.8 : 0.8),
      gain: track.padMode ? 0.08 : 0.095,
    },
    bellMode: track.padMode,
  });
}

function scheduleDrumStep({
  track,
  step,
  time,
  graph,
  bus,
}: StepContext): void {
  if (!track.drums) {
    return;
  }
  const stepInBar = step % STEPS_PER_BAR;
  if (stepInBar % 4 === 0) {
    playBrushKick(graph, bus, time, 0.14);
  }
  if (stepInBar % 2 === 0 || stepInBar % 4 === 3) {
    playShaker(
      graph,
      bus,
      time,
      (stepInBar % 4 === 2 ? 0.045 : 0.025) * jitter(),
    );
  }
}

export class EggTowerMusic {
  private graph: MusicGraph | null = null;
  private trackBus: GainNode | null = null;
  private armed = false;
  private muted = false;
  private volume = MASTER_VOLUME;
  private desiredTrack: MusicTrack | null = null;
  private currentTrack: MusicTrack | null = null;
  private timerId: number | null = null;
  private step = 0;
  private nextNoteTime = 0;

  /**
   * Marks that the page has received a user gesture, then creates/resumes the
   * audio context. Browsers block audio until a gesture, so music stays silent
   * until `arm()` is called from one.
   */
  public arm(): void {
    this.armed = true;
    this.ensureGraph();
    this.syncPlayback();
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

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.syncPlayback();
  }

  public setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.graph && this.currentTrack && !this.muted) {
      rampGain(
        this.graph.master.gain,
        this.volume,
        this.graph.ctx.currentTime,
        0.05,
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

  private ensureGraph(): MusicGraph | null {
    if (!this.graph) {
      const graph = createGraph();
      if (!graph) {
        return null;
      }
      this.graph = graph;
    }
    if (this.graph.ctx.state === 'suspended') {
      void this.graph.ctx.resume();
    }
    return this.graph;
  }

  private syncPlayback(): void {
    const desired = this.desiredTrack;
    const shouldPlay = this.armed && !this.muted && desired !== null;
    if (!shouldPlay || desired === null) {
      this.halt();
      return;
    }
    const graph = this.ensureGraph();
    if (!graph) {
      return;
    }
    const now = graph.ctx.currentTime;
    if (this.currentTrack === desired && this.timerId !== null) {
      return;
    }
    if (this.currentTrack !== null) {
      this.fadeTrackBus(this.trackBus, now);
      this.trackBus = null;
    }
    this.startTrack(desired, graph);
  }

  private startTrack(track: MusicTrack, graph: MusicGraph): void {
    const { ctx } = graph;
    const now = ctx.currentTime;
    const bus = ctx.createGain();
    bus.gain.value = 1;
    bus.connect(graph.input);
    bus.connect(graph.delay);

    this.trackBus = bus;
    this.currentTrack = track;
    this.step = 0;
    this.nextNoteTime = now + 0.1;
    rampGain(graph.master.gain, this.volume, now, 0.12);

    if (this.timerId === null) {
      this.timerId = window.setInterval(
        () => this.scheduler(),
        SCHEDULER_INTERVAL_MS,
      );
    }
    this.scheduler();
  }

  private fadeTrackBus(bus: GainNode | null, now: number): void {
    if (!bus) {
      return;
    }
    bus.gain.cancelScheduledValues(now);
    bus.gain.setValueAtTime(bus.gain.value, now);
    bus.gain.linearRampToValueAtTime(0.0001, now + TRACK_BUS_FADE_SECONDS);
    window.setTimeout(() => bus.disconnect(), 500);
  }

  private halt(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.graph) {
      rampGain(this.graph.master.gain, 0, this.graph.ctx.currentTime, 0.08);
      this.fadeTrackBus(this.trackBus, this.graph.ctx.currentTime);
      this.trackBus = null;
    }
    this.currentTrack = null;
    this.step = 0;
  }

  /** Stops playback and clears the desired track (used on unmount). */
  public stop(): void {
    this.desiredTrack = null;
    this.halt();
  }

  private scheduler(): void {
    const graph = this.graph;
    const trackName = this.currentTrack;
    const bus = this.trackBus;
    if (!graph || !trackName || !bus) {
      return;
    }
    const { ctx } = graph;
    if (ctx.state === 'suspended') {
      return;
    }
    const now = ctx.currentTime;
    if (this.nextNoteTime < now - LOOKAHEAD_RESET_SECONDS) {
      this.nextNoteTime = now + 0.05;
    }
    const track = TRACKS[trackName];
    const baseDur = 60 / track.bpm / 4;
    while (this.nextNoteTime < now + LOOKAHEAD_SECONDS) {
      const stepContext: StepContext = {
        track,
        step: this.step,
        time: this.nextNoteTime,
        graph,
        bus,
      };
      scheduleChordStep(stepContext);
      scheduleBassStep(stepContext);
      scheduleMelodyStep(stepContext);
      scheduleDrumStep(stepContext);

      const isOdd = this.step % 2 === 1;
      const swingOffset = isOdd
        ? -track.swing * baseDur
        : track.swing * baseDur;
      this.nextNoteTime += baseDur + swingOffset;
      this.step = (this.step + 1) % LOOP_STEPS;
    }
  }
}

export const music = new EggTowerMusic();
