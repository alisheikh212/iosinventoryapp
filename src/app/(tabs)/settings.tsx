import { useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'
import { Image, ScrollView, StyleSheet, Switch, Text, View } from 'react-native'
import { getBusiness, updateBusiness } from '@/db/repositories/businessRepo'
import type { Business } from '@/db/schema'
import { formatMoney } from '@/domain/money'
import { LogoError, pickLogo } from '@/invoice/logo'
import { TEMPLATES, type TemplateId } from '@/invoice/templates'
import { regionFor } from '@/region/regions'
import { Button } from '@/ui/Button'
import { MoneyField } from '@/ui/MoneyField'
import { Section } from '@/ui/Section'
import { TextField } from '@/ui/TextField'
import { colors, fontSize, fontWeight, radius, spacing } from '@/ui/theme'

/**
 * Business and invoice defaults. Everything here is optional — the app works
 * with a name alone, and this screen exists so the details can be filled in
 * later rather than being demanded up front (docs/PRD.md §5).
 */
export default function SettingsScreen() {
  const [business, setBusiness] = useState<Business | null>(null)
  const [logoBusy, setLogoBusy] = useState(false)
  const [logoError, setLogoError] = useState<string | null>(null)

  const reload = useCallback(() => setBusiness(getBusiness()), [])
  useFocusEffect(reload)

  if (!business) {
    return (
      <View style={styles.centred}>
        <Text style={styles.title}>No business details yet</Text>
        <Text style={styles.body}>
          You will be asked for your business name the first time you create an invoice.
        </Text>
      </View>
    )
  }

  const region = regionFor(business.regionCode)
  const save = (patch: Partial<Business>) => {
    updateBusiness(business.id, patch)
    reload()
  }

  const changeLogo = async () => {
    setLogoBusy(true)
    setLogoError(null)
    try {
      const result = await pickLogo()
      if (result.status === 'picked') save({ logoUri: result.dataUri })
    } catch (caught) {
      setLogoError(
        caught instanceof LogoError ? caught.message : 'That image could not be used.',
      )
    } finally {
      setLogoBusy(false)
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Section title="Logo">
        {business.logoUri ? (
          <View style={styles.logoFrame}>
            <Image
              source={{ uri: business.logoUri }}
              style={styles.logo}
              resizeMode="contain"
              accessibilityLabel="Your business logo"
            />
          </View>
        ) : (
          <Text style={styles.hint}>
            Optional. A logo appears at the top of every invoice you send.
          </Text>
        )}
        {logoError ? <Text style={styles.error}>{logoError}</Text> : null}
        <Button
          label={business.logoUri ? 'Change logo' : 'Add logo'}
          variant="secondary"
          loading={logoBusy}
          onPress={changeLogo}
        />
        {business.logoUri ? (
          <Button
            label="Remove logo"
            variant="secondary"
            onPress={() => save({ logoUri: null })}
          />
        ) : null}
      </Section>

      <Section title="Invoice design">
        <View style={styles.templateRow}>
          {TEMPLATES.map((template) => {
            const selected = template.id === business.templateId
            return (
              <Button
                key={template.id}
                label={template.name}
                variant={selected ? 'primary' : 'secondary'}
                onPress={() => save({ templateId: template.id satisfies TemplateId })}
              />
            )
          })}
        </View>
        <Text style={styles.hint}>
          You can see each design on your own invoice before you send it — this just sets
          which one new invoices start with.
        </Text>
      </Section>

      <Section title="Business">
        <TextField
          label="Business name"
          value={business.name}
          onCommit={(value) => value.trim() && save({ name: value.trim() })}
          autoCapitalize="words"
        />
        <TextField
          label="Phone"
          value={business.phone ?? ''}
          onCommit={(value) => save({ phone: value.trim() || null })}
          keyboardType="phone-pad"
        />
        <TextField
          label="Email"
          value={business.email ?? ''}
          onCommit={(value) => save({ email: value.trim() || null })}
          keyboardType="email-address"
          autoCapitalize="none"
        />
        <TextField
          label="Address"
          value={business.address ?? ''}
          onCommit={(value) => save({ address: value.trim() || null })}
          multiline
        />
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
        <Text style={styles.hint}>
          Next invoice will be {business.invoicePrefix}
          {String(business.nextInvoiceNumber).padStart(4, '0')}
        </Text>
      </Section>

      <Section title="Tax">
        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>Charge {business.taxLabel}</Text>
          <Switch
            value={business.taxEnabled}
            onValueChange={(value) => save({ taxEnabled: value })}
            accessibilityLabel={`Charge ${business.taxLabel}`}
          />
        </View>
        {business.taxEnabled ? (
          <TextField
            label={`${business.taxLabel} rate (%)`}
            value={String(business.taxRateBps / 100)}
            onCommit={(value) => {
              const percent = Number(value.replace(',', '.').replace(/[^0-9.]/g, ''))
              if (Number.isFinite(percent)) save({ taxRateBps: Math.round(percent * 100) })
            }}
            keyboardType="decimal-pad"
          />
        ) : null}
      </Section>

      <Section title="Photos">
        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>Include photos on invoices</Text>
          <Switch
            value={business.includePhotosOnInvoice}
            onValueChange={(value) => save({ includePhotosOnInvoice: value })}
            accessibilityLabel="Include photos on invoices"
          />
        </View>
        <Text style={styles.hint}>
          Off by default. Photos make the file much larger, which some messaging apps handle
          badly — turn this on if before and after shots are part of what you sell.
        </Text>
      </Section>

      <Section title="Region">
        <Text style={styles.body}>
          {region.label} · {business.currencyCode} · {business.taxLabel} ·{' '}
          {region.distanceUnit === 'mi' ? 'miles' : 'kilometres'}
        </Text>
        <Text style={styles.hint}>
          Detected from your phone. Amounts are shown as{' '}
          {formatMoney(123456, business.currencyCode)}.
        </Text>
      </Section>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingBottom: spacing.huge },
  centred: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxl,
    gap: spacing.md,
  },
  title: { fontSize: fontSize.title, fontWeight: fontWeight.bold, color: colors.text },
  body: { fontSize: fontSize.body, color: colors.textMuted, lineHeight: 24 },
  hint: { fontSize: fontSize.body, color: colors.textMuted, lineHeight: 22 },
  error: { fontSize: fontSize.body, color: colors.danger, lineHeight: 22 },

  logoFrame: {
    height: 96,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.md,
  },
  logo: { width: '100%', height: '100%' },

  templateRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 56,
  },
  switchLabel: { fontSize: fontSize.bodyLarge, color: colors.text, flex: 1 },
})
