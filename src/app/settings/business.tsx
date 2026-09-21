import { useState } from 'react'
import { Image, StyleSheet, Text, View } from 'react-native'
import { formatMoney } from '@/domain/money'
import { messageForUser } from '@/errors'
import { pickLogo } from '@/invoice/logo'
import { SettingsScreen } from '@/features/settings/SettingsScreen'
import { useBusinessSettings } from '@/features/settings/useBusinessSettings'
import { Button } from '@/ui/Button'
import { Section } from '@/ui/Section'
import { TextField } from '@/ui/TextField'
import { useTheme } from '@/ui/ThemeProvider'
import { fontSize, radius, spacing } from '@/ui/tokens'

/** Who the invoice says it is from. */
export default function BusinessSettings() {
  const { business, save, region } = useBusinessSettings()
  const { colors } = useTheme()
  const [logoBusy, setLogoBusy] = useState(false)
  const [logoError, setLogoError] = useState<string | null>(null)

  const changeLogo = async () => {
    setLogoBusy(true)
    setLogoError(null)
    try {
      const result = await pickLogo()
      if (result.status === 'picked') save({ logoUri: result.dataUri })
    } catch (caught) {
      setLogoError(messageForUser(caught, 'That image could not be used.'))
    } finally {
      setLogoBusy(false)
    }
  }

  if (!business) return <SettingsScreen ready={false}>{null}</SettingsScreen>

  return (
    <SettingsScreen>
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
          <Text style={[styles.hint, { color: colors.textMuted }]}>
            Optional. A logo appears at the top of every invoice you send.
          </Text>
        )}
        {logoError ? <Text style={[styles.error, { color: colors.danger }]}>{logoError}</Text> : null}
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

      <Section title="Region">
        <Text style={[styles.body, { color: colors.textMuted }]}>
          {region.label} · {business.currencyCode} · {business.taxLabel} ·{' '}
          {region.distanceUnit === 'mi' ? 'miles' : 'kilometres'}
        </Text>
        <Text style={[styles.hint, { color: colors.textMuted }]}>
          Detected from your phone. Amounts are shown as{' '}
          {formatMoney(123456, business.currencyCode)}.
        </Text>
      </Section>
    </SettingsScreen>
  )
}

const styles = StyleSheet.create({
  logoFrame: {
    height: 120,
    borderRadius: radius.md,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: { width: '100%', height: '100%' },
  hint: { fontSize: fontSize.body, lineHeight: 23 },
  error: { fontSize: fontSize.body },
  regionRow: { gap: spacing.sm },
  body: { fontSize: fontSize.body, lineHeight: 24 },
})
