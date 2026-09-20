import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useMemo, useState } from 'react'
import { Alert, Image, ScrollView, StyleSheet, Switch, Text, View } from 'react-native'
import { getBusiness, updateBusiness } from '@/db/repositories/businessRepo'
import { deleteAllData } from '@/db/repositories/dataRepo'
import type { Business } from '@/db/schema'
import { formatMoney } from '@/domain/money'
import { messageForUser } from '@/errors'
import { pickLogo } from '@/invoice/logo'
import { sampleInvoiceViewModel } from '@/features/invoice/sampleViewModel'
import { TemplatePicker } from '@/features/invoice/TemplatePicker'
import { regionFor } from '@/region/regions'
import { initialsOf } from '@/domain/initials'
import { ListGroup, ListRow } from '@/ui/List'
import { SettingsRow } from '@/ui/SettingsRow'
import { Segmented } from '@/ui/Segmented'
import * as haptics from '@/ui/haptics'
import { Button } from '@/ui/Button'
import { MoneyField } from '@/ui/MoneyField'
import { Section } from '@/ui/Section'
import { TextField } from '@/ui/TextField'
import { useTheme, type ThemeMode } from '@/ui/ThemeProvider'
import { useTabBarInset } from '@/ui/useTabBarInset'
import { fontFamily, fontSize, radius, spacing } from '@/ui/tokens'

/**
 * Business and invoice defaults. Everything here is optional — the app works
 * with a name alone, and this screen exists so the details can be filled in
 * later rather than being demanded up front (docs/PRD.md §5).
 */
const APPEARANCE_OPTIONS = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'automatic', label: 'Automatic' },
] as const satisfies readonly { value: ThemeMode; label: string }[]

export default function SettingsScreen() {
  const router = useRouter()
  const { colors, mode, setMode } = useTheme()
  const tabInset = useTabBarInset()
  const [business, setBusiness] = useState<Business | null>(null)
  const [logoBusy, setLogoBusy] = useState(false)
  const [logoError, setLogoError] = useState<string | null>(null)
  const [deleteNote, setDeleteNote] = useState<string | null>(null)

  const reload = useCallback(() => setBusiness(getBusiness()), [])
  useFocusEffect(reload)

  /**
   * Two steps, because this cannot be undone and there is no cloud copy.
   * The first dialog says what goes; the second is the point of no return.
   */
  const confirmDeleteEverything = () => {
    Alert.alert(
      'Delete all your data?',
      'This removes every job, customer, vehicle, invoice, photo and signature ' +
        'from this phone, along with your business details and logo.\n\n' +
        'Invoices you have already sent are not affected — but nothing here can ' +
        'be recovered afterwards. There is no backup.',
      [
        { text: 'Keep my data', style: 'cancel' },
        {
          text: 'Continue',
          style: 'destructive',
          onPress: () =>
            Alert.alert(
              'Last chance',
              'Delete everything on this phone? This cannot be undone.',
              [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Delete everything', style: 'destructive', onPress: runDelete },
              ],
            ),
        },
      ],
    )
  }

  const runDelete = () => {
    const result = deleteAllData()
    setDeleteNote(
      result.complete
        ? 'Everything has been deleted from this phone.'
        : 'Your jobs and customers were deleted, but some photo files could not be ' +
          'removed. Deleting the app will clear anything left behind.',
    )
    reload()
  }

  // Above the early return on purpose: a hook placed after a conditional return
  // changes the hook order between renders and crashes.
  //
  // Five full invoice renders are not free, so this is rebuilt only when the
  // details that actually appear on the page change — not on every keystroke
  // elsewhere in Settings.
  // Depending on the whole `business` object would defeat the purpose: `save()`
  // replaces it on every write, so *selecting a template* would rebuild all five
  // previews, remount their WebViews and throw away the carousel's scroll
  // position. The fields listed are exactly those the rendered page can show.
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

  if (!business) {
    // Data deletion has to be reachable here too. A user can add customers,
    // vehicles and jobs long before they ever create an invoice, and the
    // business row is only written at that first invoice — so returning a bare
    // empty state would leave them holding data with no way to erase it, which
    // is the exact thing the App Store requires be available (docs/PRD.md §11).
    return (
      <ScrollView
        style={[styles.screen, { backgroundColor: colors.canvas }]}
        contentContainerStyle={[styles.content, { paddingBottom: tabInset + spacing.xl }]}
      >
        <View style={styles.centredBlock}>
          <Text style={[styles.title, { color: colors.text }]}>No business details yet</Text>
          <Text style={[styles.body, { color: colors.textMuted }]}>
            You will be asked for your business name the first time you create an invoice.
          </Text>
        </View>

        <Section title="Your data">
          <Text style={[styles.hint, { color: colors.textMuted }]}>
            Everything in this app is stored on this phone only. Nothing is uploaded, and
            there is no account to sign into.
          </Text>
          {deleteNote ? (
            <Text style={[styles.body, { color: colors.textMuted }]}>{deleteNote}</Text>
          ) : null}
          <Button
            label="Delete all my data"
            variant="danger"
            onPress={confirmDeleteEverything}
          />
        </Section>
      </ScrollView>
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
      setLogoError(messageForUser(caught, 'That image could not be used.'))
    } finally {
      setLogoBusy(false)
    }
  }

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.canvas }]}
      contentContainerStyle={[styles.content, { paddingBottom: tabInset + spacing.xl }]}
    >
      {/* Who this app belongs to, before anything you can change about it.
          The reference opens on this and it is the right instinct: a settings
          list with no owner at the top reads as a preferences pane rather
          than as your business. */}
      <View style={[styles.profile, { backgroundColor: colors.surface }]}>
        <View style={[styles.profileAvatar, { backgroundColor: colors.fill }]}>
          {business.logoUri ? (
            <Image source={{ uri: business.logoUri }} style={styles.profileLogo} />
          ) : (
            <Text style={[styles.profileInitials, { color: colors.textMuted }]}>
              {initialsOf(business.name || 'Your business')}
            </Text>
          )}
        </View>
        <View style={styles.profileText}>
          <Text numberOfLines={1} style={[styles.profileName, { color: colors.text }]}>
            {business.name || 'Your business'}
          </Text>
          <Text numberOfLines={1} style={[styles.profileMeta, { color: colors.textMuted }]}>
            {[region.label, business.currencyCode].filter(Boolean).join(' · ')}
          </Text>
        </View>
      </View>

      <ListGroup>
        <SettingsRow
          first
          icon="notifications-outline"
          label="Notifications"
          tone="info"
          onPress={() => router.push('/notifications')}
        />
      </ListGroup>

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

      <Section title="Appearance">
        <Segmented
          accessibilityLabel="Appearance"
          options={APPEARANCE_OPTIONS}
          selected={mode}
          onSelect={setMode}
        />
        <Text style={[styles.hint, { color: colors.textMuted }]}>
          Automatic follows your phone. Dark is easier in a garage or early morning;
          light is easier in direct sun.
        </Text>
      </Section>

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
        <Text style={[styles.hint, { color: colors.textMuted }]}>
          Next invoice will be {business.invoicePrefix}
          {String(business.nextInvoiceNumber).padStart(4, '0')}
        </Text>
      </Section>

      <Section title="Tax">
        <ListGroup>
          <ListRow
            first
            title={`Charge ${business.taxLabel}`}
            trailing={
              <Switch
                value={business.taxEnabled}
                onValueChange={(value) => {
                  haptics.selection()
                  save({ taxEnabled: value })
                }}
                accessibilityLabel={`Charge ${business.taxLabel}`}
              />
            }
          />
        </ListGroup>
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
        {business.taxEnabled ? (
          <>
            <TextField
              label={`Your ${business.taxLabel} number`}
              value={business.taxNumber ?? ''}
              onCommit={(value) => save({ taxNumber: value.trim() || null })}
              autoCapitalize="characters"
            />
            <Text style={[styles.hint, { color: colors.textMuted }]}>
              This has to appear on the invoice. Without it your customer cannot claim
              the {business.taxLabel} back, and it is not a valid {business.taxLabel} invoice.
            </Text>
          </>
        ) : null}
      </Section>

      <Section title="How you get paid">
        <TextField
          label="Bank details"
          value={business.paymentBankDetails ?? ''}
          onCommit={(value) => save({ paymentBankDetails: value.trim() || null })}
          multiline
        />
        <TextField
          label="Payment link"
          value={business.paymentLink ?? ''}
          onCommit={(value) => save({ paymentLink: value.trim() || null })}
          autoCapitalize="none"
          keyboardType="url"
        />
        <TextField
          label="Payment terms"
          value={business.paymentTerms ?? ''}
          onCommit={(value) => save({ paymentTerms: value.trim() || null })}
          multiline
        />
        <TextField
          label="Payment due after (days)"
          value={business.paymentTermsDays > 0 ? String(business.paymentTermsDays) : ''}
          onCommit={(value) => {
            const days = Number.parseInt(value.replace(/[^0-9]/g, ''), 10)
            save({ paymentTermsDays: Number.isFinite(days) ? Math.max(0, days) : 0 })
          }}
          keyboardType="number-pad"
          placeholder="0"
        />
        <Text style={[styles.hint, { color: colors.textMuted }]}>
          Set a number of days and new invoices get a due date, printed on the invoice
          and used to mark them overdue when they pass it. Leave it blank and nothing is
          ever marked late — which is right if you do not chase on a deadline.
          Changing it never moves the date on an invoice you have already sent.
        </Text>
        <Text style={[styles.hint, { color: colors.textMuted }]}>
          Printed at the bottom of every invoice. Bank details go on their own lines —
          account name, sort code, account number. A payment link can be PayPal, Monzo
          or anything else you use.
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

      <Section title="Your data">
        <Text style={[styles.hint, { color: colors.textMuted }]}>
          Everything in this app is stored on this phone only. Your customers, jobs,
          photos and invoices are never uploaded, and there is no account to sign into.
        </Text>
        <Text style={[styles.hint, { color: colors.textMuted }]}>
          Voice notes are turned into text on this phone. The recording is never sent
          anywhere, and a voice note can never fill in a price or an hour count.
        </Text>
        <Text style={[styles.hint, { color: colors.textMuted }]}>
          Nothing you enter is shared until you tap Share on an invoice and choose where
          to send it.
        </Text>
        <Text style={[styles.hint, { color: colors.textMuted }]}>
          Questions about privacy, or anything else: info@brandqure.com
        </Text>
        {deleteNote ? <Text style={[styles.body, { color: colors.textMuted }]}>{deleteNote}</Text> : null}
        <Button label="Delete all my data" variant="danger" onPress={confirmDeleteEverything} />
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
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  profile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
  },
  profileAvatar: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  profileLogo: { width: '100%', height: '100%', resizeMode: 'cover' },
  profileInitials: {
    fontFamily: fontFamily.displayBold,
    fontSize: fontSize.bodyLarge,
    letterSpacing: 0.3,
  },
  profileText: { flex: 1, gap: 1 },
  profileName: {
    fontFamily: fontFamily.display,
    fontSize: fontSize.title,
    letterSpacing: -0.4,
  },
  profileMeta: { fontSize: fontSize.body },
  content: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.huge,
    gap: spacing.section,
  },
  // Matches Section's own horizontal padding, so the heading lines up with
  // every section below it rather than sitting against the screen edge.
  centredBlock: { gap: spacing.md, paddingVertical: spacing.lg },
  title: { fontFamily: fontFamily.display, fontSize: fontSize.heading, letterSpacing: -0.5 },
  body: { fontSize: fontSize.body, lineHeight: 24 },
  hint: { fontSize: fontSize.body, lineHeight: 22 },
  error: { fontSize: fontSize.body, lineHeight: 22 },

  logoFrame: {
    height: 96,
    borderRadius: radius.md,
    borderWidth: 1,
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
  switchLabel: {
    fontFamily: fontFamily.displaySemi,
    fontSize: fontSize.bodyLarge,
    flex: 1,
  },
})
