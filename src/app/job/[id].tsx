import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { formatMoney } from '@/domain/money'
import { PhotoStrip } from '@/features/job/PhotoStrip'
import { SignaturePad } from '@/features/job/SignaturePad'
import { VoiceCapture } from '@/features/job/VoiceCapture'
import { useJob } from '@/features/job/useJob'
import { detectRegion } from '@/region/detect'
import { regionFor } from '@/region/regions'
import { Button } from '@/ui/Button'
import { HoursField, MoneyField } from '@/ui/MoneyField'
import { ListGroup, ListRow } from '@/ui/List'
import { Section } from '@/ui/Section'
import { TextField } from '@/ui/TextField'
import { useTheme } from '@/ui/ThemeProvider'
import { PressableScale, useCountUp } from '@/ui/motion'
import { fontFamily, fontSize, spacing, tabularNumbers } from '@/ui/tokens'

/**
 * The job screen: one scroll, a running total that is always visible, and a
 * sticky call to action. Not a ten-step wizard — real jobs are not linear, and
 * the total is the most-checked number on the screen (docs/PRD.md §5).
 */
export default function JobScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const { colors, elevation } = useTheme()
  const {
    detail,
    business,
    totals,
    actions,
    reload,
    savedCustomerCount,
    customerVehicleCount,
    photos,
    signature,
    photoBusy,
    photoError,
  } = useJob(id)

  const [notesOpen, setNotesOpen] = useState(false)
  const [photosOpen, setPhotosOpen] = useState(false)
  const [signatureOpen, setSignatureOpen] = useState(false)
  const [discountOpen, setDiscountOpen] = useState(false)

  // Above the early return below: hooks cannot run conditionally, and `totals`
  // is computed whether or not the job was found.
  const shownTotal = useCountUp(totals.totalMinor)

  // Pickers write straight to the job, so pull the changes back in on return.
  useFocusEffect(
    useCallback(() => {
      reload()
    }, [reload]),
  )

  if (!detail) {
    return (
      <SafeAreaView
        style={[styles.screen, { backgroundColor: colors.canvas }]}
        edges={['bottom']}
      >
        <View style={styles.centred}>
          <Text style={[styles.emptyBody, { color: colors.textMuted }]}>
            This job could not be found.
          </Text>
        </View>
      </SafeAreaView>
    )
  }

  // Before the business exists the job screen must still show the currency the
  // invoice will actually use, so fall back to the detected region rather than
  // the library default — otherwise amounts are entered in £ and billed in $.
  const region = business ? regionFor(business.regionCode) : detectRegion()
  const currency = business?.currencyCode ?? region.currencyCode
  const money = (minor: number) => formatMoney(minor, currency)
  const hasCustomer = detail.job.customerId !== null

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.canvas }]}
      edges={['bottom']}
    >
      <View
        style={[
          styles.totalBar,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
          elevation(1),
        ]}
      >
        <Text style={[styles.totalLabel, { color: colors.textMuted }]}>Total</Text>
        <Text style={[styles.totalValue, { color: colors.text }]}>{money(shownTotal)}</Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <VoiceCapture
          actions={actions}
          regionCode={region.code}
          currencyCode={currency}
          decimalSeparator={region.decimalSeparator}
          transcript={detail.job.voiceTranscript}
        />

        <Section title="Customer">
          {!hasCustomer && savedCustomerCount > 0 ? (
            <Button
              label={`Choose saved customer (${savedCustomerCount})`}
              variant="secondary"
              onPress={() =>
                router.push({ pathname: '/pick/customer', params: { jobId: detail.job.id } })
              }
            />
          ) : null}
          <TextField
            label="Name"
            value={detail.customer?.name ?? ''}
            onCommit={actions.setCustomerName}
            placeholder="John Smith"
            autoCapitalize="words"
          />
          {hasCustomer ? (
            <TextField
              label="Phone"
              value={detail.customer?.phone ?? ''}
              onCommit={actions.setCustomerPhone}
              placeholder="07700 900123"
              keyboardType="phone-pad"
            />
          ) : null}
        </Section>

        {hasCustomer ? (
          <Section title="Vehicle">
            {customerVehicleCount > 1 || (customerVehicleCount > 0 && !detail.job.vehicleId) ? (
              <Button
                label={
                  detail.job.vehicleId
                    ? `Switch vehicle (${customerVehicleCount})`
                    : `Choose saved vehicle (${customerVehicleCount})`
                }
                variant="secondary"
                onPress={() =>
                  router.push({
                    pathname: '/pick/vehicle',
                    params: { jobId: detail.job.id, customerId: detail.job.customerId ?? '' },
                  })
                }
              />
            ) : null}
            <View style={styles.row}>
              <TextField
                label="Year"
                value={detail.vehicle?.year?.toString() ?? ''}
                onCommit={(value) => actions.setVehicleField('year', value)}
                placeholder="2018"
                keyboardType="number-pad"
                style={styles.rowNarrow}
              />
              <TextField
                label="Make"
                value={detail.vehicle?.make ?? ''}
                onCommit={(value) => actions.setVehicleField('make', value)}
                placeholder="Ford"
                autoCapitalize="words"
                style={styles.rowWide}
              />
            </View>
            <TextField
              label="Model"
              value={detail.vehicle?.model ?? ''}
              onCommit={(value) => actions.setVehicleField('model', value)}
              placeholder="F-150"
              autoCapitalize="words"
            />
            <View style={styles.row}>
              <TextField
                label={region.plateLabel}
                value={detail.vehicle?.plate ?? ''}
                onCommit={(value) => actions.setVehicleField('plate', value)}
                placeholder="AB18 XYZ"
                autoCapitalize="characters"
                style={styles.rowWide}
              />
              <TextField
                label={`Mileage (${region.distanceUnit})`}
                value={detail.job.mileage?.toString() ?? ''}
                onCommit={actions.setMileage}
                placeholder="86500"
                keyboardType="number-pad"
                style={styles.rowWide}
              />
            </View>
          </Section>
        ) : null}

        <Section title="Work performed">
          {detail.workItems.map((item) => (
            <View key={item.id} style={styles.lineRow}>
              <TextField
                label=""
                value={item.description}
                onCommit={(value) => actions.editWork(item.id, value)}
                style={styles.grow}
                fromVoice={item.fromVoice}
              />
              <RemoveButton onPress={() => actions.deleteWork(item.id)} label="Remove work item" />
            </View>
          ))}
          <View style={styles.lineRow}>
            <TextField
              label=""
              value=""
              onCommit={actions.addWork}
              clearOnCommit
              placeholder="Oil change"
              style={styles.grow}
            />
          </View>
        </Section>

        <Section title="Parts">
          {detail.parts.map((part) => (
            <View key={part.id} style={styles.partBlock}>
              <View style={styles.lineRow}>
                <TextField
                  label=""
                  value={part.description}
                  onCommit={(value) => actions.editPart(part.id, { description: value })}
                  placeholder="Brake pads"
                  style={styles.grow}
                />
                <RemoveButton onPress={() => actions.deletePart(part.id)} label="Remove part" />
              </View>
              <View style={styles.row}>
                <HoursField
                  label="Qty"
                  valueCenti={part.quantityCenti}
                  onCommitCenti={(centi) => actions.editPart(part.id, { quantityCenti: centi })}
                />
                <MoneyField
                  label="Unit price"
                  valueMinor={part.unitCostMinor}
                  currencyCode={currency}
                  decimalSeparator={region.decimalSeparator}
                  onCommitMinor={(minor) => actions.editPart(part.id, { unitCostMinor: minor })}
                />
              </View>
            </View>
          ))}
          <Button label="+ Add part" variant="secondary" onPress={actions.addNewPart} />
        </Section>

        <Section title="Labour">
          <View style={styles.row}>
            <HoursField
              label="Hours"
              valueCenti={detail.job.labourHoursCenti}
              onCommitCenti={actions.setLabourHours}
            />
            <MoneyField
              label="Rate per hour"
              valueMinor={detail.job.labourRateMinor}
              currencyCode={currency}
              decimalSeparator={region.decimalSeparator}
              onCommitMinor={actions.setLabourRate}
            />
          </View>
        </Section>

        <Section
          title="Photos"
          collapsible
          expanded={photosOpen || photos.length > 0}
          onToggle={() => setPhotosOpen(true)}
          summary={photos.length > 0 ? `${photos.length} attached` : 'Before and after'}
        >
          <PhotoStrip
            photos={photos}
            busy={photoBusy}
            error={photoError}
            onAdd={actions.addPhoto}
            onCycleKind={actions.cyclePhotoKind}
            onMove={actions.movePhoto}
            onRemove={actions.deletePhoto}
          />
        </Section>

        <Section
          title="Signature"
          collapsible
          expanded={signatureOpen || Boolean(signature)}
          onToggle={() => setSignatureOpen(true)}
          summary={signature ? 'Signed' : 'Optional sign-off'}
        >
          <SignaturePad
            value={signature?.svgPath ?? null}
            onSave={actions.signJob}
            onClear={actions.clearSignature}
          />
        </Section>

        <Section
          title="Notes"
          collapsible
          expanded={notesOpen || Boolean(detail.job.notes)}
          onToggle={() => setNotesOpen(true)}
          summary={null}
        >
          <TextField
            label=""
            value={detail.job.notes ?? ''}
            onCommit={actions.setNotes}
            placeholder="Anything the customer should know"
            multiline
          />
        </Section>

        {/* Collapsed until wanted. Most jobs have no discount, and a field
            sitting open invites a number into a form that did not need one. */}
        <Section
          title="Discount"
          collapsible
          expanded={discountOpen || detail.job.discountMinor > 0}
          onToggle={() => setDiscountOpen(true)}
          summary={
            detail.job.discountMinor > 0 ? money(detail.job.discountMinor) : 'Knock something off'
          }
        >
          <MoneyField
            label="Amount off"
            valueMinor={detail.job.discountMinor}
            currencyCode={business?.currencyCode ?? 'GBP'}
            decimalSeparator={region.decimalSeparator}
            onCommitMinor={actions.setDiscount}
          />
          <Text style={[styles.hint, { color: colors.textMuted }]}>
            Comes off before {business?.taxEnabled ? business.taxLabel : 'tax'}, and shows on
            the invoice so the customer can see it.
          </Text>
        </Section>

        {/* The breakdown behind the running total in the header. A grouped
            list rather than loose rows, so it reads as one statement of what
            the customer is being charged and where it came from. */}
        <ListGroup title="Breakdown">
          <ListRow
            first
            title="Parts"
            trailing={<Text style={styles.figure}>{money(totals.partsSubtotalMinor)}</Text>}
          />
          <ListRow
            title="Labour"
            trailing={<Text style={styles.figure}>{money(totals.labourMinor)}</Text>}
          />
          {totals.discountMinor > 0 ? (
            <ListRow
              title="Discount"
              trailing={
                <Text style={[styles.figure, { color: colors.success }]}>
                  -{money(totals.discountMinor)}
                </Text>
              }
            />
          ) : null}
          <ListRow
            title="Subtotal"
            trailing={<Text style={styles.figure}>{money(totals.subtotalMinor)}</Text>}
          />
          {business?.taxEnabled ? (
            <ListRow
              title={business.taxLabel}
              trailing={<Text style={styles.figure}>{money(totals.taxMinor)}</Text>}
            />
          ) : null}
          <ListRow
            title="Total"
            trailing={<Text style={styles.figureStrong}>{money(totals.totalMinor)}</Text>}
          />
        </ListGroup>
      </ScrollView>

      <View style={styles.footer}>
        <Button
          label="Generate invoice"
          emphasis="cta"
          onPress={() =>
            router.push({ pathname: '/invoice/[jobId]', params: { jobId: detail.job.id } })
          }
        />
      </View>
    </SafeAreaView>
  )
}

function RemoveButton({ onPress, label }: { onPress: () => void; label: string }) {
  const { colors } = useTheme()

  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={12}
      style={[styles.remove, { backgroundColor: colors.fill }]}
    >
      <Text style={[styles.removeGlyph, { color: colors.textMuted }]}>×</Text>
    </PressableScale>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  centred: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyBody: { fontSize: fontSize.body },

  totalBar: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
  },
  totalLabel: {
    fontFamily: fontFamily.displaySemi,
    fontSize: fontSize.body,
    textTransform: 'uppercase',
    letterSpacing: 1.2,
  },
  totalValue: {
    fontFamily: fontFamily.display,
    fontSize: fontSize.heading,
    letterSpacing: -0.8,
    ...tabularNumbers,
  },

  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xxxl,
    gap: spacing.section,
  },

  row: { flexDirection: 'row', gap: spacing.md },
  rowNarrow: { flex: 1 },
  rowWide: { flex: 2 },
  grow: { flex: 1 },

  lineRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  partBlock: { gap: spacing.sm, paddingBottom: spacing.md, borderBottomWidth: 1 },

  remove: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 28,
  },
  removeGlyph: { fontSize: 28, lineHeight: 30 },

  summaryBlock: { gap: spacing.sm },
  hint: { fontSize: fontSize.body, lineHeight: 23 },
  figure: {
    fontFamily: fontFamily.displayMedium,
    fontSize: fontSize.bodyLarge,
    ...tabularNumbers,
  },
  figureStrong: {
    fontFamily: fontFamily.display,
    fontSize: fontSize.bodyLarge,
    ...tabularNumbers,
  },
  summaryLabel: { fontSize: fontSize.body },
  summaryValue: {
    fontFamily: fontFamily.displaySemi,
    fontSize: fontSize.body,
    ...tabularNumbers,
  },

  footer: { padding: spacing.xl },
})
