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

/**
 * A vehicle for a list row: what it is, and its plate, kept apart.
 *
 * Returned as two fields rather than one joined string so the renderer can
 * shrink the model and never the plate — see `VehicleLine`.
 *
 * The plate earns its place because a mechanic frequently cannot put a name to
 * a customer but knows the car on sight — "the blue Transit" is how the job is
 * remembered, not "Marek Nowak". The year is dropped, unlike
 * `describeVehicle`, because a list row has no width to spare and the year is
 * the least identifying part.
 *
 * Returns null rather than an empty string so a caller can drop the line
 * entirely instead of rendering a blank one.
 */
export type VehicleLabel = { name: string | null; plate: string | null }

export function vehicleLabel(
  v: Pick<Vehicle, 'make' | 'model' | 'plate'> | null,
): VehicleLabel | null {
  if (!v) return null
  const name = [v.make, v.model].filter(Boolean).join(' ') || null
  const plate = v.plate?.trim() || null
  return name || plate ? { name, plate } : null
}

/** The same thing flattened, for accessibility labels and search. */
export function vehicleLabelText(label: VehicleLabel | null): string | null {
  if (!label) return null
  return [label.name, label.plate].filter(Boolean).join(' · ') || null
}
