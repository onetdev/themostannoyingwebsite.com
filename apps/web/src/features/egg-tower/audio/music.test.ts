/**
 * @jest-environment jsdom
 */
import {
  EggTowerMusic,
  getMusicLoopSeconds,
  getMusicTrackForElapsed,
  getMusicTrackForPhase,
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
  public buffer: unknown = null;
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

function makeBuffers(): MusicBuffers {
  const make = () =>
    ({
      numberOfChannels: 1,
      length: 100,
      sampleRate: 48_000,
      duration: 100 / 48_000,
      getChannelData: () => new Float32Array(100),
    }) as unknown as AudioBuffer;
  const buffers: Partial<MusicBuffers> = {};
  const tracks: MusicTrack[] = ['morning', 'bustle', 'night'];
  for (const track of tracks) {
    buffers[track] = make();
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

  it('stays silent until armed, buffers and a track are all available', () => {
    const engine = new EggTowerMusic();
    engine.setBuffers(makeBuffers());
    engine.setTrack('morning');
    expect(engine.activeTrack).toBeNull();
    engine.arm();
    expect(engine.isArmed).toBe(true);
    expect(engine.activeTrack).toBe('morning');
    engine.stop();
  });

  it('does not start without pre-rendered buffers', () => {
    const engine = new EggTowerMusic();
    engine.arm();
    engine.setTrack('bustle');
    expect(engine.activeTrack).toBeNull();
  });

  it('switches loops on track changes and fades the previous one out', () => {
    const engine = new EggTowerMusic();
    engine.setBuffers(makeBuffers());
    engine.arm();
    engine.setTrack('morning');
    engine.setTrack('night');
    expect(engine.activeTrack).toBe('night');
    jest.advanceTimersByTime(600);
    engine.stop();
    expect(engine.activeTrack).toBeNull();
  });

  it('pauses while muted and resumes on unmute', () => {
    const engine = new EggTowerMusic();
    engine.setBuffers(makeBuffers());
    engine.setTrack('morning');
    engine.arm();
    expect(engine.activeTrack).toBe('morning');
    engine.setMuted(true);
    expect(engine.activeTrack).toBeNull();
    engine.setMuted(false);
    expect(engine.activeTrack).toBe('morning');
    engine.stop();
  });

  it('maps day phases to their loops', () => {
    expect(getMusicTrackForPhase('morning')).toBe('morning');
    expect(getMusicTrackForPhase('noon')).toBe('bustle');
    expect(getMusicTrackForPhase('dusk')).toBe('bustle');
    expect(getMusicTrackForPhase('night')).toBe('night');
    expect(getMusicTrackForElapsed(0)).toBe('morning');
    expect(getMusicTrackForElapsed(120 * 0.75)).toBe('night');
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
