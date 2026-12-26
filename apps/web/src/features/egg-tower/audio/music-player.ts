'use client';

import type { MusicBuffers, MusicTrack } from './music-tracks';
import { MUSIC_PLAYLIST } from './music-tracks';

/** Native AudioBuffer playlist player for the pre-rendered Egg Tower OST. */
// Kept below the SFX master gain (0.7) so the background music stays a bed
// under gameplay sounds.
const NATIVE_GAIN = 0.5;
const CROSSFADE_SECONDS = 0.35;
const FADE_TIME_CONSTANT = 0.08;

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

function getNextPlaylistTrack(track: MusicTrack): MusicTrack {
  const index = MUSIC_PLAYLIST.indexOf(track);
  const nextIndex = index < 0 ? 0 : (index + 1) % MUSIC_PLAYLIST.length;
  return MUSIC_PLAYLIST[nextIndex] ?? 'morning';
}

export class EggTowerMusic {
  private buffers: MusicBuffers | null = null;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private current: PlayingTrack | null = null;
  private currentTrack: MusicTrack | null = null;
  private lastTrack: MusicTrack | null = null;
  private shouldPlay = false;
  private armed = false;
  private muted = false;
  private volume = NATIVE_GAIN;
  private advanceTimer: ReturnType<typeof setTimeout> | null = null;
  private teardownTimers = new Set<ReturnType<typeof setTimeout>>();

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

  /** Starts or pauses the looping OST playlist. */
  public setPlaying(playing: boolean): void {
    if (this.shouldPlay === playing) {
      return;
    }
    this.shouldPlay = playing;
    this.syncPlayback();
  }

  /**
   * Restarts the playlist from the beginning while keeping it playing. Used
   * when the farm resets so the OST starts over with the fresh game.
   */
  public restart(): void {
    this.lastTrack = null;
    this.halt();
    this.syncPlayback();
  }

  /** Stops playback and resets the playlist position (used on unmount). */
  public stop(): void {
    this.shouldPlay = false;
    this.lastTrack = null;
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
    const shouldPlay =
      this.armed && !this.muted && this.shouldPlay && this.buffers !== null;
    if (!shouldPlay) {
      this.halt();
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx || !this.master) {
      return;
    }
    if (this.current !== null) {
      return;
    }
    this.startTrack(this.lastTrack ?? MUSIC_PLAYLIST[0] ?? 'morning', ctx);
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
    source.loop = false;
    source.connect(gain);
    gain.connect(this.master);
    source.start(now);

    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(this.volume, now, FADE_TIME_CONSTANT);

    this.current = { source, gain };
    this.currentTrack = track;
    this.lastTrack = track;
    this.clearAdvanceTimer();
    const advanceAt = Math.max(0, (buffer.duration - CROSSFADE_SECONDS) * 1000);
    this.advanceTimer = setTimeout(() => {
      this.advanceTimer = null;
      this.advancePlaylist(track);
    }, advanceAt);
  }

  private advancePlaylist(finishedTrack: MusicTrack): void {
    if (
      !this.armed ||
      this.muted ||
      !this.shouldPlay ||
      this.buffers === null
    ) {
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx || !this.master) {
      return;
    }
    if (this.current !== null) {
      this.fadeOut(this.current, ctx.currentTime);
      this.current = null;
    }
    this.startTrack(getNextPlaylistTrack(finishedTrack), ctx);
  }

  private fadeOut(playing: PlayingTrack, now: number): void {
    const { source, gain } = playing;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0, now, FADE_TIME_CONSTANT);
    const timer = setTimeout(
      () => {
        this.teardownTimers.delete(timer);
        try {
          source.stop();
        } catch {
          // Already stopped.
        }
        source.disconnect();
        gain.disconnect();
      },
      CROSSFADE_SECONDS * 1000 + 120,
    );
    this.teardownTimers.add(timer);
  }

  private clearAdvanceTimer(): void {
    if (this.advanceTimer !== null) {
      clearTimeout(this.advanceTimer);
      this.advanceTimer = null;
    }
  }

  private halt(): void {
    this.clearAdvanceTimer();
    if (this.ctx && this.master) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(0, now, FADE_TIME_CONSTANT);
    }
    if (this.current) {
      try {
        this.current.source.stop();
      } catch {
        // Already stopped.
      }
      this.current.source.disconnect();
      this.current.gain.disconnect();
      this.current = null;
    }
    for (const timer of this.teardownTimers) {
      clearTimeout(timer);
    }
    this.teardownTimers.clear();
    this.currentTrack = null;
  }
}

export const music = new EggTowerMusic();
