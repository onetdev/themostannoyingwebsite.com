# MAW webapp

For project details, please see the [`README.md`](https://github.com/onetdev/themostannoyingwebsite.com/blob/develop/README.md) in the root folder of the project.

## App Structure

The application is organized into several distinct layers to ensure maintainability and testability:

- `src/app/`: Next.js App Router structure, handling global layouts, routing, and server-side metadata generation. It includes `src/app/bootstrap/` for global providers (DI, QueryClient, Themes) and initialization logic.
- `src/platform/`: Cross-cutting runtime infrastructure and adapters (DI, events, HTTP/query, navigation, keyboard, theme, analytics, telemetry, observability, SEO, share, experiments, content pages and content pools).
- `src/features/`: Domain-specific modules (e.g., `auth`, `donation`, `disruptions`). Each feature encapsulates its own components (including full-page UI), hooks, services, optional repositories, and translation data.
- `src/components/`: Shared app-level UI that is not tied to a single feature (e.g., `MawLogo`, `PaginationControls`, `Shelf`).
- `src/config/`: Validated environment reader and application configuration, including `AppConfigService`.
- `src/services/`: Global business logic layer (e.g., `AppService`), managed via Dependency Injection.
- `src/hooks/`: Shared React hooks that are not tied to a feature.
- `src/i18n/`: Global translations, metadata labels and runtime i18n.
- `src/schemas/`: Shared Zod schemas.
- `src/stores/`: Lightweight state stores using Zustand for shared client-side state.
- `src/types.ts`: Shared app types, including `AppTranslationShape`.

## How to Structure a Feature

When adding a new feature to `src/features/`, follow this standardized structure to maintain consistency:

```text
src/features/[feature-name]/
├── components/    # Feature-specific UI components
├── hooks/         # Custom React hooks for local feature logic
├── services/      # Business logic (using Inversify for DI)
├── repositories/  # (Optional) Mockable data-access seam; only auth uses one today
├── i18n/          # Feature-specific English translation reference (API-served locales are merged over it at runtime)
├── schemas/       # Zod validation schemas for forms or data
├── types.ts       # TypeScript interfaces, DI symbols, and types
└── README.md      # A concise overview of the feature
```

- **Barrel files**: Only export items intended for use outside the feature.
- **Aggregation**: For multi-file components, compose them within a separate folder and expose only the non-internal parts.
- **Encapsulation**: Keep feature-specific logic within its own directory to minimize coupling.
- **Dependency Injection**: Implement business logic in `services/` and register them if they need to be injectable or mocked.
- **Shared UI**: If a component is used by multiple features, move it to `src/components/` (app-level), the matching route-group `_components/` folder (route-specific), or the `@maw/ui-lib` package (design system).
- **Documentation**: Every feature must include a `README.md` providing a brief overview of its responsibilities.

## Monorepo Integration

The web app leverages several internal packages to maintain a clean separation of concerns:

- `@maw/ui-lib`: Shared design system containing Base UI-based components and global styles.
- `@maw/content-sdk`: Strongly-typed client SDK for retrieving application content from Headless CMS.
- `@maw/logger` & `@maw/utils`: Cross-project logging infrastructure and common TypeScript helpers.

## Key Architectural Patterns

1. Dependency Injection: Services and repositories are decoupled from UI components using InversifyJS tokens, facilitating easier mocking and testing.
2. Feature-Sliced Design: Logic is grouped by feature rather than type, reducing the cognitive load when working on specific domain areas like disruptions or
   marketing.
3. Layered Data Flow: Components → Services → Content API. Repositories are an optional seam for mockable data access (currently only `auth`).
4. Comprehensive Testing: A dual-layer testing strategy using Jest for unit/integration logic and Playwright for end-to-end browser verification.
