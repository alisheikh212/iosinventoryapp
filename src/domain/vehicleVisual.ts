/**
 * Decides how a vehicle should be represented when there is no photograph of
 * it — which, in this app, is always.
 *
 * **Why there is no photo mode.** Photos here belong to *jobs* and are typed
 * before/after: they are pictures of a corroded disc or a dented wing, not
 * portraits of cars. Promoting one to a hero image would routinely show a
 * close-up of a damaged part where the vehicle should be, which looks broken
 * rather than premium. The resolver keeps a `photo` branch so that adding a
 * real vehicle photo later is a data change rather than a rewrite, but
 * nothing supplies one today.
 *
 * **Why no generated renders.** A plausible-looking car that is not the
 * customer's car is worse than no car at all: it invites the user to trust a
 * detail the app invented. Every mode below is either true or obviously
 * generic.
 *
 * Pure, so the fallback order can be proven without rendering anything.
 */

export type VehicleVisualMode =
  /** A real photograph of this vehicle. Reserved; nothing produces one yet. */
  | { kind: 'photo'; uri: string; plate: string | null }
  /** A manufacturer mark, when we hold one for this make. */
  | { kind: 'logo'; make: string; asset: string; plate: string | null }
  /** A generic car outline. Honest about knowing nothing beyond the words. */
  | { kind: 'silhouette'; label: string | null; plate: string | null }
  /** Nothing but the registration, which is identity enough. */
  | { kind: 'plate'; plate: string }
  /** Not even a plate — a job with no vehicle attached yet. */
  | { kind: 'none' }

export type VehicleVisualInput = {
  plate?: string | null
  make?: string | null
  model?: string | null
  photoUri?: string | null
  /** Maps a lowercased make to a bundled asset. Empty until logos are licensed. */
  logos?: Readonly<Record<string, string>>
}

const clean = (value: string | null | undefined): string | null => {
  const trimmed = value?.trim()
  return trimmed ? trimmed : null
}

/**
 * Picks the richest representation the data actually supports.
 *
 * The order is photo, then logo, then silhouette, then plate alone — each step
 * down loses specificity but never accuracy.
 */
export function resolveVehicleVisual(input: VehicleVisualInput): VehicleVisualMode {
  const plate = clean(input.plate)
  const make = clean(input.make)
  const model = clean(input.model)
  const photoUri = clean(input.photoUri)

  if (photoUri) return { kind: 'photo', uri: photoUri, plate }

  const asset = make ? input.logos?.[make.toLowerCase()] : undefined
  if (make && asset) return { kind: 'logo', make, asset, plate }

  // A silhouette still carries the words we do have. "Ford Transit" beside an
  // outline is informative; an outline alone is decoration.
  const label = [make, model].filter(Boolean).join(' ') || null
  if (label) return { kind: 'silhouette', label, plate }

  if (plate) return { kind: 'plate', plate }
  return { kind: 'none' }
}

/**
 * Manufacturer logos, deliberately empty.
 *
 * Car marques are trademarks, and bundling them into a shipped app is a
 * licensing question rather than a technical one. The lookup exists so a make
 * can be wired in the moment that question is answered; until then every
 * vehicle resolves to a silhouette, which is honest and costs nothing.
 */
export const VEHICLE_LOGOS: Readonly<Record<string, string>> = Object.freeze({})
