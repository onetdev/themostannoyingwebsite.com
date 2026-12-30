/**
 * @jest-environment jsdom
 */
import { act, renderHook, waitFor } from '@testing-library/react';
import { useGamePreload } from './useGamePreload';

const mockPreloadAudio = jest.fn();
const mockPreloadGltfModels = jest.fn();
const mockSetPlaying = jest.fn();

jest.mock('#/audio', () => ({
  MUSIC_PLAYLIST: ['morning', 'bustle', 'night'],
  SFX_PRELOAD_STEPS: 4,
  music: { setPlaying: (...args: unknown[]) => mockSetPlaying(...args) },
  preloadAudio: (...args: unknown[]) => mockPreloadAudio(...args),
}));

jest.mock('#/config', () => ({
  uiConfig: { preloadSafetyTimeoutMs: 1000 },
}));

jest.mock('#/render/glb/model-names', () => ({
  GLB_MODEL_NAMES: ['coop.glb', 'worker.glb', 'market.glb'],
}));

jest.mock('#/render/glb/preload', () => ({
  preloadGltfModels: (...args: unknown[]) => mockPreloadGltfModels(...args),
}));

type AudioProgressListener = (progress: {
  stage: 'sfx' | 'music';
  done: number;
  total: number;
}) => void;

type ModelProgressListener = (progress: {
  model: string;
  done: number;
  total: number;
}) => void;

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((resolver) => {
    resolve = resolver;
  });
  return { promise, resolve };
}

describe('useGamePreload', () => {
  beforeEach(() => {
    mockPreloadAudio.mockReset();
    mockPreloadGltfModels.mockReset();
    mockSetPlaying.mockReset();
  });

  it('keeps aggregate and stage-local progress coherent when producers interleave', async () => {
    const audio = deferred<{ ok: boolean }>();
    const models = deferred<{ failed: string[] }>();
    let onAudioProgress!: AudioProgressListener;
    let onModelProgress!: ModelProgressListener;
    mockPreloadAudio.mockImplementation((onProgress: AudioProgressListener) => {
      onAudioProgress = onProgress;
      return audio.promise;
    });
    mockPreloadGltfModels.mockImplementation(
      (onProgress: ModelProgressListener) => {
        onModelProgress = onProgress;
        return models.promise;
      },
    );

    const { result } = renderHook(() => useGamePreload());
    expect(result.current.progress).toMatchObject({ done: 0, total: 10 });

    act(() => {
      onModelProgress({ model: 'worker.glb', done: 2, total: 3 });
    });
    expect(result.current.progress).toMatchObject({
      stage: 'models',
      done: 2,
      total: 10,
      stageDone: 2,
      stageTotal: 3,
    });

    act(() => {
      onAudioProgress({ stage: 'sfx', done: 4, total: 4 });
    });
    expect(result.current.progress).toMatchObject({
      stage: 'sfx',
      done: 6,
      stageDone: 4,
      stageTotal: 4,
    });

    act(() => {
      onAudioProgress({ stage: 'music', done: 2, total: 3 });
    });
    expect(result.current.progress).toMatchObject({
      stage: 'music',
      done: 8,
      stageDone: 2,
      stageTotal: 3,
    });

    await act(async () => {
      audio.resolve({ ok: true });
      models.resolve({ failed: [] });
      await Promise.all([audio.promise, models.promise]);
    });
    await waitFor(() => expect(result.current.isPreloaded).toBe(true));
    expect(mockSetPlaying).toHaveBeenCalledWith(true);
  });

  it('unlocks with live fallback when audio rendering fails', async () => {
    mockPreloadAudio.mockResolvedValue({ ok: false });
    mockPreloadGltfModels.mockResolvedValue({ failed: [] });

    const { result } = renderHook(() => useGamePreload());

    await waitFor(() => expect(result.current.isPreloaded).toBe(true));
    expect(result.current.status).toBe('failed');
    expect(mockSetPlaying).toHaveBeenCalledWith(true);
  });

  it('releases the UI at the safety timeout when producers stay pending', () => {
    jest.useFakeTimers();
    try {
      mockPreloadAudio.mockReturnValue(new Promise(() => {}));
      mockPreloadGltfModels.mockReturnValue(new Promise(() => {}));
      const { result } = renderHook(() => useGamePreload());

      act(() => {
        jest.advanceTimersByTime(1000);
      });

      expect(result.current.isPreloaded).toBe(true);
      expect(result.current.status).toBe('done');
      expect(mockSetPlaying).toHaveBeenCalledWith(true);
    } finally {
      jest.useRealTimers();
    }
  });
});
