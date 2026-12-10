# Setup

The project's decision log: how it's set up, why, and what's next. Read it before setup, infra or planning work, and update it in the same commit as the work. Never put secret values here; name secrets only.

## Decisions

- 2026-12-10: Boxes are always full width (like the Packed! button). When the screen is short (e.g. Safari with its toolbars), they get shorter instead of narrower, each in proportion to its size but never below what its compartments need (44px rows plus the frame), so the frame stays even; on tall screens they keep their real 1.4:1 and 1.6:1 shapes. Why: Derek saw narrow boxes in Safari on his iPhone.
- 2026-12-10: New app icon from Derek's artwork: glossy red lunch box on yellow with a subtle vertical gradient (#FFD54A top to #F6A900 bottom, around the app's #FDBC02) and a soft shadow, in the style of the iOS Books icon. The source art is slightly see-through with a faint glow, so the box is flattened to how it looks on white and the glow dropped. Box at 74% of the icon width, matching the iOS 27 Books icon (its book spans 74%, 12.9% margin each side; Derek asked for a bit bigger than the first 70% and to match Books; maskable stays 58% for Android's round crop, favicon 86%). Built by `design/make-icons.swift` (macOS frameworks only, no dependency); source in `design/app-icon-source.webp`. Why: Derek's new icon.
- 2026-12-10: The Family sharing button uses a two-person icon instead of one person. Switch to a gear and a "Settings" screen (with Family sharing as one section) once v2 adds real settings like Reminders. Why: the screen only holds sharing; one person read as "my account".
- 2026-12-10: Every screen has the same 24px gap under the header. Foods shows "N foods across N sections" centered under the list (no "Tap one to edit" hint). The food form saves with a big Save button at the bottom (same style as Packed!, shared `big-action` class) instead of Save in the header, for both new and edited foods; form errors show just above it. Why: Derek's polish pass; errors at the top would be off-screen from a bottom button.
- 2026-12-10: Each day card carries its own status at the bottom, so it swipes with the boxes: today shows Packed! (or ✓ Packed, with Unpack for 10s); any packed day shows ✓ Packed; future days show nothing (only today can be packed). The day labels (Today/Tomorrow/Yesterday) and ‹ › arrows are gone; the Today box stays as the way back. Packed! is bigger again (56px, large text). Why: Derek and his wife are the only users and know it swipes; frees space.
- 2026-12-10: Days are cards: the boxes follow your finger and the neighbouring day slides in from the edge; let go past a quarter of the width (or flick) to move, otherwise it springs back; at the first/last day it stretches and springs back. Arrows slide the same way. The next upcoming day is planned on load so it's ready to peek at. Why: Derek asked for card-style swiping.
- 2026-12-10: The Lunch screen fits the window and doesn't scroll: the boxes shrink to the space between the header and the Packed! button. The "Out of stock" list moved to the top of the Foods tab. Why: Derek wants no scrolling on Lunch; Foods already marks those foods "Out".
- 2026-12-10: Header buttons are boxes: the person icon sits in a quiet dark-yellow box (like the + on Foods, without the red), and "Today" is the same box in the right-hand slot, with a chevron pointing the way you'd go ("‹ Today" from Tomorrow, "Today ›" from earlier days) so it reads as a button, not a tag. Packed! button is a bit smaller. The day label and arrows have no background, and the arrows are faint (swiping is the main way to move). Why: Derek's call; consistent header on both tabs.
- 2026-12-10: Today/Tomorrow tabs replaced by paging: swipe left/right on the boxes, or ‹ › arrows in the old tab row (label under the date: Today, Tomorrow, Yesterday or Earlier). Forward stops at the next school day; back steps through saved days only, down to the oldest kept (8 weeks). Earlier days are view only (lids on, tap to peek, never re-picked). A "Today" pill top right jumps back when you're off it. A swipe that starts on a compartment doesn't also swap its food. Why: Derek's idea; arrows keep it discoverable and the pill makes long trips back one tap.
- 2026-12-10: "Packed!" button under the boxes closes both lids (steel lid embossed with the compartment pattern, plain green snack lid) with confetti falling from under the yellow header (clipped between the header and bottom nav; motion is time-based so 120 Hz phones match). Packed is saved per day and shared (`setPacked` op). A packed day is frozen: no tap-to-cycle, no long-press, and running out of a food or editing foods doesn't re-pick it; it still counts toward weekly limits. Tapping a lid opens it read-only to see what was packed. An "↺ Unpack" link shows under "✓ Packed" for 10 seconds, only on the phone that packed it, and fades out over the last 2; after that the day is final. Why: Derek wants a finished day to stay as packed, viewable but not editable; the short Unpack window covers mis-taps.
- 2026-12-10: The server ignores a change type it doesn't know (returns the data unchanged), and a phone re-uploads its copy if the server's copy is empty. Why: an older server once wiped its dev store on an unknown change; this keeps mixed versions safe during a deploy.
- 2026-12-10: Family sharing moved off the Foods tab to its own screen (`#family`), opened from a person icon at the top left of the Lunch and Foods headers. A red dot on the icon means not connected or can't sync. The screen explains that iPhone invite links open in Safari and how to paste one into the Home Screen app. Why: Derek asked; his wife's Home Screen app wasn't connected because the link had opened in Safari.

- 2026-12-10: Joining is a one-tap invite link (`/#join=<code>`) sent from a connected phone, or the link or code pasted into the "Share with family" card on the Foods tab. The code sits after `#`, so it never reaches a server log, and it's removed from the address bar after joining. The first phone to connect uploads its data as the starting copy; later phones get the shared copy. Why: Derek said yes; nobody types a code.
- 2026-12-10: A failed change (offline or server error) is undone on the phone with a short message; opening a day offline still shows a local suggestion. Phones fetch the other phone's changes when the app comes to the front, when the connection returns, and every minute while open. Why: "changes need a connection, viewing works offline".

- 2026-12-09: Sync between Derek's and his wife's phones (pulled forward from v2). The server holds one shared copy; the phone applies each change instantly and sends it to `/api/sync`, which runs the same pure functions (`src/app/ops.ts`) with the same random seed, so both get the same picks. Saves use a version check and retry, so two phones saving at once never lose a change. Why: simplest design that lets new foods, stock and lunch picks show up on both phones.
- 2026-12-09: Changes need a connection; viewing works offline (last copy kept on the phone). Why: Derek agreed to drop offline editing; it removes merging, conflict rules and remembered deletions.
- 2026-12-09: Storage is Upstash Redis (free tier) added through the Vercel Marketplace, used over its REST API with no client library. Keys: `lunchbox:<env>:data` and `lunchbox:<env>:version`, where `<env>` is `VERCEL_ENV` (production or preview); both environments share the one database, so this keeps test data out of the real copy. Why: Derek said yes; one small shared record fits a key-value store.
- 2026-12-09: Access is a household code: Vercel env var `SYNC_CODE` (secret), sent by the app as the `x-household-code` header; case and surrounding spaces ignored. Why: the app is public, so the server needs a lock; two people, no accounts needed.

- 2026-12-09: Production is public at https://lunchbox-murex.vercel.app so Derek's wife can open it without a Vercel account. Previews and per-deployment URLs (including lunchbox-derek-p-collins-projects.vercel.app) still need a Vercel login (Vercel "Standard Protection", `all_except_custom_domains`; no setting change was needed). Why: Derek asked; the app holds no secrets and all data stays on each device.

- 2026-12-09: Lunch screen draws the boxes like the real ones (visual lunchbox). Built first as an experiment on its own branch; Derek tried it and chose to keep it. Each box can carry an optional picture layout (`visual` on `Box`: CSS grid areas named by section id, measured from Derek's photos); boxes without one fall back to the list. Tap and press-and-hold work the same. Box labels are hidden on screen (kept for screen readers) since the shapes make each box obvious. The list stays as the fallback for layouts without a picture (e.g. a second kid's box in v2). Why: faster to read at a glance and matches what's packed.

Newest first. One line each: what was chosen, and why.

- 2026-12-08: "Not on the same day as" pairing rule per food (`avoidWith`, kept two-way). Seeded: freeze-dried strawberries and freeze-dried blueberries never in the same day; older saved data gets it via `SEED_PAIRINGS` (seed v3). Editable in the food editor. If no valid pairing exists, a section is left empty rather than breaking the rule. Why: Derek asked; a general rule beats a one-off.
- 2026-12-08: Keep the "Small treat" food. Why: Derek's call.
- 2026-12-08: Compact Lunch screen: box names are small uppercase labels, tighter header and card padding, rows ~54px (min 44px). Lunch and snack box fit on a 375×812 screen with ~160px spare, enough for the iPhone notch and home bar in the Home Screen app. Why: Derek wants it all on one screen without scrolling.
- 2026-12-08: Home Screen icons show the lunch box at ~78% of the icon on matching yellow (maskable ~68%). Why: Derek found the full-bleed art too large.
- 2026-12-08: Foods header uses a square tin-red + button (labelled "Add food" for screen readers) instead of the text link. Why: Derek's call.
- 2026-12-08: Palette taken from Derek's app icon (vintage red dino lunch box on yellow): yellow header #FDBC02, tin-red actions #A62B16, cream background, olive "Preferred" tag, red "Out" tag, dark-brown ink. Theme color is the yellow. Why: Derek asked the app to use the icon's colors.
- 2026-12-08: App icon is Derek's artwork; source kept at `design/app-icon-source.webp`. PNG sizes generated with sips; maskable icon is the art at ~78% on matching yellow so Android's crop doesn't clip it; favicon is a 64px PNG (SVG favicon removed). Note: the PNGs make the offline download ~1 MB on first install.
- 2026-12-08: (Superseded 2026-12-09: production is public.) Hosting stays on Vercel, and Vercel login protection stays on for production too. Derek signs in once inside the installed Home Screen app. Why: Derek's call; keeps it private. Guardian/Tailscale hosting dropped entirely (Derek: unnecessary).
- 2026-12-08: App asks the browser for persistent storage on load. Why: Safari can clear a website's data after ~7 days without a visit; installing to the Home Screen avoids that, and persist() helps elsewhere.
- 2026-12-08: Icons: PNGs in `public/` (pwa-192, pwa-512, maskable-512, apple-touch-icon 180) rendered from the SVG with macOS Quick Look + sips, no new dependency. iOS meta tags for standalone mode. Service worker precaches every built file (10 entries) with an index.html fallback. Why: installable on iPhone and fully offline.
- 2026-12-08: Food rows on the Foods screen show a › chevron. Why: Derek didn't find editing; standard iOS sign that a row opens something.
- 2026-12-08: Seed foods added after release go in `SEED_ADDITIONS` with a bumped `SEED_VERSION`; on load, devices with older data get only the new foods added once (edits and deletions are kept). Why: adding chocolate chips without wiping saved data, and the pattern for future seed changes.
- 2026-12-08: Food editor on its own Foods screen: A–Z list with sections, limit and Out/Preferred tags; edit screen with name, sections, days per week (1–5), preferred, in stock, delete (with confirm). Saving or deleting re-checks today's and tomorrow's lunches. Why: Derek can maintain the list himself.
- 2026-12-08: Bottom nav with Lunch and Foods tabs; current tab in the URL hash (#foods) so reload and back keep your place; no router dependency. Why: Derek asked; standard mobile pattern with room for Kids in v2.
- 2026-12-08: Press and hold confirmed by Derek for "We're out".
- 2026-12-08: "We're out": press and hold a section (or right-click on desktop) opens a sheet with "We're out". It marks the food out, re-picks that section on the day you're viewing (other days re-check when opened), and lists it under "Out of stock" with "Back in stock". Why: tap is taken by cycling; long-press keeps rows clean. Derek hadn't picked a gesture yet, so this is the recommended default and easy to change.
- 2026-12-08: No Pack it button. A day counts toward the weekly limit once it's over: earlier school days in the same week count, later ones never limit earlier ones. Saved data key bumped to `data-v3`. Why: Derek packs the box himself and doesn't want a button.
- 2026-12-08: No whole-day Shuffle. Tapping a section cycles to its next valid food in a fixed order (preferred first, then A to Z) and wraps back to the original; single-option sections don't change. Why: Derek wants per-food control. This replaces the planned swap sheet (step 4).
- 2026-12-08: Header is just the centered date plus the Today/Tomorrow tabs, sticky. Why: Derek's call; app name isn't needed on screen.
- 2026-12-08: Per-food weekly limit (1–5, default 3) replaces the staple flag. Cashews 5; fresh raspberries and fresh strawberries are separate preferred foods with limit 5. Saved data key bumped to `data-v2` (preview devices start fresh). Why: Derek wants berries up to daily since usually only one kind is on hand; one setting covers both cases.
- 2026-12-08: Each day's suggestion is saved when first shown, so it doesn't change on reload. Opening a day re-checks it and re-picks only sections that now break a rule (e.g. after an earlier day changed). Why: stable plans, and limits hold even when you plan ahead. (Pack it/Unpack later removed.)
- 2026-12-08: Day tabs show the current school day and the next one ("Today"/"Tomorrow", or "Monday" on Fridays and weekends). Why: covers planning the night before.
- 2026-12-08: IndexedDB through a ~40-line wrapper in `src/app/storage.ts` (no dependency); falls back to memory if storage is blocked. Plans older than 8 weeks are pruned. Why: tiny need, no extra package.
- 2026-12-08: Rules engine in `src/domain/rules.ts` is pure (injected RNG) and searches with backtracking, hardest section first. Why: it only leaves a section empty when no valid full lunch exists, and tests are repeatable.
- 2026-12-08: Weeks run Monday to Sunday; re-planning a day doesn't count against itself. Why: matches "3x per school week". ("Only packed days count" later replaced by "a day counts once it's over".)
- 2026-12-08: "Preferred" foods (fresh berries) are picked first while in stock and under the weekly limit. Why: Derek said yes. (Limit part superseded by per-food limits.)
- 2026-12-08: Freeze-dried fruit is two foods (strawberries, blueberries). Why: they're stocked separately, so both can appear on the same day.
- 2026-12-08: (Staple part superseded by per-food limits.) Cashews seeded as a staple and treats as a generic "Small treat" until Derek decides. Why: cashews is the only middle option; both are easy to change in the editor (step 6).
- 2026-12-08: CI on GitHub Actions (lint, test, build) as job `build`. Why: lets branch protection require a passing build.
- 2026-12-08: Dependencies: vitest (unit tests for the rules engine), vite-plugin-pwa (service worker + manifest for offline and install). Why: offline-first is a core requirement; rules must be tested.
- 2026-12-08: v1 data model includes kids and per-kid layouts, with one kid and one layout and no switcher UI. Why: avoids a migration when multiple kids arrive in v2.
- 2026-12-08: Deferred to v2: Apple Reminders (via a Shortcut), sharing with a second parent, sync for a second device, multiple kids UI. (Guardian/Tailscale hosting later dropped; stays on Vercel.) Why: get the core loop right first.
- 2026-12-08: Storage on device (IndexedDB), no backend in v1. Why: simplest path to offline; single user for now.
- 2026-12-08: Stack is Vite + React + TypeScript as a static SPA on Vercel. Why: no server needed, fast, works offline as a PWA.

## Current state

- Repo: derekpcollins/lunchbox (private), default branch `main`, protected (PR required, enforce for admins, no force-push or deletion, CI `build` required once it has run), auto-delete merged branches.
- Hosting: Vercel project `lunchbox`. Public production URL: https://lunchbox-murex.vercel.app. Previews on every branch; previews and per-deployment URLs require a Vercel login.
- Secrets needed (names only): `SYNC_CODE` (household code). Upstash's REST URL and token come from the Marketplace integration (`KV_REST_API_URL`/`KV_REST_API_TOKEN`, or `UPSTASH_REDIS_REST_URL`/`UPSTASH_REDIS_REST_TOKEN`).
- Build and tests: `npm run lint`, `npm test`, `npm run build`.

## Rules as specified

- One food per section. A food can only go in sections it's tagged for.
- No food twice in one day (across lunch and snack box), and no two foods marked "not on the same day".
- No food more than its weekly limit (default 3, max 5) per Mon–Fri week; a day counts once it's over (earlier days count toward later ones).
- Out-of-stock foods are skipped until restocked.

## Layout (lunch box)

- Top left (crunchy): pretzels, seaweed, chips, popcorn
- Bottom left (treat): granola bar, chocolate chips, small treat (placeholder)
- Middle (little): cashews (limit 5)
- Top (fruit): freeze-dried strawberries, freeze-dried blueberries, cut apples
- Main: Uncrustable, noodles, Ritz with peanut butter

## Layout (snack box)

- Large side (crunchy and filling): mama bread, veggie straws, popcorn, pretzels
- Little side (fruit): fresh raspberries, fresh strawberries (both preferred, limit 5), freeze-dried strawberries, freeze-dried blueberries

## Open items

- More foods to come: will be added through the editor (step 6).

## Plan (v1, one PR per step, approval between steps)

1. Repo setup. Done (PR #1).
2. Data model and rules engine with unit tests. Done (PR #2).
3. Today/Tomorrow screen with tap-to-cycle per section. Done (PR #3).
4. (Folded into step 3: tap to cycle replaces the swap sheet.)
5. "We're out" plus restock list. Done (PR #4).
6. Food list editor and bottom nav. Done (PR #5).
7. Offline and install hardening (PNG icons, iOS home screen). Done (PR #6). Derek to test on iPhone in airplane mode.
8. App icon and palette from Derek's artwork. Done (PR #7); icon padding (PR #8).

9. Visual lunchbox. Done (PR #11).
10. Sync between phones (PRs #13–#15), family screen (PR #16). Done.
11. Packed! with lids and confetti. Done (PR #17).
12. Swipe between days. Done (PR #18).
13. Card swiping, no-scroll Lunch, header boxes. Done (PR #19).
14. Status swipes with each card, no day labels or arrows, bigger Packed!. Done (PR #20).
15. Polish: header spacing, food count footer, big Save. Done (PR #21).
16. New app icon. Done (PR #22).
17. Full-width boxes on short screens. Done (#23).
18. Bigger app icon matching Books spacing. In review.

Later: v2 items above.

## Next steps

1. Derek reviews and merges the full-width boxes PR. To see the new icon (PR #22), delete the Home Screen app and add it again from Safari, then join with the invite link (iOS caches icons).
2. Derek's wife connects her Home Screen app: open the app, tap the person icon, paste the invite link. (Invite links open in Safari, which has separate storage from the Home Screen app.)
3. Later v2: Reminders, multiple kids.
