import { calculateTotals, partLineTotalMinor, type TotalsInput } from '@/domain/totals'

const base: TotalsInput = {
  parts: [],
  labourHoursCenti: 0,
  labourRateMinor: 0,
  taxEnabled: false,
  taxRateBps: 0,
}

describe('partLineTotalMinor', () => {
  it('multiplies unit cost by quantity', () => {
    expect(partLineTotalMinor({ quantityCenti: 200, unitCostMinor: 1250 })).toBe(2500)
  })

  it('handles fractional quantities', () => {
    expect(partLineTotalMinor({ quantityCenti: 150, unitCostMinor: 1000 })).toBe(1500)
  })

  it('rounds a fractional result to the minor unit', () => {
    // 0.33 × £10.00 = £3.30
    expect(partLineTotalMinor({ quantityCenti: 33, unitCostMinor: 1000 })).toBe(330)
    // 0.335 × £1.00 = £0.335 -> £0.34
    expect(partLineTotalMinor({ quantityCenti: 34, unitCostMinor: 100 })).toBe(34)
  })
})

describe('calculateTotals', () => {
  it('is all zeros for an empty job', () => {
    expect(calculateTotals(base)).toEqual({
      partsSubtotalMinor: 0,
      labourMinor: 0,
      subtotalMinor: 0,
      taxMinor: 0,
      totalMinor: 0,
    })
  })

  it('computes the worked example from the brief', () => {
    // Parts $145.00, labour 2.5 hours at $75.00/hr, no tax.
    const totals = calculateTotals({
      ...base,
      parts: [{ quantityCenti: 100, unitCostMinor: 14_500 }],
      labourHoursCenti: 250,
      labourRateMinor: 7_500,
    })

    expect(totals.partsSubtotalMinor).toBe(14_500)
    expect(totals.labourMinor).toBe(18_750)
    expect(totals.subtotalMinor).toBe(33_250)
    expect(totals.taxMinor).toBe(0)
    expect(totals.totalMinor).toBe(33_250)
  })

  it('sums multiple part lines', () => {
    const totals = calculateTotals({
      ...base,
      parts: [
        { quantityCenti: 100, unitCostMinor: 4_500 },
        { quantityCenti: 200, unitCostMinor: 1_250 },
        { quantityCenti: 50, unitCostMinor: 900 },
      ],
    })

    // 45.00 + 25.00 + 4.50
    expect(totals.partsSubtotalMinor).toBe(7_450)
  })

  it('applies tax to the subtotal', () => {
    const totals = calculateTotals({
      ...base,
      parts: [{ quantityCenti: 100, unitCostMinor: 14_500 }],
      labourHoursCenti: 250,
      labourRateMinor: 7_500,
      taxEnabled: true,
      taxRateBps: 2_000,
    })

    expect(totals.subtotalMinor).toBe(33_250)
    expect(totals.taxMinor).toBe(6_650)
    expect(totals.totalMinor).toBe(39_900)
  })

  it('ignores the tax rate when tax is disabled', () => {
    const totals = calculateTotals({
      ...base,
      labourHoursCenti: 100,
      labourRateMinor: 10_000,
      taxEnabled: false,
      taxRateBps: 2_000,
    })

    expect(totals.taxMinor).toBe(0)
    expect(totals.totalMinor).toBe(10_000)
  })

  it('rounds tax half up rather than truncating', () => {
    // £9.99 × 20% = £1.998 -> £2.00
    const totals = calculateTotals({
      ...base,
      parts: [{ quantityCenti: 100, unitCostMinor: 999 }],
      taxEnabled: true,
      taxRateBps: 2_000,
    })

    expect(totals.taxMinor).toBe(200)
    expect(totals.totalMinor).toBe(1_199)
  })

  it('handles a non-round tax rate such as 8.25% sales tax', () => {
    const totals = calculateTotals({
      ...base,
      parts: [{ quantityCenti: 100, unitCostMinor: 10_000 }],
      taxEnabled: true,
      taxRateBps: 825,
    })

    expect(totals.taxMinor).toBe(825)
    expect(totals.totalMinor).toBe(10_825)
  })

  it('computes labour only, with no parts', () => {
    const totals = calculateTotals({
      ...base,
      labourHoursCenti: 175,
      labourRateMinor: 6_000,
    })

    // 1.75 × £60.00 = £105.00
    expect(totals.labourMinor).toBe(10_500)
    expect(totals.subtotalMinor).toBe(10_500)
  })

  it('keeps full precision across many small lines', () => {
    const parts = Array.from({ length: 20 }, () => ({
      quantityCenti: 100,
      unitCostMinor: 333,
    }))
    const totals = calculateTotals({ ...base, parts })

    expect(totals.partsSubtotalMinor).toBe(6_660)
  })
})
