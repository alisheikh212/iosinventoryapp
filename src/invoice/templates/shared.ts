import { escapeHtml, escapedLines, safeDataUri } from '../html'
import type { InvoiceViewModel } from '../viewModel'

/**
 * Fragments shared by the templates.
 *
 * Templates differ in layout and weight, not in what an invoice contains. The
 * parts table, signature and photo page are the same document elements in every
 * one, so they live here — a fix to page-break behaviour or escaping applies to
 * all five rather than four of them.
 *
 * Each template supplies its own CSS for these class names.
 */

export function partsRows(vm: InvoiceViewModel): string {
  if (vm.parts.length === 0) return ''

  return `
  <h2 class="section">Parts</h2>
  <table>
    <thead>
      <tr>
        <th>Description</th>
        <th class="num col-narrow">Qty</th>
        <th class="num col-money">Unit</th>
        <th class="num col-money">Amount</th>
      </tr>
    </thead>
    <tbody>
      ${vm.parts
        .map(
          (part) => `<tr>
        <td>${escapeHtml(part.description)}</td>
        <td class="num">${escapeHtml(part.quantity)}</td>
        <td class="num">${escapeHtml(part.unitCost)}</td>
        <td class="num">${escapeHtml(part.total)}</td>
      </tr>`,
        )
        .join('\n      ')}
    </tbody>
  </table>`
}

export function labourRow(vm: InvoiceViewModel): string {
  if (!vm.labour) return ''
  return `
  <h2 class="section">Labour</h2>
  <table><tbody><tr>
    <td>${escapeHtml(vm.labour.hours)} hours at ${escapeHtml(vm.labour.rate)} per hour</td>
    <td class="num col-money">${escapeHtml(vm.labour.total)}</td>
  </tr></tbody></table>`
}

export function totalsBlock(vm: InvoiceViewModel, grandLabel = 'Total'): string {
  return `
  <section class="totals avoid-break">
    <table><tbody>
      ${
        vm.totals.discount
          ? `<tr><td>Discount</td><td class="num">${escapeHtml(vm.totals.discount)}</td></tr>`
          : ''
      }
      <tr><td>Subtotal</td><td class="num">${escapeHtml(vm.totals.subtotal)}</td></tr>
      ${
        vm.totals.tax
          ? `<tr>
        <td>${escapeHtml(vm.totals.tax.label)} (${escapeHtml(vm.totals.tax.rate)})</td>
        <td class="num">${escapeHtml(vm.totals.tax.amount)}</td>
      </tr>`
          : ''
      }
      <tr class="grand"><td>${escapeHtml(grandLabel)}</td><td class="num">${escapeHtml(vm.totals.total)}</td></tr>
    </tbody></table>
  </section>`
}

export function notesBlock(vm: InvoiceViewModel): string {
  if (!vm.notes) return ''
  return `
  <section class="notes avoid-break">
    <p class="label">Notes</p>
    <div>${escapedLines(vm.notes.split('\n'))}</div>
  </section>`
}

/**
 * How to pay.
 *
 * Placed by each template just above the signature, because it is the last
 * thing the customer needs and the first thing they look for. `avoid-break`
 * matters more here than anywhere else on the page: bank details split across
 * a page boundary are how a payment goes to a half-read account number.
 */
export function paymentBlock(vm: InvoiceViewModel): string {
  if (!vm.payment) return ''

  const { bankLines, link, terms } = vm.payment
  return `
  <section class="payment avoid-break">
    <p class="label">How to pay</p>
    ${bankLines.length > 0 ? `<div class="pay-lines">${escapedLines(bankLines)}</div>` : ''}
    ${link ? `<p class="pay-link">${escapeHtml(link)}</p>` : ''}
    ${terms ? `<p class="pay-terms">${escapeHtml(terms)}</p>` : ''}
  </section>`
}

export function signatureBlock(vm: InvoiceViewModel): string {
  if (!vm.signature) return ''

  return `
  <section class="signature-row avoid-break">
    <div class="signature-box">
      <div class="signature-ink">
        <svg viewBox="0 0 600 200" preserveAspectRatio="xMinYMax meet" xmlns="http://www.w3.org/2000/svg">
          <path d="${escapeHtml(vm.signature.svgPath)}" fill="none" stroke="#111827" stroke-width="4"
                stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </div>
      <p class="label" style="margin-top:1.5mm">
        Signed${vm.signature.name ? ` — ${escapeHtml(vm.signature.name)}` : ''}
      </p>
    </div>
  </section>`
}

/**
 * Photos go on their own page. Off unless the business opted in — a six-photo
 * invoice is megabytes and messaging apps mangle it (docs/PRD.md §5).
 */
export function photoSection(vm: InvoiceViewModel, heading = 'Photos'): string {
  const safe = vm.photoDataUris
    .map(safeDataUri)
    .filter((uri): uri is string => uri !== null)
  if (safe.length === 0) return ''

  return `
  <section class="page-break">
    <h2 class="section">${escapeHtml(heading)}</h2>
    <div class="photos">
      ${safe.map((uri) => `<div class="photo avoid-break"><img src="${uri}" alt=""></div>`).join('\n      ')}
    </div>
  </section>`
}

/** Free tier only — the single organic distribution channel (docs/PRD.md §2). */
export function footer(vm: InvoiceViewModel): string {
  return vm.showMadeWithFooter ? `<p class="footer">Made with GetBill</p>` : ''
}
