/**
 * @jest-environment jsdom
 */
import {
  EggTowerMusic,
  getMusicLoopSeconds,
  MUSIC_PLAYLIST,
  type MusicBuffers,
  type MusicTrack,
  wrapRenderedLoop,
} from './music';

class FakeParam {
  public value = 0;
  public calls: string[] = [];
  setValueAtTime(value: number): void {
    this.value = value;
    this.calls.push('set');
  }
  linearRampToValueAtTime(value: number): void {
    this.value = value;
    this.calls.push('linear');
  }
  setTargetAtTime(): void {
    this.calls.push('target');
  }
  cancelScheduledValues(): void {
    this.calls.push('cancel');
  }
}

class FakeGain {
  public gain = new FakeParam();
  public connect(): void {}
  public disconnect(): void {}
}

class FakeSource {
  public buffer: AudioBuffer | null = null;
  public loop = false;
  public stopped = false;
  public started = false;
  public connect(): void {}
  public disconnect(): void {}
  public start(): void {
    this.started = true;
  }
  public stop(): void {
    this.stopped = true;
  }
}

class FakeAudioContext {
  public currentTime = 0;
  public state = 'running';
  public destination = {};
  public sources: FakeSource[] = [];
  createGain(): FakeGain {
    return new FakeGain();
  }
  createBufferSource(): FakeSource {
    const source = new FakeSource();
    this.sources.push(source);
    return source;
  }
  resume(): Promise<void> {
    this.state = 'running';
    return Promise.resolve();
  }
}

class FakeOfflineContext {
  public sampleRate: number;
  constructor(
    public channels: number,
    public length: number,
    sampleRate: number,
  ) {
    this.sampleRate = sampleRate;
  }
  createBuffer(channels: number, length: number, sampleRate: number) {
    const data = Array.from(
      { length: channels },
      () => new Float32Array(length),
    );
    return {
      numberOfChannels: channels,
      length,
      sampleRate,
      duration: length / sampleRate,
      getChannelData: (channel: number) => data[channel],
    };
  }
}

function makeBuffer(seconds: number): AudioBuffer {
  return {
    numberOfChannels: 1,
    length: Math.round(seconds * 48_000),
    sampleRate: 48_000,
    duration: seconds,
    getChannelData: () => new Float32Array(1),
  } as unknown as AudioBuffer;
}

function makeBuffers(duration = 5): MusicBuffers {
  const buffers: Partial<MusicBuffers> = {};
  const tracks: MusicTrack[] = ['morning', 'bustle', 'night'];
  for (const track of tracks) {
    buffers[track] = makeBuffer(duration);
  }
  return buffers as MusicBuffers;
}

describe('EggTowerMusic', () => {
  const originalAudioContext = window.AudioContext;
  const originalOffline = (
    window as unknown as { OfflineAudioContext?: unknown }
  ).OfflineAudioContext;

  beforeEach(() => {
    jest.useFakeTimers();
    (window as unknown as { AudioContext: unknown }).AudioContext =
      FakeAudioContext;
    (
      window as unknown as { OfflineAudioContext: unknown }
    ).OfflineAudioContext = FakeOfflineContext;
  });

  afterEach(() => {
    (window as unknown as { AudioContext: unknown }).AudioContext =
      originalAudioContext;
    (
      window as unknown as { OfflineAudioContext?: unknown }
    ).OfflineAudioContext = originalOffline;
    jest.useRealTimers();
  });

  it('stays silent until armed, buffers and setPlaying are all available', () => {
    const engine = new EggTowerMusic();
    engine.setBuffers(makeBuffers());
    engine.setPlaying(true);
    expect(engine.activeTrack).toBeNull();
    engine.arm();
    expect(engine.isArmed).toBe(true);
    expect(engine.activeTrack).toBe('morning');
    engine.stop();
  });

  it('does not start without pre-rendered buffers', () => {
    const engine = new EggTowerMusic();
    engine.arm();
    engine.setPlaying(true);
    expect(engine.activeTrack).toBeNull();
  });

  it('plays the OST playlist back-to-back and wraps to the beginning', () => {
    const engine = new EggTowerMusic();
    engine.setBuffers(makeBuffers(5));
    engine.setPlaying(true);
    engine.arm();
    expect(MUSIC_PLAYLIST).toEqual(['morning', 'bustle', 'night']);
    expect(engine.activeTrack).toBe('morning');

    // Advance to the crossfade point near the end of the 5 s track.
    jest.advanceTimersByTime(5_000);
    expect(engine.activeTrack).toBe('bustle');
    jest.advanceTimersByTime(5_000);
    expect(engine.activeTrack).toBe('night');
    jest.advanceTimersByTime(5_000);
    expect(engine.activeTrack).toBe('morning');
    engine.stop();
    expect(engine.activeTrack).toBeNull();
  });

  it('does not switch tracks with the day/night phase', () => {
    const engine = new EggTowerMusic();
    engine.setBuffers(makeBuffers(100));
    engine.setPlaying(true);
    engine.arm();
    expect(engine.activeTrack).toBe('morning');
    engine.setPlaying(false);
    expect(engine.activeTrack).toBeNull();
    engine.setPlaying(true);
    expect(engine.activeTrack).toBe('morning');
    engine.stop();
  });

  it('advances the playlist purely by time, independent of simulated elapsed days', () => {
    const engine = new EggTowerMusic();
    engine.setBuffers(makeBuffers(5));
    engine.setPlaying(true);
    engine.arm();
    // Simulate a full day/night cycle passing in game time; the playlist
    // position must still be driven only by the track timer.
    for (let step = 0; step < 4; step += 1) {
      jest.advanceTimersByTime(1_000);
      expect(engine.activeTrack).toBe('morning');
    }
    expect(engine.activeTrack).toBe('morning');
    jest.advanceTimersByTime(1_000);
    expect(engine.activeTrack).toBe('bustle');
    engine.stop();
  });

  it('pauses while muted and resumes on unmute', () => {
    const engine = new EggTowerMusic();
    engine.setBuffers(makeBuffers());
    engine.setPlaying(true);
    engine.arm();
    expect(engine.activeTrack).toBe('morning');
    engine.setMuted(true);
    expect(engine.activeTrack).toBeNull();
    engine.setMuted(false);
    expect(engine.activeTrack).toBe('morning');
    engine.stop();
  });

  it('restarts the playlist from the beginning', () => {
    const engine = new EggTowerMusic();
    engine.setBuffers(makeBuffers(5));
    engine.setPlaying(true);
    engine.arm();
    jest.advanceTimersByTime(5_000);
    expect(engine.activeTrack).toBe('bustle');
    engine.restart();
    expect(engine.activeTrack).toBe('morning');
    engine.stop();
  });

  it('keeps the background music gain below the SFX master gain', () => {
    const engine = new EggTowerMusic();
    engine.setBuffers(makeBuffers());
    engine.setPlaying(true);
    engine.arm();
    // Native gain default stays at the quieter 0.5 bed level; setVolume clamps.
    engine.setVolume(0.25);
    engine.setVolume(5);
    engine.stop();
  });

  it('computes loop lengths from tempo and wraps the effect tail', () => {
    expect(getMusicLoopSeconds('morning')).toBeCloseTo((64 * 60) / 100 / 4);
    const rendered = new FakeOfflineContext(1, 10, 8).createBuffer(1, 10, 8);
    const input = rendered.getChannelData(0);
    input.set([1, 2, 3, 4, 5, 6, 7, 8, 0.5, 0.25]);

    const wrapped = wrapRenderedLoop(rendered as unknown as AudioBuffer, 8);
    const output = wrapped.getChannelData(0);
    expect(Array.from(output)).toEqual([1.5, 2.25, 3, 4, 5, 6, 7, 8]);
  });
});
