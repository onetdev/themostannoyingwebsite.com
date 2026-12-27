'use client';

import { useEffect, useState } from 'react';
import { AUDIO_PRELOAD_TOTAL, music, preloadAudio } from '../audio';
import { GLB_MODEL_NAMES } from '../render/glb/model-names';
import { preloadGltfModels } from '../render/glb/preload';

export type GamePreloadStage = 'sfx' | 'music' | 'models';

export interface GamePreloadProgress {
  stage: GamePreloadStage;
  done: number;
  total: number;
}

export interface GamePreloadState {
  progress: GamePreloadProgress | null;
  isPreloaded: boolean;
  isFailed: boolean;
}

/** Total preload work: every audio step plus every authored GLB. */
export const GAME_PRELOAD_TOTAL = AUDIO_PRELOAD_TOTAL + GLB_MODEL_NAMES.length;

const PRELOAD_SAFETY_TIMEOUT_MS = 8_000;

/**
 * Pre-renders every SFX and music loop and preloads every GLB behind the
 * loading screen so gameplay never synthesizes audio or waits on model
 * fetches. Audio failures fall back to live synthesis and model failures are
 * non-fatal; a safety timeout releases the UI so the preload can never block
 * forever.
 */
export function useGamePreload(): GamePreloadState {
  const [progress, setProgress] = useState<GamePreloadProgress | null>(null);
  const [isPreloaded, setIsPreloaded] = useState(false);
  const [isFailed, setIsFailed] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }
    let cancelled = false;
    const timeout = window.setTimeout(() => {
      if (!cancelled) {
        setIsPreloaded(true);
      }
    }, PRELOAD_SAFETY_TIMEOUT_MS);

    const publish = (stage: GamePreloadStage, done: number) => {
      if (!cancelled) {
        setProgress({ stage, done, total: GAME_PRELOAD_TOTAL });
      }
    };

    const audioPromise = preloadAudio((nextProgress) => {
      publish(nextProgress.stage, nextProgress.done);
    });
    const modelsPromise = preloadGltfModels((nextProgress) => {
      publish('models', AUDIO_PRELOAD_TOTAL + nextProgress.done);
    });

    void Promise.all([audioPromise, modelsPromise]).then(([audioResult]) => {
      window.clearTimeout(timeout);
      if (cancelled) {
        return;
      }
      if (!audioResult.ok) {
        setIsFailed(true);
      }
      setIsPreloaded(true);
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

  return { progress, isPreloaded, isFailed };
}
