import { A4, PAGE_MARGINS, pdfFileName, requiredBytesFor } from '@/invoice/generate'

/**
 * The filename is what the customer sees in WhatsApp or their mail client, so
 * it has to be readable and safe on any filesystem — not a random identifier.
 */
describe('pdfFileName', () => {
  const base = { number: 'INV-0042', issuedIso: '2026-08-22', customerName: 'Dave Wilson' }

  it('leads with the date, then the customer, then the number', () => {
    expect(pdfFileName(base)).toBe('2026-08-22-Dave-Wilson-INV-0042.pdf')
  })

  it('sorts chronologically by name, which is why the date leads', () => {
    const names = [
      pdfFileName({ ...base, issuedIso: '2026-12-01', number: 'INV-0100' }),
      pdfFileName({ ...base, issuedIso: '2026-02-09', number: 'INV-0003' }),
      pdfFileName({ ...base, issuedIso: '2026-08-22' }),
    ]
    expect([...names].sort()).toEqual([
      '2026-02-09-Dave-Wilson-INV-0003.pdf',
      '2026-08-22-Dave-Wilson-INV-0042.pdf',
      '2026-12-01-Dave-Wilson-INV-0100.pdf',
    ])
  })

  it('keeps non-English names readable rather than reducing them to punctuation', () => {
    expect(pdfFileName({ ...base, customerName: 'Müller' })).toContain('Müller')
    expect(pdfFileName({ ...base, customerName: 'Öztürk' })).toContain('Öztürk')
    expect(pdfFileName({ ...base, customerName: "O'Brien" })).toContain('O-Brien')
    expect(pdfFileName({ ...base, customerName: 'José Martínez' })).toContain('José-Martínez')
  })

  it('strips characters that are unsafe in a filename', () => {
    const name = pdfFileName({ ...base, customerName: 'A/B:C*D?"<>|E' })
    expect(name).not.toMatch(/[/\\:*?"<>|]/)
    expect(name.endsWith('.pdf')).toBe(true)
  })

  it('collapses runs of separators rather than leaving gaps', () => {
    expect(pdfFileName({ ...base, customerName: 'Dave   ---   Wilson' })).toBe(
      '2026-08-22-Dave-Wilson-INV-0042.pdf',
    )
  })

  it('truncates a very long customer name without losing the invoice number', () => {
    const long = 'Bartholomew Fitzwilliam Montgomery Featherstonehaugh the Third'
    const name = pdfFileName({ ...base, customerName: long })
    expect(name).toContain('INV-0042')
    expect(name.length).toBeLessThan(70)
    expect(name).not.toContain('--')
  })

  it('omits the customer when a job has none, rather than leaving a gap', () => {
    expect(pdfFileName({ ...base, customerName: null })).toBe('2026-08-22-INV-0042.pdf')
    expect(pdfFileName({ ...base, customerName: '   ' })).toBe('2026-08-22-INV-0042.pdf')
  })

  it('omits a name that survives sanitising as nothing at all', () => {
    expect(pdfFileName({ ...base, customerName: '???' })).toBe('2026-08-22-INV-0042.pdf')
  })

  it('still produces a usable name with only an invoice number', () => {
    expect(pdfFileName({ number: 'INV-0042' })).toBe('INV-0042.pdf')
  })

  it('falls back rather than producing a nameless file', () => {
    expect(pdfFileName({ number: '' })).toBe('invoice.pdf')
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

/**
 * The space check has to scale with the payload. A flat allowance was fine for
 * a text invoice and wrong for one carrying six photos, which arrive as roughly
 * 1.6MB of base64 held in the HTML and again in the PDF.
 */
describe('requiredBytesFor', () => {
  const BASE = 3 * 1024 * 1024

  it('asks for the base allowance when there are no photos', () => {
    expect(requiredBytesFor([])).toBe(BASE)
  })

  it('grows with the encoded size of the photos', () => {
    const photo = 'data:image/jpeg;base64,' + 'a'.repeat(200_000)
    expect(requiredBytesFor([photo])).toBeGreaterThan(requiredBytesFor([]))
    expect(requiredBytesFor([photo, photo])).toBeGreaterThan(requiredBytesFor([photo]))
  })

  it('reserves more than the photos themselves occupy, since they are held twice', () => {
    const photo = 'x'.repeat(100_000)
    expect(requiredBytesFor([photo])).toBeGreaterThanOrEqual(BASE + 200_000)
  })
})
