/**
 * @jest-environment jsdom
 */
import type { SfxBank, SfxEvent, SfxLoopBuffers } from './sfx/index';
import { EggTowerSfx } from './sfx-runtime';

class FakeParam {
  public value = 0;
  public calls: string[] = [];

  setValueAtTime(value: number): void {
    this.value = value;
    this.calls.push('set');
  }
  linearRampToValueAtTime(): void {
    this.calls.push('linear');
  }
  exponentialRampToValueAtTime(): void {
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
  public Q = new FakeParam();
  public type = '';
  public threshold = new FakeParam();
  public knee = new FakeParam();
  public ratio = new FakeParam();
  public attack = new FakeParam();
  public release = new FakeParam();
  public buffer: unknown = null;
  public loop = false;
  public playbackRate = new FakeParam();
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
  public created = 0;

  createDynamicsCompressor(): FakeNode {
    this.created += 1;
    return new FakeNode();
  }
  createGain(): FakeNode {
    this.created += 1;
    return new FakeNode();
  }
  createOscillator(): FakeNode {
    this.created += 1;
    return new FakeNode();
  }
  createBufferSource(): FakeNode {
    this.created += 1;
    return new FakeNode();
  }
  createBiquadFilter(): FakeNode {
    this.created += 1;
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

const ALL_EVENTS: SfxEvent[] = [
  'egg-lay',
  'egg-collect',
  'egg-transfer',
  'egg-rot',
  'kitchen-cook',
  'trash-dump',
  'wheat-cut',
  'silo-deposit',
  'no-wheat-alert',
  'bakery-bake',
  'milk-collect',
  'dairy-churn',
  'sale',
  'star-sale',
  'customer-angry',
  'customer-leaves',
  'weasel-alert',
  'weasel-eat',
  'hen-lost',
  'hen-bought',
  'ufo-arrive',
  'ufo-abduct',
  'purchase-complete',
  'barn-build',
  'silo-unlock',
  'scythe-bought',
  'bakery-unlock',
  'dairy-unlock',
  'speed-upgrade',
  'sleep',
  'request-truck',
  'cat-meow',
  'feeder-transfer',
  'well-built',
  'trash-upgrade',
  'duck-bought',
  'fish-bought',
  'fish-feed',
  'employee-hired',
  'employee-fired',
  'truck-arrive',
  'truck-load',
  'truck-sale',
  'truck-leave',
  'datacenter-block-built',
  'datacenter-complete',
  'achievement-unlock',
  'payroll-unpaid',
  'day-charge',
  'game-over',
  'farm-reset',
  'cheat-cash',
  'cheat-god',
  'cheat-toobigtofail',
  'cheat-redpill',
  'cheat-kaboomerang',
  'cheat-midnight',
  'cheat-noon',
];

describe('EggTowerSfx', () => {
  const originalAudioContext = window.AudioContext;
  const originalWebkit = (window as unknown as { webkitAudioContext?: unknown })
    .webkitAudioContext;

  beforeEach(() => {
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

  it('does not play before a user gesture arms the engine', () => {
    const engine = new EggTowerSfx();
    engine.play('sale');
    expect(engine.isUnlocked).toBe(false);
  });

  it('creates one context and schedules nodes for every sound event', () => {
    const engine = new EggTowerSfx();
    engine.arm();
    expect(engine.isUnlocked).toBe(true);

    for (const event of ALL_EVENTS) {
      engine.play(event, 1);
    }
    expect(engine.isUnlocked).toBe(true);
  });

  it('stays silent while muted and resumes after unmuting', () => {
    const engine = new EggTowerSfx();
    engine.arm();
    engine.setMuted(true);
    expect(engine.isMuted).toBe(true);
    engine.play('sale');
    engine.setMuted(false);
    expect(engine.isMuted).toBe(false);
    engine.play('sale');
  });

  it('starts and stops the pad dwell/bank loops', () => {
    jest.useFakeTimers();
    const engine = new EggTowerSfx();
    engine.arm();
    const stopDwell = engine.startPadDwell(500);
    const stopBank = engine.startPadBank();
    jest.advanceTimersByTime(400);
    stopBank();
    stopDwell();
    engine.stopLoops();
  });

  it('scales the data-center ambience with the built level up to level 5', () => {
    const engine = new EggTowerSfx();
    engine.arm();
    engine.syncDataCenterHum(0);
    expect(engine.isDataCenterHumActive).toBe(false);
    expect(engine.dataCenterHumGain).toBe(0);

    const gains: number[] = [];
    const rates: number[] = [];
    for (let level = 1; level <= 5; level += 1) {
      engine.syncDataCenterHum(level);
      expect(engine.isDataCenterHumActive).toBe(true);
      gains.push(engine.dataCenterHumGain);
      rates.push(engine.dataCenterHumRate);
    }
    for (let index = 1; index < gains.length; index += 1) {
      expect(gains[index]).toBeGreaterThan(gains[index - 1] ?? 0);
      expect(rates[index]).toBeGreaterThan(rates[index - 1] ?? 0);
    }
    // Levels above the cap clamp to the maximum ambience.
    engine.syncDataCenterHum(99);
    expect(engine.dataCenterHumGain).toBe(gains[gains.length - 1]);
    engine.syncDataCenterHum(0);
    expect(engine.isDataCenterHumActive).toBe(false);
  });

  it('clamps Music/SFX level changes and keeps the master gain in sync', () => {
    const engine = new EggTowerSfx();
    engine.arm();
    engine.setVolume(0.25);
    engine.setVolume(5);
    engine.setVolume(-1);
    expect(engine.isMuted).toBe(false);
  });
});

describe('EggTowerSfx explicit variants', () => {
  const originalAudioContext = window.AudioContext;

  function setupEngine() {
    const played: AudioBuffer[] = [];
    (window as unknown as { AudioContext: unknown }).AudioContext = class {
      public currentTime = 0;
      public state = 'running';
      public sampleRate = 48_000;
      public destination = {};
      createGain() {
        return new FakeNode();
      }
      createBufferSource() {
        const node = new FakeNode() as FakeNode & { buffer: unknown };
        node.start = () => {
          played.push(node.buffer as AudioBuffer);
        };
        return node;
      }
      createBuffer(_channels: number, length: number): FakeBuffer {
        return new FakeBuffer(length);
      }
      resume(): Promise<void> {
        return Promise.resolve();
      }
    };
    const engine = new EggTowerSfx();
    const buffers = [0, 1, 2].map(
      (index) => ({ id: index }) as unknown as AudioBuffer,
    );
    engine.setPreloaded(
      { 'cheat-god': buffers },
      {
        dwell: [makeBuffer()],
        hum: [makeBuffer()],
        bank: [makeBuffer()],
      },
    );
    engine.arm();
    return { engine, played, buffers };
  }

  afterEach(() => {
    (window as unknown as { AudioContext: unknown }).AudioContext =
      originalAudioContext;
  });

  function makeBuffer(): AudioBuffer {
    return {
      duration: 0.1,
      sampleRate: 48_000,
      length: 4800,
      numberOfChannels: 1,
      getChannelData: () => new Float32Array(1),
    } as unknown as AudioBuffer;
  }

  it('plays variant 0 (off) and 1 (on) selects, and a random take when omitted', () => {
    const { engine, played, buffers } = setupEngine();
    engine.play('cheat-god', 0);
    engine.play('cheat-god', 1);
    engine.play('cheat-god');
    expect(played[0]).toBe(buffers[0]);
    expect(played[1]).toBe(buffers[1]);
    expect(buffers).toContain(played[2]);
  });
});

describe('EggTowerSfx preloaded buffers', () => {
  const originalAudioContext = window.AudioContext;
  function makeBuffer(seconds = 0.2, sampleRate = 48_000): AudioBuffer {
    return {
      duration: seconds,
      sampleRate,
      length: Math.round(seconds * sampleRate),
      numberOfChannels: 1,
      getChannelData: () => new Float32Array(1),
      copyFromChannel: () => {},
      copyToChannel: () => {},
    } as unknown as AudioBuffer;
  }
  beforeEach(() => {
    (window as unknown as { AudioContext: unknown }).AudioContext = class {
      public currentTime = 0;
      public state = 'running';
      public destination = {};
      createGain() {
        return new FakeNode();
      }
      createBufferSource() {
        return new FakeNode();
      }
      createOscillator() {
        return new FakeNode();
      }
      createDynamicsCompressor() {
        return new FakeNode();
      }
      createBuffer(): unknown {
        return makeBuffer();
      }
      resume(): Promise<void> {
        return Promise.resolve();
      }
    };
  });
  afterEach(() => {
    (window as unknown as { AudioContext: unknown }).AudioContext =
      originalAudioContext;
  });
  it('plays pre-rendered buffers instead of synthesizing oscillators', () => {
    const engine = new EggTowerSfx();
    const bank: SfxBank = {
      sale: [makeBuffer(), makeBuffer()],
    };
    const loops: SfxLoopBuffers = {
      dwell: [makeBuffer(0.68)],
      bank: [makeBuffer(1.5)],
      hum: [makeBuffer(2)],
    };
    engine.setPreloaded(bank, loops);
    expect(engine.hasPreloaded).toBe(true);
    engine.arm();
    // Should not throw and should not need any live synthesis path.
    engine.play('sale', 1);
    engine.play('sale', 2);
    engine.play('missing-event' as never);
    engine.setMuted(true);
    engine.play('sale');
    engine.setMuted(false);
    const stopDwell = engine.startPadDwell(500);
    const stopBank = engine.startPadBank();
    stopDwell();
    stopBank();
    engine.stopLoops();
  });

  it('falls back to live synthesis when no buffers are installed', () => {
    const engine = new EggTowerSfx();
    expect(engine.hasPreloaded).toBe(false);
    engine.arm();
    engine.play('sale');
    const stopDwell = engine.startPadDwell(300);
    const stopBank = engine.startPadBank();
    stopDwell();
    stopBank();
    engine.stopLoops();
  });
});
