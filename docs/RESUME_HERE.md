# Resume here

**Paused:** 16 August 2026 · **Written for:** picking this back up cold, after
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
| **M0** Foundation | Project setup, money maths, design tokens | Done, bar an error boundary |
| **M1** Vertical slice | Customer → vehicle → job → invoice → share | **Done and driven end to end** |
| **M2** Invoice quality | Five templates, carousel, logo | Code complete, **needs a device build** |
| **M4** History and reuse | Search, repeat jobs, settings | Done |
| **M5** Voice | Hold-to-talk, on-device speech, extraction | Done, **never tested with a real voice** |
| **M3** Proof of work | Photos, signature | Not started |
| **M6** Monetization | Paywall, subscriptions, free-tier limit | Not started |
| **M7** Hardening | Analytics, error handling, App Store prep | Not started |

M3 was deliberately skipped over to get the invoice looking right first, since
that is the thing a paying customer actually sees.

**Health check:** 222 tests passing across 9 suites. Typecheck and lint clean.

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

### One thing that went wrong, and is fixed

The Mac's startup disk got down to 4.6GB, and `npm install` quietly wrote **104
corrupted files** into `node_modules`. Nothing in the source code or git
history was affected — that was checked file by file. A clean reinstall fixed
it. See the note in [CLAUDE.md](../CLAUDE.md) if the toolchain ever starts
throwing `SyntaxError: Invalid or unexpected token`.

---

## 4. What needs you (not code)

These are blocking, and none of them can be solved by writing more code.

1. **Free up disk space on the Mac.** Down to 4.6GB. This already caused the
   corruption above, and it blocks both the next device build and the iOS 17
   simulator runtime. The npm cache alone is 3GB — `npm cache clean --force`
   is a safe start.
2. **Name the app.** It is currently the placeholder "Invoicing App" with
   bundle id `com.designqure.invoicingapp`. The name goes on the App Store
   listing and on the bottom of every free invoice. **The bundle id can never
   be changed after the first submission**, so this needs deciding before the
   paywall milestone.
3. **Apple Developer Program** ($99/year) — needed for real-device testing,
   subscriptions and TestFlight. Deferred by choice; it becomes blocking at M6.
4. **Record a few voice notes** in your own accent. The voice feature has never
   heard a real human — only typed test strings.

---

## 5. How to start again

```bash
cd /Volumes/Dev/invoicing-app
npm run check        # typecheck + lint + tests — expect 222 passing
npm run ios          # launch in the simulator
```

**The very first job next session** is a full native rebuild. Three native
modules were added at the end of the last session (webview, image picker, image
manipulator) and *nothing that uses them has ever run*:

```bash
npx expo prebuild --platform ios --clean && npx expo run:ios
```

Then check two things by hand: the template carousel on the invoice screen
swipes through five designs, and Settings → Logo actually picks an image.

> Do this **after** freeing disk space. The build needs several GB, and running
> the disk to zero is what caused the corruption last time.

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
│   └── ui/theme.ts              Colours, spacing, minimum sizes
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
