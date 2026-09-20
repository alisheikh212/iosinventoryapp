import { mkdirSync, writeFileSync } from 'node:fs'
import { renderInvoiceHtml, TEMPLATES } from '@/invoice/templates'
import {
  buildInvoiceViewModel,
  type InvoiceBusiness,
  type InvoiceJobInput,
} from '@/invoice/viewModel'

/**
 * The template test matrix from docs/IMPLEMENTATION_PLAN.md M2, run against
 * **every** template.
 *
 * The invoice is judged by the customer, not the user, so a layout that breaks
 * on a long business name or a twenty-line job is a product failure, not a
 * cosmetic one. Every case here is one that would embarrass a real tradesperson
 * in front of someone deciding whether to pay them.
 *
 * Each case is also written to PREVIEW_DIR so the rendered HTML can be opened
 * in a browser — template iteration happens there, not in the simulator.
 */

const PREVIEW_DIR = '/tmp/invoice-previews'

const business: InvoiceBusiness = {
  name: 'Smith Mobile Mechanics',
  logoDataUri: null,
  phone: '07700 900123',
  email: 'dave@smithmobile.co.uk',
  address: '12 Rutland Street\nLeicester\nLE1 1RE',
  currencyCode: 'GBP',
  taxEnabled: false,
  taxRateBps: 0,
  taxLabel: 'VAT',
  taxNumber: null,
  bankDetails: null,
  paymentLink: null,
  paymentTerms: null,
  distanceUnit: 'mi',
  plateLabel: 'Registration',
}

const job: InvoiceJobInput = {
  number: 'INV-0042',
  issuedAt: new Date('2026-08-12T09:30:00Z'),
  customer: { name: 'John Smith', phone: '07700 900456', email: 'john@example.com' },
  vehicle: { year: 2018, make: 'Ford', model: 'F-150', plate: 'AB18 XYZ' },
  mileage: 86_500,
  workItems: ['Oil change', 'Front brake pads replaced', 'Air filter replaced'],
  parts: [
    { description: 'Front brake pads (set)', quantityCenti: 100, unitCostMinor: 8_900 },
    { description: 'Engine oil 5W-30', quantityCenti: 500, unitCostMinor: 850 },
    { description: 'Air filter', quantityCenti: 100, unitCostMinor: 1_350 },
  ],
  labourHoursCenti: 250,
  labourRateMinor: 7_500,
  notes: null,
  signatureSvgPath: null,
  signedName: null,
  photoDataUris: [],
  includePhotos: false,
  showMadeWithFooter: false,
}

const PIXEL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='

function render(
  templateId: string,
  jobOverrides: Partial<InvoiceJobInput> = {},
  businessOverrides: Partial<InvoiceBusiness> = {},
): string {
  return renderInvoiceHtml(
    buildInvoiceViewModel(
      { ...job, ...jobOverrides },
      { ...business, ...businessOverrides },
      'en-GB',
    ),
    templateId,
  )
}

function writePreview(name: string, html: string): void {
  mkdirSync(PREVIEW_DIR, { recursive: true })
  writeFileSync(`${PREVIEW_DIR}/${name}.html`, html, 'utf8')
}

describe.each(TEMPLATES.map((t) => [t.id, t.name]))(
  'template matrix — %s',
  (templateId, templateName) => {
    it('renders a typical job with correct totals', () => {
      const html = render(templateId)
      writePreview(`${templateId}-01-typical`, html)

      expect(html).toContain('Smith Mobile Mechanics')
      expect(html).toContain('INV-0042')
      expect(html).toContain('2018 Ford F-150')
      expect(html).toContain('AB18 XYZ')
      expect(html).toContain('86,500 mi')
      // parts £145.00 + labour £187.50
      expect(html).toContain('£332.50')
    })

    it('renders a single line item', () => {
      const html = render(templateId, {
        parts: [{ description: 'Wiper blades', quantityCenti: 100, unitCostMinor: 2_400 }],
        workItems: ['Replaced wiper blades'],
        labourHoursCenti: 50,
      })
      writePreview(`${templateId}-02-single-item`, html)
      expect(html).toContain('Wiper blades')
    })

    it('renders 20 line items without dropping any', () => {
      const parts = Array.from({ length: 20 }, (_, index) => ({
        description: `Replacement component ${index + 1}`,
        quantityCenti: 100,
        unitCostMinor: 1_250,
      }))
      const html = render(templateId, { parts })
      writePreview(`${templateId}-03-twenty-items`, html)

      expect(html.match(/Replacement component /g)).toHaveLength(20)
      expect(html).toContain('Replacement component 20')
    })

    it('renders without a logo', () => {
      const html = render(templateId, {}, { logoDataUri: null })
      writePreview(`${templateId}-04-no-logo`, html)
      expect(html).not.toContain('<img class="logo"')
      expect(html).toContain('Smith Mobile Mechanics')
    })

    it('renders with a logo', () => {
      const html = render(templateId, {}, { logoDataUri: PIXEL })
      writePreview(`${templateId}-05-with-logo`, html)
      expect(html).toContain('<img class="logo"')
    })

    it('survives a very long business name and vehicle description', () => {
      const html = render(
        templateId,
        {
          vehicle: {
            year: 2018,
            make: 'Mercedes-Benz',
            model: 'Sprinter 314 CDI Long Wheelbase High Roof Panel Van',
            plate: 'YZ68 ABC',
          },
        },
        { name: 'North Leicestershire Mobile Mechanics & Diagnostics Limited' },
      )
      writePreview(`${templateId}-06-long-strings`, html)
      expect(html).toContain('Sprinter 314 CDI Long Wheelbase High Roof Panel Van')
      expect(html).toContain('North Leicestershire Mobile Mechanics &amp; Diagnostics Limited')
    })

    it('renders tax when enabled', () => {
      const html = render(templateId, {}, { taxEnabled: true, taxRateBps: 2_000 })
      writePreview(`${templateId}-07-with-tax`, html)
      expect(html).toContain('VAT (20%)')
      expect(html).toContain('£66.50')
      expect(html).toContain('£399.00')
    })

    it('renders Australian conventions', () => {
      const html = render(
        templateId,
        { vehicle: { year: 2020, make: 'Toyota', model: 'HiLux', plate: '1ABC234' } },
        {
          currencyCode: 'AUD',
          distanceUnit: 'km',
          plateLabel: 'Rego',
          taxEnabled: true,
          taxRateBps: 1_000,
          taxLabel: 'GST',
        },
      )
      writePreview(`${templateId}-08-australia`, html)
      expect(html).toContain('Rego')
      expect(html).toContain('GST (10%)')
      expect(html).toContain('km')
    })

    it('renders notes, signature and photos together', () => {
      const html = render(templateId, {
        notes: 'Rear discs are close to the wear limit.\nWorth checking again in 3 months.',
        signatureSvgPath: 'M20 150 C 80 60, 160 60, 220 130 S 360 190, 440 90',
        signedName: 'J. Smith',
        photoDataUris: [PIXEL, PIXEL],
        includePhotos: true,
      })
      writePreview(`${templateId}-09-full`, html)

      expect(html).toContain('Rear discs are close to the wear limit.')
      expect(html).toContain('<path d="M20 150')
      expect(html).toContain('J. Smith')
      expect(html).toContain('<img src="data:image/png;base64,')
    })

    it('omits empty sections rather than leaving bare headings', () => {
      const html = render(templateId, {
        parts: [],
        workItems: [],
        labourHoursCenti: 0,
        customer: null,
        vehicle: null,
        mileage: null,
      })
      writePreview(`${templateId}-10-minimal`, html)

      expect(html).not.toContain('Work performed')
      expect(html).not.toContain('Bill to')
      // A total always renders, even at zero — an invoice without one is not an
      // invoice. Templates label it differently ("Total" / "TOTAL"), so assert
      // on the row and the amount rather than the wording.
      expect(html).toContain('class="grand"')
      expect(html).toContain('£0.00')
    })

    it('shows the free-tier footer only when requested', () => {
      expect(render(templateId, { showMadeWithFooter: false })).not.toContain('Made with')
      expect(render(templateId, { showMadeWithFooter: true })).toContain('Made with')
    })

    it('escapes user input so a stray bracket cannot break the document', () => {
      const html = render(
        templateId,
        {
          customer: { name: '<script>alert(1)</script>', phone: null, email: null },
          workItems: ['Replaced "offside" pads & discs'],
        },
        { name: 'Smith & Sons <Mechanics>' },
      )

      expect(html).not.toContain('<script>alert(1)</script>')
      expect(html).toContain('&lt;script&gt;')
      expect(html).toContain('Smith &amp; Sons &lt;Mechanics&gt;')
      expect(html).toContain('&quot;offside&quot;')
    })

    it('rejects non-data image URIs, which would render broken on a sent invoice', () => {
      const html = render(templateId, {
        photoDataUris: ['https://example.com/tracker.png'],
        includePhotos: true,
      })
      expect(html).not.toContain('https://example.com')
    })

    it('caps photo height so a portrait shot cannot overrun the page', () => {
      const css = render(templateId).split('</style>')[0]
      expect(css).toMatch(/\.photo img\s*\{[^}]*max-height/)
    })

    it('never pulls content outside the page margin box', () => {
      // A negative margin is the usual full-bleed trick on screen. In print it
      // does not bleed — the engine clips it, and a consumer printer could not
      // reach the paper edge anyway. Bold lost the last digit of its invoice
      // number to exactly this.
      const css = render(templateId).split('</style>')[0]
      expect(css).not.toMatch(/margin[^;:]*:\s*[^;]*-\d/)
    })

    it('never requests a webfont or any remote asset', () => {
      const html = render(templateId, {}, { taxEnabled: true, taxRateBps: 2_000 })
      expect(html).not.toMatch(/@import|fonts\.googleapis|<link/)
      expect(html).not.toMatch(/https?:\/\//)
    })

    it(`is visually distinct from the other templates (${templateName})`, () => {
      // Guards against a template being wired to the wrong renderer: the CSS of
      // each must differ, not just the name in the picker.
      const others = TEMPLATES.filter((t) => t.id !== templateId).map((t) => render(t.id))
      const mine = render(templateId)
      for (const other of others) {
        expect(mine).not.toBe(other)
      }
    })
  },
)

describe('payment details and tax registration', () => {
  const paying: InvoiceBusiness = {
    ...business,
    taxEnabled: true,
    taxRateBps: 2000,
    taxNumber: 'GB 123 4567 89',
    bankDetails: 'Smith Mobile Mechanics\nSort code 04-00-04\nAccount 12345678',
    paymentLink: 'paypal.me/smithmobile',
    paymentTerms: 'Payment due within 14 days.',
  }

  for (const template of TEMPLATES) {
    describe(template.name, () => {
      it('prints the account number in full', () => {
        // The reason this is asserted per template rather than once: a payment
        // block that a template forgets to render fails silently and invisibly,
        // and the first sign of it is a customer who never paid.
        const html = renderInvoiceHtml(
          buildInvoiceViewModel(job, paying, 'en-GB'),
          template.id,
        )

        expect(html).toContain('12345678')
        expect(html).toContain('04-00-04')
        expect(html).toContain('paypal.me/smithmobile')
        expect(html).toContain('Payment due within 14 days.')
      })

      it("shows the trader's own VAT number, without which it is not a valid VAT invoice", () => {
        const html = renderInvoiceHtml(
          buildInvoiceViewModel(job, paying, 'en-GB'),
          template.id,
        )
        expect(html).toContain('GB 123 4567 89')
      })

      it('omits the heading entirely when no payment details are set', () => {
        const html = renderInvoiceHtml(
          buildInvoiceViewModel(job, business, 'en-GB'),
          template.id,
        )
        expect(html).not.toContain('How to pay')
      })
    })
  }
})

describe('the payment heading is styled like every other section heading', () => {
  // classic names its section headings `block-label` while the shared blocks
  // use `label`. Getting it wrong does not fail anything — it just renders the
  // heading as ordinary body text, which is how it shipped the first time.
  const paying: InvoiceBusiness = { ...business, bankDetails: 'Account 12345678' }

  for (const template of TEMPLATES) {
    it(`${template.name} gives it a heading class the stylesheet defines`, () => {
      const html = renderInvoiceHtml(
        buildInvoiceViewModel(job, paying, 'en-GB'),
        template.id,
      )

      const heading = html.match(/<p class="([a-z-]+)">How to pay<\/p>/)
      expect(heading).not.toBeNull()
      expect(html).toContain(`.${heading![1]} {`)
    })
  }
})

describe('a discount is visible to the customer', () => {
  const discounted: InvoiceJobInput = { ...job, discountMinor: 2_000 }

  for (const template of TEMPLATES) {
    describe(template.name, () => {
      it('prints the discount, and prints it as a deduction', () => {
        // A discount the customer cannot see is a discount they will not
        // thank you for — and an invoice whose lines do not add up.
        const html = renderInvoiceHtml(
          buildInvoiceViewModel(discounted, business, 'en-GB'),
          template.id,
        )

        expect(html).toContain('Discount')
        expect(html).toContain('-£20.00')
      })

      it('shows no discount line when there is none', () => {
        const html = renderInvoiceHtml(
          buildInvoiceViewModel(job, business, 'en-GB'),
          template.id,
        )
        expect(html).not.toContain('Discount')
      })
    })
  }
})

describe('the due date reaches the customer', () => {
  const withDue: InvoiceJobInput = {
    ...job,
    // The stored value is the first instant after the due day, as finalise
    // writes it, so the printed date must be the 26th and not the 27th.
    dueAt: new Date('2026-08-27T00:00:00'),
  }

  for (const template of TEMPLATES) {
    describe(template.name, () => {
      it('prints the last day to pay, not the boundary after it', () => {
        // Off by one here tells the customer they have an extra day, which is
        // the difference between chasing them fairly and chasing them early.
        const html = renderInvoiceHtml(
          buildInvoiceViewModel(withDue, business, 'en-GB'),
          template.id,
        )
        expect(html).toContain('26 Aug 2026')
      })

      it('says nothing about a due date when there is none', () => {
        const html = renderInvoiceHtml(
          buildInvoiceViewModel(job, business, 'en-GB'),
          template.id,
        )
        expect(html.toLowerCase()).not.toContain('due')
      })
    })
  }
})
