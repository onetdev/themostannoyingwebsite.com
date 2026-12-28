/**
 * @jest-environment jsdom
 */
import {
  DWELL_BUFFER_SECONDS,
  HUM_BUFFER_SECONDS,
  SFX_EVENTS,
  type SfxBank,
  type SfxLoopBuffers,
} from './sfx-definitions';
import { renderSfxBank, SFX_LOOP_COUNT } from './sfx-render';

class FakeParam {
  public value = 0;
  setValueAtTime(): void {}
  linearRampToValueAtTime(): void {}
  exponentialRampToValueAtTime(): void {}
  cancelScheduledValues(): void {}
}

class FakeNode {
  public gain = new FakeParam();
  public frequency = new FakeParam();
  public Q = new FakeParam();
  public type = '';
  public buffer: unknown = null;
  connect(): void {}
  start(): void {}
  stop(): void {}
}

class FakeBuffer {
  constructor(private readonly length: number) {}
  getChannelData(): Float32Array {
    return new Float32Array(this.length);
  }
}

const renderedLengths: number[] = [];

class FakeOfflineAudioContext {
  public currentTime = 0;
  public sampleRate = 48_000;
  public destination = {};
  constructor(
    public readonly channels: number,
    public readonly length: number,
    sampleRate = 48_000,
  ) {
    this.sampleRate = sampleRate;
    if (length > 1) {
      renderedLengths.push(length);
    }
  }
  createGain(): FakeNode {
    return new FakeNode();
  }
  createOscillator(): FakeNode {
    return new FakeNode();
  }
  createBiquadFilter(): FakeNode {
    return new FakeNode();
  }
  createBufferSource(): FakeNode {
    return new FakeNode();
  }
  createBuffer(_channels: number, length: number): FakeBuffer {
    return new FakeBuffer(length);
  }
  startRendering(): Promise<FakeBuffer> {
    return Promise.resolve(new FakeBuffer(this.length));
  }
}

describe('renderSfxBank', () => {
  const scope = window as unknown as { OfflineAudioContext?: unknown };
  const original = scope.OfflineAudioContext;

  beforeEach(() => {
    renderedLengths.length = 0;
    scope.OfflineAudioContext = FakeOfflineAudioContext;
  });

  afterEach(() => {
    scope.OfflineAudioContext = original;
  });

  it('renders every event variant plus all loops and reports a matching total', async () => {
    const variants = 2;
    const progress: { done: number; total: number }[] = [];
    const result = (await renderSfxBank(48_000, variants, (done, total) => {
      progress.push({ done, total });
    })) as { bank: SfxBank; loops: SfxLoopBuffers };

    const expectedTotal = SFX_EVENTS.length * variants + SFX_LOOP_COUNT;
    expect(SFX_LOOP_COUNT).toBe(3);

    for (const event of SFX_EVENTS) {
      expect(result.bank[event]).toHaveLength(variants);
    }
    expect(result.loops.dwell).toHaveLength(1);
    expect(result.loops.bank).toHaveLength(1);
    expect(result.loops.hum).toHaveLength(1);

    expect(progress).toHaveLength(expectedTotal);
    expect(progress.at(-1)).toEqual({
      done: expectedTotal,
      total: expectedTotal,
    });
    expect(progress.every((entry) => entry.total === expectedTotal)).toBe(true);

    // Dwell and hum loops render at their configured durations.
    expect(renderedLengths).toContain(Math.ceil(DWELL_BUFFER_SECONDS * 48_000));
    expect(renderedLengths).toContain(Math.ceil(HUM_BUFFER_SECONDS * 48_000));
  });

  it('accepts custom sample rates', async () => {
    await renderSfxBank(24_000, 1);
    expect(renderedLengths).toContain(Math.ceil(DWELL_BUFFER_SECONDS * 24_000));
  });
});
