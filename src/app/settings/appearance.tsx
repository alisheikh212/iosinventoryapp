import { StyleSheet, Text } from 'react-native'
import { SettingsScreen } from '@/features/settings/SettingsScreen'
import { Section } from '@/ui/Section'
import { Segmented } from '@/ui/Segmented'
import { useTheme, type ThemeMode } from '@/ui/ThemeProvider'
import { fontSize } from '@/ui/tokens'

const APPEARANCE_OPTIONS = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'automatic', label: 'Automatic' },
] as const satisfies readonly { value: ThemeMode; label: string }[]

/** Light, dark, or follow the phone. */
export default function AppearanceSettings() {
  const { colors, mode, setMode } = useTheme()

  return (
    <SettingsScreen>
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
    </SettingsScreen>
  )
}

const styles = StyleSheet.create({
  hint: { fontSize: fontSize.body, lineHeight: 23 },
})
