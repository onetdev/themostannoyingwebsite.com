'use client';

import { useEffect, useState } from 'react';
import { type AudioPreloadProgress, music, preloadAudio } from '../audio';

export interface AudioPreloadState {
  progress: AudioPreloadProgress | null;
  isPreloaded: boolean;
  isFailed: boolean;
}

const PRELOAD_SAFETY_TIMEOUT_MS = 8_000;

/**
 * Pre-renders every SFX and music loop behind the loading screen so gameplay
 * never synthesizes audio at runtime. Offline failures fall back to live
 * synthesis and a safety timeout releases the UI so the preload can never
 * block forever.
 */
export function useAudioPreload(): AudioPreloadState {
  const [progress, setProgress] = useState<AudioPreloadProgress | null>(null);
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
    void preloadAudio((nextProgress) => {
      if (!cancelled) {
        setProgress(nextProgress);
      }
    }).then((result) => {
      window.clearTimeout(timeout);
      if (cancelled) {
        return;
      }
      if (!result.ok) {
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
