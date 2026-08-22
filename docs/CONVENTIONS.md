# Coding Conventions & Project Structure

Written for a codebase maintained primarily by AI, owned by a non-technical
owner, and potentially handed to a freelancer. **Optimise for legibility by a
stranger, not for cleverness.**

---

## Folder structure

Routes live under `src/app/`, which is the expo-router convention in SDK 57.
The `@/*` path alias maps to `src/*`.

```
/
├── src/
│   ├── app/                      expo-router — routes only, thin
│   │   ├── _layout.tsx
│   │   ├── (tabs)/
│   │   │   ├── _layout.tsx
│   │   │   ├── index.tsx         Jobs / Home
│   │   │   ├── customers.tsx
│   │   │   └── settings.tsx
│   │   ├── job/[id].tsx          Job screen
│   │   ├── customer/[id].tsx
│   │   ├── vehicle/[id].tsx
│   │   └── invoice/[id].tsx      Preview + template carousel + share
│   │
│   ├── db/
│   │   ├── schema.ts             Drizzle table definitions
│   │   ├── client.ts             Connection + migration runner
│   │   ├── migrations/           Generated, committed, never edited by hand
│   │   └── repositories/         One file per aggregate. All SQL lives here.
│   │       ├── businessRepo.ts
│   │       ├── customerRepo.ts
│   │       ├── vehicleRepo.ts
│   │       ├── jobRepo.ts
│   │       └── invoiceRepo.ts
│   │
│   ├── domain/                   Pure functions. No I/O, no React.
│   │   ├── money.ts              Minor-unit arithmetic, parsing, formatting
│   │   ├── totals.ts             Subtotal, tax, total
│   │   ├── invoiceNumber.ts
│   │   └── types.ts
│   │
│   ├── invoice/
│   │   ├── viewModel.ts          job + business → InvoiceViewModel (pure)
│   │   ├── templates/            Five HTML/CSS templates
│   │   ├── render.ts             viewModel + templateId → HTML string
│   │   └── generate.ts           HTML → PDF via expo-print
│   │
│   ├── media/
│   │   └── photos.ts            Capture, downscale, store, read back as data URI
│   │
│   ├── voice/
│   │   ├── record.ts
│   │   ├── queue.ts              Offline retry
│   │   └── client.ts             Worker API calls
│   │
│   ├── region/
│   │   ├── detect.ts             Device locale → region defaults
│   │   └── regions.ts            Currency, tax, distance, terminology table
│   │
│   ├── subscription/
│   │   ├── index.ts              Entitlements interface
│   │   ├── stub.ts               Used until Apple account exists, and in tests
│   │   └── revenuecat.ts
│   │
│   ├── analytics/                Event taxonomy, typed. No PII, enforced.
│   ├── ui/                       Design system primitives only
│   │   ├── theme.ts              Tokens: colour, spacing, type scale
│   │   ├── Button.tsx
│   │   ├── TextField.tsx
│   │   ├── MoneyField.tsx
│   │   └── ...
│   └── features/                 Feature-specific composed components
│
├── server/                       Cloudflare Worker (voice only)
├── docs/
└── __tests__/                    Mirrors src/ structure
```

**Rule:** `src/app/` files are thin. They read params, call a hook, render a
feature component. No business logic, no SQL, no calculations in a route file.

**Rule:** all SQL lives in `src/db/repositories/`. No component ever imports
Drizzle directly.

**Rule:** `src/domain/` has zero imports from React, Expo, or the database.
It is plain TypeScript and is the most heavily tested part of the codebase.

---

## TypeScript

- `strict: true`. No `any` — use `unknown` and narrow.
- No non-null assertions (`!`) except immediately after an explicit check.
- Prefer `type` over `interface` except for the small number of extensible
  contracts (e.g. `Entitlements`).
- Exported functions have explicit return types. Local ones may infer.
- No default exports except where a framework requires it (expo-router
  screens).

## Naming

- Files: `camelCase.ts` for logic, `PascalCase.tsx` for components.
- Money variables **must** carry the unit: `totalMinor`, never `total`.
- Booleans read as assertions: `isPro`, `hasSignature`, `canGenerate`.
- Database columns are `snake_case`; TypeScript is `camelCase`. Drizzle maps
  between them — do not leak `snake_case` above the repository layer.

## Money — the rule that matters most

```ts
// ✅
const totalMinor = addMinor(subtotalMinor, taxMinor)
formatMoney(totalMinor, 'GBP')     // "£340.50"

// ❌ never
const total = subtotal + tax * 1.2
```

Never `parseFloat` a currency input. `MoneyField` returns minor units.
Never format money with `toFixed`. All arithmetic goes through `src/domain/money.ts`.

## React

- Function components only. No class components except the `ErrorBoundary`.
- Local state with `useState`; shared state via SQLite + a small query hook.
  **No Redux, no Zustand, no global store.** The database is the state.
- Side effects that touch the database live in repositories, called from
  hooks — never inline in a component body.
- Every list has a stable `keyExtractor` using the row `id`.

## Comments

Comments describe **behaviour and reasoning**, never edits.

```ts
// ✅ Allocated at finalise so abandoned drafts don't leave gaps in the sequence.
// ❌ Changed this to fix the numbering bug
```

Explain *why* something non-obvious is done. Do not narrate what the code
plainly says.

## Error handling

- Repositories throw typed errors; UI catches and renders inline messages.
- No `console.log` in committed code — use the `log` helper, which is a no-op
  in production and never receives PII.
- **Never log customer names, phone numbers, emails, or registration plates**,
  including in development builds.

## Accessibility & touch

- Minimum touch target 56×56pt. Enforced by the `Button` primitive.
- Minimum body text 17pt. The type scale in `theme.ts` has no smaller size.
- Every interactive element has an `accessibilityLabel`.
- Text must not be the only carrier of meaning (paid/unpaid uses shape and
  label, not colour alone).

## Tests

- Test files mirror source paths under `__tests__/`.
- Test behaviour, not implementation. No assertions on internal call counts.
- `src/domain/` requires tests for every exported function — this is where a
  bug sends a wrong bill to a real customer.
- Tests are written **with** the change, not afterwards.

## Git

- Small, focused commits with imperative subjects.
- Never commit `.env`, build output, `node_modules`, or `ios/`+`android/`
  (they are generated by `expo prebuild`).
- Never commit a secret. If one is committed, rotate it — removing the commit
  is not sufficient.

## Dependencies

Every new dependency must justify itself. Prefer:

1. Something already in the tree
2. A first-party Expo module
3. A widely-used, actively-maintained library
4. Writing ~50 lines ourselves

**Reject** anything unmaintained, anything requiring a native fork, and
anything that duplicates what Expo already provides. The bus-factor risk (PRD
R4) means an exotic dependency is a liability, not a shortcut.

---

## Filesystem note — the project path must have no spaces

The project lives at `/Volumes/Dev/invoicing-app`, a dedicated case-insensitive
APFS volume on the external SSD.

Do not move it to a path containing a space. React Native's "Bundle React
Native code and images" phase and expo-constants' config script both
interpolate `$SRCROOT` into a shell command without quoting it, so a single
space splits the path into words and the build dies with
`No such file or directory: /Volumes/<first-word>`. A space-free symlink does
not work either — Xcode resolves it back to the real path.
