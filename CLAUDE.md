# Invoicing App

A job-logging and invoicing tool for independent vehicle tradespeople —
mobile mechanics, detailers, dent repair, mobile tyre services.

**Positioning:** *Finish the job. Send the bill. Done.*

## Read these first

| Document | What it settles |
|---|---|
| [docs/RESUME_HERE.md](docs/RESUME_HERE.md) | **Start here after a break** — state of play, what is blocked, what to do first |
| [docs/PRD.md](docs/PRD.md) | Product scope, priorities, pricing, risks, error-handling requirements |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Stack, system shape, PDF and voice pipelines, secrets, release |
| [docs/DATA_MODEL.md](docs/DATA_MODEL.md) | Tables, cross-cutting integer rules, derived values |
| [docs/CONVENTIONS.md](docs/CONVENTIONS.md) | Folder structure, TypeScript, naming, testing rules |
| [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md) | Milestones M0–M7 with acceptance criteria |

The owner is non-technical. These documents are the handover, not a
formality — keep them accurate when decisions change.

## Stack

Expo SDK 57 · React Native 0.86 · React 19 · TypeScript · expo-router ·
Reanimated 4 (motion) · Cabinet Grotesk, bundled in `assets/fonts` (headings
and every number; the system font carries body text) · expo-blur ·
expo-haptics ·
expo-sqlite + Drizzle · expo-print (HTML → PDF) · react-native-webview
(template preview) · expo-image-picker + expo-image-manipulator (logo) ·
iOS 17 deployment target.

Local-first: SQLite is the source of truth and the app never blocks on the
network. The only server is one Cloudflare Worker used solely for voice.

## Commands

```bash
npm run ios          # start Metro and open the simulator
npm run check        # typecheck + lint + tests — run before declaring done
npm test             # jest
npx expo run:ios     # full native build (needed after adding native deps)

cd server && npx wrangler dev    # the voice extraction Worker (see server/README.md)
cd server && npx tsc --noEmit    # the Worker has its own tsconfig
```

The app and the Worker have **separate** tsconfigs — the app's excludes
`server/`. Typecheck the Worker from inside `server/`.

## Rules that are not negotiable

1. **Money is an integer in minor units.** Variables end `Minor`. Hours are
   integer centihours (`Centi`). Tax rates are basis points (`Bps`). No float
   arithmetic on currency, ever. All of it goes through `src/domain/money.ts`.
2. **`src/domain/` is pure.** No React, no Expo, no database imports. It is
   the most heavily tested part of the codebase because a bug there sends a
   wrong bill to a real customer.
3. **All SQL lives in `src/db/repositories/`.** No component imports Drizzle.
4. **Never log or send customer PII** — names, phones, emails, registration
   plates — to analytics, crash reports, or logs, including in dev builds.
   Enforced structurally rather than by discipline: `LogContext` in `src/log.ts`
   admits only numbers and booleans, `scrub()` redacts anything free-text, and
   `src/analytics/events.ts` is a closed union with no `track(name, props)`
   escape hatch. Tests cover all three. Adding an event means editing that
   union — which is the moment to ask whether it should exist.
5. **Invoice numbers are allocated at finalise, never at draft.** So is the
   **due date** — it is a term the customer was given on paper, so it is
   frozen from the payment terms in force at that moment. Never recompute it
   from the current settings: shortening your terms would drag every old
   invoice into being overdue against a deadline nobody was told about.
   `paymentTermsDays` of 0 means no deadline and nothing is ever late, which
   is a real choice and the default. All of it lives in `src/domain/due.ts`,
   where the stored value is the first instant *after* the due day — so an
   invoice is not late at 9am on the final day, and the printed date is the
   day before the boundary.
6. **Invoices snapshot the whole billed document** at finalise — business
   details, customer, vehicle, work, parts, labour and totals — and are never
   recomputed from live data. The row always froze its totals, but until
   2026-09-17 the renderer rebuilt the document from the live job, so an
   invoice was only correct for as long as nobody edited that job afterwards.
   Freezing the *inputs* is what makes drift impossible: totals are a pure
   function of them. `documentSnapshotJson` is nullable, and invoices issued
   before it existed fall back to the live job — that is the old behaviour, and
   the best available for a record that was never captured.
7. **Voice may propose labour hours and an hourly rate; it may never apply
   them.** Changed 2026-09-19, after device testing: refusing numbers outright
   removed most of the feature's value, and the owner was right that it did.
   The hazard in "seventy-five misheard as seventy" was never the number — it
   was the *silence*, a figure landing in a field nobody looked at.

   So the invariant is now about review, not abstinence. `ConfirmLabour` is a
   modal that cannot be dismissed by tapping outside, shows both figures
   editable, and shows the resulting total live because that is where a
   mistyped rate is actually noticed. It is the only path from a voice note to
   money, and skipping it leaves the fields untouched rather than zeroed. The
   figures go through the same `parseMoneyToMinor` / `parseHoursToCenti` as
   typing, so voice has no numeric path of its own to get wrong.

   Everything else stays refused. **No total, parts cost, deposit or discount
   is ever extracted** — the app computes the total from the parts and labour
   it holds, and a spoken total would silently disagree with the invoice. And a
   price or duration is still stripped out of **work item text**, because prose
   does not pass through the confirmation step.

   Enforced in three places, as before: the schema names only those two
   figures, the prompt forbids the rest, and `src/voice/sanitise.ts` bounds
   them and strips work items — applied by the seam to **both** the local and
   remote paths. The local parser returns null for both on purpose: spoken
   numerals are what deterministic parsing gets wrong, and a wrong figure in a
   confirmation dialog is worse than an empty one because it invites a tired
   thumb to accept it.

   Speech recognition runs **on-device**; audio never reaches any server.

   Extraction has two interchangeable implementations behind
   `src/voice/extract.ts`. Local parsing is the default (free, offline);
   setting `EXPO_PUBLIC_VOICE_API_URL` switches to the Worker with local
   fallback. **No code change to switch** — see docs/ARCHITECTURE.md §7. When
   editing either implementation, keep `__tests__/voice/contract.test.ts`
   passing for both: it is what makes the switch safe.

   The Worker is **vendor-neutral**. `server/src/providers/` chooses between
   OpenRouter (any model) and Anthropic from configuration alone. Validation
   and `sanitise()` live outside every provider, in `server/src/extract.ts`, so
   the model can be chosen on price without re-auditing rule 7 — a cheap model
   that volunteers a labour rate has it stripped like any other.
8. **Entitlement checks fail open in the app, and closed on the Worker.**
   Never lock a paying user out of billing — but the voice endpoint holds a
   key that spends real money, so it refuses rather than guesses. Those do not
   conflict: voice is an accelerator, and a user refused there falls back to
   typing and still sends the invoice.

   Be accurate about what the Worker's controls are worth, because three of
   the four are weaker than they look. The shared secret ships inside the app
   bundle and only filters opportunistic scanning; the per-device cap is keyed
   on a client-supplied `deviceId` and resets if it is rotated; the per-IP cap
   is a different axis but falls to a proxy pool; CORS stops nothing that is
   not a browser. **The entitlement check is the real gate, and a spend cap on
   the model key is the only limit that always holds.** See the table in
   server/README.md before deploying.
9. **Minimum 17pt text, minimum 56pt touch targets, 7:1 text contrast.**
   Tokens live in `src/ui/tokens.ts`; colour comes from `useTheme()` so the app
   follows the phone's light/dark setting. The look is "soft modern" — cards on
   a tinted canvas, large radii, diffuse shadows — but the *contrast* is not:
   that reference style sets body text around 4:1, which vanishes outdoors.
   Softness comes from shape and light, never from washing out the ink.

   A stylesheet that needs colour uses `makeStyles((colors) => ({ … }))` from
   `src/ui/makeStyles.ts` rather than `StyleSheet.create`, so it rebuilds when
   the theme changes.

   **Prefer a list to a card.** Reworked 2026-09-19: `Section` wrapped
   everything in a card and `Row` gave every list item its own shadow, so a
   two-field group and an entire earnings chart arrived with identical weight
   and no screen had a hierarchy. `Section` now renders bare unless you pass
   `carded`, and lists use `ListGroup`/`ListRow` from `src/ui/List.tsx` — one
   surface, inset hairlines, no shadow per row. Reach for a card only when the
   content is genuinely one object.

   Status is `src/ui/StatusBadge.tsx` and nowhere else, and it carries the
   four states the data can actually produce — draft, unpaid, paid, overdue.
   Every one pairs colour with a word *and* a dot shape, because colour alone
   fails for the ~8% of men with a colour vision deficiency. Do not add a
   state until something can set it: `overdue` sat in the union unreachable
   for weeks before due dates shipped.

   The plate is the identity anchor. `VehiclePlateChip` deliberately ignores
   the theme — a plate is yellow with black ink in the real world and reads as
   one because of that — and never shrinks its text, since a squeezed plate is
   no longer scannable. `VehicleVisual` resolves photo → logo → silhouette →
   plate → nothing through a pure tested function; the logo table ships empty
   because marques are trademarks, so everything takes a drawn silhouette.

   Settings is a hub of rows pushing to focused sub-screens under
   `src/app/settings/`, sharing `useBusinessSettings`. "Your data" is always
   reachable, even before a business row exists — jobs and customers can
   predate the first invoice and the App Store requires a way to erase them.

   The tab bar floats over content on a translucent material, so every
   scrolling tab screen must reserve `useTabBarInset()` at its bottom or its
   last row hides behind the bar.

   Motion lives in `src/ui/motion.tsx`, runs on Reanimated's UI thread, and all
   of it yields to Reduce Motion. Nothing on the typing path animates.

## Environment note

The project lives at `/Volumes/Dev/invoicing-app` — a dedicated APFS volume on
the external SSD, sharing free space with the other volumes in the same
container.

**The path must never contain a space.** React Native's bundling phase and
expo-constants' config script both build shell commands by interpolating
`$SRCROOT` unquoted, so a space anywhere in the path splits it into words and
the build fails with `No such file or directory: /Volumes/<first-word>`. This
volume exists specifically to avoid that. A space-free symlink does not help —
Xcode resolves symlinks back to the real path.

`pod install` needs `export LANG=en_US.UTF-8` — CocoaPods warns and can
misbehave without it.

**After changing `app.json`, run `npx expo prebuild --platform ios --clean`.**
A plain `expo run:ios` does *not* re-sync `ios/InvoicingApp/Info.plist` when
`ios/` already exists, so permission strings and plugin options silently keep
their old values and the app crashes at runtime with a TCC usage-description
error. `ios/` is generated and gitignored — `--clean` is always safe.

**Keep the Mac's own startup disk above ~20GB free.** It is a separate disk
from this volume, and `node_modules`, the npm cache (`~/.npm`, currently 3GB)
and Xcode's DerivedData all live on it. On 2026-08-16, with the startup disk
down to 4.6GB, `npm install` silently wrote 104 corrupt files into
`node_modules` — every one beginning with the same eight junk bytes, which is
the signature of a truncated cache rather than a disk fault. Nothing in `src/`
or git was touched, and `rm -rf node_modules && npm ci` fixed it. If the
toolchain ever fails with `SyntaxError: Invalid or unexpected token` pointing
inside `node_modules`, this is what happened: free up disk, then reinstall.

**iOS ignores `@page` when generating the PDF.** Rendering a template in a
browser is not proof it is right. expo-print defaults to US Letter with zero
margins, and iOS's PDF pipeline ignores the `@page { size; margin }` rule the
templates declare — so on 2026-08-22 every invoice the app produced was
Letter-sized with the content running off all four edges, while the identical
HTML looked perfect in headless Chrome. The page geometry is now passed
natively in `src/invoice/generate.ts` (`A4` + `PAGE_MARGINS`, in points) and
must stay in step with the `@page` block in `src/invoice/html.ts`. Native
margins also give page two onward its margins, which body padding cannot.
**Always check a PDF pulled off the device, not just a browser render.**

`patches/` holds a `patch-package` fix applied on `postinstall`. It corrects
`promise.resolver` → `promise.legacyResolver` in
`@jamsch/expo-speech-recognition`, which otherwise fails to compile against
Expo SDK 57's `@Sendable` `EXPromiseResolveBlock`. Remove it once upstream
ships a fix.

## Current state

M2 — invoice quality, **complete and verified on a device**. Five templates,
the preview carousel and logo upload have all been driven end to end in the
simulator, and the generated PDF was pulled off the device and inspected.
Doing that turned up three defects no browser render could show: the PDF was
US Letter rather than A4, the PDF had no page margins, and the on-screen
preview had none either.

M3 is also complete and device-verified: before/after photos with reordering,
finger-drawn signatures stored as SVG paths, and both embedded in the invoice.

M7 hardening is largely done: an error boundary (verified by deliberately
throwing), a PII-scrubbing logger, the analytics taxonomy from PRD §12 enforced
by its types, "resume unfinished job", and **Delete all my data** — which the
App Store requires, and which was verified by running it and confirming every
table and both content directories were empty afterwards.

**Analytics and crash reporting are built but no sink is wired: nothing leaves
the device.** docs/PRIVACY.md says so plainly and is accurate as written; it
carries marked sections that must be completed *before* either is switched on.

Next up is M6 — monetization — which is blocked on the Apple Developer Program.

See [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md) for what is done
and what is next.

## Open items

**The app is called GetBill** (chosen 2026-08-23, still provisional). It appears
on the App Store listing and in the free-tier invoice footer.

**The bundle identifier is still `com.designqure.invoicingapp`** and does not
match. It is safe to change *now* — nothing has been submitted — and impossible
to change after the first submission. If the listing is to sit under BrandQure,
`com.brandqure.getbill` should be set before the first upload. Changing it
installs a fresh app on any device holding test data.

**Support email:** info@brandqure.com. It appears in Settings and in
docs/PRIVACY.md, and Apple requires a working support URL or address.
