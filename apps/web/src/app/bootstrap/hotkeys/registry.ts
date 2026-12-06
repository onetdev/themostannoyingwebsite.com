/**
 * App-level keyboard composition root.
 *
 * This is the only module that will import every feature's hotkey
 * contribution. During the migration it re-exports the existing registry; the
 * feature slices are moved here next.
 */
export { appHotkeys } from '@/features/hotkeys/config/app-hotkeys';
