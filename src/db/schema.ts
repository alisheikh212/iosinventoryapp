import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'

/**
 * Schema for docs/DATA_MODEL.md. Rules applied to every table:
 *
 *   - money is an integer in minor units          (`*Minor`)
 *   - hours and quantities are integer centi-units (`*Centi`)
 *   - tax rates are integer basis points           (`*Bps`)
 *   - ids are client-generated UUIDs, so they survive a future sync
 *   - `createdAt` / `updatedAt` on everything, `deletedAt` for soft deletes
 *
 * The last two exist so P1 cloud sync can be added without a migration.
 */

const timestamps = {
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
}

const softDelete = {
  deletedAt: text('deleted_at'),
}

/**
 * Small key-value store for device-level state that is not business data:
 * the anonymous device id used as the RevenueCat `app_user_id`, trial start,
 * and similar. Keeps such values out of the business row, which does not exist
 * until the first invoice.
 */
export const setting = sqliteTable('setting', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: text('updated_at').notNull(),
})

/** Exactly one row, created lazily when the first invoice is generated. */
export const business = sqliteTable('business', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  logoUri: text('logo_uri'),
  phone: text('phone'),
  email: text('email'),
  address: text('address'),

  regionCode: text('region_code').notNull(),
  currencyCode: text('currency_code').notNull(),
  distanceUnit: text('distance_unit', { enum: ['mi', 'km'] }).notNull(),

  taxEnabled: integer('tax_enabled', { mode: 'boolean' }).notNull().default(false),
  taxRateBps: integer('tax_rate_bps').notNull().default(0),
  taxLabel: text('tax_label').notNull().default('Tax'),
  /**
   * The trader's own tax registration number — VAT number in the UK and
   * Ireland, ABN in Australia, GST number in New Zealand.
   *
   * Not cosmetic: a UK VAT invoice is not a valid VAT invoice without it, and
   * a customer cannot reclaim against one that omits it. Free text rather than
   * a validated format, because the format differs per region and refusing to
   * save a number we merely failed to recognise would be worse than printing
   * whatever the trader typed.
   */
  taxNumber: text('tax_number'),

  /**
   * How to pay, printed verbatim at the foot of the invoice.
   *
   * Deliberately three free-text fields rather than modelled sort codes and
   * IBANs. The app serves several countries, the shapes differ everywhere, and
   * a validator that rejects a legitimate foreign account is a worse failure
   * than a typo the trader can see and fix. Nothing here is transmitted
   * anywhere — it is printed on a PDF the trader sends themselves.
   */
  paymentBankDetails: text('payment_bank_details'),
  paymentLink: text('payment_link'),
  paymentTerms: text('payment_terms'),
  /**
   * How many days an invoice has to be paid, or 0 for no deadline.
   *
   * Separate from `paymentTerms`, which is the free-text sentence printed on
   * the invoice. That sentence is for the customer to read; this number is
   * what the app can actually compute an overdue status from, and the two are
   * allowed to disagree because one is prose and the other is a rule.
   *
   * Zero by default, deliberately. Plenty of sole traders never set a
   * deadline, and inventing one would start accusing their customers of being
   * late against a promise nobody made.
   */
  paymentTermsDays: integer('payment_terms_days').notNull().default(0),

  defaultLabourRateMinor: integer('default_labour_rate_minor').notNull().default(0),

  invoicePrefix: text('invoice_prefix').notNull().default('INV-'),
  nextInvoiceNumber: integer('next_invoice_number').notNull().default(1),

  templateId: text('template_id').notNull().default('classic'),
  includePhotosOnInvoice: integer('include_photos_on_invoice', { mode: 'boolean' })
    .notNull()
    .default(false),

  ...timestamps,
})

export const customer = sqliteTable(
  'customer',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    phone: text('phone'),
    email: text('email'),
    notes: text('notes'),
    ...timestamps,
    ...softDelete,
  },
  (table) => [index('customer_name_idx').on(table.name)],
)

export const vehicle = sqliteTable(
  'vehicle',
  {
    id: text('id').primaryKey(),
    customerId: text('customer_id')
      .notNull()
      .references(() => customer.id),
    year: integer('year'),
    make: text('make'),
    model: text('model'),
    plate: text('plate'),
    notes: text('notes'),
    ...timestamps,
    ...softDelete,
  },
  (table) => [
    index('vehicle_customer_idx').on(table.customerId),
    // A mechanic searches by plate more often than by anything else.
    index('vehicle_plate_idx').on(table.plate),
  ],
)

export const job = sqliteTable(
  'job',
  {
    id: text('id').primaryKey(),
    // Nullable: a draft can exist before a customer or vehicle is chosen.
    customerId: text('customer_id').references(() => customer.id),
    vehicleId: text('vehicle_id').references(() => vehicle.id),

    // Quote support is schema-only in P0 — there is no quote UI yet, but
    // having the column now avoids a migration when it ships.
    type: text('type', { enum: ['invoice', 'quote'] }).notNull().default('invoice'),
    status: text('status', { enum: ['draft', 'finalised'] }).notNull().default('draft'),

    mileage: integer('mileage'),
    labourHoursCenti: integer('labour_hours_centi').notNull().default(0),
    labourRateMinor: integer('labour_rate_minor').notNull().default(0),
    /**
     * A flat amount off, in minor units. Zero on almost every job.
     *
     * Kept on the job rather than as a negative part line so it cannot be
     * mistaken for work done, and so `calculateTotals` can apply it before
     * tax — a discount reduces what tax is owed on.
     */
    discountMinor: integer('discount_minor').notNull().default(0),
    notes: text('notes'),

    /** Raw voice transcript, kept visible to the user so a mangled field can be understood. */
    voiceTranscript: text('voice_transcript'),

    occurredAt: text('occurred_at').notNull(),
    ...timestamps,
    ...softDelete,
  },
  (table) => [
    index('job_vehicle_idx').on(table.vehicleId),
    index('job_customer_idx').on(table.customerId),
    index('job_occurred_idx').on(table.occurredAt),
  ],
)

export const workItem = sqliteTable(
  'work_item',
  {
    id: text('id').primaryKey(),
    jobId: text('job_id')
      .notNull()
      .references(() => job.id),
    description: text('description').notNull(),
    fromVoice: integer('from_voice', { mode: 'boolean' }).notNull().default(false),
    sortOrder: integer('sort_order').notNull().default(0),
  },
  (table) => [index('work_item_job_idx').on(table.jobId)],
)

export const partItem = sqliteTable(
  'part_item',
  {
    id: text('id').primaryKey(),
    jobId: text('job_id')
      .notNull()
      .references(() => job.id),
    description: text('description').notNull(),
    quantityCenti: integer('quantity_centi').notNull().default(100),
    unitCostMinor: integer('unit_cost_minor').notNull().default(0),
    sortOrder: integer('sort_order').notNull().default(0),
  },
  (table) => [index('part_item_job_idx').on(table.jobId)],
)

export const photo = sqliteTable(
  'photo',
  {
    id: text('id').primaryKey(),
    jobId: text('job_id')
      .notNull()
      .references(() => job.id),
    uri: text('uri').notNull(),
    kind: text('kind', { enum: ['before', 'after', 'other'] }).notNull().default('other'),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: text('created_at').notNull(),
  },
  (table) => [index('photo_job_idx').on(table.jobId)],
)

export const signature = sqliteTable(
  'signature',
  {
    id: text('id').primaryKey(),
    jobId: text('job_id')
      .notNull()
      .references(() => job.id),
    /** SVG path data — a few KB, crisp at any print size, embeds inline in the invoice HTML. */
    svgPath: text('svg_path').notNull(),
    signedName: text('signed_name'),
    signedAt: text('signed_at').notNull(),
  },
  (table) => [uniqueIndex('signature_job_idx').on(table.jobId)],
)

/**
 * Created only when a job is finalised. Totals and business details are frozen
 * here: an invoice has been sent to a third party, so changing a logo, address
 * or tax rate later must never rewrite what the customer received.
 */
export const invoice = sqliteTable(
  'invoice',
  {
    id: text('id').primaryKey(),
    jobId: text('job_id')
      .notNull()
      .references(() => job.id),
    number: text('number').notNull(),
    issuedAt: text('issued_at').notNull(),
    /**
     * When payment falls due, frozen at finalise. Null when the trader had no
     * payment terms set at the time.
     *
     * Stored rather than derived for the same reason the rest of the document
     * is: it is a term the customer was given on paper. Recomputing it from
     * the current settings would move a deadline that has already been
     * communicated — shorten your terms and every old invoice would lurch
     * into being overdue.
     */
    dueAt: text('due_at'),

    subtotalMinor: integer('subtotal_minor').notNull(),
    taxMinor: integer('tax_minor').notNull(),
    totalMinor: integer('total_minor').notNull(),

    currencyCode: text('currency_code').notNull(),
    taxRateBps: integer('tax_rate_bps').notNull(),
    taxLabel: text('tax_label').notNull(),
    templateId: text('template_id').notNull(),
    businessSnapshotJson: text('business_snapshot_json').notNull(),
    /**
     * The job as it was billed: customer, vehicle, work, parts and labour.
     *
     * Totals were already frozen on this row, but the renderer rebuilt them
     * from the live job, so an invoice was only correct for as long as nobody
     * touched the job afterwards. Freezing the *inputs* is what makes that
     * impossible: totals are a pure function of these fields, so a document
     * rendered from them can never disagree with the figures stored beside it.
     *
     * Nullable because invoices finalised before this existed have none. Those
     * fall back to the live job, which is exactly the old behaviour and no
     * worse than what they had.
     */
    documentSnapshotJson: text('document_snapshot_json'),

    /** Null means unpaid. Drives the Earnings screen in P1. */
    paidAt: text('paid_at'),
    /** Regenerable from the job record — a missing file is never data loss. */
    pdfUri: text('pdf_uri'),

    ...timestamps,
    ...softDelete,
  },
  (table) => [
    uniqueIndex('invoice_job_idx').on(table.jobId),
    uniqueIndex('invoice_number_idx').on(table.number),
    index('invoice_issued_idx').on(table.issuedAt),
  ],
)

/** Queue for voice notes recorded without connectivity. */
export const voiceJob = sqliteTable(
  'voice_job',
  {
    id: text('id').primaryKey(),
    jobId: text('job_id')
      .notNull()
      .references(() => job.id),
    audioUri: text('audio_uri').notNull(),
    status: text('status', { enum: ['pending', 'processing', 'failed'] })
      .notNull()
      .default('pending'),
    attempts: integer('attempts').notNull().default(0),
    lastError: text('last_error'),
    ...timestamps,
  },
  (table) => [index('voice_job_status_idx').on(table.status)],
)

export type Business = typeof business.$inferSelect
export type Customer = typeof customer.$inferSelect
export type Vehicle = typeof vehicle.$inferSelect
export type Job = typeof job.$inferSelect
export type WorkItem = typeof workItem.$inferSelect
export type PartItem = typeof partItem.$inferSelect
export type Photo = typeof photo.$inferSelect
export type Signature = typeof signature.$inferSelect
export type Invoice = typeof invoice.$inferSelect
export type VoiceJob = typeof voiceJob.$inferSelect
