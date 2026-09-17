# Implementation Plan

**Build vertically.** Each milestone is a working app, not a layer. The first
milestone that matters proves the entire core promise end to end; everything
after it adds depth to something already working.

---

## M0 — Foundation — *mostly complete*

Expo + TypeScript + expo-router · SQLite + Drizzle + migration runner · theme
tokens and UI primitives · `src/domain/money.ts` and `totals.ts` **with tests**
· error boundary · logging helper.

**Acceptance**
- [x] `npx expo run:ios` launches in the simulator without warnings
- [x] `npm run typecheck` and `npm test` pass (91 tests)
- [x] `npm run lint` configured and passing *(expo lint, clean)*
- [ ] Migrations run on a fresh install and on an existing database
- [x] Money and totals have full unit coverage including rounding edges
- [x] No text below 17pt and no touch target below 56pt in the primitives
- [x] Error boundary and logging helper *(verified by deliberately throwing)*

**Done beyond M0 scope** (pulled forward because the invoice is the highest
risk artifact — PRD R2): invoice view model, HTML escaping helpers, the
Classic template verified as real PDFs across the full M2 test matrix, the
template registry, and the PDF generate/share module.

**Environment fixes made along the way**
- Project moved to `/Volumes/Dev/invoicing-app`. React Native's bundling phase
  and expo-constants' config script interpolate `$SRCROOT` into a shell command
  unquoted, so the previous path — which contained three spaces — broke the
  build. A space-free symlink does not help; Xcode resolves it back to the real
  path. Do not move this project to a path containing a space.
- Deployment target pinned to iOS 17 (the Xcode default of 26.5 would exclude
  most of this audience).

---

## M1 — The vertical slice ★ the milestone that matters

**Customer → Vehicle → Job → work/parts/labour → Invoice PDF → Share.**

One template. No photos, no signature, no voice, no subscription, no region
handling beyond a hardcoded default. The point is to prove the whole pipeline
works before anything is polished.

**Acceptance**
- [x] Schema, migrations and repositories in place; migrations verified running
      on a fresh install (all 10 tables created on device)
- [x] Job screen renders customer, vehicle, work, parts, labour from the database
- [x] Running total visible at all times and correct end to end
      (£145.00 parts + £187.50 labour + £66.50 VAT = £399.00, verified on device)
- [x] Region drives the plate label and distance unit ("Registration", "mi")
- [x] Autosave-on-blur wired through every field
- [x] **Golden path driven end to end on the simulator**: Home → New Job →
      customer → vehicle → work → part → labour → Generate Invoice → business
      sheet → Create Invoice → Share. Native share sheet opened with
      `INV-0001.pdf`.
- [x] Customer created on first blur; phone and vehicle sections appear only
      once a customer exists
- [x] Invoice number allocated at finalise (`INV-0001`, business counter
      advanced to 2), totals frozen on the row
- [x] PDF written to `Documents/invoices/INV-0001.pdf` and verified: correct
      totals, US region conventions (License Plate, mi, $), free-tier footer
- [ ] Repeat customer reuse and the 60-second second job (needs M4 pickers)
- [ ] Everything works in airplane mode
- [ ] WhatsApp share — not installable on the simulator, needs a real device

**Bug found and fixed during this run:** before the business row existed, the
job screen fell back to the library default region (GB/£) while the business
sheet detected the real device region (US/$). A user would have entered
amounts against £ and been billed $. The job screen now falls back to
`detectRegion()`.

**Setup discovered while building** (both required by Drizzle on Expo, both
would otherwise fail at runtime rather than at build time):
- `metro.config.js` adds `sql` to `resolver.sourceExts`
- `babel.config.js` adds `babel-plugin-inline-import` for `.sql`, and
  `babel-preset-expo` had to be added as an explicit dependency

---

## M2 — Invoice quality

Five templates · template carousel on the preview screen · logo upload and
embedding · business profile sheet at first invoice · region auto-detection ·
currency and optional tax.

**This is where R2 is paid down. Budget more time here than feels reasonable.**

**Acceptance**
- [x] Five visually distinct templates, not colour variants
- [x] Template chosen at preview, sticky thereafter, changeable in Settings
- [x] Region auto-detected; currency, tax label and distance unit follow it
- [x] Business details are snapshotted onto the invoice at finalise
- [x] Full test matrix passes: 1 line item · 20 line items · no logo · very
      long business name · very long vehicle description · tax on and off
      *(`__tests__/invoice/templates.test.ts`, 16 cases × 5 templates)*
- [x] No content is clipped or orphaned across a page break in any template
      *(Bold was clipping its invoice number to a full-bleed masthead; fixed)*
- [x] Reviewed as a PDF on a phone screen, not just in a browser

**Verified on a device (2026-08-22).** The whole path was driven in the
simulator — new job → work → labour → business sheet → invoice → carousel →
share — and the PDF was pulled out of the app container and inspected. The
carousel swipes all five designs, the choice sticks, and logo upload works
(pick → crop → downscale → embed), including the guard that rejects a detailed
photograph as a logo.

Three defects surfaced that no browser render could have shown:

1. **The PDF was US Letter, not A4.** expo-print defaults to Letter and the
   `@page { size: A4 }` in the templates does not override it.
2. **The PDF had no page margins.** iOS ignores `@page { margin }` entirely, so
   content ran off all four edges. Both are now fixed by passing the geometry
   natively in `src/invoice/generate.ts`, guarded by tests.
3. **The preview had no page margins** for the same underlying reason —
   `@page` does not apply on screen — fixed with a screen-only mirror of the
   margins in `src/invoice/html.ts`.

Also confirmed: the logo pipeline strips GPS. A photo carrying a GPS IFD comes
out the other side with orientation and resolution only, so a logo cannot leak
where the user lives into every invoice they send.

**Known gap.** The logo renders from the live business row rather than the
invoice snapshot — a deliberate exception to the snapshot rule, because a data
URI is up to ~400KB and snapshotting one per invoice would cost hundreds of MB
a year. The sent PDF is retained on the invoice, so what the customer received
is still preserved. Reconsider if logo changes turn out to be common.

---

## M3 — Proof of work — *complete*

Before/after photos with compression · signature capture as SVG path ·
optional photo page on the invoice behind the sticky business setting.

**Acceptance**
- [x] Photos captured or picked, downscaled to ~1600px / ~200KB before storage
      *(library path verified on device; the camera needs a real phone)*
- [x] Photos labelled before/after and reorderable
- [x] Signature drawn with a finger, stored as an SVG path, embedded inline in
      the invoice HTML
- [x] Photos excluded from the invoice by default; included when the setting
      is on, without breaking any template's layout
- [x] Storage space checked before every write

**Verified on a device (2026-08-22).** Two photos added from the library,
auto-labelled Before and After, reordered, signed with a finger, and the
resulting A4 PDF pulled out of the app container: signature on page one, both
photos on the photo page, 318KB.

**Four defects found by doing that, none visible in tests:**

1. **Photos never reached the invoice.** `File.base64()` is an *async* native
   function; calling it without awaiting produced the string
   `"[object Promise]"` for every photo. Non-empty, so the "Photos" heading
   rendered — above a blank page. Now uses `base64Sync`.
2. **The resize enlarged small images.** Constraining the long edge to exactly
   1600px *upscaled* anything smaller: a 1400px photo came back bigger than the
   original. Now only ever shrinks — the same flaw was in the logo path.
3. **Raw native exceptions reached the user.** A failure surfaced as
   "FunctionCallException … SyncFunctionDefinition.swift:94". Only errors that
   extend `UserFacingError` (`src/errors.ts`) are shown now; everything else
   gets a plain sentence.
4. **Invoice numbers could collide.** The counter alone is not unique because
   the prefix is editable — switching `INV-` → `JOB-` → `INV-` lands on numbers
   already issued, and `invoice.number` is uniquely indexed. The allocator now
   skips numbers already taken.

**Not verifiable here.** Taking a photo with the camera: the simulator has no
camera, so `launchCameraAsync` and its permission prompt need a real phone.

---

## M4 — History and reuse — *complete*

Three-tab navigation · customer list with search · customer detail · vehicle
detail with service history · customer and vehicle pickers on the job screen ·
Settings (business profile, invoice defaults, tax, photos).

**Acceptance**
- [x] Search matches customer name, vehicle make/model, and registration plate
      (verified: "AB18" finds the customer)
- [x] Opening a vehicle shows previous jobs newest-first, headed by the work
      done rather than repeating the vehicle name
- [x] A repeat job attaches customer *and* vehicle in two taps; the vehicle is
      auto-attached when the customer has only one
- [x] Settings edits business details, labour rate, invoice prefix, tax rate
      and the photos-on-invoice switch, all saved on blur
- [ ] Deleting a customer soft-deletes without orphaning jobs — repository
      supports it, no UI yet

**Notes**
- Job lists build their work summaries and vehicle summaries in one query each,
  rather than querying per rendered row.
- `JobHistoryList` is shared by Home, customer detail and vehicle history, with
  a `titleMode` so a row never repeats what the screen already says.

---

## M5 — Voice

Cloudflare Worker · on-device speech recognition · Claude extraction with a
JSON schema · vocabulary hints from local data · region-aware output.

**Architecture change from the original plan.** Transcription runs **on the
device**, not on the server. Claude has no audio input, so transcription always
needed a separate path; doing it on the phone costs nothing, keeps the
customer's voice off the network entirely, and works with no signal. Only the
transcript is sent for extraction.

**Acceptance**
- [x] Worker validates input, checks entitlement, rate-limits per device, and
      never logs transcripts — verified against a running `wrangler dev`
- [x] A failed extraction degrades to 502 without crashing, and the log line
      carries an error label only (`extract_failed anthropic_401`)
- [x] **No monetary value or hour count can be populated from voice** — no
      schema field, forbidden by the prompt, and stripped by
      `server/src/sanitise.ts` (21 tests, including the false-positive cases:
      "Replaced 4 spark plugs" and "Topped up 5W-30 oil" survive intact)
- [x] Region drives output spelling (tyre/tire, bonnet/hood, miles/km)
- [x] Extraction never overwrites a field the user already filled in
- [x] Transcript saved to the job even when extraction fails
- [ ] **Not verified:** real speech end to end — needs a human voice, and
      accented-audio validation needs real recordings (PRD §6)
- [ ] Entitlement rejection against a live RevenueCat key (needs Apple account)

**Deployment prerequisites (Ali)**
- A model API key → `wrangler secret put OPENROUTER_API_KEY` (one key, any
  model — the cheap route) **or** `wrangler secret put ANTHROPIC_API_KEY`
- Cloudflare account (free tier) → `wrangler login`, `wrangler deploy`
- KV namespace for the rate-limit counter
- ⚠️ While `REVENUECAT_SECRET_KEY` is unset the endpoint allows every request —
  fine locally, **must not be deployed that way**

---

## M6 — Monetization

Paywall · entitlements behind the interface · local free-tier counting ·
mark invoice paid/unpaid · free-tier invoice footer.

Built against the **stub** implementation. RevenueCat is wired only once the
Apple Developer Program exists.

**Acceptance**
- [ ] Remaining free invoices shown permanently on Home — never a surprise
- [ ] Paywall states exact price and renewal terms in plain text, with no dark
      patterns and a visible cancellation explanation *(App Review requirement
      — weekly subscriptions get extra scrutiny)*
- [ ] Entitlement failure **fails open**
- [ ] Free-tier counting works offline and is not reset by deleting invoices
- [ ] "Made with" footer present on free invoices, absent on paid
- [ ] Invoices can be marked paid and unpaid; totals shown on Home

---

## M7 — Production hardening

Sentry · PostHog with the taxonomy from PRD §12 · resume-unfinished-job flow ·
full error-scenario pass · App Store assets · privacy policy and support page.

**Acceptance**
- [~] Every scenario in PRD §10 — see the table below
- [x] No PII in any analytics event or crash report — enforced by the types,
      not by discipline, and covered by tests
- [x] Account/data deletion present *(App Store rejection trigger without it)*
- [~] Privacy policy written (docs/PRIVACY.md); **hosting it and the support
      email address are Ali's** — Apple needs both as live URLs
- [ ] Tested on a physical iPhone: WhatsApp share, camera, signature with a
      finger, voice in a noisy environment
- [ ] Tested on iOS 17 (requires downloading the older simulator runtime)

### App Store readiness (against the BrandQure briefing, Aug 2026)

| Item | State |
|---|---|
| Guideline 2.5.2 — no live code execution | **Compliant.** Ships a compiled static binary. The voice path returns extracted *fields*, never code, and is off by default |
| Privacy Policy URL | **Written**, needs hosting — a 404 here is a rejection |
| Privacy Manifest | **Fixed.** Expo generated UserDefaults/FileTimestamp/BootTime but not DiskSpace, which `generate.ts` and `photos.ts` both call. Now declared with reason E174.1 |
| Support address | info@brandqure.com, shown in Settings and the policy |
| Age rating questionnaire | Not yet answered. The 2026 version has granular AI/chatbot questions — the honest answer is on-device speech-to-text with no chat and no generated content |
| Declared Age Range API | **Not integrated.** New US state laws expect it even for apps not aimed at minors. Needs a decision before submission |
| App icon | **Still the Expo placeholder.** A 1024×1024 icon is required |
| Core Technology Commission (EU) | Not applicable — standard distribution, no alternative marketplace |
| Organization enrolment | Not started. Needs a D-U-N-S number, the longest lead time in the process |

### PRD §10 scenarios

| Scenario | State |
|---|---|
| App crash / force-quit mid-job | **Verified.** "Unfinished job" banner offers to resume, and correctly ignores an empty draft created by an accidental "New job" |
| PDF generation fails | **Implemented.** Caught as `PdfGenerationError`, job untouched, retry offered. Not deliberately caused |
| PDF file deleted or corrupt | **Verified.** The PDF is re-rendered from the job record on every share — the same invoice regenerated from 33KB to 318KB after photos were added, so nothing reads the old file |
| Photo capture with full storage | **Implemented and unit-tested** (`requiredBytesFor` scales with the payload). Not deliberately caused — filling a simulator's disk is not a safe thing to do to the host |
| No internet during a job | **Verified by inspection.** Exactly one `fetch` exists in the whole app, in the dormant voice client behind an unset env var. Offline is structural, not incidental. A dev build needs the network for Metro, so pulling the plug would only have tested Metro |
| Voice transcription fails | **Implemented**, and the local/remote contract is covered by tests. Real speech still unverified — needs a human voice |
| Subscription validation fails | **Not built.** M6 |
| Invoice generated offline | **Verified by inspection**, same reasoning as "no internet" |

### Built but not switched on

Analytics (`src/analytics/`) and crash reporting (`src/log.ts`) are complete,
typed and tested, but no sink is wired: **nothing leaves the device today.**
That is why docs/PRIVACY.md can currently say so plainly. Both have a marked
section in that policy that must be completed *before* a provider is enabled.

---

## Dependency order

```
M0 ──> M1 ──> M2 ──> M3 ──┐
        │                 ├──> M7
        └──> M4 ──> M5 ───┤
             └──> M6 ─────┘
```

M2 and M4 may proceed in parallel after M1. M6 can be built against the stub
at any point after M1. **M7 is last and is not optional.**

---

## Blocked on Ali

| Item | Blocks | Lead time |
|---|---|---|
| Apple Developer Program | Real subscription testing, TestFlight, launch | Days–weeks (D-U-N-S adds 1–2 weeks for a company enrolment) |
| App Store Connect tax + banking | Receiving money | Weeks — start early |
| LLM / transcription API account | M5 voice | Minutes |
| Domain for privacy + support pages | App Store submission | Minutes |
| Real accented audio samples | M5 validation | Beta phase |
| Boot-disk space (~40 GB) | iOS 17 simulator runtime, comfortable builds | — |
