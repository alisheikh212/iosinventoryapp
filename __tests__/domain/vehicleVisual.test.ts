import { resolveVehicleVisual, VEHICLE_LOGOS } from '@/domain/vehicleVisual'

/**
 * The fallback order is the whole contract: the interface has to look
 * deliberate when it knows a lot about a vehicle and when it knows almost
 * nothing, and the only way to be sure is to check every rung of the ladder.
 */

describe('resolveVehicleVisual', () => {
  it('prefers a photograph when one exists', () => {
    const result = resolveVehicleVisual({
      photoUri: 'file:///car.jpg',
      make: 'Ford',
      plate: 'AB12 CDE',
      logos: { ford: 'ford.png' },
    })
    expect(result).toEqual({ kind: 'photo', uri: 'file:///car.jpg', plate: 'AB12 CDE' })
  })

  it('falls to a logo when the make is one we hold a mark for', () => {
    const result = resolveVehicleVisual({
      make: 'Ford',
      model: 'Transit',
      plate: 'AB12 CDE',
      logos: { ford: 'ford.png' },
    })
    expect(result).toEqual({
      kind: 'logo',
      make: 'Ford',
      asset: 'ford.png',
      plate: 'AB12 CDE',
    })
  })

  it('matches the make case-insensitively', () => {
    expect(resolveVehicleVisual({ make: 'FORD', logos: { ford: 'f.png' } }).kind).toBe('logo')
  })

  it('falls to a silhouette for a make we hold no mark for', () => {
    // The common case, and it must not look like a failure.
    const result = resolveVehicleVisual({ make: 'Skoda', model: 'Octavia', plate: 'AB12 CDE' })
    expect(result).toEqual({ kind: 'silhouette', label: 'Skoda Octavia', plate: 'AB12 CDE' })
  })

  it('keeps the words it has beside the silhouette', () => {
    expect(resolveVehicleVisual({ make: 'Ford' })).toEqual({
      kind: 'silhouette',
      label: 'Ford',
      plate: null,
    })
  })

  it('falls to the plate alone when the make and model are unknown', () => {
    expect(resolveVehicleVisual({ plate: 'AB12 CDE' })).toEqual({
      kind: 'plate',
      plate: 'AB12 CDE',
    })
  })

  it('reports nothing at all rather than inventing a placeholder', () => {
    // A job with no vehicle yet. The caller renders nothing, not a fake car.
    expect(resolveVehicleVisual({})).toEqual({ kind: 'none' })
    expect(resolveVehicleVisual({ plate: '  ', make: '', model: null })).toEqual({ kind: 'none' })
  })

  it('treats blank strings as absent at every rung', () => {
    expect(resolveVehicleVisual({ photoUri: '   ', make: 'Ford' }).kind).toBe('silhouette')
  })

  it('ships with no logos, so nothing resolves to a trademark by accident', () => {
    // Marques are trademarks; bundling them is a licensing decision, not a
    // technical one. Until it is made, every vehicle takes the silhouette.
    expect(Object.keys(VEHICLE_LOGOS)).toHaveLength(0)
    expect(resolveVehicleVisual({ make: 'Ford', logos: VEHICLE_LOGOS }).kind).toBe('silhouette')
  })
})
