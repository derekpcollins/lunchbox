# Setup

The project's decision log: how it's set up, why, and what's next. Read it before setup, infra or planning work, and update it in the same commit as the work. Never put secret values here; name secrets only.

## Decisions

Newest first. One line each: what was chosen, and why.

- 2026-12-08: CI on GitHub Actions (lint, test, build) as job `build`. Why: lets branch protection require a passing build.
- 2026-12-08: Dependencies: vitest (unit tests for the rules engine), vite-plugin-pwa (service worker + manifest for offline and install). Why: offline-first is a core requirement; rules must be tested.
- 2026-12-08: v1 data model includes kids and per-kid layouts, with one kid and one layout and no switcher UI. Why: avoids a migration when multiple kids arrive in v2.
- 2026-12-08: Deferred to v2: Apple Reminders (via a Shortcut), sharing with a second parent, hosting/sync on Guardian over Tailscale, multiple kids UI. Why: get the core loop right first.
- 2026-12-08: Storage on device (IndexedDB), no backend in v1. Why: simplest path to offline; single user for now.
- 2026-12-08: Stack is Vite + React + TypeScript as a static SPA on Vercel. Why: no server needed, fast, works offline as a PWA.

## Current state

- Repo: derekpcollins/lunchbox (private), default branch `main`, protected (PR required, enforce for admins, no force-push or deletion, CI `build` required once it has run), auto-delete merged branches.
- Hosting: Vercel project imported by Derek, previews on every branch.
- Secrets needed (names only): none.
- Build and tests: `npm run lint`, `npm test`, `npm run build`.

## Rules as specified

- One food per section. A food can only go in sections it's tagged for.
- No food twice in one day (across lunch and snack box).
- No food more than 3x per Mon–Fri week; only packed lunches count; staples are exempt.
- Out-of-stock foods are skipped until restocked.

## Layout (lunch box)

- Top left (crunchy): pretzels, seaweed, chips, popcorn
- Bottom left (treat): granola bar, small treats (TBD)
- Middle (little): cashews
- Top (fruit): freeze-dried fruit, cut apples
- Main: Uncrustable, noodles, Ritz with peanut butter

## Layout (snack box)

- Large side (crunchy and filling): mama bread, veggie straws, popcorn, pretzels
- Little side (fruit): fresh berries, freeze-dried fruit

## Open items

- Staple flag for cashews (or more middle foods)? Waiting on Derek.
- Which specific treats go bottom left? Waiting on Derek.
- Freeze-dried fruit: one food or separate flavors? Waiting on Derek.
- "Preferred" flag so fresh berries are picked first when in stock? Waiting on Derek.
- Any foods missing from the lists above? Waiting on Derek.

## Plan (v1, one PR per step, approval between steps)

1. Repo setup (this PR).
2. Data model and rules engine with unit tests.
3. Today/Tomorrow screen: Shuffle and Pack it.
4. Swap sheet.
5. "We're out" plus restock list.
6. Food list editor.
7. Offline and install hardening (PNG icons, iOS home screen), tested in airplane mode.

Later: visual lunchbox; v2 items above.

## Next steps

1. Derek reviews and merges the setup PR.
2. Answer the open items, then build step 2.
