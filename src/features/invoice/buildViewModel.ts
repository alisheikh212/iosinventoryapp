import { parseSnapshot } from '@/db/repositories/invoiceRepo'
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

  return buildInvoiceViewModel(
    {
      number: invoice.number,
      issuedAt: new Date(invoice.issuedAt),
      customer: detail.customer
        ? {
            name: detail.customer.name,
            phone: detail.customer.phone,
            email: detail.customer.email,
          }
        : null,
      vehicle: detail.vehicle
        ? {
            year: detail.vehicle.year,
            make: detail.vehicle.make,
            model: detail.vehicle.model,
            plate: detail.vehicle.plate,
          }
        : null,
      mileage: detail.job.mileage,
      workItems: detail.workItems.map((item) => item.description),
      parts: detail.parts.map((part) => ({
        description: part.description,
        quantityCenti: part.quantityCenti,
        unitCostMinor: part.unitCostMinor,
      })),
      labourHoursCenti: detail.job.labourHoursCenti,
      labourRateMinor: detail.job.labourRateMinor,
      notes: detail.job.notes,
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
