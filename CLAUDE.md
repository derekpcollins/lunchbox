# Lunchbox

A small mobile-first web app that suggests what goes in each section of a kid's lunch box and snack box every weekday morning. Tap a section to cycle to its next valid food. Vite + React + TypeScript, installable and offline (PWA), on Vercel.

**Pushes to `main` deploy to production.**

## Structure

- src/domain/: types, seed data, dates and the rules engine (pure, no React)
- src/app/: app state functions, sync changes (ops.ts, shared with the server), IndexedDB storage, the useLunchbox hook
- src/server/ and api/sync.ts: the sync server (Vercel function, Upstash Redis store, household-code check)
- src/screens/: Lunch and Foods screens, food editor, Family sharing (`#family`, opened from the person icon)
- src/components/: shared UI (box card, rows, sheet, bottom nav)
- src/test/: Vitest unit tests
- design/tokens.json: all styling values (mirrored as CSS variables in src/index.css)
- docs/SETUP.md: decision log and plan

## Commands

- `npm run dev`: local dev server
- `npm run lint`: oxlint
- `npm test`: unit tests (Vitest)
- `npm run build`: type-check and production build (also generates the service worker)

## Rules

- Never commit or push to `main`. Always work on a branch and open a PR.
- Every PR gets a Vercel preview URL (it appears on the PR). Review it before merging.
- `npm run lint`, `npm test` and `npm run build` must pass before every commit. CI runs the same.
- Build one plan step per PR (see docs/SETUP.md) and wait for Derek's approval before starting the next.
- All styling uses tokens from `design/tokens.json`. Never hard-code colours, sizes or spacing.
- Reuse existing components before creating new ones.
- Never add a dependency without noting why in `docs/SETUP.md`.
- Shared data lives on the server (`/api/sync`); the phone keeps a copy for offline viewing. Every change to shared data goes through an `Op` in `src/app/ops.ts` so the phone and server apply it the same way.
- The suggestion rules (no repeat within a day, per-food weekly limit of 1–5 per Mon–Fri week, preferred first) live in one pure module with unit tests for every rule.
- Secrets live only in `.env.local` and Vercel. Never commit or print them; `.env.example` lists the names.

## Workflow

- `docs/SETUP.md` is the decision log: decisions and why, current state, open items, next steps. Read it before setup, infra or planning work, and update it in the same commit as the work.

## Gotchas

- `/api/sync` runs the same state code as the phone. A new kind of change needs an `Op` case in `src/app/ops.ts` and its name in `OPS` in `src/server/sync.ts`.
- Files the server loads (api/, src/server/, src/app/ops.ts, src/app/state.ts, src/domain/) must import each other with a `.js` extension (`'./rules.js'`). Vercel runs them as plain Node modules, which need it; without it the function crashes with ERR_MODULE_NOT_FOUND.
- `npm run dev` serves `/api/sync` too (a Vite plugin in vite.config.ts) with an in-memory store and the household code `dev`. To test two phones, use `localhost:5173` and `phone-b.localhost:5173` (separate storage).

- Adding a seed food or pairing: add it to SEED_FOODS, bump SEED_VERSION and list it in SEED_ADDITIONS or SEED_PAIRINGS, or existing devices won't get it.
- Changing the saved data shape incompatibly: bump the storage KEY in src/app/storage.ts (this wipes saved data on devices), or write a migration.
