import { randomUUID } from 'expo-crypto'

/**
 * Client-generated UUIDs rather than autoincrement integers, so records created
 * offline on different devices cannot collide when P1 sync arrives
 * (docs/DATA_MODEL.md, cross-cutting rule 6).
 */
export function newId(): string {
  return randomUUID()
}

/** ISO-8601 UTC, the storage format for every timestamp column. */
export function nowIso(): string {
  return new Date().toISOString()
}
