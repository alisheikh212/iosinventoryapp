import { Directory, File, Paths } from 'expo-file-system'
import * as Print from 'expo-print'
import * as Sharing from 'expo-sharing'
import { renderInvoiceHtml } from './templates'
import type { InvoiceViewModel } from './viewModel'

/**
 * HTML -> PDF -> native share sheet.
 *
 * Everything here works offline: the PDF is produced on-device and the network
 * is needed only when the user chooses to send it, which the OS share sheet
 * handles itself. Generating an invoice must never depend on connectivity
 * (docs/PRD.md §10).
 */

export class PdfGenerationError extends Error {
  constructor(
    message: string,
    readonly cause?: unknown,
  ) {
    super(message)
    this.name = 'PdfGenerationError'
  }
}

/**
 * Page geometry, in PostScript points (72 per inch).
 *
 * expo-print defaults to US Letter with no margins, and iOS's PDF pipeline
 * ignores the `@page` rule the templates declare — so without this every
 * invoice came out Letter-sized with the content running off all four edges:
 * the logo in the corner, the totals against the trim. Passing the geometry
 * natively also gives every page its margins, which a body padding could not
 * do for page two onward.
 *
 * These must stay in step with the `@page` block in src/invoice/html.ts, which
 * is what browser-based template checks render against.
 */
const MM_TO_PT = 72 / 25.4
export const A4 = { width: Math.round(210 * MM_TO_PT), height: Math.round(297 * MM_TO_PT) }
export const PAGE_MARGINS = {
  top: Math.round(14 * MM_TO_PT),
  bottom: Math.round(14 * MM_TO_PT),
  left: Math.round(12 * MM_TO_PT),
  right: Math.round(12 * MM_TO_PT),
}

/** Roughly 3 MB — enough headroom for a PDF with photos, plus slack. */
const REQUIRED_FREE_BYTES = 3 * 1024 * 1024

/**
 * Filesystem-safe name derived from the invoice number, so the file the
 * customer receives is "INV-0042.pdf" rather than a random identifier.
 */
export function pdfFileName(invoiceNumber: string): string {
  const safe = invoiceNumber.replace(/[^A-Za-z0-9._-]/g, '-').replace(/-+/g, '-')
  return `${safe || 'invoice'}.pdf`
}

function assertSpaceAvailable(): void {
  let available: number
  try {
    available = Paths.availableDiskSpace
  } catch {
    // If the space check itself is unavailable, continue — a failed write is
    // handled below, and that is better than blocking a user who could have
    // billed for their work.
    return
  }

  if (available < REQUIRED_FREE_BYTES) {
    throw new PdfGenerationError(
      'Your phone is nearly out of storage, so the invoice could not be saved. ' +
        'Free up some space and try again — the job is saved.',
    )
  }
}

/**
 * Generates the invoice PDF and returns its file URI.
 *
 * The PDF is always regenerable from the job record, so a failure here is
 * never data loss — the caller keeps the job and offers a retry.
 */
export async function generateInvoicePdf(
  vm: InvoiceViewModel,
  templateId: string,
): Promise<string> {
  assertSpaceAvailable()

  const html = renderInvoiceHtml(vm, templateId)

  let temporaryUri: string
  try {
    const result = await Print.printToFileAsync({
      html,
      base64: false,
      width: A4.width,
      height: A4.height,
      margins: PAGE_MARGINS,
    })
    temporaryUri = result.uri
  } catch (error) {
    throw new PdfGenerationError(
      'The invoice could not be created. Your job is saved — try again.',
      error,
    )
  }

  // printToFileAsync writes a randomly named file into the cache directory,
  // which the OS may clear and which would reach the customer with a
  // meaningless name. Move it somewhere stable and readable.
  try {
    const directory = new Directory(Paths.document, 'invoices')
    directory.create({ intermediates: true, idempotent: true })

    const destination = new File(directory, pdfFileName(vm.number))
    if (destination.exists) destination.delete()

    const source = new File(temporaryUri)
    await source.move(destination)

    return destination.uri
  } catch {
    // The PDF exists, just not where we wanted it. Returning the temporary URI
    // lets the user share it now rather than losing the work to a file move.
    return temporaryUri
  }
}

/** Opens the native share sheet. Resolves once dismissed; never throws to the UI. */
export async function shareInvoicePdf(fileUri: string): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) {
    throw new PdfGenerationError('Sharing is not available on this device.')
  }

  await Sharing.shareAsync(fileUri, {
    mimeType: 'application/pdf',
    UTI: 'com.adobe.pdf',
    dialogTitle: 'Send invoice',
  })
}
