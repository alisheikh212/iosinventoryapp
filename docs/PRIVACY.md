# Privacy policy

**Last updated: 22 August 2026**

> **Before publishing:** two things must be settled first.
>
> 1. **The app has no name.** Every "the app" below becomes its real name.
> 2. **A support email address is needed** — Apple requires one, and the
>    deletion and contact sections below refer to it.
>
> This has to be hosted at a public URL: Apple requires a privacy policy link
> in App Store Connect, and a link that 404s is a rejection. A plain page on
> any host is fine.
>
> **This document describes what the app does today, and it is accurate as
> written — verified against the code on 22 August 2026.** It stops being
> accurate the moment analytics, crash reporting, or the cloud voice service
> are switched on. Each of those has a marked section below that must be
> completed before it ships. See docs/ARCHITECTURE.md.

---

## The short version

Everything you put into this app stays on your phone.

There is no account to create, no server storing your jobs, and no way for us
to see your customers, your prices, or your work. We could not hand your data
to anyone if we were asked, because we do not have it.

---

## What the app stores, and where

All of it is on your device, inside the app's private storage, protected by
iOS's own file encryption:

- **Your business details** — name, phone, email, address, logo, tax settings
- **Your customers** — names, phone numbers, email addresses
- **Their vehicles** — make, model, year, registration, mileage
- **Your jobs** — work carried out, parts, hours, rates, notes
- **Photos** you attach to a job
- **Signatures** your customers draw
- **Invoices** you have created, including the PDFs

Photos and signatures are written to the app's own folder. They are **not**
saved to your camera roll, and no other app can read them.

Deleting the app deletes all of it. There is no backup held by us, and nothing
to recover afterwards — if your phone is lost, that data is gone.

---

## What leaves your phone

**Nothing, automatically.**

The only time anything leaves is when **you** choose to send an invoice. When
you tap Share, iOS hands the PDF to whichever app you pick — WhatsApp, Mail,
Messages. From that point the invoice is subject to that app's privacy policy
and ours no longer applies. We are not involved in the sending and never see
the file.

---

## Permissions the app asks for, and why

| Permission | Why | What happens to the data |
|---|---|---|
| **Camera** | Taking before and after photos of your work | Saved to the app's private folder |
| **Photo library** | Choosing an existing photo, or a logo | Only the image you pick is read |
| **Microphone** | Recording a short voice note describing a job | Converted to text on the phone, then discarded |
| **Speech recognition** | Turning that voice note into text | See below |

You can refuse any of these and the app still works — every field can be typed.

---

## Voice notes

When you hold the voice button and describe a job, speech recognition runs
**on your device**. The recording is turned into text by iOS locally, the text
fills in the job, and the audio is discarded. **The audio is never uploaded,
never stored, and never sent to us or to Apple.**

The app also refuses, by design, to fill in any price or hour count from a
voice note. A misheard number would send a wrong bill to a real customer, so
those two fields are always typed by you.

<!--
  TO COMPLETE BEFORE THE CLOUD VOICE SERVICE IS ENABLED
  (EXPO_PUBLIC_VOICE_API_URL is unset today, so this does not apply yet):

  If the optional cloud extraction is turned on, the *transcribed text* — not
  the audio — is sent to a server operated by us and forwarded to Anthropic to
  extract the job details. State here: what is sent, that audio is never sent,
  that the text is not retained after the response, and Anthropic's role as a
  processor. Do not enable it before this paragraph is written and this policy
  is republished.
-->

---

## Analytics and crash reporting

**The app currently collects no analytics and sends no crash reports.**

<!--
  TO COMPLETE BEFORE ANALYTICS OR CRASH REPORTING ARE ENABLED:

  Both are built but not switched on — no data is sent anywhere today. When
  they are enabled, replace the line above with:

  - which provider, and where it stores data
  - that events record actions only ("an invoice was created"), never customer
    names, phone numbers, registration plates or amounts
  - that the identifier is a random per-install id, not tied to a person
  - that crash reports have PII scrubbing on and carry no request bodies

  The code already enforces the no-PII rule structurally
  (src/analytics/events.ts, src/log.ts) and it is covered by tests, but this
  policy must say so plainly before either is turned on.
-->

The app does **not** use advertising identifiers, does not track you across
other apps or websites, and will never show you an advertisement. You will not
see an App Tracking Transparency prompt because there is nothing to ask about.

---

## Deleting your data

**Settings → Your data → Delete all my data** removes every job, customer,
vehicle, invoice, photo and signature from the device, along with your business
details and logo. It cannot be undone and there is no backup.

Deleting the app itself has the same effect.

Because we hold nothing, there is no separate request to make and no account to
close. If you want confirmation of that in writing, email the support address
above and we will confirm it.

---

## Children

The app is a tool for running a business and is not directed at children. We do
not knowingly collect anything from anyone under 13 — or from anyone at all, on
any server.

---

## Your rights

Under UK and EU data protection law you have the right to access, correct,
export and erase your personal data.

For this app those rights are satisfied directly on the device: the data is
yours, it is in your hands, you can edit any of it at any time, and you can
erase all of it with one action. There is no copy held elsewhere for us to
produce or delete.

---

## Changes to this policy

If the app starts sending anything off the device — analytics, crash reports,
cloud voice extraction, or an account system — this policy will be updated
before that version ships, and the date at the top will change.

---

## Contact

Questions about privacy: **[support email address]**
