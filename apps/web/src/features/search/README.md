# Search Feature

The site-wide search surface: query form, results page, URL state, and the
keyboard shortcut that focuses or opens search.

## Key Highlights

- **SearchForm / SearchPage**: Header form and the paginated results page,
  including empty, loading and error states.
- **SearchResultItem**: Renders an article, page or short-video hit. Opening a
  short remembers the current search so the player can return to it.
- **useSearch / useSearchQuery**: URL-backed search state (`?q=`, `?type=`) and
  the Content API query.
- **useRecommendedSearches**: Pool-backed "people also searched for" suggestions.
- **LoadingMessages**: Rotating loading copy backed by the `loading-messages`
  content pool.
- **Search hotkeys**: `Mod+K` and `/` focus the header form or navigate to the
  search page.

## Configuration

- The `searchDelay` experiment is declared in `experiments.ts`.
- The feature consumes the Content API pool seam from
  `@/platform/content-pools`; pools must be prefetched by the route.

## Out of Scope

- Article/author presentation and services (`editorial` feature).
- The short-video player and archive (`shorts` feature).
