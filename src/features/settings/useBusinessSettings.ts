import { useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'
import { getBusiness, updateBusiness } from '@/db/repositories/businessRepo'
import type { Business } from '@/db/schema'
import { regionFor } from '@/region/regions'

/**
 * Load-and-save for the business row, shared by every settings screen.
 *
 * Settings was one page of ten sections until 2026-09-21; splitting it into a
 * hub and sub-screens meant five places needing the same fetch, the same
 * write and the same reload-on-focus. Copying that five times is how they
 * drift — one forgets to reload and shows stale values after an edit made
 * two screens away.
 *
 * `business` is null until the first invoice is created, because that is when
 * the row is written. Every caller has to handle that rather than assume a
 * row exists.
 */
export function useBusinessSettings() {
  const [business, setBusiness] = useState<Business | null>(null)

  const reload = useCallback(() => setBusiness(getBusiness()), [])
  useFocusEffect(reload)

  const save = useCallback(
    (patch: Partial<Business>) => {
      if (!business) return
      updateBusiness(business.id, patch)
      setBusiness(getBusiness())
    },
    [business],
  )

  return {
    business,
    save,
    reload,
    // Falls back to the detected region's defaults so a screen can render
    // labels and separators before the row exists.
    region: regionFor(business?.regionCode ?? 'GB'),
  }
}
