'use client';

import { useEffect, useState } from 'react';
import {
  MUSIC_PLAYLIST,
  music,
  preloadAudio,
  SFX_PRELOAD_STEPS,
} from '#/audio';
import { uiConfig } from '#/config';
import { GLB_MODEL_NAMES } from '#/render/glb/model-names';
import { preloadGltfModels } from '#/render/glb/preload';
import {
  isPreloadUnlocked,
  type PreloadStatus,
  transitionPreloadStatus,
} from '../state-machine/preload';
import {
  createGamePreloadTracker,
  type GamePreloadProgress,
  type GamePreloadStage,
  type GamePreloadStageTotals,
  updateGamePreloadTracker,
} from './game-preload-progress';

export type {
  GamePreloadProgress,
  GamePreloadStage,
} from './game-preload-progress';

export interface GamePreloadState {
  progress: GamePreloadProgress;
  status: PreloadStatus;
  isPreloaded: boolean;
}

const GAME_PRELOAD_STAGE_TOTALS: GamePreloadStageTotals = {
  sfx: SFX_PRELOAD_STEPS,
  music: MUSIC_PLAYLIST.length,
  models: GLB_MODEL_NAMES.length,
};

/**
 * Pre-renders every SFX and music loop and preloads every GLB behind the
 * loading screen so gameplay never synthesizes audio or waits on model
 * fetches. Audio failures fall back to live synthesis and model failures are
 * non-fatal; a safety timeout releases the UI so the preload can never block
 * forever.
 */
export function useGamePreload(): GamePreloadState {
  const [tracker, setTracker] = useState(() =>
    createGamePreloadTracker(GAME_PRELOAD_STAGE_TOTALS),
  );
  const [status, setStatus] = useState<PreloadStatus>('loading');
  const isPreloaded = isPreloadUnlocked(status);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }
    let cancelled = false;
    const timeout = window.setTimeout(() => {
      if (!cancelled) {
        setStatus((current) =>
          transitionPreloadStatus(current, 'SAFETY_TIMEOUT'),
        );
      }
    }, uiConfig.preloadSafetyTimeoutMs);

    const publish = (stage: GamePreloadStage, done: number) => {
      if (!cancelled) {
        setTracker((current) =>
          updateGamePreloadTracker(current, { stage, done }),
        );
      }
    };

    const audioPromise = preloadAudio((nextProgress) => {
      publish(nextProgress.stage, nextProgress.done);
    });
    const modelsPromise = preloadGltfModels((nextProgress) => {
      publish('models', nextProgress.done);
    });

    void Promise.all([audioPromise, modelsPromise]).then(([audioResult]) => {
      window.clearTimeout(timeout);
      if (cancelled) {
        return;
      }
      setStatus((current) =>
        transitionPreloadStatus(
          current,
          audioResult.ok ? 'PRELOAD_SUCCEEDED' : 'PRELOAD_FAILED',
        ),
      );
    });

    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, []);

  useEffect(() => {
    if (isPreloaded) {
      music.setPlaying(true);
    }
  }, [isPreloaded]);

  return { progress: tracker.progress, status, isPreloaded };
}
