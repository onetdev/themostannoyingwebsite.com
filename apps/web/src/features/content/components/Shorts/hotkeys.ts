import { defineHotkeyContribution } from '@/core/keyboard';
import { SHORTS_HOTKEY_SCOPE } from '@/core/keyboard/scopes';

const GENERAL_GROUP = 'hotkeys.groups.general';
const VIDEO_GROUP = 'hotkeys.groups.video';

const META = {
  openHelp: 'hotkeys.actions.openHelp',
  playPause: 'hotkeys.actions.videoPlayPause',
  seekBack: 'hotkeys.actions.videoSeekBack',
  seekForward: 'hotkeys.actions.videoSeekForward',
  seekBackShort: 'hotkeys.actions.videoSeekBackShort',
  seekForwardShort: 'hotkeys.actions.videoSeekForwardShort',
  volumeUp: 'hotkeys.actions.videoVolumeUp',
  volumeDown: 'hotkeys.actions.videoVolumeDown',
  mute: 'hotkeys.actions.videoMute',
  captions: 'hotkeys.actions.videoCaptions',
  fullscreen: 'hotkeys.actions.videoFullscreen',
  next: 'hotkeys.actions.videoNext',
  previous: 'hotkeys.actions.videoPrevious',
  close: 'hotkeys.actions.videoClose',
} satisfies Record<string, AppTranslationKey>;

/**
 * Shorts player controls. The definitions live with the surface; the dialog
 * reads them from the app registry, and `useShortsHotkeys` registers the
 * callbacks inside the shorts scope.
 */
export const shortsHotkeys = defineHotkeyContribution('shorts', {
  'video.help': {
    hotkey: 'F1',
    scope: SHORTS_HOTKEY_SCOPE,
    meta: { name: META.openHelp, group: GENERAL_GROUP },
  },
  'video.help.alt': {
    hotkey: '?',
    scope: SHORTS_HOTKEY_SCOPE,
    meta: { name: META.openHelp, group: GENERAL_GROUP },
  },
  'video.playPause': {
    hotkey: 'Space',
    scope: SHORTS_HOTKEY_SCOPE,
    meta: { name: META.playPause, group: VIDEO_GROUP },
  },
  'video.playPause.alt': {
    hotkey: 'K',
    scope: SHORTS_HOTKEY_SCOPE,
    meta: { name: META.playPause, group: VIDEO_GROUP },
  },
  'video.seekBack': {
    hotkey: 'J',
    scope: SHORTS_HOTKEY_SCOPE,
    meta: { name: META.seekBack, group: VIDEO_GROUP },
  },
  'video.seekForward': {
    hotkey: 'L',
    scope: SHORTS_HOTKEY_SCOPE,
    meta: { name: META.seekForward, group: VIDEO_GROUP },
  },
  'video.seekBackShort': {
    hotkey: 'ArrowLeft',
    scope: SHORTS_HOTKEY_SCOPE,
    meta: { name: META.seekBackShort, group: VIDEO_GROUP },
  },
  'video.seekForwardShort': {
    hotkey: 'ArrowRight',
    scope: SHORTS_HOTKEY_SCOPE,
    meta: { name: META.seekForwardShort, group: VIDEO_GROUP },
  },
  'video.volumeUp': {
    hotkey: 'Shift+ArrowUp',
    scope: SHORTS_HOTKEY_SCOPE,
    meta: { name: META.volumeUp, group: VIDEO_GROUP },
  },
  'video.volumeDown': {
    hotkey: 'Shift+ArrowDown',
    scope: SHORTS_HOTKEY_SCOPE,
    meta: { name: META.volumeDown, group: VIDEO_GROUP },
  },
  'video.mute': {
    hotkey: 'M',
    scope: SHORTS_HOTKEY_SCOPE,
    meta: { name: META.mute, group: VIDEO_GROUP },
  },
  'video.captions': {
    hotkey: 'C',
    scope: SHORTS_HOTKEY_SCOPE,
    meta: { name: META.captions, group: VIDEO_GROUP },
  },
  'video.fullscreen': {
    hotkey: 'F',
    scope: SHORTS_HOTKEY_SCOPE,
    meta: { name: META.fullscreen, group: VIDEO_GROUP },
  },
  'video.next': {
    hotkey: 'ArrowDown',
    scope: SHORTS_HOTKEY_SCOPE,
    meta: { name: META.next, group: VIDEO_GROUP },
  },
  'video.next.alt': {
    hotkey: 'N',
    scope: SHORTS_HOTKEY_SCOPE,
    meta: { name: META.next, group: VIDEO_GROUP },
  },
  'video.previous': {
    hotkey: 'ArrowUp',
    scope: SHORTS_HOTKEY_SCOPE,
    meta: { name: META.previous, group: VIDEO_GROUP },
  },
  'video.previous.alt': {
    hotkey: 'P',
    scope: SHORTS_HOTKEY_SCOPE,
    meta: { name: META.previous, group: VIDEO_GROUP },
  },
  'video.close': {
    hotkey: 'Escape',
    scope: SHORTS_HOTKEY_SCOPE,
    meta: { name: META.close, group: VIDEO_GROUP },
  },
});
