import {
  documentSnapshotOf,
  parseDocumentSnapshot,
  parseSnapshot,
} from '@/db/repositories/invoiceRepo'
import { listPhotos } from '@/db/repositories/photoRepo'
import { getSignature } from '@/db/repositories/signatureRepo'
import { readPhotosAsDataUris } from '@/media/photos'
import type { JobWithRelations } from '@/db/repositories/jobRepo'
import type { Business, Invoice } from '@/db/schema'
import { regionFor } from '@/region/regions'
import type { InvoiceViewModel } from '@/invoice/viewModel'
import { buildInvoiceViewModel } from '@/invoice/viewModel'

/**
 * Bridges the database rows to the pure view model.
 *
 * Reads the frozen snapshot on the invoice rather than the live business row,
 * so an issued invoice always renders exactly as the customer received it even
 * after the user changes their address or tax rate.
 *
 * The logo is the one deliberate exception: it comes from the live business row
 * rather than the snapshot, because a data URI is up to ~400KB and snapshotting
 * it onto every invoice would add hundreds of megabytes a year to a local-first
 * database. The PDF that was actually sent is kept on the invoice, so the
 * document the customer received is preserved regardless.
 */
export function viewModelForInvoice(
  detail: JobWithRelations,
  invoice: Invoice,
  business: Business,
  options: { showMadeWithFooter: boolean; logoDataUri?: string | null },
): InvoiceViewModel {
  const snapshot = parseSnapshot(invoice.businessSnapshotJson)
  const region = regionFor(snapshot.regionCode)
  const signature = getSignature(detail.job.id)

  // The billed document, not the current one. Invoices issued before documents
  // were snapshotted have none, and fall back to the live job — the old
  // behaviour, which is the best that can be done for a record that was never
  // captured. Everything issued from now on reprints exactly as it was sent.
  const billed = parseDocumentSnapshot(invoice.documentSnapshotJson) ?? documentSnapshotOf(detail)

  return buildInvoiceViewModel(
    {
      number: invoice.number,
      issuedAt: new Date(invoice.issuedAt),
      dueAt: invoice.dueAt ? new Date(invoice.dueAt) : null,
      customer: billed.customer,
      vehicle: billed.vehicle,
      mileage: billed.mileage,
      workItems: billed.workItems,
      parts: billed.parts,
      labourHoursCenti: billed.labourHoursCenti,
      labourRateMinor: billed.labourRateMinor,
      notes: billed.notes,
      signatureSvgPath: signature?.svgPath ?? null,
      signedName: signature?.signedName ?? null,
      // Files are read and base64-encoded only here, at the moment the document
      // is built — the renderer has no filesystem access, and holding photos as
      // data URIs anywhere else would bloat both the database and every screen
      // that loads a job. Skipped entirely when the setting is off, so an
      // invoice that will not show photos never pays to encode them.
      photoDataUris: business.includePhotosOnInvoice
        ? readPhotosAsDataUris(listPhotos(detail.job.id).map((photo) => photo.uri))
        : [],
      includePhotos: business.includePhotosOnInvoice,
      showMadeWithFooter: options.showMadeWithFooter,
    },
    {
      name: snapshot.name,
      logoDataUri: options.logoDataUri ?? business.logoUri,
      phone: snapshot.phone,
      email: snapshot.email,
      address: snapshot.address,
      currencyCode: invoice.currencyCode,
      taxEnabled: invoice.taxRateBps > 0,
      taxRateBps: invoice.taxRateBps,
      taxLabel: invoice.taxLabel,
      taxNumber: snapshot.taxNumber,
      bankDetails: snapshot.paymentBankDetails,
      paymentLink: snapshot.paymentLink,
      paymentTerms: snapshot.paymentTerms,
      distanceUnit: snapshot.distanceUnit,
      plateLabel: region.plateLabel,
    },
  )
}
