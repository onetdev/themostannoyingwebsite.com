# Shorts Feature

Short-form vertical video: the archive grid, the dedicated player, and the
short-video Content API service.

## Key Highlights

- **ShortsPage**: The `/{locale}/shorts/` archive — a dense 9:16 grid of
  `ShortCard` tiles with always-visible title overlays, duration, an AI badge and
  a clapperboard "Short" marker. Hovering mounts a muted looping preview.
- **ShortsPlayer**: The `/{locale}/shorts/{slug}/` full-screen route. It attempts
  sound-on autoplay, falls back to muted autoplay with an unmute prompt, loops
  each clip, and keeps the action rail, lower third, captions and progress bar
  inside the active slide. Only play/pause is transient.
- **ShortCard / ShortCarousel / ShortGrid**: The shared tile and shelf/archive
  presentations used by the archive, home, search results and author profiles.
- **ShortVideoService**: Server-side retrieval from the Content API with the
  `content:shorts` cache tag; reads degrade to empty results so surfaces that
  merely offer shorts cannot take down a page.
- **Shorts hotkeys**: Scoped player controls (play, seek, volume, captions,
  fullscreen, next/previous, close) registered through `platform/keyboard`.
- **entry.ts**: Session-scoped marker remembering which page opened the player so
  "back" returns to the originating surface.

## Files

- `components/` — player/archive UI.
- `hooks/` — playback, wheel feed, URL sync, hotkeys, sheet drag.
- `utils/` — media selection, duration formatting, player frame/control helpers.
- `services/` — `ShortVideoService` and its DI accessor.
- `hotkeys.ts` — scoped hotkey contribution.

## Out of Scope

- The home shelf composition (`app/[locale]/(public)/_components/HomeShorts.tsx`).
- Article/author pages (`editorial` feature); the author page composes the
  shorts carousel from here.
- Comment generation (`comments` feature); the player embeds the panel.
