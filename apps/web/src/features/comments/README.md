# Comments Feature

Provides a procedurally generated, deterministic comment section for any content context that has a constant identifier (like a slug).

## Key Highlights

- **CommentSection Component**: A high-level component that can be easily plugged into any article or page. It manages its own state and renders a tree structure of comments.
- **Seeded Comment Generation**: Uses a stable, deterministic algorithm (seeded PRNG via `@maw/utils/random`) to ensure the same slug and publish date always result in the same set of comments across different user sessions.
- **CommentService**: An injectable service (using `inversify`) that handles the logic of gathering comment pools and generating tree structures with nested replies.
- **Content API Pools**: Comment names and templates come from the Content API for every locale (`names`, `comments`) via `@/platform/content-pools/get-content-pool`.
- **Dynamic Reply Simulation**: Includes a reply form that allows users to "post" replies. These are currently added to the local UI state but do not persist.

## Internals

- `stringToSeed` and `mulberry32` from `@maw/utils/random` provide the deterministic PRNG used by `generateTree`.
- The rendered thread is seeded by slug/date, so the same content always produces the same comments for a locale.

## Out of Scope

- **Backend Persistence**: Comments are not stored on a server.
- **Real-Time Interaction**: No real users are interacting through the comment section.
- **Moderation**: Since comments are pre-determined, there is no need for moderation logic.
