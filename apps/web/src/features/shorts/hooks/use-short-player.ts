'use client';

import type { ShortVideoListItem } from '@maw/content-sdk';
import type { CarouselApi } from '@maw/ui-lib';
import { useCallback, useEffect, useRef, useState } from 'react';
import { takeShortsEntry } from '@/features/shorts/entry';
import { useMediaTeardown } from '@/hooks/useMediaTeardown';
import { useRouter } from '@/i18n/runtime/navigation';
import { useRuntimeStore, useUserPreferencesStore } from '@/stores';
import {
  getInitialShortAudioState,
  isShortAudioMuted,
  isShortAutoplayBlocked,
  type ShortAudioState,
  transitionShortAudioState,
} from '../state-machine/short-audio';
import { useShortUrlSync } from './use-short-url-sync';
import { useShortsHotkeys } from './use-shorts-hotkeys';

const PLAY_PAUSE_FLASH_MS = 900;

type WebkitVideoElement = HTMLVideoElement & {
  webkitEnterFullscreen?: () => void;
};

interface UseShortPlayerOptions {
  shorts: ShortVideoListItem[];
  initialIndex: number;
}

/**
 * State and side effects for the full-screen short feed.
 *
 * Playback is intentionally unmuted first: if the browser blocks it, the
 * active video falls back to muted autoplay and the UI offers an unmute prompt.
 */
export function useShortPlayer({
  shorts,
  initialIndex,
}: UseShortPlayerOptions) {
  const router = useRouter();
  const enableSound = useUserPreferencesStore((state) => state.enableSound);
  const systemReducedMotion = useRuntimeStore(
    (state) => state.systemReducedMotion,
  );
  const documentVisible = useRuntimeStore((state) => state.document.isVisible);
  const documentEverVisible = useRuntimeStore(
    (state) => state.document.hasEverBeenVisible,
  );
  // The store reports `isVisible: false` until the visibility observer runs, so
  // only treat the document as hidden once it has actually been visible.
  const documentHidden = documentEverVisible && !documentVisible;

  const lastIndex = Math.max(shorts.length - 1, 0);
  const clampedInitialIndex = Math.min(Math.max(initialIndex, 0), lastIndex);

  const [api, setApi] = useState<CarouselApi>();
  const [activeIndex, setActiveIndex] = useState(clampedInitialIndex);
  const [activeVideo, setActiveVideo] = useState<HTMLVideoElement | null>(null);
  const [audio, setAudio] = useState<ShortAudioState>(() =>
    getInitialShortAudioState(enableSound),
  );
  const muted = isShortAudioMuted(audio);
  const autoplayBlocked = isShortAutoplayBlocked(audio);
  const dispatchAudio = useCallback(
    (event: Parameters<typeof transitionShortAudioState>[1]) =>
      setAudio((current) => transitionShortAudioState(current, event)),
    [],
  );
  const setMuted = useCallback(
    (nextMuted: boolean) =>
      dispatchAudio({ type: nextMuted ? 'MUTE' : 'UNMUTE' }),
    [dispatchAudio],
  );
  const setAutoplayBlocked = useCallback(
    (blocked: boolean) =>
      dispatchAudio({ type: blocked ? 'AUTOPLAY_BLOCKED' : 'PLAY_SUCCEEDED' }),
    [dispatchAudio],
  );
  const [showCaptions, setShowCaptions] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showPlayPause, setShowPlayPause] = useState(false);

  const playerRef = useRef<HTMLDivElement>(null);
  const activeIndexRef = useRef(activeIndex);
  const activeVideoRef = useRef<HTMLVideoElement | null>(null);
  const isMountedRef = useRef(true);
  const releasedRef = useRef(false);
  const playPauseTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const {
    get: getMedia,
    register: registerMedia,
    releaseAll: releaseMedia,
  } = useMediaTeardown<number, HTMLVideoElement>();

  const activeShort = shorts[activeIndex] ?? shorts[0];

  useShortUrlSync({ short: activeShort });

  const flashPlayPause = useCallback(() => {
    setShowPlayPause(true);

    if (playPauseTimeout.current) {
      clearTimeout(playPauseTimeout.current);
    }

    playPauseTimeout.current = setTimeout(() => {
      setShowPlayPause(false);
    }, PLAY_PAUSE_FLASH_MS);
  }, []);

  const isPlaybackCurrent = useCallback(
    (video: HTMLVideoElement) =>
      isMountedRef.current &&
      !releasedRef.current &&
      activeVideoRef.current === video,
    [],
  );

  const playMuted = useCallback(
    async (video: HTMLVideoElement) => {
      video.muted = true;
      dispatchAudio({ type: 'AUTOPLAY_BLOCKED' });

      try {
        await video.play();

        if (!isPlaybackCurrent(video)) {
          video.pause();
        }
      } catch {
        // Remains paused with the poster visible; the play control is shown.
      }
    },
    [isPlaybackCurrent, dispatchAudio],
  );

  const playVideo = useCallback(
    async (video: HTMLVideoElement) => {
      if (releasedRef.current || !isMountedRef.current) {
        return;
      }

      try {
        await video.play();

        if (!isPlaybackCurrent(video)) {
          video.pause();
          return;
        }

        dispatchAudio({ type: 'PLAY_SUCCEEDED' });
      } catch {
        if (!isPlaybackCurrent(video)) {
          video.pause();
          return;
        }

        if (video.muted) {
          dispatchAudio({ type: 'AUTOPLAY_BLOCKED' });
          return;
        }

        // Browser autoplay policy blocked sound. Retry muted and let the user
        // restore sound with the unmute prompt.
        await playMuted(video);
      }
    },
    [isPlaybackCurrent, playMuted, dispatchAudio],
  );

  useEffect(() => {
    activeIndexRef.current = activeIndex;
  }, [activeIndex]);

  useEffect(() => {
    if (!api) {
      return;
    }

    const onSelect = () => setActiveIndex(api.selectedScrollSnap());
    onSelect();
    api.on('select', onSelect);
    api.on('reInit', onSelect);

    return () => {
      api.off('select', onSelect);
      api.off('reInit', onSelect);
    };
  }, [api]);

  useEffect(() => {
    const nextVideo = getMedia(activeIndex) ?? null;
    setActiveVideo(nextVideo);
    dispatchAudio({ type: 'ACTIVE_CLIP_CHANGED' });
    setShowPlayPause(false);
  }, [activeIndex, getMedia, dispatchAudio]);

  useEffect(() => {
    if (!enableSound) {
      dispatchAudio({ type: 'SOUND_DISABLED' });
    }
  }, [enableSound, dispatchAudio]);

  useEffect(() => {
    activeVideoRef.current = activeVideo;

    if (!activeVideo) {
      setIsPlaying(false);
      return;
    }

    const video = activeVideo;
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);

    video.addEventListener('play', onPlay);
    video.addEventListener('pause', onPause);
    setIsPlaying(!video.paused);

    return () => {
      video.removeEventListener('play', onPlay);
      video.removeEventListener('pause', onPause);
      video.pause();
    };
  }, [activeVideo]);

  useEffect(() => {
    if (!activeVideo) {
      return;
    }

    if (systemReducedMotion || documentHidden) {
      activeVideo.pause();
      return;
    }

    void playVideo(activeVideo);
  }, [activeVideo, documentHidden, playVideo, systemReducedMotion]);

  useEffect(() => {
    if (activeVideo) {
      activeVideo.muted = muted;
    }
  }, [activeVideo, muted]);

  useEffect(() => {
    const onChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };

    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  useEffect(() => {
    return () => {
      if (playPauseTimeout.current) {
        clearTimeout(playPauseTimeout.current);
      }
    };
  }, []);

  useEffect(() => {
    isMountedRef.current = true;

    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const registerVideo = useCallback(
    (index: number, video: HTMLVideoElement | null) => {
      registerMedia(index, video);

      if (index === activeIndexRef.current) {
        setActiveVideo(video);
      }
    },
    [registerMedia],
  );

  const togglePlay = useCallback(() => {
    if (!activeVideo) {
      return;
    }

    if (activeVideo.paused) {
      void playVideo(activeVideo);
    } else {
      activeVideo.pause();
    }

    flashPlayPause();
  }, [activeVideo, flashPlayPause, playVideo]);

  const toggleMute = useCallback(() => {
    const nextMuted = !muted;
    dispatchAudio({ type: nextMuted ? 'MUTE' : 'UNMUTE' });

    if (!nextMuted && activeVideo) {
      activeVideo.muted = false;
      void playVideo(activeVideo);
    }
  }, [activeVideo, dispatchAudio, muted, playVideo]);

  const toggleCaptions = useCallback(() => {
    setShowCaptions((current) => !current);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    if (typeof document === 'undefined') {
      return;
    }

    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => undefined);
      return;
    }

    const player = playerRef.current;
    if (player?.requestFullscreen) {
      await player.requestFullscreen().catch(() => undefined);
      return;
    }

    const video = activeVideo as WebkitVideoElement | null;
    video?.webkitEnterFullscreen?.();
  }, [activeVideo]);

  const close = useCallback(() => {
    releasedRef.current = true;
    releaseMedia();

    const entryPath = takeShortsEntry();

    if (entryPath) {
      router.push(entryPath);
      return;
    }

    router.push('/');
  }, [releaseMedia, router]);

  const next = useCallback(() => {
    api?.scrollNext();
  }, [api]);

  const previous = useCallback(() => {
    api?.scrollPrev();
  }, [api]);

  useShortsHotkeys({
    activeVideo,
    close,
    next,
    playVideo,
    previous,
    setAutoplayBlocked,
    setMuted,
    toggleCaptions,
    toggleFullscreen,
    toggleMute,
    togglePlay,
  });

  return {
    activeIndex,
    activeShort,
    activeVideo,
    muted,
    showCaptions,
    isPlaying,
    isFullscreen,
    autoplayBlocked,
    showPlayPause,
    /** Clamped slide index the carousel starts on. */
    startIndex: clampedInitialIndex,
    playerRef,
    setApi,
    registerVideo,
    togglePlay,
    toggleMute,
    toggleCaptions,
    toggleFullscreen,
    close,
    next,
    previous,
  };
}
