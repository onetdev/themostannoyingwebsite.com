# The Most Annoying Website

A satirical web project that gathers the worst UX patterns, scam mechanics, and clickbait rot from across the modern web—concentrated into one gloriously frustrating experience.

Intrusive. Hyper-targeted. Frictionless. Instinctive. Addictive. Manipulative. Over-optimized. Algorithmic. Monopolized. Homogenized.

It’s time to de-optimize. Time to frictionmaxx, betray intuition, and break the loop. Welcome to the interactive museum of modern digital misery.

Remember when clicking a link was an adventure instead of a conversion funnel?

I want you to feel like a kid again, ripping open an unmarked toy chest—where every gadget does something strange yet familiar, and the web is delightfully, unpredictably broken again. Step inside, poke around, and enjoy the mess.

## Demo

🌐 **Live site:** https://themostannoyingwebsite.com

![Demo](./assets/demo.gif)

## What is this?

The Most Annoying Website is an experiment in **anti-UX**.

It recreates frustrating interaction patterns commonly found on the web and exaggerates them for satire and experimentation.

Examples include:

- deceptive buttons
- fake loading indicators
- intrusive notifications
- misleading forms
- endless popups
- dark patterns

Nothing behaves as it would on a normal website.

Despite the chaos:

- No personal data is collected or stored.
- Accessibility is still taken seriously.
- The site uses build-time generation for localized home pages, featured
  articles and build artifacts; other content and secondary pages render on
  demand and are cached.

## Features

- Collection of UX anti-patterns
- Hidden easter eggs across the site
- Static-first home and featured pages with on-demand content rendering
- No real accounts or personal data storage; cookieless, privacy-preserving analytics
- Accessible despite intentionally frustrating UX

## Tech Stack

### Core

- [Next.js](https://nextjs.org/)
- [TypeScript](https://www.typescriptlang.org/)
- [Turborepo](https://turbo.build/repo/docs)

### UI

- [TailwindCSS](https://tailwindcss.com/docs)
- [shadcn/ui](https://ui.shadcn.com/)
- [Base UI](https://base-ui.com/)

### Tooling

- [pnpm](https://pnpm.io/)
- [Biome](https://biomejs.dev/)

### Testing

- [Jest](https://jestjs.io/)
- [Playwright](https://playwright.dev/)

The linked documentation is the authority for the installed version of each
dependency. Prefer it — and the bundled docs in `node_modules` — over assumptions
from an agent's training data.

## Quick Start

### Requirements

- Node.js and pnpm (versions defined in `mise.toml`, installed with `mise install`)

### Install dependencies

```bash
pnpm install
```

### Run development server

```bash
pnpm --filter @maw/web dev
# then open: https://local.themostannoyingwebsite.com:3000
```

Use unfiltered `pnpm dev` to start every development server, including the Egg
Tower Vite harness. To develop the game in isolation instead, run
`pnpm --filter @maw/egg-tower-app dev` and open `http://localhost:3002`.

The app must run on an allowlisted `*.themostannoyingwebsite.com` origin, not
`localhost`. See [Content API and CORS](docs/development.md#content-api-and-cors)
for the one-time `/etc/hosts` entry and `NEXT_PUBLIC_API_URL` setup.

### Run Storybook (UI Documentation)

```bash
pnpm --filter @maw/ui-docs dev
# then open: http://localhost:6006
```

### AI-Powered Development

This project includes [agentic skills](docs/development.md#ai-powered-development) to automate commits, pull request sync, reviews, ADRs, dependency upgrades, i18n extraction, and iteration workflows.

_Some browser APIs require HTTPS during development._

## Project structure

This repository uses a Turborepo monorepo.

```
apps/
  web            – main Next.js application
  ui-docs        – Storybook component documentation
  egg-tower-app  – local Vite isolation harness for the game package

packages/
  ui-lib     – shared UI components
  utils      – shared utilities
  logger     – shared logging
  config-*   – shared configuration
  content-sdk – headless content API client SDK
  egg-tower  – standalone Egg Tower game package
```

Detailed architecture documentation can be found in:

docs/architecture.md

## Development Documentation

Additional development documentation:

```
docs/development.md
docs/testing.md
docs/i18n.md
docs/analytics.md
docs/content-ownership.md
docs/page-layouts.md
```

Architecture decisions are documented in:

```
adr/*
```

## Roadmap

Planned improvements and ideas are tracked on the GitHub project board:

https://github.com/users/onetdev/projects/2

## Contributing

Ideas for new annoying UX patterns are welcome.

Open an issue or submit a pull request if you have something particularly terrible in mind.

## Deployment

Vercel builds `develop` (preview) and `main` (production). Other branches are
skipped to avoid spending build minutes on throwaway previews. See the
[deployment guide](docs/development.md#deployments) for details.

## License

MIT

## Credits

Various assets and sounds are used under permissive licenses.

- Article covers and some content: generated with AI tools (DALL-E, ChatGPT, Gemini) and curated by humans
- New message notification sound: https://pixabay.com/sound-effects/film-special-effects-new-notification-014-363678/
- Achievement sound: https://pixabay.com/sound-effects/technology-achievement-unlocked-463070/
- Cookie jar animation: https://lottiefiles.com/free-animation/saving-the-money-C9plsMchxQ
- Icons: https://fontawesome.com
- Lava photo (“Hot Things”): https://unsplash.com/photos/80x3QULJDN4

---

🧪 May your UX be terrible, and your JS bundles large.

With love,
— The Most Annoying Website team ❤️‍🔥
