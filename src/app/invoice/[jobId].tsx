import { useLocalSearchParams } from 'expo-router'
import { useCallback, useMemo, useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { getBusiness, createBusiness, updateBusiness } from '@/db/repositories/businessRepo'
import {
  finaliseJob,
  getInvoiceForJob,
  setInvoicePaid,
  setInvoicePdfUri,
  setInvoiceTemplate,
} from '@/db/repositories/invoiceRepo'
import { getJob, type JobWithRelations } from '@/db/repositories/jobRepo'
import type { Business, Invoice } from '@/db/schema'
import { formatMoney } from '@/domain/money'
import { messageForUser } from '@/errors'
import { viewModelForInvoice } from '@/features/invoice/buildViewModel'
import { TemplatePicker } from '@/features/invoice/TemplatePicker'
import { generateInvoicePdf, shareInvoicePdf } from '@/invoice/generate'
import type { TemplateId } from '@/invoice/templates'
import { detectRegion } from '@/region/detect'
import { Button } from '@/ui/Button'
import { ListGroup, ListRow } from '@/ui/List'
import { dueLabel } from '@/domain/due'
import { StatusBadge, statusOf } from '@/ui/StatusBadge'
import { VehiclePlateChip } from '@/ui/VehiclePlateChip'
import * as haptics from '@/ui/haptics'
import { Section } from '@/ui/Section'
import { TextField } from '@/ui/TextField'
import { makeStyles } from '@/ui/makeStyles'
import { fontFamily, fontSize, fontWeight, spacing, tabularNumbers } from '@/ui/tokens'

/**
 * Finalise, generate, share.
 *
 * The business sheet appears here rather than at onboarding: by this point the
 * user has done the work and can see exactly why we need a business name
 * (docs/PRD.md §2).
 */
export default function InvoiceScreen() {
  const styles = useStyles()
  const { jobId } = useLocalSearchParams<{ jobId: string }>()

  // Synchronous reads, so the first render already has the real data.
  const [detail, setDetail] = useState<JobWithRelations | null>(() => getJob(jobId))
  const [business, setBusiness] = useState<Business | null>(() => getBusiness())
  const [invoice, setInvoice] = useState<Invoice | null>(() => getInvoiceForJob(jobId))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(() => {
    setDetail(getJob(jobId))
    setBusiness(getBusiness())
    setInvoice(getInvoiceForJob(jobId))
  }, [jobId])

  // One view model for both the preview and the PDF, so the template carousel
  // cannot show something other than what gets shared. Built before the early
  // returns below because hooks cannot run conditionally.
  const viewModel = useMemo(
    () =>
      detail && invoice && business
        ? viewModelForInvoice(detail, invoice, business, { showMadeWithFooter: true })
        : null,
    [detail, invoice, business],
  )

  if (!detail) {
    return (
      <Screen>
        <Text style={styles.body}>This job could not be found.</Text>
      </Screen>
    )
  }

  if (!business) {
    return <BusinessSheet onCreated={reload} />
  }

  const finalise = () => {
    setError(null)
    try {
      finaliseJob(jobId, business)
      reload()
    } catch (caught) {
      setError(messageForUser(caught, 'The invoice could not be created. Your job is saved.'))
    }
  }

  const chooseTemplate = (templateId: TemplateId) => {
    if (!invoice) return
    setInvoiceTemplate(invoice.id, templateId)
    // Remember it for the next job too — a tradesperson picks a look once.
    updateBusiness(business.id, { templateId })
    reload()
  }

  const generateAndShare = async () => {
    if (!invoice || !viewModel) return
    setBusy(true)
    setError(null)
    try {
      const uri = await generateInvoicePdf(viewModel, invoice.templateId)
      setInvoicePdfUri(invoice.id, uri)
      await shareInvoicePdf(uri)
      reload()
    } catch (caught) {
      setError(
        messageForUser(caught, 'The invoice could not be created. Your job is saved — try again.'),
      )
    } finally {
      setBusy(false)
    }
  }

  const money = (minor: number) => formatMoney(minor, invoice?.currencyCode ?? business.currencyCode)

  return (
    <Screen>
      {invoice ? (
        <>
          {/* Number, status and total, in that reading order. The status sits
              beside the number rather than at the bottom of a table of figures:
              "has this been paid" is the question the screen is opened with,
              and it was previously the last line of a four-row list. */}
          <View style={styles.hero}>
            <View style={styles.heroTop}>
              <Text style={styles.heroNumber}>{invoice.number}</Text>
              {/* Derived the same way as every list. This screen used to
                  compute `paidAt ? paid : unpaid` on its own and so called an
                  overdue invoice merely unpaid — the one screen you open to
                  chase a payment was the one disagreeing about whether it was
                  late. */}
              <StatusBadge
                status={statusOf(invoice.number, invoice.paidAt, invoice.dueAt)}
              />
            </View>

            <Text style={styles.heroTotal}>{money(invoice.totalMinor)}</Text>

            <View style={styles.heroIdentity}>
              <VehiclePlateChip plate={detail.vehicle?.plate} size="sm" />
              <Text style={styles.body} numberOfLines={1}>
                {detail.customer?.name ?? 'No customer'}
                {detail.vehicle ? ` · ${describe(detail)}` : ''}
              </Text>
            </View>

            {/* The deadline, on the screen where it decides what you do next.
                Absent on a paid invoice and on one issued without terms. */}
            {dueLabel(invoice.dueAt, invoice.paidAt) ? (
              <Text style={styles.due}>{dueLabel(invoice.dueAt, invoice.paidAt)}</Text>
            ) : null}
          </View>

          {/* Only shown when tax splits the figure in two. With no tax the
              subtotal and the total are the same number printed twice, which
              is a table that tells you nothing. */}
          {invoice.taxRateBps > 0 ? (
            <ListGroup>
              <ListRow
                first
                title="Subtotal"
                trailing={<Text style={styles.figure}>{money(invoice.subtotalMinor)}</Text>}
              />
              <ListRow
                title={invoice.taxLabel}
                trailing={<Text style={styles.figure}>{money(invoice.taxMinor)}</Text>}
              />
              <ListRow
                title="Total"
                trailing={<Text style={styles.figureStrong}>{money(invoice.totalMinor)}</Text>}
              />
            </ListGroup>
          ) : null}

          {viewModel ? (
            <Section title="Design">
              <TemplatePicker
                viewModel={viewModel}
                selectedId={invoice.templateId}
                onSelect={chooseTemplate}
              />
            </Section>
          ) : null}

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <View style={styles.actions}>
            <Button
              label={busy ? 'Preparing…' : 'Share invoice'}
              emphasis="cta"
              loading={busy}
              onPress={generateAndShare}
            />
            <Button
              label={invoice.paidAt ? 'Mark as unpaid' : 'Mark as paid'}
              variant="secondary"
              onPress={() => {
                setInvoicePaid(invoice.id, !invoice.paidAt)
                haptics.committed()
                reload()
              }}
            />
          </View>
        </>
      ) : (
        <>
          <Text style={styles.body}>
            This creates invoice number {business.invoicePrefix}
            {String(business.nextInvoiceNumber).padStart(4, '0')} and locks in the totals.
          </Text>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <View style={styles.actions}>
            <Button label="Create invoice" emphasis="cta" onPress={finalise} />
          </View>
        </>
      )}
    </Screen>
  )
}

function BusinessSheet({ onCreated }: { onCreated: () => void }) {
  const styles = useStyles()
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const region = detectRegion()

  return (
    <Screen>
      <Section title="Your business">
        <Text style={styles.body}>
          This appears at the top of every invoice you send. You can add a logo and address
          later in Settings.
        </Text>
        <TextField
          label="Business name"
          value={name}
          onChangeText={setName}
          onCommit={setName}
          placeholder="Smith Mobile Mechanics"
          autoCapitalize="words"
        />
        <TextField
          label="Phone"
          value={phone}
          onChangeText={setPhone}
          onCommit={setPhone}
          placeholder="07700 900123"
          keyboardType="phone-pad"
        />
        <View style={styles.regionRow}>
          <Text style={styles.body}>
            {region.label} · {region.currencyCode} · {region.taxLabel}
          </Text>
        </View>
      </Section>

      <View style={styles.actions}>
        <Button
          label="Save and continue"
          emphasis="cta"
          disabled={name.trim() === ''}
          onPress={() => {
            createBusiness({ name, phone, regionCode: region.code })
            onCreated()
          }}
        />
      </View>
    </Screen>
  )
}

function Screen({ children }: { children: React.ReactNode }) {
  const styles = useStyles()
  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </SafeAreaView>
  )
}

function describe(detail: JobWithRelations): string {
  const v = detail.vehicle
  if (!v) return ''
  return [v.year?.toString(), v.make, v.model].filter(Boolean).join(' ')
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: spacing.xl, gap: spacing.lg },

  heroTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  heroIdentity: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: 2 },
  due: { fontSize: fontSize.body, color: colors.textMuted, marginTop: 4 },
  figure: {
    fontFamily: fontFamily.displayMedium,
    fontSize: fontSize.bodyLarge,
    color: colors.text,
    ...tabularNumbers,
  },
  figureStrong: {
    fontFamily: fontFamily.display,
    fontSize: fontSize.bodyLarge,
    color: colors.text,
    ...tabularNumbers,
  },
  hero: { gap: spacing.xs, paddingVertical: spacing.lg },
  heroNumber: {
    fontFamily: fontFamily.displaySemi,
    fontSize: fontSize.body,
    letterSpacing: 1.4,
    color: colors.textMuted,
  },
  heroTotal: { fontSize: fontSize.display, fontWeight: fontWeight.bold, color: colors.text },

  body: { fontSize: fontSize.body, color: colors.textMuted, lineHeight: 24 },
  error: { fontSize: fontSize.body, color: colors.danger, lineHeight: 24 },

  summaryBlock: { gap: spacing.md },

  regionRow: { paddingTop: spacing.xs },
  actions: { gap: spacing.md, paddingTop: spacing.lg },
}))
