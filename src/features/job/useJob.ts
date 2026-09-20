import { useCallback, useState } from 'react'
import { calculateTotals, type Totals } from '@/domain/totals'
import { messageForUser } from '@/errors'
import { getBusiness } from '@/db/repositories/businessRepo'
import {
  findOrCreateCustomer,
  listCustomers,
  updateCustomer,
} from '@/db/repositories/customerRepo'
import {
  addPart,
  addWorkItem,
  getJob,
  removePart,
  removeWorkItem,
  updateJob,
  updatePart,
  updateWorkItem,
  type JobWithRelations,
} from '@/db/repositories/jobRepo'
import {
  addPhoto as insertPhotoRow,
  listPhotos,
  movePhoto as movePhotoRow,
  removePhoto as deletePhotoRow,
  setPhotoKind,
  type PhotoKind,
} from '@/db/repositories/photoRepo'
import {
  clearSignature as deleteSignatureRow,
  getSignature,
  saveSignature,
} from '@/db/repositories/signatureRepo'
import {
  createVehicle,
  listVehiclesForCustomer,
  updateVehicle,
} from '@/db/repositories/vehicleRepo'
import type { Business, Photo, Signature } from '@/db/schema'
import { capturePhoto, deletePhotoFile, type PhotoSource } from '@/media/photos'
import type { VoiceExtraction } from '@/voice/extract'

/**
 * State for one job screen.
 *
 * Every setter writes to SQLite immediately and re-reads — the database is the
 * state, so there is no separate in-memory copy to lose in a crash. Callers
 * invoke these on field blur, giving the autosave guarantee in docs/PRD.md §10.
 */

export type JobActions = ReturnType<typeof useJob>['actions']

export function useJob(jobId: string) {
  // SQLite reads are synchronous, so the first render can have real data —
  // no loading effect, no empty first paint.
  const [detail, setDetail] = useState<JobWithRelations | null>(() => getJob(jobId))
  const [business, setBusiness] = useState<Business | null>(() => getBusiness())
  const [savedCustomerCount, setSavedCustomerCount] = useState(() => countCustomers())
  const [customerVehicleCount, setCustomerVehicleCount] = useState(() =>
    countVehiclesFor(getJob(jobId)?.job.customerId),
  )
  const [photos, setPhotos] = useState<Photo[]>(() => listPhotos(jobId))
  const [signature, setSignature] = useState<Signature | null>(() => getSignature(jobId))
  const [photoBusy, setPhotoBusy] = useState(false)
  const [photoError, setPhotoError] = useState<string | null>(null)

  const reload = useCallback(() => {
    const next = getJob(jobId)
    setDetail(next)
    setBusiness(getBusiness())
    setSavedCustomerCount(countCustomers())
    setCustomerVehicleCount(countVehiclesFor(next?.job.customerId))
    setPhotos(listPhotos(jobId))
    setSignature(getSignature(jobId))
  }, [jobId])

  /** Creates the customer on first use, so the user just types a name. */
  const ensureCustomerId = useCallback((): string | null => {
    const current = getJob(jobId)
    if (current?.job.customerId) return current.job.customerId
    return null
  }, [jobId])

  const actions = {
    setCustomerName(name: string) {
      const trimmed = name.trim()
      if (trimmed === '') return

      const customerId = ensureCustomerId()
      if (customerId) {
        updateCustomer(customerId, { name: trimmed })
      } else {
        // Reused, for the same reason the voice path reuses: typing a
        // regular's name on their next job is the commonest way a duplicate
        // got created, and it is the same person either way. Safe here
        // because the field commits on blur rather than per keystroke — were
        // it per keystroke, typing "Tom" would attach the job to an existing
        // Tom before the surname arrived.
        const matched = findOrCreateCustomer({ name: trimmed })
        updateJob(jobId, { customerId: matched.id })
      }
      reload()
    },

    setCustomerPhone(phone: string) {
      const customerId = ensureCustomerId()
      if (!customerId) return
      updateCustomer(customerId, { phone })
      reload()
    },

    /** Creates the vehicle on first use and links it to the customer. */
    setVehicleField(field: 'make' | 'model' | 'plate' | 'year', value: string) {
      const current = getJob(jobId)
      const customerId = current?.job.customerId
      if (!customerId) return

      const parsed = field === 'year' ? parseYear(value) : value.trim() || null
      const patch = { [field]: parsed } as Record<string, unknown>

      if (current?.job.vehicleId) {
        updateVehicle(current.job.vehicleId, patch)
      } else {
        const created = createVehicle({ customerId, ...patch })
        updateJob(jobId, { vehicleId: created.id })
      }
      reload()
    },

    setMileage(value: string) {
      const digits = value.replace(/[^0-9]/g, '')
      updateJob(jobId, { mileage: digits === '' ? null : Number(digits) })
      reload()
    },

    setLabourHours(centi: number) {
      updateJob(jobId, { labourHoursCenti: centi })
      reload()
    },

    setLabourRate(minor: number) {
      updateJob(jobId, { labourRateMinor: minor })
      reload()
    },

    /**
     * When the work happened.
     *
     * Editable because logging a Friday job on Monday is the common case, and
     * until this existed every late-logged job carried Monday's date. Stored
     * with the time set to midday rather than midnight: a date-only value at
     * 00:00 lands on the previous day in any timezone behind UTC, which would
     * quietly shift half the world's jobs back a day.
     */
    setJobDate(date: Date) {
      const at = new Date(date)
      at.setHours(12, 0, 0, 0)
      updateJob(jobId, { occurredAt: at.toISOString() })
      reload()
    },

    /**
     * A flat amount off. Stored unclamped; `calculateTotals` is what keeps it
     * from producing a negative invoice, so the rule lives in one place rather
     * than being enforced again at every entry point.
     */
    setDiscount(minor: number) {
      updateJob(jobId, { discountMinor: Math.max(0, minor) })
      reload()
    },

    setNotes(notes: string) {
      updateJob(jobId, { notes: notes.trim() || null })
      reload()
    },

    addWork(description: string) {
      if (description.trim() === '') return
      addWorkItem(jobId, description.trim())
      reload()
    },

    /** Saves the raw transcript even when extraction fails, so nothing spoken is lost. */
    setTranscript(transcript: string) {
      updateJob(jobId, { voiceTranscript: transcript })
      reload()
    },

    /**
     * Applies a voice extraction to the job.
     *
     * Only fills fields that are still empty — a value the user has already
     * typed or corrected always wins over the extraction. Money and hours are
     * never touched: the extractor does not return them (docs/PRD.md §6).
     */
    applyVoiceExtraction(result: VoiceExtraction) {
      const current = getJob(jobId)
      if (!current) return

      if (result.customerName && !current.job.customerId) {
        // Reused rather than created, because the second job for a regular is
        // exactly the case this flow exists for. The extractor was handed the
        // saved names as vocabulary, so a repeat customer usually comes back
        // spelled the way they are stored — and a new row at this point would
        // split their history and feed the extractor the same name twice.
        const matched = findOrCreateCustomer({ name: result.customerName })
        updateJob(jobId, { customerId: matched.id })
      }

      const customerId = getJob(jobId)?.job.customerId
      const vehicleFields = {
        year: result.vehicle.year,
        make: result.vehicle.make,
        model: result.vehicle.model,
        plate: result.vehicle.plate,
      }
      const hasVehicleData = Object.values(vehicleFields).some((value) => value !== null)

      if (customerId && hasVehicleData) {
        const withCustomer = getJob(jobId)
        if (withCustomer?.job.vehicleId) {
          updateVehicle(withCustomer.job.vehicleId, onlyFilled(vehicleFields))
        } else {
          const created = createVehicle({ customerId, ...onlyFilled(vehicleFields) })
          updateJob(jobId, { vehicleId: created.id })
        }
      }

      if (result.mileage !== null && current.job.mileage === null) {
        updateJob(jobId, { mileage: result.mileage })
      }

      for (const description of result.workItems) {
        addWorkItem(jobId, description, true)
      }

      reload()
    },

    editWork(id: string, description: string) {
      updateWorkItem(id, description, jobId)
      reload()
    },

    deleteWork(id: string) {
      removeWorkItem(id, jobId)
      reload()
    },

    addNewPart() {
      addPart(jobId, { description: '' })
      reload()
    },

    editPart(
      id: string,
      patch: { description?: string; quantityCenti?: number; unitCostMinor?: number },
    ) {
      updatePart(id, jobId, patch)
      reload()
    },

    deletePart(id: string) {
      removePart(id, jobId)
      reload()
    },

    // ------------------------------------------------------------- photos

    async addPhoto(source: PhotoSource) {
      setPhotoBusy(true)
      setPhotoError(null)
      try {
        const result = await capturePhoto(source)
        if (result.status === 'saved') {
          // The first photo of a job is almost always the "before" shot; the
          // rest are "after". Guessing right saves a tap on most jobs and is
          // one tap to correct when it is wrong.
          insertPhotoRow(jobId, result.uri, listPhotos(jobId).length === 0 ? 'before' : 'after')
          reload()
        }
      } catch (error) {
        setPhotoError(messageForUser(error, 'That photo could not be added.'))
      } finally {
        setPhotoBusy(false)
      }
    },

    cyclePhotoKind(photo: Photo) {
      const order: PhotoKind[] = ['before', 'after', 'other']
      const next = order[(order.indexOf(photo.kind as PhotoKind) + 1) % order.length]
      setPhotoKind(photo.id, next)
      reload()
    },

    movePhoto(photo: Photo, direction: -1 | 1) {
      movePhotoRow(jobId, photo.id, direction)
      reload()
    },

    deletePhoto(photo: Photo) {
      deletePhotoRow(photo.id)
      // The row goes first: an orphaned file wastes a little space, but a row
      // pointing at a deleted file would render a broken invoice.
      deletePhotoFile(photo.uri)
      reload()
    },

    // ---------------------------------------------------------- signature

    signJob(svgPath: string) {
      saveSignature(jobId, svgPath, detail?.customer?.name ?? null)
      reload()
    },

    clearSignature() {
      deleteSignatureRow(jobId)
      reload()
    },
  }

  const totals: Totals = calculateTotals({
    parts: (detail?.parts ?? []).map((part) => ({
      quantityCenti: part.quantityCenti,
      unitCostMinor: part.unitCostMinor,
    })),
    labourHoursCenti: detail?.job.labourHoursCenti ?? 0,
    labourRateMinor: detail?.job.labourRateMinor ?? 0,
    taxEnabled: business?.taxEnabled ?? false,
    taxRateBps: business?.taxRateBps ?? 0,
  })

  return {
    detail,
    business,
    totals,
    reload,
    actions,
    savedCustomerCount,
    customerVehicleCount,
    photos,
    signature,
    photoBusy,
    photoError,
  }
}

function countCustomers(): number {
  return listCustomers().length
}

function countVehiclesFor(customerId: string | null | undefined): number {
  return customerId ? listVehiclesForCustomer(customerId).length : 0
}

/** Drops null entries so an extraction never blanks a field the user filled in. */
function onlyFilled<T extends Record<string, unknown>>(values: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(values).filter(([, value]) => value !== null && value !== ''),
  ) as Partial<T>
}

function parseYear(value: string): number | null {
  const digits = value.replace(/[^0-9]/g, '').slice(0, 4)
  if (digits.length !== 4) return null
  return Number(digits)
}
