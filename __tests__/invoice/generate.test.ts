import { A4, PAGE_MARGINS, pdfFileName } from '@/invoice/generate'

/**
 * The filename is what the customer sees in WhatsApp or their mail client, so
 * it has to be readable and safe on any filesystem — not a random identifier.
 */
describe('pdfFileName', () => {
  it('uses the invoice number', () => {
    expect(pdfFileName('INV-0042')).toBe('INV-0042.pdf')
  })

  it('replaces characters that are unsafe in a filename', () => {
    expect(pdfFileName('INV/0042')).toBe('INV-0042.pdf')
    expect(pdfFileName('INV 0042')).toBe('INV-0042.pdf')
    expect(pdfFileName('INV:0042*?')).toBe('INV-0042-.pdf')
  })

  it('collapses runs of replacement characters', () => {
    expect(pdfFileName('INV///0042')).toBe('INV-0042.pdf')
  })

  it('keeps dots and underscores, which are safe', () => {
    expect(pdfFileName('INV_2026.04')).toBe('INV_2026.04.pdf')
  })

  it('falls back rather than producing a nameless file', () => {
    expect(pdfFileName('')).toBe('invoice.pdf')
  })
})

/**
 * Page geometry, guarded because the defect it fixes is invisible in a browser.
 *
 * expo-print defaults to US Letter with no margins, and iOS ignores the `@page`
 * rule the templates declare. Every invoice the app produced was Letter-sized
 * with content running off all four edges — while the same HTML rendered in
 * headless Chrome looked perfect. Only a PDF pulled off the device showed it.
 */
describe('page geometry', () => {
  it('is A4, not the US Letter default', () => {
    expect(A4).toEqual({ width: 595, height: 842 })
  })

  it('leaves the margins the templates are designed around', () => {
    // 14mm vertical, 12mm horizontal — matching @page in src/invoice/html.ts.
    expect(PAGE_MARGINS).toEqual({ top: 40, bottom: 40, left: 34, right: 34 })
  })
})
