import type { Business } from '@/db/schema'
import { regionFor } from '@/region/regions'
import { buildInvoiceViewModel, type InvoiceViewModel } from '@/invoice/viewModel'

/**
 * A representative invoice, used to preview designs in Settings.
 *
 * The business half is the user's **own** — their name, logo, address, tax
 * settings, currency and payment details. Only the customer and the work are
 * invented, and they have to be: Settings can be opened before a single job
 * exists, and a design chosen against an empty page is a design chosen blind.
 *
 * docs/PRD.md §5 says nobody picks a design from a thumbnail of someone else's
 * dummy data. That is about branding, and it is honoured here — what the user
 * is judging is how *their* letterhead, logo and totals sit on the page. The
 * invoice screen still previews the real thing before anything is sent.
 *
 * The sample job is deliberately awkward rather than tidy: a two-line address,
 * a long part description and several work items, because a design that only
 * looks good on a one-line job is a design that will embarrass someone later.
 */
export function sampleInvoiceViewModel(business: Business): InvoiceViewModel {
  const region = regionFor(business.regionCode)

  return buildInvoiceViewModel(
    {
      number: `${business.invoicePrefix}${String(business.nextInvoiceNumber).padStart(4, '0')}`,
      issuedAt: new Date(),
      customer: { name: 'Sample Customer', phone: null, email: null },
      vehicle: { year: 2019, make: 'Ford', model: 'Transit Custom', plate: 'AB19 XYZ' },
      mileage: 84_320,
      workItems: [
        'Front brake pads and discs replaced',
        'Brake fluid flushed and bled',
        'Road test and torque check',
      ],
      parts: [
        {
          description: 'Front brake discs (pair), vented',
          quantityCenti: 100,
          unitCostMinor: 8_400,
        },
        { description: 'Front brake pad set', quantityCenti: 100, unitCostMinor: 3_600 },
        { description: 'Brake fluid DOT 4, 1L', quantityCenti: 200, unitCostMinor: 1_250 },
      ],
      labourHoursCenti: 250,
      labourRateMinor: business.defaultLabourRateMinor || 6_500,
      notes: 'Discs were below the minimum thickness. Nearside rear tyre is close to the limit.',
      signatureSvgPath: null,
      signedName: null,
      photoDataUris: [],
      includePhotos: false,
      showMadeWithFooter: true,
    },
    {
      name: business.name,
      logoDataUri: business.logoUri,
      phone: business.phone,
      email: business.email,
      address: business.address,
      currencyCode: business.currencyCode,
      taxEnabled: business.taxEnabled,
      taxRateBps: business.taxRateBps,
      taxLabel: business.taxLabel,
      taxNumber: business.taxNumber,
      bankDetails: business.paymentBankDetails,
      paymentLink: business.paymentLink,
      paymentTerms: business.paymentTerms,
      distanceUnit: business.distanceUnit,
      plateLabel: region.plateLabel,
    },
  )
}
