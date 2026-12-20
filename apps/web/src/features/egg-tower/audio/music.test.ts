/**
 * @jest-environment jsdom
 */
import {
  EggTowerMusic,
  getMusicTrackForElapsed,
  getMusicTrackForPhase,
  type MusicTrack,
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
  exponentialRampToValueAtTime(value: number): void {
    this.value = value;
    this.calls.push('exp');
  }
  setTargetAtTime(): void {
    this.calls.push('target');
  }
  cancelScheduledValues(): void {
    this.calls.push('cancel');
  }
}

class FakeNode {
  public gain = new FakeParam();
  public frequency = new FakeParam();
  public detune = new FakeParam();
  public delayTime = new FakeParam();
  public Q = new FakeParam();
  public type = '';
  public buffer: unknown = null;
  public connect(): void {}
  public disconnect(): void {}
  public start(): void {}
  public stop(): void {}
}

class FakeBuffer {
  constructor(private readonly length: number) {}
  getChannelData(): Float32Array {
    return new Float32Array(this.length);
  }
}

class FakeAudioContext {
  public currentTime = 0;
  public state = 'running';
  public sampleRate = 48_000;
  public destination = {};
  public oscillators = 0;

  createGain(): FakeNode {
    return new FakeNode();
  }
  createOscillator(): FakeNode {
    this.oscillators += 1;
    return new FakeNode();
  }
  createBufferSource(): FakeNode {
    return new FakeNode();
  }
  createBiquadFilter(): FakeNode {
    return new FakeNode();
  }
  createDelay(): FakeNode {
    return new FakeNode();
  }
  createBuffer(_channels: number, length: number): FakeBuffer {
    return new FakeBuffer(length);
  }
  resume(): Promise<void> {
    this.state = 'running';
    return Promise.resolve();
  }
}

const ALL_TRACKS: MusicTrack[] = ['morning', 'bustle', 'night'];

describe('EggTowerMusic', () => {
  const originalAudioContext = window.AudioContext;
  const originalWebkit = (window as unknown as { webkitAudioContext?: unknown })
    .webkitAudioContext;

  beforeEach(() => {
    jest.useFakeTimers();
    (window as unknown as { AudioContext: unknown }).AudioContext =
      FakeAudioContext;
    (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext =
      FakeAudioContext;
  });

  afterEach(() => {
    (window as unknown as { AudioContext: unknown }).AudioContext =
      originalAudioContext;
    (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext =
      originalWebkit;
    jest.useRealTimers();
  });

  it('stays silent until a user gesture arms it', () => {
    const engine = new EggTowerMusic();
    engine.setTrack('morning');
    engine.arm();
    expect(engine.isArmed).toBe(true);
    expect(engine.activeTrack).toBe('morning');
    engine.stop();
  });

  it('does not start a loop before arming', () => {
    const engine = new EggTowerMusic();
    engine.setTrack('bustle');
    jest.advanceTimersByTime(200);
    expect(engine.activeTrack).toBeNull();
  });

  it('schedules notes for every track and switches loops cleanly', () => {
    const engine = new EggTowerMusic();
    engine.arm();
    for (const track of ALL_TRACKS) {
      engine.setTrack(track);
      jest.advanceTimersByTime(1500);
      expect(engine.activeTrack).toBe(track);
    }
    engine.setTrack('night');
    expect(engine.activeTrack).toBe('night');
    engine.stop();
    expect(engine.activeTrack).toBeNull();
  });

  it('pauses while muted and resumes on unmute', () => {
    const engine = new EggTowerMusic();
    engine.arm();
    engine.setTrack('morning');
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
});
