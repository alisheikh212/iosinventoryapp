import { BASE_PRINT_CSS, escapeHtml, escapedLines, safeDataUri } from '../html'
import type { InvoiceViewModel } from '../viewModel'
import {
  labourRow,
  notesBlock,
  paymentBlock,
  partsRows,
  photoSection,
  signatureBlock,
  totalsBlock,
  footer,
} from './shared'

/**
 * "Minimal" — quiet and confident. No rules, no fills, generous whitespace.
 *
 * Suits detailing and specialist work where the customer is paying for care.
 * The restraint is the point: nothing competes with the numbers.
 */
export function renderMinimal(vm: InvoiceViewModel): string {
  const logo = safeDataUri(vm.business.logoDataUri)

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${escapeHtml(vm.number)}</title>
<style>
${BASE_PRINT_CSS}

  body { font-size: 10pt; color: #1F2937; }

  .masthead { margin-bottom: 14mm; }
  .logo { max-height: 18mm; max-width: 50mm; display: block; margin-bottom: 5mm; }
  .business-name {
    font-size: 13pt;
    font-weight: 600;
    letter-spacing: 0.4pt;
    margin: 0 0 1.5mm;
  }
  .muted { color: #6B7280; }

  .meta {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    margin-bottom: 12mm;
  }
  .doc-title {
    font-size: 24pt;
    font-weight: 300;
    letter-spacing: -0.5pt;
    margin: 0;
    color: #111827;
  }
  .doc-meta { text-align: right; font-size: 9.5pt; color: #6B7280; white-space: nowrap; }

  .label {
    font-size: 8pt;
    letter-spacing: 1.2pt;
    text-transform: uppercase;
    color: #9CA3AF;
    margin-bottom: 2mm;
  }
  .parties { display: flex; gap: 14mm; margin-bottom: 12mm; }
  .parties > div { flex: 1; }
  .party-name { font-weight: 600; }

  h2.section {
    font-size: 8pt;
    letter-spacing: 1.2pt;
    text-transform: uppercase;
    color: #9CA3AF;
    margin: 10mm 0 3mm;
  }

  ul.work { margin: 0; padding-left: 4mm; list-style: none; }
  ul.work li { margin-bottom: 2mm; }
  ul.work li::before { content: '—'; color: #9CA3AF; margin-right: 3mm; }

  table { width: 100%; border-collapse: collapse; }
  th {
    text-align: left;
    font-size: 8pt;
    letter-spacing: 1pt;
    text-transform: uppercase;
    color: #9CA3AF;
    font-weight: 400;
    padding: 0 0 2mm;
  }
  td { padding: 2.4mm 0; vertical-align: top; }
  tbody tr + tr td { border-top: 0.4pt solid #F3F4F6; }
  .num { text-align: right; white-space: nowrap; }
  .col-narrow { width: 16mm; }
  .col-money { width: 26mm; }

  .totals { margin-top: 10mm; display: flex; justify-content: flex-end; }
  .totals table { width: 72mm; }
  .totals td { border: none; padding: 1.6mm 0; color: #6B7280; }
  .totals td.num { color: #1F2937; }
  .totals .grand td {
    border-top: 0.75pt solid #1F2937;
    padding-top: 3mm;
    font-size: 15pt;
    font-weight: 600;
    color: #111827;
  }

  .notes { margin-top: 12mm; }
  .payment { margin-top: 6mm; }
  .payment .pay-lines { line-height: 1.5; }
  .payment .pay-link { margin: 1.5mm 0 0; word-break: break-all; }
  .payment .pay-terms { margin: 1.5mm 0 0; }
  .signature-row { margin-top: 14mm; }
  .signature-box { max-width: 78mm; }
  .signature-ink { height: 20mm; border-bottom: 0.5pt solid #D1D5DB; }
  .signature-ink svg { height: 100%; width: 100%; }

  .photos { display: flex; flex-wrap: wrap; gap: 5mm; margin-top: 3mm; }
  .photo { width: calc(50% - 2.5mm); }
  .photo img { width: 100%; }

  .footer {
    margin-top: 16mm;
    text-align: center;
    font-size: 8pt;
    color: #9CA3AF;
  }
</style>
</head>
<body>

  <header class="masthead">
    ${logo ? `<img class="logo" src="${logo}" alt="">` : ''}
    <p class="business-name">${escapeHtml(vm.business.name)}</p>
    <div class="muted">
      ${escapedLines(vm.business.addressLines)}
      ${vm.business.addressLines.length && vm.business.contactLines.length ? '<br>' : ''}
      ${escapedLines(vm.business.contactLines)}
        ${vm.business.taxNumberLine ? `<br>${escapeHtml(vm.business.taxNumberLine)}` : ''}
    </div>
  </header>

  <div class="meta">
    <p class="doc-title">Invoice</p>
    <div class="doc-meta">
      ${escapeHtml(vm.number)}<br>${escapeHtml(vm.issuedDate)}${vm.dueDate ? `<br>Due ${escapeHtml(vm.dueDate)}` : ''}
    </div>
  </div>

  <section class="parties">
    ${vm.customer ? `
    <div>
      <p class="label">Billed to</p>
      <p class="party-name">${escapeHtml(vm.customer.name)}</p>
      <div class="muted">${escapedLines(vm.customer.contactLines)}</div>
    </div>` : ''}
    ${vm.vehicle ? `
    <div>
      <p class="label">Vehicle</p>
      <p class="party-name">${escapeHtml(vm.vehicle.description)}</p>
      <div class="muted">
        ${vm.vehicle.plate ? `${escapeHtml(vm.vehicle.plateLabel)} ${escapeHtml(vm.vehicle.plate)}` : ''}
        ${vm.vehicle.plate && vm.mileage ? '<br>' : ''}
        ${vm.mileage ? escapeHtml(vm.mileage) : ''}
      </div>
    </div>` : ''}
  </section>

  ${vm.workItems.length ? `
  <h2 class="section">Work performed</h2>
  <ul class="work">
    ${vm.workItems.map((item) => `<li>${escapeHtml(item)}</li>`).join('\n    ')}
  </ul>` : ''}

  ${partsRows(vm)}
  ${labourRow(vm)}
  ${totalsBlock(vm)}
  ${notesBlock(vm)}
  ${paymentBlock(vm)}
  ${signatureBlock(vm)}
  ${photoSection(vm)}
  ${footer(vm)}

</body>
</html>`
}
