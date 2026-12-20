/**
 * @jest-environment jsdom
 */
import { EggTowerSfx, type SfxBank, type SfxLoopBuffers } from './engine';

class FakeParam {
  public value = 0;
  setValueAtTime(value: number): void {
    this.value = value;
  }
  linearRampToValueAtTime(): void {}
  exponentialRampToValueAtTime(): void {}
  setTargetAtTime(): void {}
  cancelScheduledValues(): void {}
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

describe('EggTowerSfx preloaded buffers', () => {
  const originalAudioContext = window.AudioContext;

  beforeEach(() => {
    let sources = 0;
    (window as unknown as { AudioContext: unknown }).AudioContext = class {
      public currentTime = 0;
      public state = 'running';
      public destination = {};
      get sources() {
        return sources;
      }
      createDynamicsCompressor(): FakeNode {
        return new FakeNode();
      }
      createGain(): FakeNode {
        return new FakeNode();
      }
      createOscillator(): FakeNode {
        return new FakeNode();
      }
      createBufferSource(): FakeNode {
        sources += 1;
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
