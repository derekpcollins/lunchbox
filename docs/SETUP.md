# Setup

The project's decision log: how it's set up, why, and what's next. Read it before setup, infra or planning work, and update it in the same commit as the work. Never put secret values here; name secrets only.

## Decisions

Newest first. One line each: what was chosen, and why.

- 2026-12-08: Per-food weekly limit (1–5, default 3) replaces the staple flag. Cashews 5; fresh raspberries and fresh strawberries are separate preferred foods with limit 5. Saved data key bumped to `data-v2` (preview devices start fresh). Why: Derek wants berries up to daily since usually only one kind is on hand; one setting covers both cases.
- 2026-12-08: Each day's suggestion is saved when first shown, so it doesn't change on reload. Opening an unpacked day re-checks it and re-picks only sections that now break a rule (e.g. after another day was packed). Packed days never change; "Unpack" undoes Pack it. Why: stable plans, and the 3x limit holds even when you plan ahead.
- 2026-12-08: Day tabs show the current school day and the next one ("Today"/"Tomorrow", or "Monday" on Fridays and weekends). Why: covers planning the night before.
- 2026-12-08: IndexedDB through a ~40-line wrapper in `src/app/storage.ts` (no dependency); falls back to memory if storage is blocked. Plans older than 8 weeks are pruned. Why: tiny need, no extra package.
- 2026-12-08: Rules engine in `src/domain/rules.ts` is pure (injected RNG) and searches with backtracking, hardest section first. Why: it only leaves a section empty when no valid full lunch exists, and tests are repeatable.
- 2026-12-08: Weeks run Monday to Sunday; only packed days count; re-planning a day doesn't count against itself. Why: matches "3x per school week" and lets you reshuffle freely.
- 2026-12-08: "Preferred" foods (fresh berries) are picked first while in stock and under the weekly limit. Why: Derek said yes. (Limit part superseded by per-food limits.)
- 2026-12-08: Freeze-dried fruit is two foods (strawberries, blueberries). Why: they're stocked separately, so both can appear on the same day.
- 2026-12-08: (Staple part superseded by per-food limits.) Cashews seeded as a staple and treats as a generic "Small treat" until Derek decides. Why: cashews is the only middle option; both are easy to change in the editor (step 6).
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
- No food more than its weekly limit (default 3, max 5) per Mon–Fri week; only packed lunches count.
- Out-of-stock foods are skipped until restocked.

## Layout (lunch box)

- Top left (crunchy): pretzels, seaweed, chips, popcorn
- Bottom left (treat): granola bar, small treats (TBD)
- Middle (little): cashews (limit 5)
- Top (fruit): freeze-dried strawberries, freeze-dried blueberries, cut apples
- Main: Uncrustable, noodles, Ritz with peanut butter

## Layout (snack box)

- Large side (crunchy and filling): mama bread, veggie straws, popcorn, pretzels
- Little side (fruit): fresh raspberries, fresh strawberries (both preferred, limit 5), freeze-dried strawberries, freeze-dried blueberries

## Open items

- Specific bottom-left treats: Derek to list (seeded as "Small treat").
- More foods to come: will be added through the editor (step 6).

## Plan (v1, one PR per step, approval between steps)

1. Repo setup. Done (PR #1).
2. Data model and rules engine with unit tests. Done (PR #2).
3. Today/Tomorrow screen: Shuffle and Pack it (PR #3).
4. Swap sheet.
5. "We're out" plus restock list.
6. Food list editor.
7. Offline and install hardening (PNG icons, iOS home screen), tested in airplane mode.

Later: visual lunchbox; v2 items above.

## Next steps

1. Derek reviews and merges PR #3.
2. Build step 4: swap sheet (tap a section to pick a different food).
