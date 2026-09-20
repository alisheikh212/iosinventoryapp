import { BASE_PRINT_CSS, escapeHtml, escapedLines, safeDataUri } from '../html'
import { footer } from './shared'
import type { InvoiceViewModel } from '../viewModel'

/**
 * "Classic" — the default template. A conventional trade invoice: strong
 * masthead, the vehicle given its own block because that is what makes this
 * document different from a generic invoice, and a totals panel that reads at
 * a glance.
 *
 * The template places strings. It performs no arithmetic and no formatting —
 * every value arrives pre-formatted from the view model, so a template change
 * can never become a billing error.
 */
export function renderClassic(vm: InvoiceViewModel): string {
  const logo = safeDataUri(vm.business.logoDataUri)

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${escapeHtml(vm.number)}</title>
<style>
${BASE_PRINT_CSS}

  .masthead {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 16mm;
    padding-bottom: 5mm;
    border-bottom: 2.5pt solid #111827;
  }
  .business-name {
    font-size: 19pt;
    font-weight: 700;
    letter-spacing: -0.3pt;
    margin: 0 0 2mm;
  }
  .logo { max-height: 22mm; max-width: 60mm; display: block; margin-bottom: 3mm; }
  .muted { color: #4B5563; }

  .doc-meta { text-align: right; white-space: nowrap; }
  .doc-title {
    font-size: 15pt;
    font-weight: 700;
    letter-spacing: 1.6pt;
    text-transform: uppercase;
    margin: 0 0 2mm;
  }
  .doc-meta dl { margin: 0; display: grid; grid-template-columns: auto auto; gap: 1mm 4mm; }
  .doc-meta dt { color: #4B5563; text-align: right; }
  .doc-meta dd { margin: 0; font-weight: 600; text-align: right; }

  .parties { display: flex; gap: 8mm; margin-top: 6mm; }
  .party { flex: 1; }
  .block-label {
    font-size: 8pt;
    font-weight: 700;
    letter-spacing: 1.1pt;
    text-transform: uppercase;
    color: #4B5563;
    margin-bottom: 1.5mm;
  }
  .party-name { font-weight: 700; font-size: 11.5pt; }

  /* The vehicle block is the reason this is not a generic invoice. */
  .vehicle {
    margin-top: 5mm;
    padding: 3.5mm 4mm;
    background: #F3F4F6;
    border-left: 3pt solid #111827;
  }
  .vehicle-grid { display: flex; gap: 10mm; flex-wrap: wrap; }
  .vehicle-desc { font-weight: 700; font-size: 12pt; }

  h2.section {
    font-size: 8pt;
    font-weight: 700;
    letter-spacing: 1.1pt;
    text-transform: uppercase;
    color: #4B5563;
    margin: 7mm 0 2mm;
  }

  ul.work { margin: 0; padding-left: 5mm; }
  ul.work li { margin-bottom: 1.2mm; }

  table { width: 100%; border-collapse: collapse; }
  th {
    text-align: left;
    font-size: 8pt;
    letter-spacing: 0.6pt;
    text-transform: uppercase;
    color: #4B5563;
    border-bottom: 1pt solid #D1D5DB;
    padding: 0 0 1.5mm;
  }
  td { padding: 2mm 0; border-bottom: 0.5pt solid #E5E7EB; vertical-align: top; }
  .num { text-align: right; white-space: nowrap; }
  .col-narrow { width: 18mm; }
  .col-money { width: 26mm; }

  .totals { margin-top: 6mm; display: flex; justify-content: flex-end; }
  .totals table { width: 78mm; }
  .totals td { border: none; padding: 1.2mm 0; }
  .totals .grand td {
    border-top: 2pt solid #111827;
    padding-top: 2.5mm;
    font-size: 14pt;
    font-weight: 700;
  }

  .notes { margin-top: 7mm; }
  .payment { margin-top: 6mm; }
  .payment .pay-lines { line-height: 1.5; }
  .payment .pay-link { margin: 1.5mm 0 0; word-break: break-all; }
  .payment .pay-terms { margin: 1.5mm 0 0; }
  .signature-row { margin-top: 10mm; display: flex; gap: 10mm; align-items: flex-end; }
  .signature-box { flex: 1; max-width: 80mm; }
  .signature-ink { height: 20mm; border-bottom: 0.75pt solid #9CA3AF; }
  .signature-ink svg { height: 100%; width: 100%; }

  .photos { display: flex; flex-wrap: wrap; gap: 4mm; margin-top: 3mm; }
  .photo { width: calc(50% - 2mm); }
  .photo img { width: 100%; border: 0.5pt solid #D1D5DB; }

  .footer {
    margin-top: 10mm;
    padding-top: 3mm;
    border-top: 0.5pt solid #D1D5DB;
    text-align: center;
    font-size: 8.5pt;
    color: #4B5563;
  }
</style>
</head>
<body>

  <header class="masthead">
    <div>
      ${logo ? `<img class="logo" src="${logo}" alt="">` : ''}
      <p class="business-name">${escapeHtml(vm.business.name)}</p>
      <div class="muted">
        ${escapedLines(vm.business.addressLines)}
        ${vm.business.addressLines.length && vm.business.contactLines.length ? '<br>' : ''}
        ${escapedLines(vm.business.contactLines)}
        ${vm.business.taxNumberLine ? `<br>${escapeHtml(vm.business.taxNumberLine)}` : ''}
      </div>
    </div>
    <div class="doc-meta">
      <p class="doc-title">Invoice</p>
      <dl>
        <dt>Invoice no.</dt><dd>${escapeHtml(vm.number)}</dd>
        <dt>Date</dt><dd>${escapeHtml(vm.issuedDate)}</dd>
        ${vm.dueDate ? `<dt>Payment due</dt><dd>${escapeHtml(vm.dueDate)}</dd>` : ''}
      </dl>
    </div>
  </header>

  ${vm.customer ? `
  <section class="parties">
    <div class="party">
      <p class="block-label">Bill to</p>
      <p class="party-name">${escapeHtml(vm.customer.name)}</p>
      <div class="muted">${escapedLines(vm.customer.contactLines)}</div>
    </div>
  </section>` : ''}

  ${vm.vehicle ? `
  <section class="vehicle avoid-break">
    <p class="block-label">Vehicle</p>
    <div class="vehicle-grid">
      <div class="vehicle-desc">${escapeHtml(vm.vehicle.description)}</div>
      ${vm.vehicle.plate ? `<div><span class="muted">${escapeHtml(vm.vehicle.plateLabel)}:</span> <strong>${escapeHtml(vm.vehicle.plate)}</strong></div>` : ''}
      ${vm.mileage ? `<div><span class="muted">Mileage:</span> <strong>${escapeHtml(vm.mileage)}</strong></div>` : ''}
    </div>
  </section>` : ''}

  ${vm.workItems.length ? `
  <h2 class="section">Work performed</h2>
  <ul class="work">
    ${vm.workItems.map((item) => `<li>${escapeHtml(item)}</li>`).join('\n    ')}
  </ul>` : ''}

  ${vm.parts.length ? `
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
      ${vm.parts.map((part) => `<tr>
        <td>${escapeHtml(part.description)}</td>
        <td class="num">${escapeHtml(part.quantity)}</td>
        <td class="num">${escapeHtml(part.unitCost)}</td>
        <td class="num">${escapeHtml(part.total)}</td>
      </tr>`).join('\n      ')}
    </tbody>
  </table>` : ''}

  ${vm.labour ? `
  <h2 class="section">Labour</h2>
  <table>
    <tbody>
      <tr>
        <td>${escapeHtml(vm.labour.hours)} hours at ${escapeHtml(vm.labour.rate)} per hour</td>
        <td class="num col-money">${escapeHtml(vm.labour.total)}</td>
      </tr>
    </tbody>
  </table>` : ''}

  <section class="totals avoid-break">
    <table>
      <tbody>
        ${
        vm.totals.discount
          ? `<tr><td>Discount</td><td class="num">${escapeHtml(vm.totals.discount)}</td></tr>`
          : ''
      }
      <tr><td>Subtotal</td><td class="num">${escapeHtml(vm.totals.subtotal)}</td></tr>
        ${vm.totals.tax ? `<tr>
          <td>${escapeHtml(vm.totals.tax.label)} (${escapeHtml(vm.totals.tax.rate)})</td>
          <td class="num">${escapeHtml(vm.totals.tax.amount)}</td>
        </tr>` : ''}
        <tr class="grand"><td>Total</td><td class="num">${escapeHtml(vm.totals.total)}</td></tr>
      </tbody>
    </table>
  </section>

  ${vm.notes ? `
  <section class="notes avoid-break">
    <p class="block-label">Notes</p>
    <div>${escapedLines(vm.notes.split('\n'))}</div>
  </section>` : ''}

  ${vm.payment ? `
  <section class="payment avoid-break">
    <p class="block-label">How to pay</p>
    ${vm.payment.bankLines.length ? `<div class="pay-lines">${escapedLines(vm.payment.bankLines)}</div>` : ''}
    ${vm.payment.link ? `<p class="pay-link">${escapeHtml(vm.payment.link)}</p>` : ''}
    ${vm.payment.terms ? `<p class="pay-terms">${escapeHtml(vm.payment.terms)}</p>` : ''}
  </section>` : ''}

  ${vm.signature ? `
  <section class="signature-row avoid-break">
    <div class="signature-box">
      <div class="signature-ink">
        <svg viewBox="0 0 600 200" preserveAspectRatio="xMinYMax meet" xmlns="http://www.w3.org/2000/svg">
          <path d="${escapeHtml(vm.signature.svgPath)}" fill="none" stroke="#111827" stroke-width="4"
                stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </div>
      <p class="block-label" style="margin-top:1.5mm">
        Signed${vm.signature.name ? ` — ${escapeHtml(vm.signature.name)}` : ''}
      </p>
    </div>
  </section>` : ''}

  ${vm.photoDataUris.length ? `
  <section class="page-break">
    <h2 class="section">Photos</h2>
    <div class="photos">
      ${vm.photoDataUris
        .map(safeDataUri)
        .filter((uri): uri is string => uri !== null)
        .map((uri) => `<div class="photo avoid-break"><img src="${uri}" alt=""></div>`)
        .join('\n      ')}
    </div>
  </section>` : ''}

  ${footer(vm)}

</body>
</html>`
}
