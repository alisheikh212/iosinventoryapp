import { and, desc, eq, isNull } from 'drizzle-orm'
import { db } from '../client'
import { newId, nowIso } from '../ids'
import { vehicle, type Vehicle } from '../schema'

export type VehicleDraft = {
  customerId: string
  year?: number | null
  make?: string | null
  model?: string | null
  plate?: string | null
  notes?: string | null
}

export function listVehiclesForCustomer(customerId: string): Vehicle[] {
  return db
    .select()
    .from(vehicle)
    .where(and(eq(vehicle.customerId, customerId), isNull(vehicle.deletedAt)))
    .orderBy(desc(vehicle.updatedAt))
    .all()
}

export function getVehicle(id: string): Vehicle | null {
  return (
    db
      .select()
      .from(vehicle)
      .where(and(eq(vehicle.id, id), isNull(vehicle.deletedAt)))
      .limit(1)
      .all()[0] ?? null
  )
}

export function createVehicle(draft: VehicleDraft): Vehicle {
  const timestamp = nowIso()
  const row = {
    id: newId(),
    customerId: draft.customerId,
    year: draft.year ?? null,
    make: draft.make?.trim() || null,
    model: draft.model?.trim() || null,
    plate: normalisePlate(draft.plate),
    notes: draft.notes?.trim() || null,
    createdAt: timestamp,
    updatedAt: timestamp,
    deletedAt: null,
  }

  db.insert(vehicle).values(row).run()
  return row
}

export function updateVehicle(id: string, patch: Partial<VehicleDraft>): void {
  const next: Record<string, unknown> = { ...patch, updatedAt: nowIso() }
  if ('plate' in patch) next.plate = normalisePlate(patch.plate)

  db.update(vehicle).set(next).where(eq(vehicle.id, id)).run()
}

export function deleteVehicle(id: string): void {
  const timestamp = nowIso()
  db.update(vehicle)
    .set({ deletedAt: timestamp, updatedAt: timestamp })
    .where(eq(vehicle.id, id))
    .run()
}

/**
 * Plates are stored uppercase with surrounding whitespace removed, so "ab18
 * xyz" and "AB18 XYZ" are the same vehicle when searching. Internal spacing is
 * left alone — plate formatting differs by country and is not ours to reformat.
 */
export function normalisePlate(plate: string | null | undefined): string | null {
  const trimmed = plate?.trim().toUpperCase()
  return trimmed ? trimmed : null
}

/** Human-readable description used in lists and on the invoice. */
export function describeVehicle(v: Pick<Vehicle, 'year' | 'make' | 'model'>): string {
  return [v.year?.toString(), v.make, v.model].filter(Boolean).join(' ')
}
