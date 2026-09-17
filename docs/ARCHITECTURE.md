# Technical Architecture

**Status:** Approved 2026-08-16

---

## 1. Stack

| Layer | Choice | Why |
|---|---|---|
| App | **Expo / React Native / TypeScript** | Invoice templates iterate in a browser without building the app; OTA updates collapse the gap between "broken" and "fixed" for an owner who cannot code; EAS handles iOS signing; abundant cheap freelancers if a human is ever needed; Android stays a build-config away rather than a rewrite |
| Routing | **expo-router** | File-based, first-party, well documented |
| Local DB | **expo-sqlite + Drizzle ORM** | SQLite is boring and bulletproof; Drizzle gives typed queries and real migration files |
| PDF | **expo-print** (HTML → PDF) | Vector text, real CSS `@page` control, five templates are five files, iterate in a browser |
| Sharing | **expo-sharing** | Native share sheet → WhatsApp / SMS / email. No custom integrations. |
| Photos | **expo-image-picker + expo-image-manipulator** | Capture and downscale on device |
| Signature | **react-native-svg + react-native-gesture-handler** | No WebView. Captured as an SVG path string, embedded directly into the invoice HTML — crisp at any size, tiny storage |
| Audio | **expo-audio** | Voice note capture |
| Subscriptions | **RevenueCat** (`react-native-purchases`) | Wraps StoreKit; entitlement restore via Apple ID means no app-level login. Free under ~$2.5k/mo revenue |
| Analytics | **PostHog** | Generous free tier, self-serve funnels |
| Crashes | **Sentry** | Free tier ample |
| Server | **One Cloudflare Worker** | Voice only. No database. |

**Deployment target: iOS 17.** This audience runs older phones and updates
late. (The scaffolded Xcode default of 26.5 is wrong and is overridden.)

### Explicitly rejected

Redux / MobX (local SQLite is the state) · GraphQL · a REST API · an ORM on
the server (there is no server database) · WebView-based signature ·
server-side PDF rendering · native Swift (no Android path, slower template
iteration, no OTA) · Flutter (only wins on PDF; loses on ecosystem and
AI-assisted maintenance).

---

## 2. System shape

```
┌───────────────────────────────────────────────────────────┐
│  iOS APP  (Android-ready)                                 │
│                                                           │
│  ┌─────────────────────────────────────────────────────┐  │
│  │  LOCAL SQLite — the source of truth, always          │  │
│  │  expo-sqlite + Drizzle + versioned migrations        │  │
│  └─────────────────────────────────────────────────────┘  │
│  ┌─────────────────────────────────────────────────────┐  │
│  │  FILES — app documents directory                     │  │
│  │  photos  ~1600px / ~200KB, downscaled at capture      │  │
│  │  pdfs    regenerable from the job record at any time  │  │
│  │  audio   transient, deleted after extraction          │  │
│  └─────────────────────────────────────────────────────┘  │
│                                                           │
│  PDF:    job data → HTML template ×5 → expo-print → file  │
│  SHARE:  expo-sharing → native sheet                      │
└───────────────────────────────────────────────────────────┘
        │ audio (voice only)          │
        ▼                             ▼
┌──────────────────────────┐   ┌──────────────────────────┐
│  CLOUDFLARE WORKER       │   │  RevenueCat · PostHog ·  │
│  ~150 lines, no database │   │  Sentry                  │
│                          │   │                          │
│  1 verify entitlement    │   │  entitlement restores    │
│      via RevenueCat API  │   │  via Apple ID — still    │
│  2 rate-limit per device │   │  no app-level login      │
│  3 audio → transcript    │   │                          │
│  4 transcript → JSON     │   │  analytics: events only, │
│  5 delete audio          │   │  zero PII                │
└──────────────────────────┘   └──────────────────────────┘

         ───── P1, when backup ships ─────
                       ▼
              Supabase — Postgres + RLS + Auth + Storage
```

**What the server is not:** there is no user table, no session state, no sync
protocol, no schema to migrate. It is an authenticated API-key proxy that
performs two upstream calls. Everything except voice works with the network
switched off.

---

## 3. Local-first, and what that commits us to

The user works in driveways, workshops and underground car parks. **The app
never blocks on the network.** Writes go to local SQLite synchronously and
succeed. There is no loading spinner on the critical path.

Consequences accepted knowingly:

- **Device loss = data loss** until P1 backup ships. This is Risk R3 and it is
  why backup is P1-urgent rather than P2.
- Multi-device is not supported at MVP and the UI must not imply it is.
- Every table carries `updated_at` and soft-delete `deleted_at` from day one,
  so last-write-wins sync can be added in P1 **without a migration**.

---

## 4. Authentication

**There is no account at MVP.** Justification:

1. The entire app works without a server, so an account would be pure friction
   with nothing behind it.
2. This audience abandons at "create a password" more than most.
3. RevenueCat restores entitlements through the *store* account, so a paid
   subscription survives reinstall with no app-level login.

A local UUID (`device_id`) is generated at first launch and used as the
RevenueCat `app_user_id` and the PostHog distinct id. When accounts arrive in
P1 this UUID is linked to the real account, so no history is lost.

P1 sign-in is **Sign in with Apple + Google only**, and the button says
**"Back up my data"** — never "Create account". No magic links: email
deliverability is a support burden for a solo operation and this audience
mistypes email addresses.

---

## 5. Money, tax and region

**All monetary values are integers in minor units** (cents, pence). Never
floats. Never `number` arithmetic on currency. A dedicated `Money` module owns
parsing, formatting and arithmetic. This is the single most common source of
correctness bugs in invoicing software.

**Hours are stored as integer centihours** (2.5 h → `250`) for the same reason.

**Tax** is a single optional rate stored in **basis points** (20% → `2000`),
with a region-supplied label (VAT / GST / Sales Tax). One rate, applied to
subtotal. Not per-line-item, not compound, not multi-jurisdiction.

**Region** is auto-detected from device locale at first launch and drives
currency, tax default, distance unit (miles/km), plate terminology, and the
voice normalisation vocabulary. Stored on the business record, user-editable.

**Snapshotting:** when an invoice is finalised, the business details, tax
rate, currency and computed totals are **frozen onto the invoice row**.
Changing a logo, address or default rate must never retroactively alter an
already-issued financial document.

**Invoice numbers are allocated at finalise, never at draft creation** —
otherwise abandoned drafts burn numbers and leave gaps in the sequence.

---

## 6. PDF pipeline

```
  job + business + region
        │
        ▼
  buildInvoiceViewModel()      pure function, fully unit-testable,
        │                      no React, no I/O
        ▼
  renderTemplate(vm, id)       returns an HTML string
        │                      logo embedded as base64 data URI
        │                      signature embedded as inline SVG path
        ▼
  expo-print.printToFileAsync  → PDF file in documents dir
        │
        ▼
  expo-sharing.shareAsync      → native share sheet
```

**Why the view model is a separate pure function:** it can be unit-tested
without a simulator, and the same HTML can be rendered in a desktop browser
for template iteration. Template work happens outside the app; only the final
check happens inside it.

**Known limitation:** HTML → PDF gives less page-break control than a native
PDF library. Mitigations, all mandatory: design templates to fit one page for
typical jobs; use explicit `@page` CSS; embed the logo as base64 rather than
loading a file URL; never rely on webfonts. **Required test matrix before
launch:** 1 line item · 20 line items · no logo · very long business name ·
very long vehicle description · with and without photos · with and without
signature.

**PDFs are always regenerable from the job record.** A missing or corrupt PDF
file is never data loss.

---

## 7. Voice pipeline

```
  hold to talk  →  on-device speech recognition  (iOS Speech framework)
        │           audio never leaves the phone; works with no signal
        ▼
  transcript saved to the job immediately
        │
        ├── offline / failed → transcript kept on screen, fields typed by hand
        │
        ▼
  POST /voice/extract   JSON: transcript + region + vocabulary hints
        │               (hints = user's existing customer + vehicle names)
        ▼
  Worker: verify entitlement → rate-limit → LLM (JSON schema) → sanitise
        │
        ▼
  { customerName?, vehicle?, mileage?, workItems: [] }
        │
        ▼
  Job form filled, voice-filled fields visibly marked,
  transcript shown beneath the form, everything editable
```

**Transcription runs on the device, not the server.** The extraction models
take text, not audio, so transcription needs a separate path either way — and
doing it on the
phone is better on three axes at once: it costs nothing, the customer's voice
is never uploaded (which is the privacy concern in PRD §6), and it keeps
working with no signal. Only the resulting text is sent anywhere.

### The extraction seam — switching local ⇄ remote

Turning a transcript into fields has **two interchangeable implementations
behind one function**, `src/voice/extract.ts`:

| | `src/voice/parseLocal.ts` | `server/` → an LLM |
|---|---|---|
| Cost | free | fractions of a penny per job on a cheap model |
| Latency | instant | a network round trip |
| Offline | works | falls back to local |
| Strength | the user's **own** saved customers and vehicles — a closed set | rambling speech, new customers, tidy prose |

**To switch, set one environment variable:**

```bash
EXPO_PUBLIC_VOICE_API_URL=https://<your-worker>.workers.dev
```

Set → the app calls the Worker, and falls back to local parsing if the call
fails, so a dead signal never leaves the user with nothing. Unset → the app is
entirely local, with no server and no cost. **No code changes either way.**

#### Which model the Worker calls

The Worker is **not tied to one vendor.** `server/src/providers/` holds a seam
of the same shape as the local ⇄ remote one: a provider takes a system prompt,
a user message and a JSON schema, and returns JSON text. Two implementations
exist — OpenRouter (one key, any model) and Anthropic — and which runs is
configuration, not code:

```bash
npx wrangler secret put OPENROUTER_API_KEY
# optionally, in wrangler.toml [vars]:
#   VOICE_PROVIDER = "openrouter"
#   VOICE_MODEL    = "google/gemini-2.5-flash"
```

Set neither variable and whichever key exists is used, OpenRouter first. See
`server/README.md` for the full procedure.

The point of putting the vendor behind a seam is that **the model can be chosen
on price without re-auditing the safety rules.** Parsing, shape-checking and
`sanitise()` run in `server/src/extract.ts`, outside every provider, so a
cheaper model that ignores the schema and volunteers a labour rate has it
stripped exactly as the local parser's output would be. Extraction is a bounded
task; cheap models do it well, and the seam is what makes trying one a
redeploy instead of a rewrite.

Three things keep that switch safe, and should be preserved:

1. **One contract.** Both implementations return `ExtractResult`. Nothing
   downstream — `applyVoiceExtraction`, the field marking, the transcript
   display — knows which one ran.
2. **One validation.** `sanitise()` is applied by the seam to *both* paths, so
   a remote result is trusted no more than a local one.
3. **One shared test suite.** `__tests__/voice/contract.test.ts` runs the same
   invariants against both implementations. If it passes, switching cannot
   change behaviour that matters.

The seam is `async` even on the local path, deliberately — the UI already
handles a pending state, so enabling remote is configuration, not a rewrite.

**Deciding when to switch:** every transcript is stored on the job
(`job.voiceTranscript`). Read real ones after beta and see what the local
parser actually missed, rather than guessing.

**Extraction never receives or returns money or hours.** Three independent
layers enforce it: the JSON schema has no field for them, the prompt forbids
them, and `server/src/sanitise.ts` strips amounts from work items. That last
layer is unit-tested, because it is the one that still holds if the model
misbehaves.

**Money and hours are never extracted in V1.** See PRD §5.

**Entitlement is verified server-side**, not client-side, otherwise the
endpoint is an open proxy to a paid API. The Worker calls the RevenueCat REST
API with the `device_id` and rejects non-entitled callers. Per-device rate
limits cap abuse and cost.

---

## 8. Subscriptions

Wrapped behind `src/subscription/` with a narrow interface:

```ts
interface Entitlements {
  isPro: boolean
  isInTrial: boolean
  invoicesRemainingThisMonth: number | 'unlimited'
}
```

Two implementations: a **local stub** (used until the Apple Developer Program
exists, and in all tests) and the **RevenueCat implementation**. No other part
of the app knows RevenueCat exists.

**Entitlement checks fail open.** If RevenueCat is unreachable, the user keeps
access. Never lock a paying customer out of billing their work because an
entitlement server hiccuped.

Free-tier invoice counting is done **locally against the SQLite invoice
table** by calendar month, so it works offline and does not depend on the
network.

---

## 9. Error handling architecture

- **Draft autosave on every field blur**, not on an explicit save. A crash
  loses at most one field.
- A single `ErrorBoundary` at the router root reports to Sentry and offers
  "Resume unfinished job".
- All file writes check available space first.
- No `throw` reaches the user as a red screen in production; failures degrade
  to an inline message with a retry.
- Every destructive action is undoable or confirmed.

---

## 10. Testing strategy

| Layer | Tool | What |
|---|---|---|
| Domain logic | Jest | Money arithmetic, totals, tax, invoice numbering, view-model construction. **Highest value — pure functions, no simulator.** |
| Repositories | Jest + in-memory SQLite | Migrations, CRUD, soft deletes, month counting |
| Templates | Jest snapshot + manual browser | HTML output for the full test matrix in §6 |
| Components | React Native Testing Library | Job form behaviour, autosave, validation |
| End-to-end | Manual in simulator, driven by Claude | Golden path, verified with screenshots |
| Device | Manual on Ali's iPhone | WhatsApp share, camera, signature feel, voice in noise |

**Not doing:** Detox/Maestro E2E at MVP (setup cost exceeds value at this
scale), visual regression tooling, coverage thresholds.

**The money module and the invoice totals must have tests before the invoice
template is built.** They are the part where a bug sends a wrong bill to a
real customer.

---

## 11. Environments and secrets

There are two environments: **development** (simulator/device, local Worker)
and **production**. No staging — it would be infrastructure cosplay at this
scale.

| Secret | Lives in | Never |
|---|---|---|
| LLM / transcription API key | Cloudflare Worker secret | In the app, in git, in `.env` committed |
| RevenueCat **public** SDK key | `app.config.ts` via `EXPO_PUBLIC_*` | — (public by design) |
| RevenueCat **secret** API key | Cloudflare Worker secret | In the app |
| PostHog **public** key | `EXPO_PUBLIC_*` | — (public by design) |
| Sentry DSN | `EXPO_PUBLIC_*` | — (public by design) |

`.env` is gitignored; `.env.example` is committed with empty values and is the
documentation of what is required. **No secret ever reaches the app bundle** —
anything shipped in an app binary is readable by anyone.

---

## 12. Release workflow

**Now → Apple Developer Program:** local builds only.
`npx expo run:ios` → simulator. Physical device via free personal team,
7-day certificate expiry, subscriptions stubbed.

**After enrolment:** `eas build` → TestFlight → App Store. `eas submit` for
store upload. OTA via `eas update` for JS-only fixes.

**Versioning:** semver in `package.json`; iOS build number auto-incremented by
EAS. A JS-only fix ships as an OTA update without a version bump; anything
touching native code requires a new build.

**CI:** GitHub Actions running typecheck, lint and Jest on push. Nothing else.
No automated store deployment at this scale — the release step stays manual
and deliberate.
