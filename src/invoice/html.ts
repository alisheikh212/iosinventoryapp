/**
 * Shared helpers for invoice templates.
 *
 * Templates interpolate user-controlled strings — business names, customer
 * names, free-text work descriptions — into HTML that is then rendered by a
 * real web view. Everything user-supplied must go through `escapeHtml`, or a
 * stray `<` in a note silently breaks the layout of a financial document.
 */

const HTML_ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => HTML_ENTITIES[character])
}

/** Escapes and joins lines with `<br>`, for addresses and contact blocks. */
export function escapedLines(lines: string[]): string {
  return lines.map(escapeHtml).join('<br>')
}

/**
 * Only `data:` URIs are allowed for images. The renderer has no network access
 * by design — a remote URL would render as a broken image on an invoice that
 * has already been sent, and would leak that the invoice was opened.
 *
 * Whitespace inside the payload is stripped rather than rejected. Base64 from a
 * file read arrives line-wrapped, and an exact-match pattern silently threw
 * away every job photo: the invoice went out with a "Photos" heading and an
 * empty page under it. Dropping an image must never be the quiet outcome of a
 * formatting difference, so the payload is normalised and then validated.
 */
export function safeDataUri(uri: string | null): string | null {
  if (!uri) return null

  const match = /^(data:image\/(?:png|jpeg|jpg|webp|svg\+xml);base64,)([\s\S]*)$/.exec(uri.trim())
  if (!match) return null

  const payload = match[2].replace(/\s+/g, '')
  if (payload === '' || !/^[A-Za-z0-9+/]+={0,2}$/.test(payload)) return null

  return `${match[1]}${payload}`
}

/**
 * Print-oriented base styles shared by every template.
 *
 * Deliberately uses system fonts only: the renderer has no network access, so
 * a webfont would silently fall back and change the layout of a document the
 * customer has already received.
 */
export const BASE_PRINT_CSS = `
  @page {
    size: A4;
    margin: 14mm 12mm;
  }

  * { box-sizing: border-box; }

  html, body {
    margin: 0;
    padding: 0;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  body {
    font-family: -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif;
    font-size: 10.5pt;
    line-height: 1.45;
    color: #111827;
  }

  /* Keep a table row and its heading together across a page break. */
  tr, .avoid-break { page-break-inside: avoid; break-inside: avoid; }
  thead { display: table-header-group; }
  .page-break { page-break-before: always; break-before: page; }

  /*
   * @page margins apply only when printing. On screen — the template carousel —
   * the body would otherwise run edge to edge: no page margins, and anything
   * right-aligned (the invoice number, the totals column) sits hard against the
   * edge and gets shaved. Mirror the @page margins for screen only, so the
   * preview shows the same page the customer receives. Print is untouched.
   */
  @media screen {
    body { padding: 14mm 12mm; }
  }

  /*
   * Photos are held to a height ceiling here rather than per template. A phone
   * camera shoots portrait more often than not, and a half-width portrait image
   * with only a width set is taller than the page — it would be clipped on an
   * invoice the customer has already been sent. Templates set the width; the
   * ceiling is not theirs to forget.
   */
  .photo img { max-height: 90mm; object-fit: contain; }
`
