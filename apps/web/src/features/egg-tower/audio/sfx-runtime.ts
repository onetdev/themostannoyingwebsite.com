'use client';

import {
  buildVoice,
  DWELL_BUFFER_SECONDS,
  HUM_BASE_GAIN,
  HUM_BASE_HZ,
  HUM_GAIN_PER_LEVEL,
  HUM_MAX_LEVEL,
  HUM_PITCH_PER_LEVEL,
  jitter,
  MASTER_GAIN,
  NOISE_SECONDS,
  type SfxBank,
  type SfxContext,
  type SfxEvent,
  type SfxLoopBuffers,
  SOUNDS,
  type Voice,
} from './sfx-definitions';
import { renderSfxBank } from './sfx-render';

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
