# Page layouts

Public pages share one outer width contract so similar page families line up
without suppressing intentionally chaotic content.

## Width tokens

Approved outer widths live in `packages/ui-lib/src/styles/base/utilities.css`.
They keep semantic page names while deriving their values from Tailwind's
container scale rather than duplicating literals:

| Token    | Source token      | Class                 | Width           | Use                                                |
| -------- | ----------------- | --------------------- | --------------- | -------------------------------------------------- |
| narrow   | `--container-lg`  | `max-w-page-narrow`   | 32rem           | Short forms, auth, profile                         |
| reading  | `--container-3xl` | `max-w-measure`       | 48rem           | Single reading column, small games                 |
| standard | `--container-5xl` | `max-w-page-standard` | 64rem           | Search, settings, contact, achievements, funnels   |
| document | `--container-6xl` | `max-w-document`      | 72rem           | Long-form legal/about pages with a TOC             |
| wide     | `--container-7xl` | `max-w-page-wide`     | 80rem           | Plans, authors                                     |
| fluid    | none              | `max-w-none`          | available width | Content-heavy pages and grids that need full width |

Use `PageContainer` for feature-owned page content and `PageLayout width={...}`
for route-level pages. Both apply the same horizontal centering and vertical
page rhythm (`py-6 md:py-8`). Short task pages opt into vertical centering with
`PageLayout verticalAlign="center"`, which uses the same width tokens and
naturally top-aligns when content grows taller than the viewport.

Use the app-level `PageHeader` (`@/components/PageHeader`) for the standard
page-title block: title, description, share action, and the gap before the first
section. Pass the telemetry surface with `share="section:name"` rather than
wiring a `ShareButton` into `actions`. The generic `ui-lib` header still accepts
custom `actions` for non-share controls. Free-form pages should not use
`PageContainer`; they may still use `PageHeader` when a standard title block
fits their content.

Do not add another page-level `mx-auto max-w-*` wrapper outside
`PageContainer`/`PageLayout`. If no existing width fits, add a semantic token
only after reviewing the page against the families below.

## Route matrix

| Route                                                        | Outer width        | Notes                                            |
| ------------------------------------------------------------ | ------------------ | ------------------------------------------------ |
| `/`                                                          | free-form          | Home composition grid                            |
| `/about`, `/privacy-policy`, `/terms-of-use`                 | document           | `DocumentPage`; readable copy stays on `measure` |
| `/achievements`                                              | standard           |                                                  |
| `/articles`, `/articles/page/[page]`                         | fluid              | Full-width archive grid                          |
| `/articles/[slug]`                                           | fluid              | Full-width banner; body stays on `measure`       |
| `/authors/[slug]`                                            | wide               |                                                  |
| `/contact`                                                   | standard           |                                                  |
| `/donate`                                                    | fluid              | Full-width donation grid and media               |
| `/experiments`                                               | wide               |                                                  |
| `/flaim-a-phone`                                             | standard           | `verticalAlign="center"`                         |
| `/games/egg-tower`                                           | wide               | Farm tycoon game with in-frame overlay rail      |
| `/plans`                                                     | wide               |                                                  |
| `/plans/cancellation`                                        | standard           |                                                  |
| `/search`                                                    | standard           | Search error page also standard                  |
| `/settings`                                                  | standard           |                                                  |
| `/shorts`, `/shorts/page/[page]`                             | fluid              | Full-width short-video grid                      |
| `/shorts/[slug]`                                             | free-form          | Fullscreen player                                |
| `/user/login`, `/user/password-reminder`, `/user/profile`    | narrow             | `verticalAlign="center"`                         |
| `/user/signup`                                               | standard           | `verticalAlign="center"`                         |
| `/virgin`                                                    | reading            | `verticalAlign="center"`                         |
| `/dilf`, `/hot-things`, `/only-spams`, `/plans/special-deal` | free-form          | Novelty/funnel layouts own their composition     |
| Not found / error pages                                      | reading / standard |                                                  |

`admin` and `debug` live under the barebone layout and are intentionally outside
the public page contract. The catch-all route delegates to not-found.
