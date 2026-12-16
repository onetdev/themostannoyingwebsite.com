# Editorial Feature

Written content: articles, authors, the article archive, and the fake content
paywall.

## Key Highlights

- **ArticleItemPage**: Renders a single article with pre-rendered markdown,
  cover image, author byline and the comments section.
- **ArticlesPage**: The paginated article archive with a featured cover,
  sidebar, four-column grid and pagination.
- **AuthorPage**: An author profile with a sticky biography column and the
  author's article/short shelves.
- **ArticleCarousel / list items**: Shared article presentation for the home
  shelf, archive and author page.
- **PartitionalLockedContent**: The fake paywall that obscures part of an
  article until the visitor clicks through it.
- **ArticleService / AuthorService**: Server-side retrieval from the Content API
  with Next.js cache tags and graceful not-found handling.

## Configuration

- `editorial.assets.articleCoverPlaceholder` — fallback cover image.
- The `contentPaywall` experiment is declared in `experiments.ts`.

## Out of Scope

- Search (`search` feature).
- Short-form video (`shorts` feature); the author page composes its carousel
  from the shorts feature.
- Long-form document pages (`/about`, `/privacy-policy`, `/terms-of-use`) loaded
  through `platform/content-pages`.
- Comment generation (`comments` feature); editorial only embeds the section.
