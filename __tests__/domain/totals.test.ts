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
      discountMinor: 0,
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

describe('discount', () => {
  const job = {
    parts: [{ quantityCenti: 100, unitCostMinor: 10_000 }],
    labourHoursCenti: 200,
    labourRateMinor: 5_000,
    taxEnabled: true,
    taxRateBps: 2000,
  }

  it('is absent unless asked for, so nothing changes for the common job', () => {
    expect(calculateTotals(job).discountMinor).toBe(0)
    expect(calculateTotals(job).totalMinor).toBe(calculateTotals({ ...job, discountMinor: 0 }).totalMinor)
  })

  it('comes off before tax, so the customer is not taxed on money they did not pay', () => {
    // £100 parts + £100 labour = £200, less £20 = £180, VAT £36, total £216.
    // Taking the discount off afterwards would charge £40 of VAT and hand
    // HMRC four pounds that was never collected.
    const totals = calculateTotals({ ...job, discountMinor: 2_000 })

    expect(totals.discountMinor).toBe(2_000)
    expect(totals.subtotalMinor).toBe(18_000)
    expect(totals.taxMinor).toBe(3_600)
    expect(totals.totalMinor).toBe(21_600)
  })

  it('leaves the gross parts and labour figures untouched', () => {
    // The invoice still has to show what the work cost before the reduction,
    // or the discount is invisible and the customer cannot see they got one.
    const totals = calculateTotals({ ...job, discountMinor: 2_000 })
    expect(totals.partsSubtotalMinor).toBe(10_000)
    expect(totals.labourMinor).toBe(10_000)
  })

  it('never produces a negative invoice, however large the number typed', () => {
    // An extra zero is the realistic way this happens. Honouring it literally
    // would issue a refund the app has no concept of.
    const totals = calculateTotals({ ...job, discountMinor: 20_000_000 })
    expect(totals.discountMinor).toBe(20_000)
    expect(totals.subtotalMinor).toBe(0)
    expect(totals.taxMinor).toBe(0)
    expect(totals.totalMinor).toBe(0)
  })

  it('ignores a negative discount rather than quietly adding a surcharge', () => {
    expect(calculateTotals({ ...job, discountMinor: -5_000 }).discountMinor).toBe(0)
    expect(calculateTotals({ ...job, discountMinor: -5_000 }).totalMinor).toBe(24_000)
  })

  it('stays an integer, like every other money value', () => {
    const totals = calculateTotals({ ...job, discountMinor: 3_333 })
    for (const value of Object.values(totals)) {
      expect(Number.isInteger(value)).toBe(true)
    }
  })

  it('works with tax off', () => {
    const totals = calculateTotals({ ...job, taxEnabled: false, discountMinor: 2_500 })
    expect(totals.subtotalMinor).toBe(17_500)
    expect(totals.taxMinor).toBe(0)
    expect(totals.totalMinor).toBe(17_500)
  })
})
