---
name: behavior-focused-testing
description: Write concise, behavior-first tests and avoid tautological, static, or mirror-implementation tests. Use when writing, reviewing, or refactoring unit, integration, or property tests with AI agents.
---

# behavior-focused-testing

Write tests that catch real regressions and drift between expected behavior and implementation, without chasing coverage metrics or mirroring source code.

## When to Use

- Writing new tests for features, bug fixes, or refactors.
- Reviewing AI-generated test suites that feel bloated or brittle.
- Pruning low-value tests that fail on harmless renames or formatting changes.

## Steps

1. Audit existing tests before adding new ones. Update an existing test case when a contract broadens or clarifies; only add a new case for a genuinely distinct boundary, failure mode, or regression.
2. Test observable behavior, not static declarations. Skip tests that assert enum lengths, key sets, constant values, object shapes, or compiler-enforced types.
3. Anchor assertions on independent fixtures, not mirrored formulas. Never copy the production formula, query builder, or state machine into the test. Use concrete `(input, expected)` pairs, golden files, or real domain invariants.
4. Prioritize failure modes and boundaries over line coverage. Cover invalid inputs, auth/permission denials, partial failures, idempotency, ordering/concurrency edge cases, and regression cases for fixed bugs.
5. Keep each test scoped to one contract. Prefer fewer, high-signal tests with clear setup over matrix dumps that re-run the same branch with cosmetic variations.
6. Delete tests that fail on pure refactors. If renaming an internal helper, reordering non-observable steps, or changing log/error strings outside the public API breaks a test, move the assertion to the public boundary or drop it.

## Gotchas

- Coverage targets incentivize tautologies. Treat coverage reports as a diagnostic for blind spots, never as a merge gate or prompt goal.
- Mocking everything hides drift. Avoid hand-rolled fakes that accept impossible states, test-only production branches, or mutating real modules; mock only external I/O boundaries (network, clocks, payments) when integration tests are impractical.
- Green-by-construction tests pass without proving anything. Reject tests that echo setup fixtures, assert `toBeDefined()` on wrappers, or leave `todo`/skipped/commented scaffolding behind.
- Snapshot sprawl masks regressions. Avoid large serialized snapshots unless the output format itself is a contract, and explicitly inject clocks, seeds, or sort invariants to avoid flakiness.
