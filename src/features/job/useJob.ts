import { useCallback, useState } from 'react'
import { calculateTotals, type Totals } from '@/domain/totals'
import { getBusiness } from '@/db/repositories/businessRepo'
import { createCustomer, listCustomers, updateCustomer } from '@/db/repositories/customerRepo'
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
  createVehicle,
  listVehiclesForCustomer,
  updateVehicle,
} from '@/db/repositories/vehicleRepo'
import type { Business } from '@/db/schema'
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

  const reload = useCallback(() => {
    const next = getJob(jobId)
    setDetail(next)
    setBusiness(getBusiness())
    setSavedCustomerCount(countCustomers())
    setCustomerVehicleCount(countVehiclesFor(next?.job.customerId))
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
        const created = createCustomer({ name: trimmed })
        updateJob(jobId, { customerId: created.id })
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
        const created = createCustomer({ name: result.customerName })
        updateJob(jobId, { customerId: created.id })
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
