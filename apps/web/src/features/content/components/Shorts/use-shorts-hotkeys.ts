'use client';

import { useCallback } from 'react';
import { useAppHotkeys, useHotkeys } from '@/platform/keyboard';
import { useRuntimeStore } from '@/stores';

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

export type ShortsHotkeyActions = {
  activeVideo: HTMLVideoElement | null;
  close: () => void;
  next: () => void;
  playVideo: (video: HTMLVideoElement) => Promise<void>;
  previous: () => void;
  setAutoplayBlocked: (blocked: boolean) => void;
  setMuted: (muted: boolean) => void;
  toggleCaptions: () => void;
  toggleFullscreen: () => Promise<void>;
  toggleMute: () => void;
  togglePlay: () => void;
};

/**
 * Registers the shorts player's scoped controls. Kept out of the playback hook
 * so media lifecycle and keyboard behavior can evolve independently.
 */
export function useShortsHotkeys({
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
}: ShortsHotkeyActions) {
  const hotkeys = useAppHotkeys();
  const showHotkeysModal = useRuntimeStore((state) => state.showHotkeysModal);
  const hotkeysModalVisible = useRuntimeStore(
    (state) => state.hotkeysModal.visible,
  );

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
    [activeVideo, playVideo, setAutoplayBlocked, setMuted],
  );

  const exit = useCallback(() => {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined);
      return;
    }

    close();
  }, [close]);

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
}
