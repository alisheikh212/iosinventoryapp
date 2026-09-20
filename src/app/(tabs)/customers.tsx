import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useState } from 'react'
import { SectionList, Text, View } from 'react-native'
import { listCustomerSummaries, type CustomerSummary } from '@/db/repositories/customerRepo'
import { getBusiness } from '@/db/repositories/businessRepo'
import { CustomerRow } from '@/ui/CustomerRow'
import { SearchBar } from '@/ui/SearchBar'
import { Segmented } from '@/ui/Segmented'
import * as haptics from '@/ui/haptics'
import { makeStyles } from '@/ui/makeStyles'
import { useTabBarInset } from '@/ui/useTabBarInset'
import { fontFamily, fontSize, fontWeight, radius, spacing } from '@/ui/tokens'

/**
 * Customer list with search. Search matches the plate and the make/model as
 * well as the name — "that black Transit, AB18 something" is how a mechanic
 * actually remembers a job.
 *
 * An alphabetical index rather than a flat list. Every customer used to sit in
 * its own elevated card, which cost about ninety points of height each and
 * meant four people filled a phone screen — for a list whose entire job is to
 * let someone find a name. Rows in one surface, divided by inset hairlines,
 * roughly double what is visible without feeling tighter to read.
 *
 * Sticky letter headings appear only once the list is long enough to need
 * them; below that they are chrome around nothing.
 */
const INDEX_APPEARS_AT = 12
const FILTERS_APPEAR_AT = 8

type Filter = 'all' | 'owes' | 'recent'

const FILTER_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'owes', label: 'Owes' },
  { value: 'recent', label: 'Recent' },
] as const satisfies readonly { value: Filter; label: string }[]

export default function CustomersScreen() {
  const styles = useStyles()
  const tabInset = useTabBarInset()
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [customers, setCustomers] = useState<CustomerSummary[]>([])
  const [currency, setCurrency] = useState('GBP')
  const [filter, setFilter] = useState<Filter>('all')

  const load = useCallback((text: string) => {
    setCustomers(listCustomerSummaries(text))
    const business = getBusiness()
    if (business) setCurrency(business.currencyCode)
  }, [])

  // Filtering in memory: this is one tradesperson's customer list, and a
  // predicate reads better than three query branches.
  const shown =
    filter === 'owes'
      ? customers.filter((row) => row.outstandingMinor > 0)
      : filter === 'recent'
        ? [...customers]
            .sort((a, b) => b.customer.updatedAt.localeCompare(a.customer.updatedAt))
            .slice(0, 20)
        : customers

  useFocusEffect(
    useCallback(() => {
      load(query)
    }, [load, query]),
  )

  return (
    <View style={styles.screen}>
      <View style={styles.searchBar}>
        <SearchBar
          value={query}
          onChange={(text) => {
            setQuery(text)
            load(text)
          }}
          onSubmit={load}
          placeholder="Search name, plate or vehicle"
        />
      </View>

      {/* Only offered once the list is long enough that filtering beats
          scrolling. On a short list the chips are three taps that each do
          nothing visible. */}
      {customers.length >= FILTERS_APPEAR_AT || filter !== 'all' ? (
        <View style={styles.filters}>
          <Segmented
            accessibilityLabel="Filter customers"
            options={FILTER_OPTIONS}
            selected={filter}
            onSelect={(next) => {
              haptics.selection()
              setFilter(next)
            }}
          />
        </View>
      ) : null}

      {shown.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>
            {query.trim() === '' ? 'No customers yet' : 'Nothing found'}
          </Text>
          <Text style={styles.emptyBody}>
            {query.trim() === ''
              ? 'Customers are saved automatically when you create a job for them.'
              : 'Try part of a name, a registration, or a make and model.'}
          </Text>
        </View>
      ) : (
        <SectionList
          sections={groupByLetter(shown, shown.length >= INDEX_APPEARS_AT)}
          keyExtractor={(row) => row.customer.id}
          contentContainerStyle={[styles.list, { paddingBottom: tabInset + spacing.lg }]}
          keyboardShouldPersistTaps="handled"
          stickySectionHeadersEnabled
          renderSectionHeader={({ section }) =>
            section.title === null ? null : (
              <Text style={styles.sectionHeader}>{section.title}</Text>
            )
          }
          renderItem={({ item, index, section }) => (
            // The first and last rows carry the group's rounded corners, so a
            // SectionList still reads as discrete grouped surfaces without
            // wrapping each section in another container.
            <View
              style={[
                styles.rowWrap,
                index === 0 && styles.rowFirst,
                index === section.data.length - 1 && styles.rowLast,
              ]}
            >
              <CustomerRow
                first={index === 0}
                name={item.customer.name}
                vehicleName={item.leadVehicle}
                plate={item.leadPlate}
                outstandingMinor={item.outstandingMinor}
                currencyCode={currency}
                onPress={() =>
                  router.push({ pathname: '/customer/[id]', params: { id: item.customer.id } })
                }
              />
            </View>
          )}
        />
      )}
    </View>
  )
}

type Group = { title: string | null; data: CustomerSummary[] }

/** Groups by first letter, or returns one unlabelled group for a short list. */
function groupByLetter(customers: CustomerSummary[], indexed: boolean): Group[] {
  if (!indexed) return [{ title: null, data: customers }]

  const groups = new Map<string, CustomerSummary[]>()
  for (const entry of customers) {
    const first = entry.customer.name.trim().charAt(0).toUpperCase()
    // Anything not A-Z — a number, an accent, an emoji — collects under #
    // rather than creating a one-row heading per oddity.
    const letter = /[A-Z]/.test(first) ? first : '#'
    const bucket = groups.get(letter)
    if (bucket) bucket.push(entry)
    else groups.set(letter, [entry])
  }

  return [...groups.entries()]
    .sort(([a], [b]) => (a === '#' ? 1 : b === '#' ? -1 : a.localeCompare(b)))
    .map(([title, data]) => ({ title, data }))
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.canvas },
  filters: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
  searchBar: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.huge },
  sectionHeader: {
    fontFamily: fontFamily.displaySemi,
    fontSize: fontSize.body,
    color: colors.textMuted,
    letterSpacing: 1,
    backgroundColor: colors.canvas,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  rowWrap: { backgroundColor: colors.surface, overflow: 'hidden' },
  rowFirst: { borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg },
  rowLast: { borderBottomLeftRadius: radius.lg, borderBottomRightRadius: radius.lg },
  count: {
    fontFamily: fontFamily.displaySemi,
    fontSize: fontSize.body,
    color: colors.textMuted,
  },
  empty: { flex: 1, justifyContent: 'center', paddingHorizontal: spacing.xl, gap: spacing.md },
  emptyTitle: { fontSize: fontSize.heading, fontWeight: fontWeight.bold, color: colors.text },
  emptyBody: { fontSize: fontSize.body, color: colors.textMuted, lineHeight: 24 },
}))
