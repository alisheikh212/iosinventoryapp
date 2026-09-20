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
 * "Bold" — for someone who wants the invoice to look substantial.
 *
 * Inverted masthead, oversized total, heavy rules. Reads as a serious operation
 * rather than a note. Same information as Classic, louder.
 */
export function renderBold(vm: InvoiceViewModel): string {
  const logo = safeDataUri(vm.business.logoDataUri)

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${escapeHtml(vm.number)}</title>
<style>
${BASE_PRINT_CSS}

  /*
   * The masthead stays inside the @page margin box. A full-bleed band (pulled
   * out with negative margins) gets clipped by the print engine rather than
   * printed to the paper edge, which cost the invoice number its last digit.
   * Consumer printers cannot bleed either — this has to survive being printed.
   */
  .masthead {
    background: #111827;
    color: #fff;
    padding: 7mm 8mm;
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 10mm;
    margin: 0 0 6mm;
  }
  .logo { max-height: 20mm; max-width: 52mm; display: block; margin-bottom: 3mm; }
  .business-name {
    font-size: 22pt;
    font-weight: 800;
    letter-spacing: -0.5pt;
    margin: 0 0 2mm;
    line-height: 1.1;
  }
  .masthead .contact { color: #D1D5DB; font-size: 9.5pt; }
  .doc { text-align: right; white-space: nowrap; }
  .doc-title {
    font-size: 11pt;
    font-weight: 800;
    letter-spacing: 3pt;
    text-transform: uppercase;
    color: #9CA3AF;
    margin: 0 0 3mm;
  }
  .doc-number { font-size: 17pt; font-weight: 800; margin: 0; }
  .doc-date { color: #D1D5DB; font-size: 9.5pt; margin: 1mm 0 0; }

  .label {
    font-size: 8pt;
    font-weight: 800;
    letter-spacing: 1.4pt;
    text-transform: uppercase;
    color: #6B7280;
    margin-bottom: 1.5mm;
  }
  .strong-name { font-weight: 800; font-size: 13pt; }
  .muted { color: #4B5563; }

  .band {
    display: flex;
    gap: 8mm;
    padding: 4mm 0;
    border-top: 1.5pt solid #111827;
    border-bottom: 1.5pt solid #111827;
    margin-bottom: 6mm;
  }
  .band > div { flex: 1; }

  h2.section {
    font-size: 8pt;
    font-weight: 800;
    letter-spacing: 1.4pt;
    text-transform: uppercase;
    color: #6B7280;
    margin: 6mm 0 2mm;
  }
  ul.work { margin: 0; padding-left: 5mm; }
  ul.work li { margin-bottom: 1.2mm; font-weight: 500; }

  table { width: 100%; border-collapse: collapse; }
  th {
    text-align: left;
    font-size: 8pt;
    letter-spacing: 0.8pt;
    text-transform: uppercase;
    color: #fff;
    background: #111827;
    padding: 1.8mm 2mm;
  }
  td { padding: 2.2mm 2mm; border-bottom: 0.5pt solid #E5E7EB; vertical-align: top; }
  .num { text-align: right; white-space: nowrap; }
  .col-narrow { width: 18mm; }
  .col-money { width: 26mm; }

  .totals { margin-top: 6mm; display: flex; justify-content: flex-end; }
  .totals table { width: 82mm; }
  .totals td { border: none; padding: 1.4mm 2mm; }
  .totals .grand td {
    background: #111827;
    color: #fff;
    font-size: 16pt;
    font-weight: 800;
    padding: 3mm 2mm;
  }

  .notes { margin-top: 7mm; }
  .payment { margin-top: 6mm; }
  .payment .pay-lines { line-height: 1.5; }
  .payment .pay-link { margin: 1.5mm 0 0; word-break: break-all; }
  .payment .pay-terms { margin: 1.5mm 0 0; }
  .signature-row { margin-top: 10mm; display: flex; gap: 10mm; }
  .signature-box { flex: 1; max-width: 80mm; }
  .signature-ink { height: 20mm; border-bottom: 1.2pt solid #111827; }
  .signature-ink svg { height: 100%; width: 100%; }

  .photos { display: flex; flex-wrap: wrap; gap: 4mm; margin-top: 3mm; }
  .photo { width: calc(50% - 2mm); }
  .photo img { width: 100%; border: 1pt solid #111827; }

  .footer {
    margin-top: 10mm;
    padding-top: 3mm;
    border-top: 1.5pt solid #111827;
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
      <div class="contact">
        ${escapedLines(vm.business.addressLines)}
        ${vm.business.addressLines.length && vm.business.contactLines.length ? '<br>' : ''}
        ${escapedLines(vm.business.contactLines)}
        ${vm.business.taxNumberLine ? `<br>${escapeHtml(vm.business.taxNumberLine)}` : ''}
      </div>
    </div>
    <div class="doc">
      <p class="doc-title">Invoice</p>
      <p class="doc-number">${escapeHtml(vm.number)}</p>
      <p class="doc-date">${escapeHtml(vm.issuedDate)}</p>
      ${vm.dueDate ? `<p class="doc-date">Due ${escapeHtml(vm.dueDate)}</p>` : ''}
    </div>
  </header>

  <section class="band avoid-break">
    ${vm.customer ? `
    <div>
      <p class="label">Bill to</p>
      <p class="strong-name">${escapeHtml(vm.customer.name)}</p>
      <div class="muted">${escapedLines(vm.customer.contactLines)}</div>
    </div>` : ''}
    ${vm.vehicle ? `
    <div>
      <p class="label">Vehicle</p>
      <p class="strong-name">${escapeHtml(vm.vehicle.description)}</p>
      <div class="muted">
        ${vm.vehicle.plate ? `${escapeHtml(vm.vehicle.plateLabel)}: <strong>${escapeHtml(vm.vehicle.plate)}</strong>` : ''}
        ${vm.vehicle.plate && vm.mileage ? ' · ' : ''}
        ${vm.mileage ? `${escapeHtml(vm.mileage)}` : ''}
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
  ${totalsBlock(vm, 'TOTAL')}
  ${notesBlock(vm)}
  ${paymentBlock(vm)}
  ${signatureBlock(vm)}
  ${photoSection(vm)}
  ${footer(vm)}

</body>
</html>`
}
