/**
 * @jest-environment jsdom
 */
interface Progress {
  stage: 'sfx' | 'music';
  done: number;
  total: number;
}

const renderSfxBank = jest.fn();
const renderMusicBuffers = jest.fn();
const setPreloaded = jest.fn();
const setBuffers = jest.fn();

jest.mock('./sfx/index', () => ({ SFX_EVENTS: ['a', 'b'] }));

jest.mock('./sfx-render', () => ({
  renderSfxBank: (...args: unknown[]) => renderSfxBank(...args),
  SFX_LOOP_COUNT: 3,
}));

jest.mock('./sfx-runtime', () => ({
  sfx: { setPreloaded: (...args: unknown[]) => setPreloaded(...args) },
}));

jest.mock('./music-render', () => ({
  renderMusicBuffers: (...args: unknown[]) => renderMusicBuffers(...args),
}));

jest.mock('./music-player', () => ({
  music: { setBuffers: (...args: unknown[]) => setBuffers(...args) },
}));

type PreloadModule = typeof import('./preload');

function loadPreload(): PreloadModule {
  jest.resetModules();
  return require('./preload') as PreloadModule;
}

describe('preloadAudio progress', () => {
  beforeEach(() => {
    renderSfxBank.mockReset();
    renderMusicBuffers.mockReset();
    setPreloaded.mockReset();
    setBuffers.mockReset();
  });

  it('streams every SFX progress update to the loading screen', async () => {
    const { preloadAudio, SFX_PRELOAD_STEPS } = loadPreload();
    const updates: Progress[] = [];
    renderSfxBank.mockImplementation(
      async (
        _rate: number,
        _variants: number,
        onProgress: (done: number, total: number) => void,
      ) => {
        onProgress(1, 8);
        onProgress(2, 8);
        onProgress(5, 8);
        return { bank: { a: ['x'] }, loops: { dwell: [], bank: [] } };
      },
    );
    renderMusicBuffers.mockImplementation(
      async (
        _rate: number,
        onProgress: (p: { done: number; total: number }) => void,
      ) => {
        onProgress({ done: 1, total: 3 });
        onProgress({ done: 3, total: 3 });
        return {} as never;
      },
    );

    const result = await preloadAudio((progress) => updates.push(progress));
    expect(result.ok).toBe(true);
    const sfxDones = updates
      .filter((u) => u.stage === 'sfx')
      .map((u) => u.done);
    expect(sfxDones).toEqual([1, 2, 5, SFX_PRELOAD_STEPS]);
    expect(updates.filter((u) => u.stage === 'music')).toEqual([
      { stage: 'music', done: 1, total: 3 },
      { stage: 'music', done: 3, total: 3 },
    ]);
    expect(
      updates
        .filter((u) => u.stage === 'sfx')
        .every((u) => u.total === SFX_PRELOAD_STEPS),
    ).toBe(true);
    expect(setPreloaded).toHaveBeenCalledTimes(1);
    expect(setBuffers).toHaveBeenCalledTimes(1);
  });

  it('delivers updates to concurrent callers and dedupes the render', async () => {
    const { preloadAudio, SFX_PRELOAD_STEPS } = loadPreload();
    let finishSfx: (() => void) | undefined;
    renderSfxBank.mockImplementation(
      (
        _rate: number,
        _variants: number,
        onProgress: (d: number, t: number) => void,
      ) => {
        onProgress(1, 8);
        return new Promise((resolve) => {
          finishSfx = () => {
            onProgress(4, 8);
            resolve({ bank: { a: ['x'] }, loops: { dwell: [], bank: [] } });
          };
        });
      },
    );
    renderMusicBuffers.mockResolvedValue({});

    const first: Progress[] = [];
    const second: Progress[] = [];
    const p1 = preloadAudio((progress) => first.push(progress));
    await Promise.resolve();
    const p2 = preloadAudio((progress) => second.push(progress));
    expect(renderSfxBank).toHaveBeenCalledTimes(1);
    // Late subscriber gets the latest snapshot immediately.
    expect(second[0]?.done).toBe(1);
    finishSfx?.();
    const results = await Promise.all([p1, p2]);
    expect(results.every((result) => result.ok)).toBe(true);
    expect(first.map((u) => u.done)).toEqual([1, 4, SFX_PRELOAD_STEPS]);
    expect(second.map((u) => u.done)).toEqual([1, 4, SFX_PRELOAD_STEPS]);
    expect(first.at(-1)?.stage).toBe('sfx');
    expect(setPreloaded).toHaveBeenCalledTimes(1);
    expect(setBuffers).toHaveBeenCalledTimes(1);
  });

  it('resolves `{ ok: false }` and keeps the live fallback when rendering fails', async () => {
    const { preloadAudio } = loadPreload();
    renderSfxBank.mockRejectedValue(new Error('offline unavailable'));
    const result = await preloadAudio();
    expect(result.ok).toBe(false);
    expect(renderMusicBuffers).not.toHaveBeenCalled();
  });
});
