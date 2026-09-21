import { StyleSheet, Switch, Text } from 'react-native'
import { SettingsScreen } from '@/features/settings/SettingsScreen'
import { useBusinessSettings } from '@/features/settings/useBusinessSettings'
import { ListGroup, ListRow } from '@/ui/List'
import { Section } from '@/ui/Section'
import { TextField } from '@/ui/TextField'
import { useTheme } from '@/ui/ThemeProvider'
import * as haptics from '@/ui/haptics'
import { fontSize } from '@/ui/tokens'

/** Tax, bank details and payment terms — everything about getting paid. */
export default function PaymentSettings() {
  const { business, save } = useBusinessSettings()
  const { colors } = useTheme()

  if (!business) return <SettingsScreen ready={false}>{null}</SettingsScreen>

  return (
    <SettingsScreen>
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
    </SettingsScreen>
  )
}

const styles = StyleSheet.create({
  hint: { fontSize: fontSize.body, lineHeight: 23 },
})
