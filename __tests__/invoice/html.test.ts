import { safeDataUri } from '@/invoice/html'

/**
 * The image gate on every template.
 *
 * It has to reject anything that would reach the network from a document the
 * customer already has, and it has to accept every image the app actually
 * produces. It failed the second half once: base64 read back from a file
 * arrives line-wrapped, an exact-match pattern rejected it, and invoices went
 * out with a "Photos" heading above an empty page.
 */
describe('safeDataUri', () => {
  const PAYLOAD = 'iVBORw0KGgoAAAANSUhEUg=='

  it('accepts the image types the app produces', () => {
    for (const type of ['png', 'jpeg', 'jpg', 'webp', 'svg+xml']) {
      expect(safeDataUri(`data:image/${type};base64,${PAYLOAD}`)).not.toBeNull()
    }
  })

  it('accepts line-wrapped base64, which is how a file read returns it', () => {
    const wrapped = `data:image/jpeg;base64,${'iVBORw0KGgoAAAANSUhEUg'}\n${'=='}`
    expect(safeDataUri(wrapped)).toBe(`data:image/jpeg;base64,${PAYLOAD}`)
  })

  it('tolerates a trailing newline', () => {
    expect(safeDataUri(`data:image/png;base64,${PAYLOAD}\n`)).toBe(
      `data:image/png;base64,${PAYLOAD}`,
    )
  })

  it('returns the payload with whitespace removed, ready to inline', () => {
    const result = safeDataUri(`data:image/jpeg;base64,iVBO Rw0K\tGgoA\r\nAAAN`)
    expect(result).toBe('data:image/jpeg;base64,iVBORw0KGgoAAAAN')
  })

  it('rejects anything that would reach the network', () => {
    expect(safeDataUri('https://example.com/tracker.png')).toBeNull()
    expect(safeDataUri('http://example.com/a.jpg')).toBeNull()
    expect(safeDataUri('//example.com/a.jpg')).toBeNull()
    expect(safeDataUri('file:///etc/passwd')).toBeNull()
  })

  it('rejects non-image and non-base64 data URIs', () => {
    expect(safeDataUri('data:text/html;base64,PHNjcmlwdD4=')).toBeNull()
    expect(safeDataUri('data:image/png,notbase64')).toBeNull()
    expect(safeDataUri('data:image/gif;base64,R0lGOD==')).toBeNull()
  })

  it('rejects a payload carrying characters outside the base64 alphabet', () => {
    expect(safeDataUri('data:image/png;base64,abc"onerror=alert(1)')).toBeNull()
    expect(safeDataUri('data:image/png;base64,<script>')).toBeNull()
  })

  it('rejects an empty payload rather than emitting a broken image', () => {
    expect(safeDataUri('data:image/png;base64,')).toBeNull()
    expect(safeDataUri('data:image/png;base64,   ')).toBeNull()
  })

  it('handles null', () => {
    expect(safeDataUri(null)).toBeNull()
  })
})
