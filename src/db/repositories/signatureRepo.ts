import { eq } from 'drizzle-orm'
import { db } from '../client'
import { newId, nowIso } from '../ids'
import { signature, type Signature } from '../schema'

/**
 * One signature per job, stored as SVG path data.
 *
 * A path is a few kilobytes, stays crisp at any print size, and embeds straight
 * into the invoice HTML with no image encoding step — unlike a rasterised
 * signature, which would be either fuzzy on paper or large in the PDF.
 */

export function getSignature(jobId: string): Signature | null {
  return db.select().from(signature).where(eq(signature.jobId, jobId)).limit(1).all()[0] ?? null
}

export function saveSignature(jobId: string, svgPath: string, signedName: string | null): void {
  const existing = getSignature(jobId)
  const signedAt = nowIso()

  if (existing) {
    db.update(signature)
      .set({ svgPath, signedName, signedAt })
      .where(eq(signature.id, existing.id))
      .run()
    return
  }

  db.insert(signature).values({ id: newId(), jobId, svgPath, signedName, signedAt }).run()
}

export function clearSignature(jobId: string): void {
  db.delete(signature).where(eq(signature.jobId, jobId)).run()
}
