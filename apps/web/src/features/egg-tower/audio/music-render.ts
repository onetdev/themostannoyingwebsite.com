'use client';

import type * as ToneModule from 'tone';
import {
  type BassDegree,
  getMusicLoopSeconds,
  LOOP_BARS,
  LOOP_STEPS,
  MUSIC_PLAYLIST,
  MUSIC_TRACKS,
  type MusicBuffers,
  type MusicTrack,
  type MusicTrackData,
  midiToFrequency,
  STEPS_PER_BAR,
} from './music-tracks';

/** Tone.js offline renderer for the procedural OST loops. */
export const MUSIC_SAMPLE_RATE = 24_000;
const RENDER_TAIL_SECONDS = 1.2;

export interface MusicRenderProgress {
  track: MusicTrack;
  done: number;
  total: number;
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

type Effects = {
  output: ToneModule.Gain;
  reverb: ToneModule.Reverb;
  delay: ToneModule.FeedbackDelay;
};

function createEffects(Tone: typeof ToneModule, data: MusicTrackData): Effects {
  const output = new Tone.Gain(1).toDestination();
  const reverb = new Tone.Reverb({
    decay: data.padMode ? 2.4 : 1.5,
    preDelay: data.padMode ? 0.02 : 0.015,
    wet: data.padMode ? 0.38 : 0.2,
  }).connect(output);
  const delay = new Tone.FeedbackDelay({
    delayTime: data.padMode ? 0.44 : 0.32,
    feedback: data.padMode ? 0.32 : 0.22,
    wet: data.padMode ? 0.3 : 0.16,
  }).connect(output);
  return { output, reverb, delay };
}

function createChordSynth(
  Tone: typeof ToneModule,
  data: MusicTrackData,
  effects: Effects,
) {
  const { output, reverb, delay } = effects;
  const chordSynth = data.padMode
    ? new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'sawtooth' },
        envelope: { attack: 0.55, decay: 0.8, sustain: 0.62, release: 1.6 },
      })
    : new Tone.PolySynth(Tone.FMSynth, {
        harmonicity: 2,
        modulationIndex: 3.5,
        oscillator: { type: 'sine' },
        envelope: { attack: 0.015, decay: 0.9, sustain: 0.24, release: 1.1 },
        modulationEnvelope: {
          attack: 0.01,
          decay: 0.3,
          sustain: 0.1,
          release: 0.4,
        },
      });
  chordSynth.volume.value = data.padMode ? -8 : -13;
  chordSynth.connect(data.padMode ? reverb : output);
  chordSynth.connect(reverb);
  chordSynth.connect(delay);
  return chordSynth;
}

function createDrumSynths(Tone: typeof ToneModule, output: ToneModule.Gain) {
  const kick = new Tone.MembraneSynth({
    pitchDecay: 0.04,
    octaves: 2.8,
    oscillator: { type: 'sine' },
    envelope: { attack: 0.002, decay: 0.2, sustain: 0, release: 0.12 },
  });
  kick.volume.value = -10;
  kick.connect(output);
  const shaker = new Tone.NoiseSynth({
    noise: { type: 'white' },
    envelope: { attack: 0.002, decay: 0.055, sustain: 0, release: 0.02 },
  });
  shaker.volume.value = -21;
  shaker.connect(output);
  return { kick, shaker };
}

function createTrackChain(Tone: typeof ToneModule, data: MusicTrackData) {
  const effects = createEffects(Tone, data);
  const { output, reverb, delay } = effects;
  const chordSynth = createChordSynth(Tone, data, effects);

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

  const drums = data.drums ? createDrumSynths(Tone, output) : null;

  return {
    reverb,
    delay,
    chordSynth,
    melodySynth,
    bass,
    kick: drums?.kick ?? null,
    shaker: drums?.shaker ?? null,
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
  const note = data.melody[step % data.melody.length];
  if (note === null || note === undefined) return;
  chain.melodySynth.triggerAttackRelease(
    midiToFrequency(note),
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
 * effect tail is wrapped back onto the loop start so buffers loop seamlessly;
 * Tone.js is loaded on demand here.
 */
export async function renderMusicBuffers(
  sampleRate = MUSIC_SAMPLE_RATE,
  onProgress?: (progress: MusicRenderProgress) => void,
): Promise<MusicBuffers> {
  const Tone = await import('tone');
  const tracks = MUSIC_PLAYLIST;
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
