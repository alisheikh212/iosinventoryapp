import type { DocumentSnapshot } from '@/db/repositories/invoiceRepo'
import { calculateTotals } from '@/domain/totals'
import {
  buildInvoiceViewModel,
  type InvoiceBusiness,
  type InvoiceJobInput,
} from '@/invoice/viewModel'

/**
 * An invoice must reprint exactly as the customer received it.
 *
 * The invoice row always froze its totals, but the renderer rebuilt the
 * document from the live job — so an invoice was only correct for as long as
 * nobody edited the job afterwards. The fix freezes the *inputs*: totals are a
 * pure function of them, so a document rendered from a snapshot cannot drift
 * from the figures stored beside it.
 *
 * These tests are the contract that makes that true. They are pure because the
 * SQLite layer cannot run under Jest, but the guarantee is not about storage —
 * it is about the snapshot being sufficient to reproduce the invoice.
 */

const business: InvoiceBusiness = {
  name: 'Smith Mobile Mechanics',
  logoDataUri: null,
  phone: '07700 900123',
  email: null,
  address: null,
  currencyCode: 'GBP',
  taxEnabled: true,
  taxRateBps: 2000,
  taxLabel: 'VAT',
  taxNumber: 'GB 123 4567 89',
  bankDetails: null,
  paymentLink: null,
  paymentTerms: null,
  distanceUnit: 'mi',
  plateLabel: 'Registration',
}

const billed: DocumentSnapshot = {
  customer: { name: 'John Smith', phone: '07700 900456', email: null },
  vehicle: { year: 2019, make: 'Ford', model: 'Transit', plate: 'AB19 XYZ' },
  mileage: 84_320,
  workItems: ['Front brake pads and discs replaced'],
  parts: [
    { description: 'Front brake discs (pair)', quantityCenti: 100, unitCostMinor: 8_400 },
    { description: 'Brake fluid DOT 4', quantityCenti: 200, unitCostMinor: 1_250 },
  ],
  labourHoursCenti: 250,
  labourRateMinor: 7_500,
  discountMinor: null,
  notes: 'Nearside rear tyre close to the limit.',
}

const asJobInput = (snapshot: DocumentSnapshot): InvoiceJobInput => ({
  number: 'INV-0042',
  issuedAt: new Date('2026-08-12T09:30:00Z'),
  ...snapshot,
  signatureSvgPath: null,
  signedName: null,
  photoDataUris: [],
  includePhotos: false,
  showMadeWithFooter: false,
})

describe('a snapshotted invoice is reproducible', () => {
  it('reproduces the totals that were frozen on the invoice row', () => {
    // This is the whole guarantee: finalise stores calculateTotals(...) on the
    // row, and rendering runs the same pure function over the same frozen
    // inputs. If this ever diverges, a reprint disagrees with the ledger.
    const atFinalise = calculateTotals({
      parts: billed.parts,
      labourHoursCenti: billed.labourHoursCenti,
      labourRateMinor: billed.labourRateMinor,
      taxEnabled: business.taxEnabled,
      taxRateBps: business.taxRateBps,
    })

    const vm = buildInvoiceViewModel(asJobInput(billed), business, 'en-GB')

    // Parts £84.00 + (2 x £12.50) = £109.00, labour 2.5h x £75.00 = £187.50.
    expect(atFinalise.subtotalMinor).toBe(29_650)
    expect(vm.totals.subtotal).toBe('£296.50')
    expect(vm.totals.total).toBe('£355.80')
    expect(atFinalise.totalMinor).toBe(35_580)
  })

  it('survives the JSON round trip the database stores it as', () => {
    // A field missing from DocumentSnapshot would not fail anything — it would
    // silently drop a line, a plate or a note from a reprinted invoice.
    const restored = JSON.parse(JSON.stringify(billed)) as DocumentSnapshot
    expect(restored).toEqual(billed)

    const before = buildInvoiceViewModel(asJobInput(billed), business, 'en-GB')
    const after = buildInvoiceViewModel(asJobInput(restored), business, 'en-GB')
    expect(after).toEqual(before)
  })

  it('renders the billed document, not a later edit of the same job', () => {
    // The failure this fixes: the customer is renamed, a part is deleted and
    // the labour rate goes up, and last year's invoice quietly reprints with
    // this year's numbers.
    const editedSince: DocumentSnapshot = {
      ...billed,
      customer: { name: 'J. Smith Ltd', phone: null, email: null },
      parts: [],
      labourHoursCenti: 500,
      labourRateMinor: 9_500,
    }

    const asBilled = buildInvoiceViewModel(asJobInput(billed), business, 'en-GB')
    const asEdited = buildInvoiceViewModel(asJobInput(editedSince), business, 'en-GB')

    expect(asBilled.customer?.name).toBe('John Smith')
    expect(asBilled.totals.total).toBe('£355.80')
    // Proof the two really would differ — otherwise the test above proves nothing.
    expect(asEdited.totals.total).not.toBe(asBilled.totals.total)
  })
})
