import { Ionicons } from '@expo/vector-icons'
import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { ListRow } from './List'
import { useTheme } from './ThemeProvider'
import type { Palette } from './tokens'
import { fontFamily, fontSize, radius } from './tokens'

/**
 * A settings row, in the shape iOS users already know.
 *
 * A tinted icon tile, a label, an optional current value on the right, and a
 * chevron when it leads somewhere. The tile is what makes a long settings
 * list scannable — the eye finds the icon column before it reads any of the
 * words.
 *
 * Built on `ListRow` rather than beside it, so settings and every other list
 * in the app share one row height, one press state and one separator inset.
 */
export function SettingsRow({
  icon,
  label,
  value,
  tone = 'accentText',
  first = false,
  destructive = false,
  trailing,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap
  label: string
  /** The current setting, shown greyed on the right. */
  value?: string | null
  /** Tints the icon tile. Defaults to the brand accent. */
  tone?: keyof Palette
  first?: boolean
  destructive?: boolean
  /** Replaces the chevron — a Switch, usually. */
  trailing?: ReactNode | null
  onPress?: () => void
}) {
  const { colors } = useTheme()
  const ink = destructive ? colors.danger : (colors[tone] as string)

  return (
    <ListRow
      first={first}
      title={label}
      destructive={destructive}
      onPress={onPress}
      trailing={trailing}
      leading={
        <View style={[styles.tile, { backgroundColor: withTint(ink) }]}>
          <Ionicons name={icon} size={17} color={ink} />
        </View>
      }
      detail={
        value ? (
          <Text numberOfLines={1} style={[styles.value, { color: colors.textMuted }]}>
            {value}
          </Text>
        ) : undefined
      }
    />
  )
}

/**
 * A translucent wash of the icon's own colour.
 *
 * Mixing in code rather than adding a soft token per hue: settings rows use
 * more colours than the status system does, and a palette entry for each
 * would be a dozen tokens used once apiece.
 */
function withTint(hex: string): string {
  return `${hex}22`
}

const styles = StyleSheet.create({
  tile: { width: 30, height: 30, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  // Capped tighter than it looks: the label is what the row *is*, so the
  // value has to give way first. At 150 the business name pushed "Business
  // details" into "Business d…", which is the wrong half to lose.
  value: { fontFamily: fontFamily.displayMedium, fontSize: fontSize.body, maxWidth: 120 },
})
