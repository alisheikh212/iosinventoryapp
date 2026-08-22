import { Directory, File, Paths } from 'expo-file-system'
import * as Print from 'expo-print'
import * as Sharing from 'expo-sharing'
import { UserFacingError } from '@/errors'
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

export class PdfGenerationError extends UserFacingError {
  constructor(
    message: string,
    readonly cause?: unknown,
  ) {
    super(message)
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

/** Headroom for a text-only invoice, plus slack. Photos are added on top. */
const BASE_REQUIRED_BYTES = 3 * 1024 * 1024

/**
 * Space an invoice needs, in bytes.
 *
 * A flat allowance was wrong once photos existed: six of them arrive as ~1.6MB
 * of base64, which is held in the HTML and again in the PDF. Sizing from the
 * actual payload means a photo-heavy invoice is refused before it half-writes,
 * while a text-only one is not blocked on a phone that has plenty of room.
 */
export function requiredBytesFor(photoDataUris: string[]): number {
  const encoded = photoDataUris.reduce((total, uri) => total + uri.length, 0)
  return BASE_REQUIRED_BYTES + encoded * 2
}

/** Long enough to identify a customer, short enough to read in a share sheet. */
const MAX_NAME_CHARS = 30

/**
 * Reduces a name to something safe in a filename on any filesystem, in an
 * email attachment, and in a messaging app.
 *
 * Letters and digits survive, everything else becomes a single hyphen. The
 * Unicode classes matter: this audience includes O'Brien, Müller and Öztürk,
 * and an ASCII-only filter would turn their names into punctuation.
 */
function nameSegment(value: string): string {
  return value
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, MAX_NAME_CHARS)
    .replace(/-+$/, '')
}

/**
 * The filename the customer receives and the user later has to find again.
 *
 * `2026-08-22-Dave-Wilson-INV-0001.pdf`
 *
 * Date first so a folder of invoices sorts chronologically by name; customer
 * name next because that is what gets typed into a WhatsApp or Files search
 * months later; invoice number last so the file still ties back to the books.
 *
 * The invoice *number* is untouched by this — it stays sequential, because
 * that is what makes it a valid accounting reference (docs/DATA_MODEL.md).
 * This is the label on the envelope, not the reference on the document.
 */
export function pdfFileName(parts: {
  number: string
  issuedIso?: string | null
  customerName?: string | null
}): string {
  const segments = [
    parts.issuedIso?.trim() || null,
    parts.customerName ? nameSegment(parts.customerName) || null : null,
    nameSegment(parts.number) || null,
  ].filter((segment): segment is string => segment !== null && segment !== '')

  const stem = segments.join('-').replace(/-+/g, '-')
  return `${stem || 'invoice'}.pdf`
}

function assertSpaceAvailable(required: number): void {
  let available: number
  try {
    available = Paths.availableDiskSpace
  } catch {
    // If the space check itself is unavailable, continue — a failed write is
    // handled below, and that is better than blocking a user who could have
    // billed for their work.
    return
  }

  if (available < required) {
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
  assertSpaceAvailable(requiredBytesFor(vm.photoDataUris))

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

    const destination = new File(
      directory,
      pdfFileName({
        number: vm.number,
        issuedIso: vm.issuedIso,
        customerName: vm.customer?.name,
      }),
    )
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
