# Content Feature

Acts as the internal bridge for managing and displaying dynamic site content: articles and authors, search, short-form video, and the legal document pages. The Content API pool seam lives in `@/platform/content-pools`; this feature only consumes it.

## Key Highlights

- **ArticleItemPage**: A layout for rendering individual articles with server-rendered markdown. It handles local formatting, cover images, and embeds the `CommentSection`. The byline links to the author's public profile.
- **AuthorPage**: Renders an author's public profile in a two-column desktop layout — a sticky column with the name, persona, and biography, beside a cover-thumbnail grid of the author's articles that grows to three across on wide desktops; the columns stack on small screens. Authors with no articles in a locale render an empty-state placeholder in the article column.
- **SearchPage & SearchForm**: Client-side search interface leveraging `@maw/content-sdk` to execute real-time queries against the headless Content API. Matching search terms are rendered via `renderMarkdown` with custom highlighting.
- **ShortsPlayer**: Dedicated full-screen route at `/{locale}/shorts/{slug}/` rendering a vertical, TikTok-style feed. It attempts sound-on autoplay, falls back to muted autoplay with an unmute prompt when the browser blocks it, loops each clip, and renders the action rail, lower third, captions and progress bar inside the active slide so the chrome travels with the clip. Only play/pause is transient. The active slide owns its media; a blurred backdrop sits outside the carousel and crossfades between clips; the URL is updated on slide changes with `history.replaceState`.
- **ShortsPage**: The `/{locale}/shorts/` archive — a dense 9:16 grid of `ShortCard` tiles with always-visible title overlays, duration, an AI badge, and a clapperboard "Short" marker. Hovering mounts a muted looping preview; clicking opens the dedicated player. The same `ShortCard`/`ShortGrid` pair backs the later home and author surfaces.
- **HotThingsPage**: A webcam gag page that mirrors the visitor's camera (when granted) behind a fake trend-feed placeholder and captions. It does not read Content API data.
- **ArticleService**: Server-side service built on `@maw/content-sdk` providing article retrieval (`getBySlug`, `list`, `listAll`) with Next.js cache tags (`CONTENT_CACHE_TAGS`) and error resilience.
- **AuthorService**: Server-side companion to `ArticleService` for author retrieval (`getBySlug`, `list`, `listAll`) with the `content:authors` cache tag and graceful `getBySlug` failure. Backs the `/{locale}/authors/{slug}/` route and the `ProfilePage` structured data.
- **ShortVideoService**: Server-side short video retrieval (`getBySlug`, `list`, `listAll`) using the `content:shorts` cache tag. Reads degrade to empty results so surfaces that merely offer shorts cannot take down a page while the endpoint is unavailable; the player route still renders its own 404.
- **Content Formatting**: Uses CSS modules (`content.module.css` from `@maw/ui-lib`) and specialized typography rules to ensure content is readable but also visually consistent with the project's aesthetics.
- **PartitionalLockedContent**: A "paywall" component that intentionally obscures parts of an article, forcing users through frustrating interaction cycles.

## Remote Headless Content

Content is hosted externally by the headless Content API (`api.themostannoyingwebsite.com`) and fetched via `@maw/content-sdk`.

## Out of Scope

- **Content Creation Interface**: No CMS or admin UI for writing articles exists within this repo.
- **Dynamic Comments**: Real, user-submitted comments are not handled by this feature (see `comments` feature for the simulated version).
