# Data Model

**Store:** local SQLite via `expo-sqlite`, typed with Drizzle ORM.
**Migrations:** versioned files in `src/db/migrations/`, applied on app start.

---

## Cross-cutting rules

These apply to **every** table and are not negotiable.

1. **Money is an integer in minor units.** Column names end `_minor`
   (`unit_cost_minor`, `total_minor`). Never a float, never a `REAL`.
2. **Hours are integer centihours.** 2.5 h → `250`. Column names end `_centi`.
3. **Tax rates are integer basis points.** 20% → `2000`. Suffix `_bps`.
4. **Every table has `created_at`, `updated_at`** (ISO-8601 UTC strings).
5. **Every user-facing table has `deleted_at`** (nullable). Deletes are soft.
   Queries filter `deleted_at IS NULL` via a shared helper.
6. **IDs are UUIDv4 strings**, generated client-side. Not autoincrement
   integers — they must survive a future sync without collisions.
7. Rules 4–6 exist so P1 cloud sync can be added **without a migration**.

---

## Entity relationships

```
  business (exactly one row)
      │
      │  (implicit — single-tenant device)
      │
  customer ──1:N──> vehicle
      │                │
      └──────┬─────────┘
             │
             ▼
           job ──1:N──> work_item
            │  ──1:N──> part_item
            │  ──1:N──> photo
            │  ──1:1──> signature
            │
            └──1:1──> invoice   (created only on finalise)
```

---

## Tables

### `business` — exactly one row, created lazily at first invoice

| Column | Type | Notes |
|---|---|---|
| `id` | text PK | |
| `name` | text | Required. The only field we truly must have. |
| `logo_uri` | text? | App-private file path |
| `phone` | text? | |
| `email` | text? | |
| `address` | text? | Multi-line |
| `region_code` | text | ISO country, auto-detected. Drives everything below. |
| `currency_code` | text | ISO 4217, e.g. `GBP` |
| `distance_unit` | text | `mi` \| `km` |
| `tax_enabled` | integer | 0/1 |
| `tax_rate_bps` | integer | 2000 = 20% |
| `tax_label` | text | `VAT` \| `GST` \| `Sales Tax` |
| `default_labour_rate_minor` | integer | Remembered after first job |
| `invoice_prefix` | text | e.g. `INV-` |
| `next_invoice_number` | integer | Allocated on finalise only |
| `template_id` | text | Chosen at first invoice preview, sticky |
| `include_photos_on_invoice` | integer | 0/1, default **0** |
| `created_at` / `updated_at` | text | |

### `customer`

| Column | Type | Notes |
|---|---|---|
| `id` | text PK | |
| `name` | text | Required |
| `phone` | text? | |
| `email` | text? | |
| `notes` | text? | |
| `created_at` / `updated_at` / `deleted_at` | text | |

Indexed on `name` for autocomplete.

### `vehicle`

| Column | Type | Notes |
|---|---|---|
| `id` | text PK | |
| `customer_id` | text FK → customer | |
| `year` | integer? | |
| `make` | text? | |
| `model` | text? | |
| `plate` | text? | Registration / license plate |
| `notes` | text? | |
| `created_at` / `updated_at` / `deleted_at` | text | |

Indexed on `customer_id` and on `plate` (plate is how a mechanic searches).

### `job`

| Column | Type | Notes |
|---|---|---|
| `id` | text PK | |
| `customer_id` | text? FK | Nullable — a draft may exist before a customer is chosen |
| `vehicle_id` | text? FK | Nullable, same reason |
| `type` | text | `invoice` \| `quote` — **schema-ready, no quote UI in P0** |
| `status` | text | `draft` \| `finalised` |
| `mileage` | integer? | |
| `labour_hours_centi` | integer | Default 0 |
| `labour_rate_minor` | integer | Snapshotted from business default at creation |
| `notes` | text? | |
| `voice_transcript` | text? | Raw transcript, kept for user reference |
| `occurred_at` | text | Job date, user-editable, defaults to now |
| `created_at` / `updated_at` / `deleted_at` | text | |

Indexed on `vehicle_id` (service history), `customer_id`, and `occurred_at`.

### `work_item` — "work performed" lines

| Column | Type |
|---|---|
| `id` | text PK |
| `job_id` | text FK → job |
| `description` | text |
| `from_voice` | integer 0/1 |
| `sort_order` | integer |

### `part_item`

| Column | Type | Notes |
|---|---|---|
| `id` | text PK | |
| `job_id` | text FK → job | |
| `description` | text | |
| `quantity_centi` | integer | 1.5 → `150` |
| `unit_cost_minor` | integer | |
| `sort_order` | integer | |

### `photo`

| Column | Type | Notes |
|---|---|---|
| `id` | text PK | |
| `job_id` | text FK → job | |
| `uri` | text | App-private path |
| `kind` | text | `before` \| `after` \| `other` |
| `sort_order` | integer | |
| `created_at` | text | |

### `signature`

| Column | Type | Notes |
|---|---|---|
| `id` | text PK | |
| `job_id` | text FK → job, unique | |
| `svg_path` | text | SVG path data — embeds inline into the invoice HTML |
| `signed_name` | text? | Typed name alongside the drawn signature |
| `signed_at` | text | |

Storing the signature as an SVG path rather than a PNG means it is a few KB,
crisp at any print size, and needs no file handling in the PDF pipeline.

### `invoice` — created only when a job is finalised

| Column | Type | Notes |
|---|---|---|
| `id` | text PK | |
| `job_id` | text FK → job, unique | |
| `number` | text | e.g. `INV-0042`. **Allocated at finalise.** |
| `issued_at` | text | |
| `subtotal_minor` | integer | Frozen |
| `tax_minor` | integer | Frozen |
| `total_minor` | integer | Frozen |
| `currency_code` | text | Frozen |
| `tax_rate_bps` | integer | Frozen |
| `tax_label` | text | Frozen |
| `template_id` | text | Frozen |
| `business_snapshot_json` | text | Frozen copy of business details |
| `paid_at` | text? | **P0** — null means unpaid |
| `pdf_uri` | text? | Regenerable; null is not data loss |
| `created_at` / `updated_at` / `deleted_at` | text | |

**Why so much is frozen:** an invoice is a financial document that has been
sent to a third party. If the user later changes their address, VAT rate,
logo or default template, every previously issued invoice must remain exactly
as the customer received it. Recomputing totals from live data would silently
rewrite history.

**Invoice number vs. file name — two different things.**

The `number` column stays a plain sequence (`INV-0001`, `INV-0002`, …). That is
what makes it a valid accounting reference: unique, ordered, no gaps. Nothing
descriptive goes into it.

The **file name** is separate and exists to be found again — in Files, in a mail
client, in a WhatsApp thread months later:

```
2026-08-22-Dave-Wilson-INV-0001.pdf
```

Date first, so a folder of invoices sorts chronologically by name. Customer
name next, because that is what actually gets typed into a search box. Invoice
number last, so the file still ties back to the books. Built by `pdfFileName`
in `src/invoice/generate.ts`; the customer name is capped and reduced to letters
and digits, keeping accented and non-English names intact rather than mangling
them to punctuation.

### `voice_job` — queue for offline extraction

| Column | Type | Notes |
|---|---|---|
| `id` | text PK | |
| `job_id` | text FK → job | |
| `audio_uri` | text | Deleted after success |
| `status` | text | `pending` \| `processing` \| `failed` |
| `attempts` | integer | |
| `last_error` | text? | |
| `created_at` / `updated_at` | text | |

---

## Derived values — never stored on `job`

Computed by pure functions in `src/domain/totals.ts`:

```
parts_subtotal_minor  = Σ (quantity_centi × unit_cost_minor) / 100
labour_minor          = labour_hours_centi × labour_rate_minor / 100
subtotal_minor        = parts_subtotal_minor + labour_minor
tax_minor             = tax_enabled ? round(subtotal_minor × tax_rate_bps / 10000) : 0
total_minor           = subtotal_minor + tax_minor
```

Rounding is **half-up at the final step only**. Intermediate values stay in
full integer precision. These functions are unit-tested before the invoice
template is built.

On finalise, the computed values are written into the `invoice` row and never
recomputed.

---

## Free-tier invoice counting

```sql
SELECT COUNT(*) FROM invoice
WHERE deleted_at IS NULL
  AND issued_at >= <start of current calendar month, device local time>
```

Counted locally so it works offline. Deleted invoices do not restore
allowance — otherwise the limit is trivially bypassed.

---

## Earnings queries (P1)

All derived from `invoice` joined to `job`, over a date range:

```
invoiced_total   Σ total_minor
paid_total       Σ total_minor WHERE paid_at IS NOT NULL
unpaid_total     Σ total_minor WHERE paid_at IS NULL
parts_cost       Σ part_item totals for jobs in range
labour_income    Σ labour_minor for jobs in range
gross_profit     invoiced_total − parts_cost
job_count        COUNT(*)
average_job      invoiced_total / job_count
```

No expense tables. No tax estimation. See PRD §5.
