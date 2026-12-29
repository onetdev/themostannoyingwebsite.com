# AI Agent Guide - MAW Monorepo

Welcome! This document provides high-level context, architecture rules, and tool descriptions for AI agents working on "The Most Annoying Website" monorepo.

---

## 🏗 Project Architecture

This is a **Turborepo** monorepo managed with **pnpm**.

### Core Stack

- **Framework:** Next.js (App Router)
- **Language:** TypeScript (Strict)
- **Styling:** TailwindCSS 4 (Semantic Tokens)
- **Linting/Formatting:** Biome

### Workspace Structure

- `apps/web`: The main Next.js application. (See `apps/web/AGENTS.md` for specific rules).
- `apps/ui-docs`: Storybook for the design system.
- `apps/egg-tower-app`: Local Vite isolation harness for `@maw/egg-tower` (not deployed).
- `packages/ui-lib`: Shared UI components (shadcn-based).
- `packages/content-sdk`: Client SDK for the headless Content API.
- `packages/logger`: Shared logging utility.
- `packages/utils`: General helper functions.
- `packages/config-*`: Shared configurations (Jest, TS).
- `packages/egg-tower`: Standalone Egg Tower game package (simulation, renderer, audio, UI, its `eggTower` i18n bundle).

---

## 🛠 Specialized Agent Skills

The project includes specialized skills that you SHOULD use for specific tasks. Load the matching skill before starting the task.

- **`i18n-assistant`**: Use for extracting, managing, and translating user-facing strings.
- **`git-commit`**: Use to review staged work, detect scope, and create a local Conventional Commit (never pushes).
- **`git-pr-sync`**: Use to review branch commits, compose PR documentation matching the template, and open or update a draft PR via GitHub CLI (`gh`).
- **`pr-review`**: Use to rigorously review any PR/branch diff — UI, API, data, infrastructure, dependency, documentation, refactor, or instrumentation — for correctness, security, privacy, missing features, overengineering, performance, and test gaps, with prioritized `path:line` findings and a suggested fix order.
- **`adr-writer`**: Use to draft and manage Architectural Decision Records in the `adr/` folder (including the index in `adr/README.md`).
- **`audit-resolve`**: Use to audit and upgrade dependencies that have known security vulnerabilities.
- **`dependency-upgrade`**: Use to bump dependency versions across the monorepo and verify the repository still works.
- **`shadcn`**: Use when adding, searching, fixing, debugging, styling, or composing shadcn/ui components in `packages/ui-lib` (see `adr/0031-base-ui-shadcn-adoption.md`).
- **`quick-iterator`**: Use while requirements are still moving. Keeps the loop on runnable output and defers docs, ADRs, new tests and E2E to the freeze checklist.
- **`behavior-focused-testing`**: Use when writing, reviewing, or refactoring tests to keep them behavior-first and avoid tautological, static, or mirror-implementation assertions.

> **Load the skill before inventing a workflow.** Every repeated task above already
> has a written procedure; re-deriving it from scratch is the main source of wasted
> cycles. If a task feels repetitive and no skill covers it, propose one.

---

## 📏 Development Standards

### Conventional Commits

All commits must follow the Conventional Commits specification.

- **Format:** `<type>(<scope>): <subject>`
- **Types:** `feat`, `fix`, `chore`, `refactor`, `docs`, `style`, `test`, `ci`, `perf`.
- **Subject:** Lowercase, no period at the end.

### Formatting & Linting

We use **Biome**. Before finishing any task, ensure the code is clean:

```bash
pnpm lint:fix
```

### Testing

- **Unit/Integration:** Using Jest. Run with `pnpm test`.
- **E2E:** Using Playwright. Run with `pnpm test:e2e`.

### Local Verification Playbook

The expensive part of a task is usually proving it works, not writing it. Follow
this order and resolve ambiguity before debugging code.

1.  **Cheap gates first.** `check-types` → `biome check <changed files>` →
    targeted Jest → production build → Playwright. Never start the slowest loop
    before the cheapest one passes.
2.  **Use the project hostname, not `localhost`.** The deployed Content API
    allowlist accepts any `*.themostannoyingwebsite.com` origin (any scheme,
    any port) and rejects `localhost` / `127.0.0.1`. Run the app at
    `local.themostannoyingwebsite.com` (point it at `127.0.0.1` in
    `/etc/hosts`) so browser-side Content API calls satisfy CORS directly.
3.  **Browser Content API calls are direct.** There is no dev proxy: the
    browser calls `NEXT_PUBLIC_API_URL` itself. Empty feeds, searches,
    or comments are an origin/CORS or base-URL problem until proven otherwise —
    check the failing request's origin and the configured API URL before
    touching app code.
4.  **Ports are shared.** Check with
    `lsof -nP -iTCP:<port> -sTCP:LISTEN` before starting anything. Never kill a
    process you did not start; move to another port instead. Keep one origin
    (`127.0.0.1` or `localhost`) for the whole run — mixing them breaks dev
    hydration.
5.  **Attribute failures before fixing them.** If unrelated tests fail, stash,
    rebuild untouched `develop`, and rerun to prove the failure predates the
    branch. One baseline run on `develop` up front makes this cheap later.
6.  **Separate the cache concepts.** `generateStaticParams` shapes the build
    artifact; `revalidate` controls ISR freshness; `expireTime` only caps the
    stale-while-revalidate fallback window; Vercel's "Build Cache" size is not
    the deployment size. See `adr/0040-on-demand-content-rendering.md`.
7.  **Report what was observed.** Quote the command and its output. "Verified"
    without a log line is a claim, not evidence.

### Internationalization (i18n)

**NEVER** hardcode user-facing strings. Use the `i18n-assistant` skill or refer to `apps/web/AGENTS.md` for the localization workflow.

### Function Shape & Iteration

- Keep functions small and single-purpose; prefer extraction over deep nesting.
- Do not nest iteration more than two levels. When a loop or iterator callback contains another loop, extract the enclosing iteration into a named helper at its natural boundary.
- Extract at the level with a small, natural input → output — never the innermost loop whose body captures many outer locals.
- Parameter budget: **≤ 4 positional parameters** (Biome's `useMaxParams` default). If a helper needs more context, pass a single options/context object instead of threading captured locals.
- Extracted iteration helpers should be pure where possible and must have co-located `*.test.ts` coverage.
- Before configuring lint rules, confirm the rule and its options exist in the **installed** Biome (e.g. `grep` the `configuration_schema.json` resolved from `node_modules/@biomejs/biome`), per the "Third-Party Dependencies" section.

---

## 🔌 Third-Party Dependencies: Installed Docs Are the Source of Truth

Do not rely on training-data memory for how a third-party library behaves. The
installed version is the authority; training data is often stale, incomplete, or
from a different major.

Before using or modifying any third-party API, consult sources in this order:

1.  **Installed package** — bundled docs, type definitions, and source under
    `node_modules/<pkg>` (e.g. `node_modules/next/dist/docs/`, its `.d.ts`, and
    JSDoc). In a monorepo the package may only be visible from the workspace
    that depends on it.
2.  **Pinned version** — the resolved version in `pnpm-workspace.yaml`
    (catalog) and the consuming `package.json`.
3.  **Upstream docs** — the official documentation, changelog, and migration
    guide for that exact major version.

Rules:

- If the installed API differs from what you remember, follow the **installed**
  API and say so.
- Heed deprecation notices. Never reintroduce a deprecated API.
- Do not hand-edit generated guidance or artifacts (the `next dev` agent block,
  `packages/content-sdk/src/generated/**`, `next-env.d.ts`); regenerate them instead.
- When adding a project-level wrapper or substitution, record the upstream
  reason and link the deprecation notice or issue.

---

## ⚠️ Agent Directives & Safety

1.  **Surgical Changes:** Minimize changes to only what is necessary for the task.
2.  **Verify & Validate:** Always run tests and linting after making changes.
3.  **No Secrets:** Never log or commit API keys, secrets, or sensitive info.
4.  **Idiomatic Code:** Match the existing patterns (DI, feature-sliced, etc.) in the workspace.
5.  **Documentation:** Keep ADRs and internal docs (`AGENTS.md`, `README.md`) updated.
6.  **Dependencies:** Derive third-party API usage from the installed docs, not training data (see "Third-Party Dependencies" above).

<!-- BEGIN:turborepo-agent-rules -->

# This is NOT the Turborepo you know

Turborepo configuration, task behavior, and CLI commands can vary between installed versions and may differ from your training data. Resolve the `turbo` package from this file's directory or relevant workspace; in monorepos, it may not be visible from the repository root. For example, run `node -p "require.resolve('turbo/package.json')"` from a workspace that depends on `turbo`.

Read `docs/README.md` inside that installed package first, then read the relevant pages from its `docs/` directory before changing Turborepo configuration or commands. Heed deprecation notices. These bundled docs match the installed package version and are available without network access.

This block is written and re-added by `turbo` before repository-scoped commands when an AI agent is detected. In the Turborepo source repository, its template is defined in `crates/turborepo-cli/src/cli/agent_guidance.rs`. Removing the managed block while updates are enabled means a later qualifying invocation will add it again. Set `"agentGuidance": false` in the root `turbo.json` or `turbo.jsonc` to opt out; this does not remove an existing block. Keep the block committed with your work to avoid an uncommitted change on the next agent invocation.
<!-- END:turborepo-agent-rules -->
