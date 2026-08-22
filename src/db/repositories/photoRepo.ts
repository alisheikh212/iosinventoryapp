import { asc, eq, max } from 'drizzle-orm'
import { db } from '../client'
import { newId, nowIso } from '../ids'
import { photo, type Photo } from '../schema'

/**
 * Photos are stored as files, with only the URI in the database.
 *
 * A downscaled job photo is around 200KB. Six of them per job, held as base64
 * in SQLite, would be megabytes of database per week and would make every query
 * that touches a job slower. The file is read and encoded only at the moment
 * the PDF is built.
 */

export type PhotoKind = 'before' | 'after' | 'other'

export function listPhotos(jobId: string): Photo[] {
  return db
    .select()
    .from(photo)
    .where(eq(photo.jobId, jobId))
    .orderBy(asc(photo.sortOrder))
    .all()
}

export function addPhoto(jobId: string, uri: string, kind: PhotoKind): Photo {
  const highest =
    db.select({ value: max(photo.sortOrder) }).from(photo).where(eq(photo.jobId, jobId)).all()[0]
      ?.value ?? -1

  const row: Photo = {
    id: newId(),
    jobId,
    uri,
    kind,
    sortOrder: highest + 1,
    createdAt: nowIso(),
  }
  db.insert(photo).values(row).run()
  return row
}

export function setPhotoKind(id: string, kind: PhotoKind): void {
  db.update(photo).set({ kind }).where(eq(photo.id, id)).run()
}

export function removePhoto(id: string): void {
  db.delete(photo).where(eq(photo.id, id)).run()
}

/**
 * Moves a photo one place earlier or later by swapping sort orders with its
 * neighbour. Reordering matters because before/after only reads correctly in
 * order — an "after" shot above its "before" tells the wrong story.
 */
export function movePhoto(jobId: string, id: string, direction: -1 | 1): void {
  const ordered = listPhotos(jobId)
  const index = ordered.findIndex((row) => row.id === id)
  const target = index + direction
  if (index === -1 || target < 0 || target >= ordered.length) return

  const current = ordered[index]
  const neighbour = ordered[target]

  db.update(photo).set({ sortOrder: neighbour.sortOrder }).where(eq(photo.id, current.id)).run()
  db.update(photo).set({ sortOrder: current.sortOrder }).where(eq(photo.id, neighbour.id)).run()
}

/** Used when a job is deleted, so orphaned files can be cleaned up by the caller. */
export function listPhotoUris(jobId: string): string[] {
  return db
    .select({ uri: photo.uri })
    .from(photo)
    .where(eq(photo.jobId, jobId))
    .all()
    .map((row) => row.uri)
}
