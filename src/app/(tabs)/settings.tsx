import { useRouter } from 'expo-router'
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native'
import { initialsOf } from '@/domain/initials'
import { formatMoney } from '@/domain/money'
import { useBusinessSettings } from '@/features/settings/useBusinessSettings'
import { ListGroup } from '@/ui/List'
import { SettingsRow } from '@/ui/SettingsRow'
import { useTheme } from '@/ui/ThemeProvider'
import { fontFamily, fontSize, radius, spacing } from '@/ui/tokens'
import { useTabBarInset } from '@/ui/useTabBarInset'

/**
 * A hub, not a form.
 *
 * This was one page of ten stacked sections — every field for the business,
 * the invoice, tax, payment and appearance in a single scroll. It worked, and
 * it meant changing a tax rate involved scrolling past a logo picker and an
 * invoice carousel. Splitting it into rows that push to focused screens is
 * both the iOS convention and simply easier to use.
 *
 * Each row shows its current value on the right, so the hub answers most
 * questions without being opened — what the tax rate is, which design is in
 * use, whether photos go on invoices.
 *
 * **"Your data" is always present**, even before a business row exists. Jobs,
 * customers and vehicles can all be created long before the first invoice
 * writes that row, and the App Store requires a way to delete what the app
 * holds (docs/PRD.md §11).
 */
export default function SettingsHub() {
  const router = useRouter()
  const { colors } = useTheme()
  const { business, region } = useBusinessSettings()
  const tabInset = useTabBarInset()

  const templateName = business?.templateId
    ? business.templateId.charAt(0).toUpperCase() + business.templateId.slice(1)
    : null

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.canvas }]}
      contentContainerStyle={[styles.content, { paddingBottom: tabInset + spacing.xl }]}
      showsVerticalScrollIndicator={false}
    >
      <View style={[styles.profile, { backgroundColor: colors.surface }]}>
        <View style={[styles.avatar, { backgroundColor: colors.fill }]}>
          {business?.logoUri ? (
            <Image source={{ uri: business.logoUri }} style={styles.logo} />
          ) : (
            <Text style={[styles.initials, { color: colors.textMuted }]}>
              {initialsOf(business?.name || 'Your business')}
            </Text>
          )}
        </View>
        <View style={styles.profileText}>
          <Text numberOfLines={1} style={[styles.name, { color: colors.text }]}>
            {business?.name || 'Your business'}
          </Text>
          <Text numberOfLines={1} style={[styles.meta, { color: colors.textMuted }]}>
            {business ? `${region.label} · ${business.currencyCode}` : 'Set up at your first invoice'}
          </Text>
        </View>
      </View>

      <ListGroup>
        <SettingsRow
          first
          icon="business-outline"
          label="Business details"
          onPress={() => router.push('/settings/business')}
        />
        <SettingsRow
          icon="document-text-outline"
          label="Invoice design"
          value={templateName}
          tone="info"
          onPress={() => router.push('/settings/invoice')}
        />
        <SettingsRow
          icon="card-outline"
          label="Payment settings"
          value={
            business?.taxEnabled
              ? `${business.taxLabel} ${business.taxRateBps / 100}%`
              : business
                ? 'No tax'
                : null
          }
          tone="success"
          onPress={() => router.push('/settings/payments')}
        />
      </ListGroup>

      <ListGroup>
        <SettingsRow
          first
          icon="notifications-outline"
          label="Notifications"
          tone="info"
          onPress={() => router.push('/notifications')}
        />
        <SettingsRow
          icon="contrast-outline"
          label="Appearance"
          onPress={() => router.push('/settings/appearance')}
        />
      </ListGroup>

      <ListGroup
        footer={
          business
            ? `Next invoice will be ${business.invoicePrefix}${String(business.nextInvoiceNumber).padStart(4, '0')}${
                business.defaultLabourRateMinor > 0
                  ? ` · Labour ${formatMoney(business.defaultLabourRateMinor, business.currencyCode)}/hr`
                  : ''
              }`
            : undefined
        }
      >
        <SettingsRow
          first
          icon="lock-closed-outline"
          label="Your data"
          tone="textMuted"
          onPress={() => router.push('/settings/data')}
        />
      </ListGroup>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.lg },
  profile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  logo: { width: '100%', height: '100%' },
  initials: {
    fontFamily: fontFamily.displayBold,
    fontSize: fontSize.bodyLarge,
    letterSpacing: 0.3,
  },
  profileText: { flex: 1, gap: 1 },
  name: { fontFamily: fontFamily.display, fontSize: fontSize.title, letterSpacing: -0.4 },
  meta: { fontSize: fontSize.body },
})
