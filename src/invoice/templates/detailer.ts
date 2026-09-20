import { BASE_PRINT_CSS, escapeHtml, escapedLines, safeDataUri } from '../html'
import type { InvoiceViewModel } from '../viewModel'
import {
  labourRow,
  notesBlock,
  paymentBlock,
  partsRows,
  signatureBlock,
  totalsBlock,
  footer,
} from './shared'

/**
 * "Detailer" — photo-forward, for trades where the result is visual.
 *
 * Detailing, dent repair and wheel refurbishment sell on before-and-after, so
 * here the photos are part of the invoice rather than an appendix: they sit
 * directly under the vehicle, on page one, at a size worth looking at.
 *
 * This is the one template that leads with the work rather than the numbers.
 */
export function renderDetailer(vm: InvoiceViewModel): string {
  const logo = safeDataUri(vm.business.logoDataUri)
  const photos = vm.photoDataUris
    .map(safeDataUri)
    .filter((uri): uri is string => uri !== null)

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
    gap: 12mm;
    padding-bottom: 4mm;
  }
  .logo { max-height: 20mm; max-width: 55mm; display: block; margin-bottom: 3mm; }
  .business-name { font-size: 17pt; font-weight: 700; margin: 0 0 2mm; }
  .muted { color: #4B5563; }
  .doc { text-align: right; white-space: nowrap; }
  .doc-title {
    font-size: 10pt;
    font-weight: 700;
    letter-spacing: 2pt;
    text-transform: uppercase;
    color: #6B7280;
    margin: 0 0 2mm;
  }
  .doc-number { font-size: 14pt; font-weight: 700; margin: 0; }
  .doc-date { color: #4B5563; margin: 1mm 0 0; }

  .label {
    font-size: 8pt;
    font-weight: 700;
    letter-spacing: 1.2pt;
    text-transform: uppercase;
    color: #6B7280;
    margin-bottom: 1.5mm;
  }

  /* Vehicle is the hero on this template — it is what the photos are of. */
  .vehicle-hero {
    background: #111827;
    color: #fff;
    padding: 5mm 6mm;
    margin: 4mm 0 5mm;
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 8mm;
  }
  .vehicle-hero .label { color: #9CA3AF; margin: 0 0 1mm; }
  .vehicle-name { font-size: 16pt; font-weight: 700; margin: 0; }
  .vehicle-facts { text-align: right; color: #D1D5DB; font-size: 9.5pt; white-space: nowrap; }
  .vehicle-facts strong { color: #fff; }

  .photos { display: flex; flex-wrap: wrap; gap: 3mm; margin: 0 0 6mm; }
  .photo { width: calc(50% - 1.5mm); }
  .photo img { width: 100%; display: block; border-radius: 1mm; }

  .parties { display: flex; gap: 10mm; margin-bottom: 5mm; }
  .parties > div { flex: 1; }
  .party-name { font-weight: 700; font-size: 12pt; }

  h2.section {
    font-size: 8pt;
    font-weight: 700;
    letter-spacing: 1.2pt;
    text-transform: uppercase;
    color: #6B7280;
    margin: 6mm 0 2mm;
  }
  ul.work { margin: 0; padding-left: 5mm; }
  ul.work li { margin-bottom: 1.2mm; }

  table { width: 100%; border-collapse: collapse; }
  th {
    text-align: left;
    font-size: 8pt;
    letter-spacing: 0.6pt;
    text-transform: uppercase;
    color: #6B7280;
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

  .notes { margin-top: 6mm; }
  .payment { margin-top: 6mm; }
  .payment .pay-lines { line-height: 1.5; }
  .payment .pay-link { margin: 1.5mm 0 0; word-break: break-all; }
  .payment .pay-terms { margin: 1.5mm 0 0; }
  .signature-row { margin-top: 9mm; }
  .signature-box { max-width: 80mm; }
  .signature-ink { height: 20mm; border-bottom: 0.75pt solid #9CA3AF; }
  .signature-ink svg { height: 100%; width: 100%; }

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
    <div class="doc">
      <p class="doc-title">Invoice</p>
      <p class="doc-number">${escapeHtml(vm.number)}</p>
      <p class="doc-date">${escapeHtml(vm.issuedDate)}</p>
      ${vm.dueDate ? `<p class="doc-date">Due ${escapeHtml(vm.dueDate)}</p>` : ''}
    </div>
  </header>

  ${vm.vehicle ? `
  <section class="vehicle-hero avoid-break">
    <div>
      <p class="label">Vehicle</p>
      <p class="vehicle-name">${escapeHtml(vm.vehicle.description)}</p>
    </div>
    <div class="vehicle-facts">
      ${vm.vehicle.plate ? `${escapeHtml(vm.vehicle.plateLabel)}: <strong>${escapeHtml(vm.vehicle.plate)}</strong><br>` : ''}
      ${vm.mileage ? `<strong>${escapeHtml(vm.mileage)}</strong>` : ''}
    </div>
  </section>` : ''}

  ${photos.length ? `
  <section class="photos">
    ${photos.map((uri) => `<div class="photo avoid-break"><img src="${uri}" alt=""></div>`).join('\n    ')}
  </section>` : ''}

  ${vm.customer ? `
  <section class="parties">
    <div>
      <p class="label">Bill to</p>
      <p class="party-name">${escapeHtml(vm.customer.name)}</p>
      <div class="muted">${escapedLines(vm.customer.contactLines)}</div>
    </div>
  </section>` : ''}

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
  ${footer(vm)}

</body>
</html>`
}
