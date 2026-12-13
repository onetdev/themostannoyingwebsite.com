# Share Platform

Provides the reusable share affordance used across the site. It is a
cross-cutting capability rather than a domain feature because every content,
subscription, support, marketing, and app surface uses it.

## Key Highlights

- **ShareButton**: Triggers the platform share sheet when `navigator.share` is
  available, otherwise falls back to the global share modal. Dismissing the
  native sheet (`AbortError`) deliberately does not force the fallback modal.
- **useShareAction**: The share logic extracted as a hook so any surface (e.g.
  the donation hero's "Share instead" button) gets the same native-first
  behaviour without re-implementing it.
- **GlobalShareModal**: The modal fallback lives in
  `platform/share/components/GlobalShareModal.tsx`, is mounted by the public layout,
  and is opened through the runtime store's `showShareModal`.

## Translations

Share labels live in the global `common` namespace
(`common.action.share`, `common.share`, `common.social`); core share has no
dedicated `i18n/en.ts` file. The hotkey action copy uses
`common.hotkeys.openShare`. See
`adr/0028-english-translation-reference-sync.md`.
