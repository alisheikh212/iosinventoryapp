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
import { Card } from '@/ui/Card'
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
          <View style={styles.hero}>
            <Text style={styles.heroNumber}>{invoice.number}</Text>
            <Text style={styles.heroTotal}>{money(invoice.totalMinor)}</Text>
            <Text style={styles.body}>
              {detail.customer?.name ?? 'No customer'}
              {detail.vehicle ? ` · ${describe(detail)}` : ''}
            </Text>
          </View>

          <Card style={styles.summaryBlock}>
            <Row label="Subtotal" value={money(invoice.subtotalMinor)} />
            {invoice.taxRateBps > 0 ? (
              <Row label={invoice.taxLabel} value={money(invoice.taxMinor)} />
            ) : null}
            <Row label="Total" value={money(invoice.totalMinor)} strong />
            <Row label="Status" value={invoice.paidAt ? 'Paid' : 'Unpaid'} />
          </Card>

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

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  const styles = useStyles()
  return (
    <View style={styles.row}>
      <Text style={[styles.rowLabel, strong && styles.rowStrong]}>{label}</Text>
      <Text style={[styles.rowValue, strong && styles.rowStrong]}>{value}</Text>
    </View>
  )
}

function describe(detail: JobWithRelations): string {
  const v = detail.vehicle
  if (!v) return ''
  return [v.year?.toString(), v.make, v.model].filter(Boolean).join(' ')
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.xl, gap: spacing.lg },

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
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  rowLabel: { fontSize: fontSize.body, color: colors.textMuted },
  rowValue: {
    fontFamily: fontFamily.displaySemi,
    fontSize: fontSize.body,
    color: colors.text,
    ...tabularNumbers,
  },
  rowStrong: {
    fontFamily: fontFamily.display,
    fontSize: fontSize.bodyLarge,
    color: colors.text,
  },

  regionRow: { paddingTop: spacing.xs },
  actions: { gap: spacing.md, paddingTop: spacing.lg },
}))
