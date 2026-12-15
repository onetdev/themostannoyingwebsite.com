# Content ownership

Public pages should have one canonical owner for each claim, CTA, and policy.
Other pages summarize and link to that owner instead of restating it, so copy
does not drift or contradict itself.

This document maps the dedicated responsibilities (owned by one page), shared
responsibilities (owned by a global surface and referenced elsewhere), and
current content gaps. Update it before giving a page a second responsibility.

## Page roster

| Surface        | Route             | Owns                                                                          |
| -------------- | ----------------- | ----------------------------------------------------------------------------- |
| Home           | `/`               | Positioning, experiment wall visibility, site discovery                       |
| Experiments    | `/experiments`    | Experiment toggles, enable/disable all, category filtering, feature panels    |
| About          | `/about`          | Mission, origin, people, contribution and collaboration narrative             |
| Donate         | `/donate`         | Funding rationale, payment methods, donor FAQ, donation disclaimers           |
| Privacy Policy | `/privacy-policy` | Data collection, storage, analytics, user rights                              |
| Terms of Use   | `/terms-of-use`   | Legal terms, warranties, liability, IP, parody notice                         |
| Contact        | `/contact`        | Contact channels, bug/idea reports, cross-promo and collaboration CTA         |
| Settings       | `/settings`       | Preference, permission, and runtime controls; experiment overview             |
| Disable-all    | `/virgin`         | Escape hatch that disables all experiences and explains how to re-enable them |

## Responsibility matrix

`Dedicated` means the canonical owner. `Shared` means a brief mention or link
only; the canonical copy lives with the owner.

| Responsibility                                                                   | Home                         | About                     | Donate                       | Privacy                 | Terms              | Canonical owner                                     |
| -------------------------------------------------------------------------------- | ---------------------------- | ------------------------- | ---------------------------- | ----------------------- | ------------------ | --------------------------------------------------- |
| Positioning / "what this is"                                                     | Dedicated                    | Shared summary + link     | —                            | —                       | —                  | Home for the pitch; About for mission/story         |
| Experiment wall (discovery)                                                      | Dedicated                    | Link only                 | —                            | —                       | —                  | Home                                                |
| Experiment controls, toggles, turn all on/off                                    | Shared wall + inline toggles | Link only                 | —                            | —                       | —                  | Experiments                                         |
| Experience catalog / "what you'll find"                                          | Dedicated                    | Short curated pointer     | —                            | —                       | —                  | Home                                                |
| Origin, mission, who's behind it, contributors                                   | —                            | Dedicated                 | Brief FAQ answer             | —                       | —                  | About                                               |
| Start-here orientation / how to use the site                                     | Entry point                  | Dedicated quick guide     | —                            | —                       | —                  | Home + About                                        |
| Safety / "what this isn't" narrative                                             | Short framing                | Dedicated summary + links | —                            | Detailed data practices | Legal liability    | About for narrative; Privacy/Terms for legal text   |
| Plain-language "what's real vs. simulated"                                       | —                            | Dedicated cheat sheet     | Payment-specific reality     | Data practices detail   | Legal declarations | About for orientation; Privacy/Terms for legal text |
| Editorial boundaries ("what we won't build")                                     | —                            | Dedicated                 | —                            | —                       | —                  | About                                               |
| Data collection, storage, analytics, rights                                      | —                            | Link only                 | —                            | Dedicated               | Cross-reference    | Privacy Policy                                      |
| Legal terms, warranties, liability, IP, parody notice                            | —                            | Link only                 | Donation-specific disclaimer | Cross-reference         | Dedicated          | Terms of Use                                        |
| Donation methods, tiers, crypto, funding use, balance, donor FAQ                 | —                            | Link only                 | Dedicated                    | —                       | —                  | Donate                                              |
| Donation-specific legal/tax disclaimer                                           | —                            | —                         | Dedicated                    | —                       | Cross-reference    | Donate                                              |
| Contact channels, bug/idea reporting                                             | —                            | Link                      | Link                         | —                       | —                  | Contact                                             |
| Cross-promo / collaboration CTA                                                  | —                            | Brief mention + link      | Brief mention + link         | —                       | —                  | Contact                                             |
| Last-updated date                                                                | —                            | Dedicated                 | —                            | Dedicated               | Dedicated          | Document pages                                      |
| Translation disclaimer                                                           | —                            | Shared                    | —                            | Shared                  | Shared             | Document pages                                      |
| Footer disclaimers (author, GitHub, AI disclosure, privacy-first, no warranties) | Shared                       | Shared                    | Shared                       | Shared                  | Shared             | `common.app.*` + `AppFooter`                        |
| Cookie notice with privacy/settings links                                        | Shared                       | Shared                    | Shared                       | Shared                  | Shared             | Global consent notice                               |
| Permissions and preference controls                                              | Shared link                  | Link                      | —                            | Link                    | —                  | Settings                                            |
| Disable-all escape hatch                                                         | Shared link                  | Link                      | —                            | —                       | —                  | `/virgin`                                           |

## Not owned here

- **Home:** mission copy, legal policy text, or funding mechanics.
- **About:** live feature inventory, legal policy text, or donation mechanics.
  About's "what's real vs. simulated" is an orientation summary; legal
  specifics stay with Privacy and Terms.
- **Donate:** general site FAQ, origin story, or privacy policy.
- **Privacy Policy:** permission UI; the cookie notice and Settings own the
  controls.
- **Terms of Use:** data-retention details; the Privacy Policy owns those.
- **Contact:** canonical legal text or the full site narrative.

## Cross-promo and collaboration

**Canonical home: Contact.** The Contact page carries the cross-promo and
collaboration callout ("Want to cross-promote MAW? Hit us up.") with a stable
`#cross-promo` anchor. It is the destination for people who want cross-promos,
link swaps, or like-minded project collaborations.

- **About:** brief mention near Contributing that links to Contact.
- **Donate:** brief mention that links to Contact and keeps the distinction
  clear: cross-promo is not sponsorship, and the project still has no sponsors.

Copy source: Contact owns the canonical strings under
`support.contact.crossPromo` in `apps/web/src/features/support/i18n/en.ts`.
Other pages should link to Contact rather than duplicate the full callout.
About is a Content API document (`pages` slug `about`), so the cross-promo
mention and every locale's copy live in the same API record as the rest of the
page.

## Shared surfaces

- **Header, footer, language switcher, socials, hotkeys:** app chrome rendered
  by `PageLayout` and `AppFooter`. Pages do not fork footer copy.
- **Footer legal block:** copyright/author, GitHub recruiting, AI disclosure,
  privacy-first data statement, and no-warranties notice. Owned by
  `common.app.*` in `apps/web/src/i18n/messages/en/common.ts` and rendered by
  `AppFooter.tsx`.
- **Cookie notice:** owns the plain-language summary of cookies, local storage,
  cookieless analytics, and error reports, and points to the Privacy Policy and
  Settings.
- **Document chrome:** `DocumentPage` owns the `document` width, readable
  `measure` column, table of contents, share action, last-updated slot, and
  translation disclaimer for `/about`, `/privacy-policy`, and `/terms-of-use`.
- **Global experiments, chat bubble, disruptions, and banners:** cross-cutting
  surfaces that appear across routes; they do not become a page's
  responsibility just because they render there.

## Change rules

1. New copy belongs with the canonical owner, not the nearest page.
2. Shared phrases live in shared components or `common.ts`; page-specific copy
   lives in the owning feature's `i18n/en.ts` or a Content API document.
3. Link to legal documents instead of copying clauses.
4. Keep About to a high-level categorized summary with a pointer to Home rather
   than maintaining an exhaustive second inventory.
5. If a page starts owning a second responsibility, update this document first.

## Current state and open gaps

Present today:

- About owns the mission/origin story, safety and control summary, "what's real
  vs. simulated" cheat sheet, editorial boundaries, start-here orientation,
  categorized experience overview, contemporary pop/internet-culture satire
  overview, cross-generational audience positioning, the emotional
  impact/catharsis narrative ("The Real Part"), who's behind it, how it's
  built, concrete contribution paths, and cross-promo mention.
- About, Privacy Policy, and Terms of Use are Content API documents rendered
  with `DocumentPage`, last-updated metadata, and translation disclaimer.
- Donate owns funding content and its donation-specific FAQ/disclaimer.
- Experiments owns the complete experiment controls, enable/disable all, and
  category filtering. Home shows the discovery wall with inline toggles.
  Settings shows an experiment overview with a quick "Disable all" shortcut.
- Contact owns the contact form, direct email, GitHub issue link, and the
  canonical cross-promo callout.
- Cross-promo is mentioned on Contact, About, and Donate.

Open content gaps (not yet owned):

- General site FAQ, roadmap, and contributor/asset credits have no canonical
  owner.
