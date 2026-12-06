'use client';

import type { ShortVideoListItem } from '@maw/content-sdk';
import type { CarouselApi } from '@maw/ui-lib';
import { useAppHotkeys, useHotkeys } from '@tanstack/react-hotkeys';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from '@/core/i18n/navigation';
import { takeShortsEntry } from '@/features/content/shorts-entry';
import { useMediaTeardown } from '@/hooks/useMediaTeardown';
import { useRuntimeStore, useUserPreferencesStore } from '@/stores';
import { useShortUrlSync } from './use-short-url-sync';

const PLAY_PAUSE_FLASH_MS = 900;

type WebkitVideoElement = HTMLVideoElement & {
  webkitEnterFullscreen?: () => void;
};

const INTERACTIVE_SELECTOR =
  'button, a, input, textarea, select, [role="slider"], [contenteditable="true"]';

const FORM_CONTROL_SELECTOR =
  'input, textarea, select, [role="slider"], [contenteditable="true"]';

function isInteractiveTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    Boolean(target.closest(INTERACTIVE_SELECTOR))
  );
}

function isFormControlTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    Boolean(target.closest(FORM_CONTROL_SELECTOR))
  );
}

function hasOpenDialog(): boolean {
  return Boolean(
    document.querySelector('[data-slot="dialog-content"], [role="dialog"]'),
  );
}

function isCommentsPanelTarget(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    Boolean(target.closest('[data-comments-panel]'))
  );
}

/**
 * Shortcuts belong to the feed unless a dialog, the comments panel, or an
 * interactive control is handling the key itself.
 */
function shouldIgnoreShortcut(event: KeyboardEvent): boolean {
  if (hasOpenDialog() || isCommentsPanelTarget(event.target)) {
    return true;
  }

  const isArrowKey = event.key === 'ArrowDown' || event.key === 'ArrowUp';

  return (
    isInteractiveTarget(event.target) &&
    event.key !== 'Escape' &&
    (!isArrowKey || isFormControlTarget(event.target))
  );
}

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
  const hotkeys = useAppHotkeys();
  const enableSound = useUserPreferencesStore((state) => state.enableSound);
  const systemReducedMotion = useRuntimeStore(
    (state) => state.systemReducedMotion,
  );
  const documentVisible = useRuntimeStore((state) => state.document.isVisible);
  const documentEverVisible = useRuntimeStore(
    (state) => state.document.hasEverBeenVisible,
  );
  const showHotkeysModal = useRuntimeStore((state) => state.showHotkeysModal);
  const hotkeysModalVisible = useRuntimeStore(
    (state) => state.hotkeysModal.visible,
  );
  // The store reports `isVisible: false` until the visibility observer runs, so
  // only treat the document as hidden once it has actually been visible.
  const documentHidden = documentEverVisible && !documentVisible;

  const lastIndex = Math.max(shorts.length - 1, 0);
  const clampedInitialIndex = Math.min(Math.max(initialIndex, 0), lastIndex);

  const [api, setApi] = useState<CarouselApi>();
  const [activeIndex, setActiveIndex] = useState(clampedInitialIndex);
  const [activeVideo, setActiveVideo] = useState<HTMLVideoElement | null>(null);
  const [muted, setMuted] = useState(!enableSound);
  const [showCaptions, setShowCaptions] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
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
      setMuted(true);
      setAutoplayBlocked(true);

      try {
        await video.play();

        if (!isPlaybackCurrent(video)) {
          video.pause();
        }
      } catch {
        // Remains paused with the poster visible; the play control is shown.
      }
    },
    [isPlaybackCurrent],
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

        setAutoplayBlocked(false);
      } catch {
        if (!isPlaybackCurrent(video)) {
          video.pause();
          return;
        }

        if (video.muted) {
          setAutoplayBlocked(true);
          return;
        }

        // Browser autoplay policy blocked sound. Retry muted and let the user
        // restore sound with the unmute prompt.
        await playMuted(video);
      }
    },
    [isPlaybackCurrent, playMuted],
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
    setAutoplayBlocked(false);
    setShowPlayPause(false);
  }, [activeIndex, getMedia]);

  useEffect(() => {
    if (!enableSound) {
      setMuted(true);
    }
  }, [enableSound]);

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
    setMuted(nextMuted);
    setAutoplayBlocked(false);

    if (!nextMuted && activeVideo) {
      activeVideo.muted = false;
      void playVideo(activeVideo);
    }
  }, [activeVideo, muted, playVideo]);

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

  const exit = useCallback(() => {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined);
      return;
    }

    close();
  }, [close]);

  const seekBy = useCallback(
    (seconds: number) => {
      if (!activeVideo) {
        return;
      }

      const duration = Number.isFinite(activeVideo.duration)
        ? activeVideo.duration
        : 0;
      const max = duration > 0 ? duration : Number.POSITIVE_INFINITY;
      activeVideo.currentTime = Math.min(
        Math.max(activeVideo.currentTime + seconds, 0),
        max,
      );
    },
    [activeVideo],
  );

  const adjustVolume = useCallback(
    (delta: number) => {
      if (!activeVideo) {
        return;
      }

      const nextVolume = Math.min(1, Math.max(0, activeVideo.volume + delta));
      activeVideo.volume = nextVolume;

      if (nextVolume === 0) {
        activeVideo.muted = true;
        setMuted(true);
        return;
      }

      if (activeVideo.muted) {
        activeVideo.muted = false;
        setMuted(false);
        setAutoplayBlocked(false);
        void playVideo(activeVideo);
      }
    },
    [activeVideo, playVideo],
  );

  const guardShortcut = useCallback(
    (action: () => void) => (event: KeyboardEvent) => {
      if (shouldIgnoreShortcut(event)) {
        return;
      }

      action();
    },
    [],
  );

  const guardHelp = useCallback(
    (action: () => void) => (event: KeyboardEvent) => {
      if (hasOpenDialog() || isCommentsPanelTarget(event.target)) {
        return;
      }

      action();
    },
    [],
  );

  const openHelp = useCallback(async () => {
    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => undefined);
    }

    showHotkeysModal();
  }, [showHotkeysModal]);

  const dialogNavigationEnabled = !hotkeysModalVisible;
  const playbackEnabled = Boolean(activeVideo);
  // Arrow keys and Escape belong to the dialog while it is open. The other
  // playback keys stay available, so the video can still be paused or resumed.
  const arrowPlaybackEnabled = playbackEnabled && dialogNavigationEnabled;

  useHotkeys([
    {
      hotkey: hotkeys['video.help'],
      callback: guardHelp(openHelp),
      options: { enabled: dialogNavigationEnabled },
    },
    {
      hotkey: hotkeys['video.help.alt'],
      callback: guardHelp(openHelp),
      options: { enabled: dialogNavigationEnabled },
    },
    {
      hotkey: hotkeys['video.next'],
      callback: guardShortcut(next),
      options: { enabled: dialogNavigationEnabled },
    },
    {
      hotkey: hotkeys['video.next.alt'],
      callback: guardShortcut(next),
      options: { enabled: dialogNavigationEnabled },
    },
    {
      hotkey: hotkeys['video.previous'],
      callback: guardShortcut(previous),
      options: { enabled: dialogNavigationEnabled },
    },
    {
      hotkey: hotkeys['video.previous.alt'],
      callback: guardShortcut(previous),
      options: { enabled: dialogNavigationEnabled },
    },
    {
      hotkey: hotkeys['video.close'],
      callback: guardShortcut(exit),
      options: { enabled: dialogNavigationEnabled },
    },
    {
      hotkey: hotkeys['video.playPause'],
      callback: guardShortcut(togglePlay),
      options: { enabled: playbackEnabled },
    },
    {
      hotkey: hotkeys['video.playPause.alt'],
      callback: guardShortcut(togglePlay),
      options: { enabled: playbackEnabled },
    },
    {
      hotkey: hotkeys['video.seekBack'],
      callback: guardShortcut(() => seekBy(-10)),
      options: { enabled: playbackEnabled },
    },
    {
      hotkey: hotkeys['video.seekForward'],
      callback: guardShortcut(() => seekBy(10)),
      options: { enabled: playbackEnabled },
    },
    {
      hotkey: hotkeys['video.seekBackShort'],
      callback: guardShortcut(() => seekBy(-5)),
      options: { enabled: arrowPlaybackEnabled },
    },
    {
      hotkey: hotkeys['video.seekForwardShort'],
      callback: guardShortcut(() => seekBy(5)),
      options: { enabled: arrowPlaybackEnabled },
    },
    {
      hotkey: hotkeys['video.volumeUp'],
      callback: guardShortcut(() => adjustVolume(0.1)),
      options: { enabled: arrowPlaybackEnabled },
    },
    {
      hotkey: hotkeys['video.volumeDown'],
      callback: guardShortcut(() => adjustVolume(-0.1)),
      options: { enabled: arrowPlaybackEnabled },
    },
    {
      hotkey: hotkeys['video.mute'],
      callback: guardShortcut(toggleMute),
      options: { enabled: playbackEnabled },
    },
    {
      hotkey: hotkeys['video.captions'],
      callback: guardShortcut(toggleCaptions),
      options: { enabled: playbackEnabled },
    },
    {
      hotkey: hotkeys['video.fullscreen'],
      callback: guardShortcut(() => void toggleFullscreen()),
      options: { enabled: playbackEnabled },
    },
  ]);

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
