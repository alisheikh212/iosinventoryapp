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
 * "Compact" — fits a long job on one page.
 *
 * For workshop jobs with twenty line items, where a two-page invoice reads as
 * bureaucracy. Tighter leading, smaller margins, a single header strip.
 *
 * Type stays at 9pt and no lower: this still has to be readable on paper by
 * someone who left their glasses in the van.
 */
export function renderCompact(vm: InvoiceViewModel): string {
  const logo = safeDataUri(vm.business.logoDataUri)

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${escapeHtml(vm.number)}</title>
<style>
${BASE_PRINT_CSS}

  @page { size: A4; margin: 10mm 10mm; }
  body { font-size: 9pt; line-height: 1.35; }

  .strip {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8mm;
    padding-bottom: 2.5mm;
    border-bottom: 1.5pt solid #111827;
    margin-bottom: 3.5mm;
  }
  .identity { display: flex; align-items: center; gap: 4mm; }
  .logo { max-height: 12mm; max-width: 34mm; display: block; }
  .business-name { font-size: 13pt; font-weight: 700; margin: 0; }
  .contact { color: #4B5563; font-size: 8.5pt; }
  .doc { text-align: right; white-space: nowrap; font-size: 8.5pt; color: #4B5563; }
  .doc strong { display: block; font-size: 12pt; color: #111827; }

  .grid {
    display: flex;
    gap: 6mm;
    margin-bottom: 3.5mm;
    padding-bottom: 3mm;
    border-bottom: 0.5pt solid #D1D5DB;
  }
  .grid > div { flex: 1; }
  .label {
    font-size: 7.5pt;
    font-weight: 700;
    letter-spacing: 0.9pt;
    text-transform: uppercase;
    color: #6B7280;
    margin-bottom: 0.8mm;
  }
  .value { font-weight: 700; }
  .muted { color: #4B5563; }

  h2.section {
    font-size: 7.5pt;
    font-weight: 700;
    letter-spacing: 0.9pt;
    text-transform: uppercase;
    color: #6B7280;
    margin: 4mm 0 1.2mm;
  }
  ul.work { margin: 0; padding-left: 4.5mm; }
  ul.work li { margin-bottom: 0.6mm; }

  table { width: 100%; border-collapse: collapse; }
  th {
    text-align: left;
    font-size: 7.5pt;
    letter-spacing: 0.5pt;
    text-transform: uppercase;
    color: #6B7280;
    border-bottom: 0.75pt solid #9CA3AF;
    padding: 0 0 1mm;
  }
  td { padding: 1.3mm 0; border-bottom: 0.4pt solid #F3F4F6; vertical-align: top; }
  .num { text-align: right; white-space: nowrap; }
  .col-narrow { width: 14mm; }
  .col-money { width: 22mm; }

  .totals { margin-top: 3.5mm; display: flex; justify-content: flex-end; }
  .totals table { width: 66mm; }
  .totals td { border: none; padding: 0.9mm 0; }
  .totals .grand td {
    border-top: 1.5pt solid #111827;
    padding-top: 1.8mm;
    font-size: 12.5pt;
    font-weight: 700;
  }

  .notes { margin-top: 4mm; }
  .payment { margin-top: 6mm; }
  .payment .pay-lines { line-height: 1.5; }
  .payment .pay-link { margin: 1.5mm 0 0; word-break: break-all; }
  .payment .pay-terms { margin: 1.5mm 0 0; }
  .signature-row { margin-top: 6mm; }
  .signature-box { max-width: 66mm; }
  .signature-ink { height: 15mm; border-bottom: 0.5pt solid #9CA3AF; }
  .signature-ink svg { height: 100%; width: 100%; }

  .photos { display: flex; flex-wrap: wrap; gap: 3mm; margin-top: 2mm; }
  .photo { width: calc(50% - 1.5mm); }
  .photo img { width: 100%; border: 0.4pt solid #D1D5DB; }

  .footer {
    margin-top: 6mm;
    padding-top: 2mm;
    border-top: 0.4pt solid #D1D5DB;
    text-align: center;
    font-size: 8pt;
    color: #4B5563;
  }
</style>
</head>
<body>

  <header class="strip">
    <div class="identity">
      ${logo ? `<img class="logo" src="${logo}" alt="">` : ''}
      <div>
        <p class="business-name">${escapeHtml(vm.business.name)}</p>
        <div class="contact">${escapedLines(vm.business.contactLines)}</div>
        ${vm.business.taxNumberLine ? `<div class="contact">${escapeHtml(vm.business.taxNumberLine)}</div>` : ''}
      </div>
    </div>
    <div class="doc">
      <strong>${escapeHtml(vm.number)}</strong>
      ${escapeHtml(vm.issuedDate)}${vm.dueDate ? ` &middot; due ${escapeHtml(vm.dueDate)}` : ''}
    </div>
  </header>

  <section class="grid avoid-break">
    ${vm.customer ? `
    <div>
      <p class="label">Bill to</p>
      <p class="value">${escapeHtml(vm.customer.name)}</p>
      <div class="muted">${escapedLines(vm.customer.contactLines)}</div>
    </div>` : ''}
    ${vm.vehicle ? `
    <div>
      <p class="label">Vehicle</p>
      <p class="value">${escapeHtml(vm.vehicle.description)}</p>
      <div class="muted">
        ${vm.vehicle.plate ? `${escapeHtml(vm.vehicle.plateLabel)}: ${escapeHtml(vm.vehicle.plate)}` : ''}
        ${vm.vehicle.plate && vm.mileage ? ' · ' : ''}
        ${vm.mileage ? escapeHtml(vm.mileage) : ''}
      </div>
    </div>` : ''}
    ${vm.business.addressLines.length ? `
    <div>
      <p class="label">From</p>
      <div class="muted">${escapedLines(vm.business.addressLines)}</div>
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
