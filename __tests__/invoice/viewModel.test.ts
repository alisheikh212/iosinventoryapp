import {
  buildInvoiceViewModel,
  formatTaxRate,
  type InvoiceBusiness,
  type InvoiceJobInput,
} from '@/invoice/viewModel'

const business: InvoiceBusiness = {
  name: 'Smith Mobile Mechanics',
  logoDataUri: null,
  phone: '07700 900123',
  email: 'dave@smithmobile.co.uk',
  address: '12 Rutland Street\nLeicester\nLE1 1RE',
  currencyCode: 'GBP',
  taxEnabled: false,
  taxRateBps: 0,
  taxLabel: 'VAT',
  taxNumber: null,
  bankDetails: null,
  paymentLink: null,
  paymentTerms: null,
  distanceUnit: 'mi',
  plateLabel: 'Registration',
}

const job: InvoiceJobInput = {
  number: 'INV-0042',
  issuedAt: new Date('2026-08-12T09:30:00Z'),
  customer: { name: 'John Smith', phone: '07700 900456', email: null },
  vehicle: { year: 2018, make: 'Ford', model: 'F-150', plate: 'AB18 XYZ' },
  mileage: 86_500,
  workItems: ['Oil change', 'Front brake pads', 'Air filter'],
  parts: [{ description: 'Brake pads', quantityCenti: 100, unitCostMinor: 14_500 }],
  labourHoursCenti: 250,
  labourRateMinor: 7_500,
  notes: null,
  signatureSvgPath: null,
  signedName: null,
  photoDataUris: [],
  includePhotos: false,
  showMadeWithFooter: false,
}

describe('buildInvoiceViewModel', () => {
  it('formats the worked example from the brief', () => {
    const vm = buildInvoiceViewModel(job, business, 'en-GB')

    expect(vm.number).toBe('INV-0042')
    expect(vm.customer?.name).toBe('John Smith')
    expect(vm.vehicle?.description).toBe('2018 Ford F-150')
    expect(vm.vehicle?.plate).toBe('AB18 XYZ')
    expect(vm.mileage).toBe('86,500 mi')
    expect(vm.workItems).toEqual(['Oil change', 'Front brake pads', 'Air filter'])
    expect(vm.labour).toEqual({ hours: '2.5', rate: '£75.00', total: '£187.50' })
    expect(vm.totals.subtotal).toBe('£332.50')
    expect(vm.totals.total).toBe('£332.50')
    expect(vm.totals.tax).toBeNull()
  })

  it('renders the region plate label rather than a hardcoded one', () => {
    const vm = buildInvoiceViewModel(job, { ...business, plateLabel: 'Rego' })
    expect(vm.vehicle?.plateLabel).toBe('Rego')
  })

  it('renders distance in the region unit', () => {
    const vm = buildInvoiceViewModel(job, { ...business, distanceUnit: 'km' }, 'en-AU')
    expect(vm.mileage).toContain('km')
  })

  it('includes a tax block only when tax is enabled', () => {
    const vm = buildInvoiceViewModel(job, {
      ...business,
      taxEnabled: true,
      taxRateBps: 2000,
    }, 'en-GB')

    expect(vm.totals.tax).toEqual({ label: 'VAT', rate: '20%', amount: '£66.50' })
    expect(vm.totals.total).toBe('£399.00')
  })

  it('computes part line totals independently of the subtotal', () => {
    const vm = buildInvoiceViewModel({
      ...job,
      parts: [
        { description: 'Pads', quantityCenti: 200, unitCostMinor: 4_500 },
        { description: 'Filter', quantityCenti: 100, unitCostMinor: 1_250 },
      ],
    }, business, 'en-GB')

    expect(vm.parts[0]).toMatchObject({ quantity: '2', unitCost: '£45.00', total: '£90.00' })
    expect(vm.parts[1]).toMatchObject({ quantity: '1', unitCost: '£12.50', total: '£12.50' })
    expect(vm.totals.partsSubtotal).toBe('£102.50')
  })

  it('omits the labour block when no labour was charged', () => {
    const vm = buildInvoiceViewModel({ ...job, labourHoursCenti: 0 }, business, 'en-GB')
    expect(vm.labour).toBeNull()
    expect(vm.totals.total).toBe('£145.00')
  })

  it('survives a job with no customer or vehicle', () => {
    const vm = buildInvoiceViewModel(
      { ...job, customer: null, vehicle: null, mileage: null },
      business,
      'en-GB',
    )

    expect(vm.customer).toBeNull()
    expect(vm.vehicle).toBeNull()
    expect(vm.mileage).toBeNull()
    expect(vm.totals.total).toBe('£332.50')
  })

  it('builds a vehicle description from whatever fields exist', () => {
    const vm = buildInvoiceViewModel(
      { ...job, vehicle: { year: null, make: 'Ford', model: null, plate: null } },
      business,
      'en-GB',
    )
    expect(vm.vehicle?.description).toBe('Ford')
  })

  it('drops empty work items rather than rendering blank rows', () => {
    const vm = buildInvoiceViewModel(
      { ...job, workItems: ['Oil change', '', '   ', 'Air filter'] },
      business,
      'en-GB',
    )
    expect(vm.workItems).toEqual(['Oil change', 'Air filter'])
  })

  it('splits a multi-line address and drops blank lines', () => {
    const vm = buildInvoiceViewModel(job, business, 'en-GB')
    expect(vm.business.addressLines).toEqual(['12 Rutland Street', 'Leicester', 'LE1 1RE'])
  })

  it('omits contact lines that are absent', () => {
    const vm = buildInvoiceViewModel(job, { ...business, email: null }, 'en-GB')
    expect(vm.business.contactLines).toEqual(['07700 900123'])
    expect(vm.customer?.contactLines).toEqual(['07700 900456'])
  })

  it('treats whitespace-only notes as absent', () => {
    expect(buildInvoiceViewModel({ ...job, notes: '   ' }, business).notes).toBeNull()
    expect(buildInvoiceViewModel({ ...job, notes: 'Ordered a new filter' }, business).notes)
      .toBe('Ordered a new filter')
  })

  it('excludes photos unless the business opted in', () => {
    const withPhotos = { ...job, photoDataUris: ['data:image/jpeg;base64,aaa'] }

    expect(buildInvoiceViewModel(withPhotos, business).photoDataUris).toEqual([])
    expect(
      buildInvoiceViewModel({ ...withPhotos, includePhotos: true }, business).photoDataUris,
    ).toHaveLength(1)
  })

  it('carries the signature through when one was captured', () => {
    const vm = buildInvoiceViewModel(
      { ...job, signatureSvgPath: 'M0 0 L10 10', signedName: 'J. Smith' },
      business,
    )
    expect(vm.signature).toEqual({ svgPath: 'M0 0 L10 10', name: 'J. Smith' })
  })

  it('handles a 20-line-item job without losing precision', () => {
    const parts = Array.from({ length: 20 }, (_, index) => ({
      description: `Part ${index + 1}`,
      quantityCenti: 100,
      unitCostMinor: 333,
    }))
    const vm = buildInvoiceViewModel({ ...job, parts, labourHoursCenti: 0 }, business, 'en-GB')

    expect(vm.parts).toHaveLength(20)
    expect(vm.totals.partsSubtotal).toBe('£66.60')
  })
})

describe('formatTaxRate', () => {
  it('renders whole percentages without decimals', () => {
    expect(formatTaxRate(2000)).toBe('20%')
    expect(formatTaxRate(1000)).toBe('10%')
  })

  it('renders fractional percentages such as US sales tax', () => {
    expect(formatTaxRate(825)).toBe('8.25%')
  })

  it('renders a zero rate', () => {
    expect(formatTaxRate(0)).toBe('0%')
  })
})
