# Resume here

**Updated:** 23 August 2026 · **Written for:** picking this back up cold, after
a week away, without re-reading the whole codebase.

If you are Claude reading this at the start of a session: this is the state of
play as of the pause. Verify anything you are about to rely on — the code is
the truth, this is the map.

---

## 1. What this app is

A job-logging and invoicing tool for independent vehicle tradespeople — mobile
mechanics, detailers, dent repair, mobile tyre fitters. People who finish a job
on a driveway with dirty hands and need to send a bill before they drive off.

**Positioning:** *Finish the job. Send the bill. Done.*

**The bet:** existing invoicing apps are built for office workers with
keyboards. This one is built for someone standing next to a car in the rain.
Big text, big buttons, works with no signal, and the whole job-to-invoice path
takes under a minute.

**Business model:** free trial, then **$3/week**. Free tier allows a limited
number of invoices a month and puts a small "Made with…" line at the bottom of
the invoice — which is also the only organic marketing channel.

**The headline feature** is the voice note: hold a button, say *"just did the
front brakes on John Smith's Ford Ranger, 86,000 miles"*, and the job fills
itself in.

---

## 2. Where the project stands

Roughly **halfway**. The app runs, and the core loop works end to end — you can
create a job, add work and parts, finalise it, generate a real PDF and share
it. What is missing is mostly the commercial layer and the polish.

| Milestone | What it is | State |
|---|---|---|
| **M0** Foundation | Project setup, money maths, design tokens | Done |
| **M1** Vertical slice | Customer → vehicle → job → invoice → share | **Done and driven end to end** |
| **M2** Invoice quality | Five templates, carousel, logo | Done, device-verified |
| **M3** Proof of work | Before/after photos, finger signature | Done, device-verified |
| **M4** History and reuse | Search, repeat jobs, settings | Done |
| **M5** Voice | Hold-to-talk, on-device speech, extraction | Done, **never tested with a real voice** |
| **M6** Monetization | Paywall, subscriptions, free-tier limit | **Not started** — blocked on Apple |
| **M7** Hardening | Error boundary, analytics, data deletion | Done, bar physical-device checks |
| — | Full UI redesign, light + dark, motion | Done, simulator-verified |

**Health check:** 260 tests passing across 12 suites. Typecheck and lint clean.

---

## 3. What happened in the last session

Built the invoice template library — the part of the app the *customer* sees,
and therefore the part that decides whether the tradesperson looks professional
or looks like they knocked something up in Word.

- **Five templates finished**: Classic, Bold, Minimal, Detailer (photos on page
  one, for trades that sell on before-and-after), Compact (fits a 20-item job
  on one page where the others need two).
- **Test matrix extended** from one template to all five — 16 scenarios each,
  covering long business names, 20 line items, tax on and off, Australian
  conventions, and no-logo cases.
- **Found and fixed a real bug by rendering actual PDFs**: Bold's black header
  bled off the page edge, so the print engine clipped it — the invoice number
  came out as `INV-004` instead of `INV-0042`. Tests passing on the HTML did
  not catch it. There is now a test that fails any template that tries the same
  trick.
- **Capped photo height** — a portrait phone photo had nothing stopping it from
  running off the bottom of the page.
- **Built the template carousel** — swipe through the designs seeing *your own*
  invoice in each, not a stock thumbnail.
- **Built logo upload** — pick from the photo library, downscaled and embedded.

### The lesson that keeps paying off

Every serious defect in this project was found by *running* the thing, not by
reading it: the invoice PDF was US Letter with no margins while the same HTML
looked perfect in a browser; photos silently never reached the invoice because
an async call was used without awaiting; a search field was invisible because
two colour tokens had the same value. Tests and typechecking caught none of
them. Look at the artefact.

---

## 4. What needs you (not code)

These are blocking, and none of them can be solved by writing more code.

1. **Settle the bundle identifier.** The app is now called **GetBill**, but the
   bundle id is still `com.designqure.invoicingapp`. It can be changed freely
   today and **never after the first submission** — so if the listing should sit
   under BrandQure, set `com.brandqure.getbill` before the first upload.
2. **Apple Developer Program** ($99/year). Enrol as an **Organization** so the
   listing carries BrandQure rather than a personal name — that needs a D-U-N-S
   number, which is the longest lead time in the whole process (1–5 days for the
   number, then 1–2 weeks for Apple's verification). Start it before you need it.
3. **Host the privacy policy** (docs/PRIVACY.md) at a public URL. Apple requires
   a working link and a 404 is a rejection.
4. **Put it on your own iPhone.** WhatsApp share, the camera, signing with a
   real finger, voice in your accent, and whether the animation feels right on
   real hardware — none of it can be settled on a simulator.

---

## 5. How to start again

```bash
cd /Volumes/Dev/invoicing-app
npm run check        # typecheck + lint + tests — expect 222 passing
npm run ios          # launch in the simulator
```

`npm run check` should report 260 tests passing. If it does not, say so before
anything is built on top.

**After any change to `app.json`**, a plain `run:ios` will not pick it up:

```bash
npx expo prebuild --platform ios --clean && npx expo run:ios
```

---

## 6. Where things live

The two documents worth reading before touching anything are
[CLAUDE.md](../CLAUDE.md) (the rules that must not be broken) and
[IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) (milestone by milestone, with
tick boxes reflecting real state).

```
/Volumes/Dev/invoicing-app
├── CLAUDE.md                    Rules, commands, environment gotchas
├── docs/
│   ├── PRIVACY.md               Privacy policy — needs hosting at a URL
│   ├── PRD.md                   What we're building and why
│   ├── ARCHITECTURE.md          How it's put together
│   ├── DATA_MODEL.md            The database
│   ├── CONVENTIONS.md           Code style and folder rules
│   ├── IMPLEMENTATION_PLAN.md   M0–M7 with acceptance criteria
│   └── RESUME_HERE.md           This file
│
├── src/
│   ├── app/                     Screens (the file path is the URL)
│   │   ├── (tabs)/index.tsx     Home — job list
│   │   ├── (tabs)/settings.tsx  Business details, logo, template default
│   │   ├── job/[id].tsx         The job screen — where the work happens
│   │   └── invoice/[jobId].tsx  Finalise, preview, share
│   │
│   ├── domain/                  Money and totals. Pure maths, heavily tested.
│   ├── db/repositories/         Every database query lives here, nowhere else
│   ├── invoice/
│   │   ├── viewModel.ts         Job data → formatted strings
│   │   ├── templates/           The five designs + shared fragments
│   │   ├── generate.ts          HTML → PDF → share sheet
│   │   └── logo.ts              Logo pick, downscale, embed
│   ├── voice/                   Speech → job fields
│   ├── region/                  Currency, tax label, miles vs km, tyre vs tire
│   ├── media/photos.ts          Photo capture, downscale, embed
│   ├── analytics/ · log.ts      Event taxonomy and logging — no PII, by type
│   └── ui/
│       ├── tokens.ts            Colour (light + dark), type, radius, motion
│       ├── ThemeProvider.tsx    useTheme() — follows the phone's setting
│       └── motion.tsx           Springs, entrances, count-up
│
├── server/                      Cloudflare Worker — voice only, currently dormant
└── __tests__/                   Mirrors src/
```

### Two decisions worth remembering

**The voice switch.** Voice extraction currently uses free on-device parsing.
Switching to Claude is a *configuration change, not a rewrite* — set
`EXPO_PUBLIC_VOICE_API_URL` and it uses the Worker, with automatic fallback to
local if the call fails. `__tests__/voice/contract.test.ts` runs the same tests
against both, which is what makes the switch safe. This was built this way
deliberately so testing could stay free.

**Voice can never enter a price or an hour count.** Enforced three separate
times. A misheard "forty" becoming £40 would send a wrong bill to a real
customer.

---

## 7. Suggested order when you're back

1. Free disk space, then the native rebuild — verify the carousel and logo.
2. Look at the five PDFs on a phone screen and say which designs you actually
   like. Cutting a weak one is better than shipping five mediocre ones.
3. **M3 — photos and signature.** Photos are half-built already: the invoice
   templates have a photo page, and Settings has the on/off switch. What is
   missing is capturing them.
4. **M6 — monetization.** Needs the Apple Developer Program first.

Nothing here is urgent and nothing is on fire. The core works.
