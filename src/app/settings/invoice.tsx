import { useMemo } from 'react'
import { StyleSheet, Switch, Text } from 'react-native'
import { sampleInvoiceViewModel } from '@/features/invoice/sampleViewModel'
import { TemplatePicker } from '@/features/invoice/TemplatePicker'
import { SettingsScreen } from '@/features/settings/SettingsScreen'
import { useBusinessSettings } from '@/features/settings/useBusinessSettings'
import { ListGroup, ListRow } from '@/ui/List'
import { MoneyField } from '@/ui/MoneyField'
import { Section } from '@/ui/Section'
import { TextField } from '@/ui/TextField'
import { useTheme } from '@/ui/ThemeProvider'
import * as haptics from '@/ui/haptics'
import { fontSize } from '@/ui/tokens'

/** How invoices look and what they start with. */
export default function InvoiceSettings() {
  const { business, save, region } = useBusinessSettings()
  const { colors } = useTheme()

  // Five full invoice renders are not free, so this is rebuilt only when the
  // details that actually appear on the page change. Depending on the whole
  // `business` object would rebuild all five previews on the very tap that
  // selects a template, remounting their WebViews and losing the scroll
  // position.
  const preview = useMemo(
    () => (business ? sampleInvoiceViewModel(business) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      business?.name,
      business?.logoUri,
      business?.phone,
      business?.email,
      business?.address,
      business?.currencyCode,
      business?.taxEnabled,
      business?.taxRateBps,
      business?.taxLabel,
      business?.taxNumber,
      business?.paymentBankDetails,
      business?.paymentLink,
      business?.paymentTerms,
      business?.defaultLabourRateMinor,
      business?.invoicePrefix,
      business?.nextInvoiceNumber,
      business?.regionCode,
      business?.distanceUnit,
    ],
  )

  if (!business || !preview) return <SettingsScreen ready={false}>{null}</SettingsScreen>

  return (
    <SettingsScreen>
      <Section title="Invoice design">
        <TemplatePicker
          viewModel={preview!}
          selectedId={business.templateId}
          onSelect={(templateId) => save({ templateId })}
        />
        <Text style={[styles.hint, { color: colors.textMuted }]}>
          Swipe to compare, tap to keep one. These use your own business details with a
          sample job — you still see the real invoice before you send it.
        </Text>
      </Section>

      <Section title="Invoice defaults">
        <MoneyField
          label="Default labour rate per hour"
          valueMinor={business.defaultLabourRateMinor}
          currencyCode={business.currencyCode}
          decimalSeparator={region.decimalSeparator}
          onCommitMinor={(minor) => save({ defaultLabourRateMinor: minor })}
        />
        <TextField
          label="Invoice number prefix"
          value={business.invoicePrefix}
          onCommit={(value) => save({ invoicePrefix: value.trim() || 'INV-' })}
          autoCapitalize="characters"
        />
        <Text style={[styles.hint, { color: colors.textMuted }]}>
          Next invoice will be {business.invoicePrefix}
          {String(business.nextInvoiceNumber).padStart(4, '0')}
        </Text>
      </Section>

      <Section title="Photos">
        <ListGroup>
          <ListRow
            first
            title="Include photos on invoices"
            trailing={
              <Switch
                value={business.includePhotosOnInvoice}
                onValueChange={(value) => {
                  haptics.selection()
                  save({ includePhotosOnInvoice: value })
                }}
                accessibilityLabel="Include photos on invoices"
              />
            }
          />
        </ListGroup>
        <Text style={[styles.hint, { color: colors.textMuted }]}>
          Off by default. Photos make the file much larger, which some messaging apps handle
          badly — turn this on if before and after shots are part of what you sell.
        </Text>
      </Section>
    </SettingsScreen>
  )
}

const styles = StyleSheet.create({
  hint: { fontSize: fontSize.body, lineHeight: 23 },
})
