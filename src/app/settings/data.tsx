import { useState } from 'react'
import { Alert, StyleSheet, Text } from 'react-native'
import { deleteAllData } from '@/db/repositories/dataRepo'
import { SettingsScreen } from '@/features/settings/SettingsScreen'
import { useBusinessSettings } from '@/features/settings/useBusinessSettings'
import { Button } from '@/ui/Button'
import { Section } from '@/ui/Section'
import { useTheme } from '@/ui/ThemeProvider'
import { fontSize } from '@/ui/tokens'

/**
 * Erasing everything.
 *
 * On its own screen and reachable **even before a business row exists**, which
 * is not an edge case: jobs, customers and vehicles can all be created long
 * before the first invoice writes that row, and the App Store requires a way
 * to delete data the app holds (docs/PRD.md §11). A screen that said "nothing
 * to set up yet" here would leave someone holding data with no way out.
 */
export default function DataSettings() {
  const { reload } = useBusinessSettings()
  const { colors } = useTheme()
  const [note, setNote] = useState<string | null>(null)

  const runDelete = () => {
    const result = deleteAllData()
    setNote(
      result.complete
        ? 'Everything has been deleted from this phone.'
        : 'Your jobs and customers were deleted, but some photo files could not be ' +
          'removed. Deleting the app will clear anything left behind.',
    )
    reload()
  }

  /**
   * Two dialogs, because this cannot be undone and there is no cloud copy.
   * The first says what goes; the second is the point of no return.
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
            Alert.alert('Last chance', 'Delete everything on this phone? This cannot be undone.', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Delete everything', style: 'destructive', onPress: runDelete },
            ]),
        },
      ],
    )
  }

  return (
    <SettingsScreen>
      <Section title="Your data">
        <Text style={[styles.body, { color: colors.textMuted }]}>
          Everything in this app is stored on this phone only. Nothing is uploaded, and
          there is no account to sign into.
        </Text>
        {note ? <Text style={[styles.body, { color: colors.textMuted }]}>{note}</Text> : null}
        <Button label="Delete all my data" variant="danger" onPress={confirmDeleteEverything} />
      </Section>
    </SettingsScreen>
  )
}

const styles = StyleSheet.create({
  body: { fontSize: fontSize.body, lineHeight: 24 },
})
