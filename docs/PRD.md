# PRD — Mobile Mechanic / Detailer Job App

**Status:** Approved 2026-08-16
**Owner:** Ali Sheikh (non-technical owner)
**Positioning:** *Finish the job. Send the bill. Done.*

---

## 1. Product definition

An invoice generator disguised as a job logger, for independent vehicle
tradespeople. The billing is the product; the job record is the retention.

**Target user:** independent mobile mechanics, car detailers, dent repair
technicians, wheel repair, motorcycle repair, mobile tyre services, small
one-person workshops. Roughly 35–60, often not technical, working outdoors
with dirty hands.

**The wedge:** the app knows what a *vehicle* is. Registration plate, mileage
at time of service, make/model/year, and per-vehicle service history. Generic
invoicing apps (Invoice Simple, Zoho, Square) do not have this. This is the
only defensible difference and it must be visible in the product and the
store listing.

**The differentiator:** voice → invoice. The mechanic talks; the form fills.
This is both the primary UX advantage and the primary marketing asset.

### Explicitly not building

Scheduling · calendar · dispatch · employees / multi-user · parts inventory ·
VIN decode · parts catalogues · QuickBooks / Xero sync · customer portal ·
review-request automation · expense tracking · mileage tracking · time
tracking · in-app card payments · marketplace · web app · tablet layouts ·
dashboards with charts.

Every feature must pass: **does this help the mechanic finish, document or
bill for the job faster?**

---

## 2. Business model

| Tier | Price | Contents |
|---|---|---|
| Trial | free, 14 days | Everything, including voice. No card required. |
| Free | £0 | 3 invoices/month, manual entry only, no voice, "Made with" footer |
| Weekly | $3.99 / wk | Everything, no footer |
| Annual | $99 / yr | Everything, no footer. ~52% saving. Primary target. |

**Target:** ~$1,000/month recurring. At the annual/weekly mix that is roughly
70–90 subscribers. Optimise for retention and usefulness, not virality.

**Paywall trigger:** exceeding 3 invoices in a calendar month, or tapping the
voice button on the free tier. The remaining free-invoice count is shown
permanently on Home so the limit is never a surprise.

**Free-tier invoice footer** is the only organic distribution channel — every
free invoice reaches a real customer who may themselves be a tradesperson.
Removed the moment they subscribe.

---

## 3. The golden path

Install → first invoice sent. Target under 5 minutes, **no account, no
onboarding wizard, no permission prompts on first run.**

```
1. Open           → no login. Home: one enormous "+ NEW JOB".
2. + NEW JOB      → single scrolling screen (not a wizard)
3. Voice or type  → customer, vehicle, work
4. Parts, labour  → manual numeric entry
5. GENERATE       → first time only: business sheet
                    (name, phone, auto-detected region) 
6. Preview        → template carousel, pick one (sticky forever)
7. SHARE          → native sheet → WhatsApp
```

First invoice ~4 minutes. Repeat customer ~60 seconds.

The emotional beat we are buying is at step 6: *"that looks like a real
invoice."* Everything else is plumbing.

---

## 4. Feature priority

### P0 — required for launch

| # | Feature | Notes |
|---|---|---|
| 1 | Job screen — customer, vehicle, work, parts, labour, notes | One scroll, sticky total, sticky CTA |
| 2 | Customers + vehicles with autocomplete/reuse | Powers the 60-second repeat job |
| 3 | Vehicle service history | The moat. Not deferrable. |
| 4 | Business profile — name, logo, phone, email, address | Captured lazily at first invoice |
| 5 | Region: currency, tax rate, terminology | Auto-detected from device locale |
| 6 | Invoice PDF + 5 templates | *This is the product.* See Risk 2. |
| 7 | Native share sheet | No custom integrations |
| 8 | Local persistence + crash-safe draft autosave | Non-negotiable |
| 9 | Proof-of-work photos, before/after labelled | Off invoice by default |
| 10 | Signature capture | Optional, skippable |
| 11 | Voice → customer / vehicle / work description | **Numbers stay manual in V1** |
| 12 | Mark invoice paid / unpaid | Unlocks Earnings later |
| 13 | Subscription, trial, free-tier gate | Behind an interface until Apple account exists |
| 14 | Free-tier invoice footer | Only distribution channel |

### P1 — first 90 days

Earnings screen (ship ~4–6 weeks post-launch, when users have data) · cloud
backup + account ("Back up my data", Apple/Google sign-in) · reminders via
local notifications · repeat job / duplicate · CSV export · voice extended to
numbers *once real transcripts justify it*.

### P2 — when customers ask

Android · Stripe payment link on invoice · multi-device sync · quotes as a
distinct UI flow · AI description polish beyond voice.

---

## 5. Key product decisions and their rationale

**One scrolling job screen, not a 10-step wizard.** Real jobs are not linear —
a detailer photographs first, a mechanic adds parts as they are discovered.
A wizard hides the running total, which is the most-checked number on the
screen. And back-navigation in wizards is where drafts get lost. Optional
sections (photos, signature, notes) collapse to a single row so the default
view stays short.

**Template chosen at the invoice preview, not in onboarding.** You cannot
meaningfully pick a template from a thumbnail of dummy data. You pick it by
seeing your own business name, logo and job inside it. Sticky after first
choice, changeable in Settings.

**Business setup deferred to first invoice.** A settings wizard before any
value is delivered is where installs die, especially for this audience. By
the time we ask, the user has invested effort and can see exactly why we need
a business name.

**Region auto-detected, never asked as a 200-country picker.** Device locale
gives country, currency and tax label. One confirmation row, editable.

**Photos default OFF on the invoice.** A six-photo invoice is 8 MB and
WhatsApp mangles it; invoices get forwarded to insurers and employers where
photos are noise. But detailers and dent repair want before/after badly — so
it is a sticky business-level setting they flip once.

**Voice fills the form; voice never generates the invoice.** Every
voice-filled field is visibly marked, and the raw transcript stays visible
under the form so a mangled field can be understood and fixed in one tap.

**Voice does not touch money in V1.** "Two and a half hours at seventy-five"
misheard as "seventy" sends a wrong bill to a real customer. Descriptions
being slightly off is a typo; a number being off is a dispute. Numbers are
four taps on a numeric keypad — the tedious part is the typing, and that is
what voice removes. Expand to numbers only when real transcripts justify it.

**Invoice number allocated at finalise, not at draft.** Otherwise abandoned
drafts burn numbers and leave gaps in the sequence, which looks unprofessional
and invites questions at tax time.

**Business details snapshotted onto each invoice.** Changing a logo or address
must never retroactively alter an already-issued financial document.

**"Earnings", not "P&L".** It is not a profit and loss statement unless
expenses are tracked, and tracking expenses is the on-ramp to becoming bad
accounting software. Earnings shows only what we actually know: invoiced,
paid/unpaid, parts cost, labour, gross profit, job count, average job value.
No expense entry, no tax estimation, no mileage deduction — ever.

---

## 6. Voice feature specification

**Pipeline:** audio → server → transcript → structured JSON → editable form.

**Extracts in V1:** customer name, vehicle (year/make/model), registration if
spoken, mileage if spoken, work performed (as separate line items).
**Does not extract:** parts cost, labour hours, labour rate, totals.

**Accuracy levers:**

1. **Local data as vocabulary context.** The user's existing customers and
   vehicles are passed as hints, so "John Smith" resolves to the John Smith
   already on file and "F one fifty" to the F-150 already on file. Accuracy on
   the words that matter improves the longer someone uses the app. A generic
   invoice app cannot do this.
2. **Region-aware normalisation.** Recognition handles accent; the *output*
   handles vocabulary. Region drives both the extraction prompt and spelling.

   | | UK / IE | AU / NZ | US |
   |---|---|---|---|
   | Spelling | tyre, kerb | tyre | tire, curb |
   | Panels | bonnet, boot, windscreen | bonnet, boot | hood, trunk, windshield |
   | Position | offside / nearside | offside / nearside | driver / passenger side |
   | Fuel | petrol | petrol | gas |
   | Tools | spanner | spanner | wrench |
   | Docs | MOT, reg | rego, WOF (NZ) | inspection, plate |
   | Distance | miles | km | miles |

3. **Transcript always visible and editable.** Strong regional accents plus an
   air compressor will occasionally lose a word. Seeing *why* a field is wrong
   is a minor annoyance; a silently wrong invoice is not.

**Language:** English only. No dialect selector — recognition handles accent
variation through training, not configuration. Accents to validate in beta
with real recordings: Australian, Scottish, Northern English, Irish, US
Southern. **We cannot validate these without real audio — budget for it.**

**Offline:** the record button always works, because transcription runs on the
device. With no signal the transcript is still captured and saved to the job —
only the field extraction is unavailable, and the user types instead. The
record button never shows a network error.

**Cost control:** paid/trial only. Transcription is free (on-device); only
extraction costs anything — one short Claude call per voice note. A per-device
daily ceiling bounds abuse, and real usage should be measured before tuning it.

**Privacy:** recording in a customer's driveway can capture the customer's
voice. **The audio never leaves the phone** — the app sets
`requiresOnDeviceRecognition: true`, so iOS will not fall back to Apple's
server-side recognition. Only the resulting text is sent, and only for
extraction.

That flag is load-bearing, not a preference: with it off, iOS may upload the
audio to Apple, which would contradict what the microphone permission prompt
tells the user. The trade is that voice is unavailable on a device or locale
without local recognition — the right way round, since manual entry always
works.

Explicit microphone and speech-recognition permissions with plain-English copy;
transcripts are never logged server-side; disclosed in the privacy policy and
App Store privacy labels.

---

## 7. Screen architecture

Three tabs. Not five.

```
   JOBS (home)        CUSTOMERS            SETTINGS
        │                  │                   │
        │                  ▼                   ├── Business profile
        │           Customer Detail            ├── Invoice defaults
        │           ├── contact                │   (rate, tax, currency,
        │           ├── vehicles ──┐           │    template, photos)
        │           └── job history│           ├── Subscription
        │                          ▼           └── Data / backup
        │                  Vehicle Detail
        │                  └── SERVICE HISTORY
        ▼
   ╔═══════════════════╗
   ║   + NEW JOB       ║  huge, always visible
   ╚═════════╦═════════╝
             ▼
      JOB SCREEN  — one scroll, sticky running total, sticky CTA
      Customer · Vehicle · Work · Parts · Labour
      + Photos ▸   + Signature ▸   + Notes ▸    (collapsed)
             ▼
      [Business sheet — first time only]
             ▼
      INVOICE PREVIEW + template carousel
             ▼
      SHARE → native sheet → WhatsApp / SMS / email
```

---

## 8. Design direction

A serious trade tool. Clean, confident, industrial without gimmickry.

**Required:** minimum 17pt body text · minimum 56pt touch targets · high
contrast dark-on-light for outdoor sunlight · numeric keypads that default
correctly · every destructive action undoable · buttons say **GENERATE
INVOICE**, not "Continue" · assume gloves, glare and one hand.

**Forbidden:** gradients · glassmorphism · tiny grey text · card soup ·
animation flourishes · SaaS dashboard aesthetics · charts · gamification ·
modal stacking.

---

## 9. Risks

**R1 — The free tier can paywall before value is proven.** A working mechanic
does 3–8 jobs a *day*. Under a flat 3/month limit they hit the wall on day
one, before experiencing vehicle history and repeat-customer autocomplete,
which only become valuable at week 4+. *Mitigation:* 14-day unlimited trial
first, so they build up data and feel the speed before meeting any limit.

**R2 — The invoice is judged by a third party and we get one shot.** Every
other feature is judged by our user. The invoice is judged by *their
customer*, who is deciding whether to pay, and who may forward it to an
insurer or accountant. Cramped margins, a stretched logo or a bad page break
makes a professional look amateur — the exact inverse of the promise. The
first invoice a user generates determines whether they open the app again.
*Mitigation:* the template is the highest-priority build artifact, iterated in
a browser outside the app, with explicit tests at 1 and 20 line items, no
logo, long business names, and long vehicle descriptions.

**R3 — Local-first with no account is a landmine on a 9-month fuse.** Phone
dies, is stolen or is upgraded → every customer, vehicle, job and invoice is
gone. It will not hurt at launch. It detonates 6–12 months in, when there are
paying subscribers and public reviews, and there is no recovery from "the app
lost three years of my invoices." *Mitigation:* backup is P1-urgent, not P2,
and the app must never silently imply data is safe when it is only on device.

**R4 — Bus factor.** A non-technical owner with an AI-built production app has
no way to fix a break. *Mitigation:* everything in git with history, written
architecture docs a stranger can follow, deliberately boring and widely-known
technology, no clever abstractions, a trivially small server, and OTA updates
so most fixes never need store review.

---

## 10. Error handling requirements

A mechanic losing a completed job is unacceptable. These are requirements, not
aspirations.

| Scenario | Required behaviour |
|---|---|
| App crash / force-quit mid-job | Draft written on every field blur. Next launch offers "Resume unfinished job?" |
| PDF generation fails | Caught explicitly, job data intact, retry offered. Never a crash. |
| PDF file deleted or corrupt | Always regenerable from the job record. A missing file is never data loss. |
| Photo capture with full storage | Free space checked before write; clear warning, not silent failure. |
| No internet during a job | Everything works except voice, which queues. No blocking, no error banners. |
| Voice transcription fails | Raw audio kept until success or explicit user discard. Manual entry always available. |
| Subscription validation fails | **Fail open.** Never lock a paying user out of billing their work. |
| Invoice generated offline | Fully supported. Network is needed only to share; the OS handles that. |

---

## 11. Data safety

Proportionate, not compliance theatre.

| Concern | Approach |
|---|---|
| Local data | iOS file protection (default), SQLite in the app sandbox. No custom encryption — the OS does it better. |
| Photos / signatures | App-private directory only. Never written to the shared camera roll. |
| Analytics | Events only. No names, plates, phone numbers, emails or amounts. |
| Crash reports | PII scrubbing on. No request or response bodies. |
| Logging | Never log customer PII or registration plates, including in dev builds. |
| Voice audio | Deleted server-side immediately after transcription. Never persisted. |
| Server (P1) | Row-level security per user; signed, time-limited URLs for photos; never public buckets. |
| Deletion | In-app "delete all my data". Account deletion when accounts exist — **App Store requires this and its absence is a rejection trigger.** |
| App Store privacy | Declare contact info, photos and audio as "linked to user", **not used for tracking**. No IDFA, no ATT prompt. |

---

## 12. Analytics event taxonomy

The minimum needed to answer the funnel questions. No invasive tracking, no
PII in any property.

```
app_opened                    first_open: bool
job_started                   entry: 'manual' | 'voice'
voice_recording_started
voice_extraction_succeeded    duration_ms, fields_filled: int
voice_extraction_failed       reason
job_saved                     has_photos, has_signature, line_item_count
invoice_generated             template_id, offline: bool
invoice_shared                channel_available: bool
invoice_marked_paid
free_limit_reached
paywall_viewed                trigger: 'limit' | 'voice' | 'settings'
subscription_started          plan: 'weekly' | 'annual'
subscription_cancelled
trial_started
trial_expired
```

---

## 13. Launch requirements owned by Ali

Not blocking today, but on the critical path later.

- **Apple Developer Program**, $99/yr. Identity verification takes days;
  a company enrolment needs a D-U-N-S number and adds 1–2 weeks.
  **Enrol ~2 weeks before the paywall milestone**, not after.
- **App Store Connect tax and banking forms.** Apple will not pay out
  without these and they routinely delay launches by weeks.
- Privacy policy URL and support URL (both required by Apple).
- Support email address.
- Real accented audio samples for voice validation in beta.
- App Store screenshots and description (drafted by Claude, approved by Ali).
